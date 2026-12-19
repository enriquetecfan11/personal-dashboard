/**
 * Cliente MCP mínimo para endpoints HTTP accesibles desde el navegador.
 *
 * Soporta dos transportes:
 *  - `http`: JSON-RPC "streamable HTTP" con sesión en `Mcp-Session-Id`
 *    (el que usa AgentDesk).
 *  - `sse`: transporte SSE clásico, necesario para el MCP trigger de n8n:
 *    el `GET` devuelve `event: endpoint` con una URL que ya incluye el
 *    `sessionId`. Al viajar en la URL (y no en una cabecera), el navegador
 *    puede leerlo sin que n8n tenga que exponer `Mcp-Session-Id` por CORS.
 *
 * ⚠️ Los MCP por stdio (proceso local) NO son alcanzables desde el frontend
 * sin intermediario. Ver README «Limitaciones».
 */

interface JsonRpcResponse {
  id?: number | string | null;
  result?: {
    content?: { type: string; text?: string }[];
    structuredContent?: unknown;
    isError?: boolean;
  };
  error?: { message?: string };
}

export interface McpCallOptions {
  url: string;
  token?: string;
  tool: string;
  args?: Record<string, unknown>;
  /** Transporte a usar. Por defecto, JSON-RPC HTTP. */
  transport?: 'http' | 'sse';
}

/* ------------------------------------------------------------------ */
/* HTTP (streamable) — AgentDesk y otros MCP con sesión por cabecera   */
/* ------------------------------------------------------------------ */

/** Sesión negociada con `initialize`, aislada por servidor: los hooks de la
 * Home llaman a varios MCPs en paralelo y una variable global se pisa entre
 * ellos (p. ej. un servidor stateless que no devuelve session-id dejaba la
 * global a null y el otro servidor respondía 400 «requires session»). */
const sessionIds = new Map<string, string | null>();
/** Handshake en curso por servidor, para no inicializar en paralelo. */
const handshakes = new Map<string, Promise<void>>();

function buildHeaders(token: string | undefined, url: string, withSession: boolean): HeadersInit {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json, text/event-stream',
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (withSession && sessionIds.get(url)) headers['Mcp-Session-Id'] = sessionIds.get(url)!;
  return headers;
}

async function post(url: string, body: unknown, token?: string, withSession = false): Promise<Response> {
  const res = await fetch(url, {
    method: 'POST',
    headers: buildHeaders(token, url, withSession),
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) throw new Error(`MCP HTTP ${res.status}`);
  return res;
}

/** Extrae el JSON-RPC de una respuesta (JSON directo o línea `data:` de SSE). */
async function parseRpc(res: Response): Promise<JsonRpcResponse> {
  if ((res.headers.get('content-type') ?? '').includes('text/event-stream')) {
    const text = await res.text();
    for (const line of text.split('\n')) {
      if (line.startsWith('data:')) {
        try {
          return JSON.parse(line.slice(5).trim()) as JsonRpcResponse;
        } catch {
          /* siguiente línea */
        }
      }
    }
    throw new Error('MCP: respuesta SSE sin JSON-RPC');
  }
  return (await res.json()) as JsonRpcResponse;
}

async function handshake(url: string, token?: string): Promise<void> {
  const res = await post(
    url,
    {
      jsonrpc: '2.0',
      id: 1,
      method: 'initialize',
      params: {
        protocolVersion: '2025-06-18',
        capabilities: {},
        clientInfo: { name: 'personal-dashboard', version: '0.1.0' },
      },
    },
    token,
  );
  // Servidores stateless (p. ej. AgentDesk) no sesionan: solo sobreescribir con sid reales.
  const sid = res.headers.get('mcp-session-id');
  if (sid) sessionIds.set(url, sid);
  try {
    await post(url, { jsonrpc: '2.0', method: 'notifications/initialized' }, token, true);
  } catch {
    /* servidores que no la aceptan: no es bloqueante */
  }
}

/** Garantiza sesión para el servidor (con deduplicación si hay llamadas paralelas). */
function ensureSession(url: string, token?: string): Promise<void> {
  const inflight = handshakes.get(url);
  if (inflight) return inflight;
  if (sessionIds.has(url)) return Promise.resolve(); // ya tenía sesión (o es stateless)
  const p = handshake(url, token)
    .then(() => {
      handshakes.delete(url);
    })
    .catch((err) => {
      handshakes.delete(url);
      throw err;
    });
  handshakes.set(url, p);
  return p;
}

async function callHttp({ url, token, tool, args }: McpCallOptions): Promise<JsonRpcResponse> {
  const call = async (): Promise<JsonRpcResponse> => {
    await ensureSession(url, token);
    return parseRpc(
      await post(
        url,
        { jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: tool, arguments: args ?? {} } },
        token,
        true,
      ),
    );
  };

  let rpc: JsonRpcResponse;
  try {
    rpc = await call();
  } catch {
    // Sesión posiblemente caducada: invalidar y re-negociar una única vez.
    sessionIds.delete(url);
    rpc = await call();
  }
  return rpc;
}

/* ------------------------------------------------------------------ */
/* SSE clásico — MCP trigger de n8n (/mcp/calendar)                    */
/* ------------------------------------------------------------------ */

interface SseWaiter {
  resolve: (rpc: JsonRpcResponse) => void;
  reject: (err: Error) => void;
  timer: ReturnType<typeof setTimeout>;
}

interface SseSession {
  key: string;
  url: string;
  endpoint: string | null;
  controller: AbortController;
  waiters: Map<number, SseWaiter>;
  nextId: number;
  initPromise: Promise<void> | null;
  closed: boolean;
}

/** Una sesión SSE por endpoint (y token), reutilizada entre llamadas. */
const sseSessions = new Map<string, Promise<SseSession>>();

function sseKey(url: string, token?: string): string {
  return `${url}::${token ?? ''}`;
}

function rejectWaiters(session: SseSession, err: Error): void {
  for (const waiter of session.waiters.values()) {
    clearTimeout(waiter.timer);
    waiter.reject(err);
  }
  session.waiters.clear();
}

function closeSseSession(session: SseSession): void {
  if (session.closed) return;
  session.closed = true;
  session.controller.abort();
  rejectWaiters(session, new Error('MCP SSE: sesión cerrada'));
  sseSessions.delete(session.key);
}

function toAbsolute(data: string, base: string): string {
  try {
    return new URL(data, base).toString();
  } catch {
    return data;
  }
}

function handleSseBlock(
  raw: string,
  session: SseSession,
  onEndpoint: (endpoint: string) => void,
): void {
  let event = 'message';
  const data: string[] = [];
  for (const line of raw.split('\n')) {
    if (!line || line.startsWith(':')) continue;
    if (line.startsWith('event:')) event = line.slice(6).trim();
    else if (line.startsWith('data:')) data.push(line.slice(5).trim());
  }
  if (!data.length) return;
  const payload = data.join('\n');

  if (event === 'endpoint') {
    onEndpoint(toAbsolute(payload, session.url));
    return;
  }
  if (event !== 'message') return;

  let rpc: JsonRpcResponse;
  try {
    rpc = JSON.parse(payload) as JsonRpcResponse;
  } catch {
    return;
  }
  // Las notificaciones del servidor no llevan id y no tienen waiter.
  const id = typeof rpc.id === 'number' ? rpc.id : null;
  if (id === null) return;
  const waiter = session.waiters.get(id);
  if (!waiter) return;
  clearTimeout(waiter.timer);
  session.waiters.delete(id);
  waiter.resolve(rpc);
}

async function pumpSse(
  session: SseSession,
  body: ReadableStream<Uint8Array>,
  onEndpoint: (endpoint: string) => void,
): Promise<void> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      // Normaliza CRLF para poder separar bloques SSE con \n\n.
      buffer = buffer.replace(/\r\n/g, '\n');
      let idx: number;
      while ((idx = buffer.indexOf('\n\n')) !== -1) {
        const block = buffer.slice(0, idx);
        buffer = buffer.slice(idx + 2);
        handleSseBlock(block, session, onEndpoint);
      }
    }
    throw new Error('MCP SSE: el servidor cerró la conexión');
  } catch (err) {
    if (!session.closed) {
      closeSseSession(session);
      rejectWaiters(session, err instanceof Error ? err : new Error(String(err)));
    }
  }
}

function openSseSession(url: string, token?: string): Promise<SseSession> {
  const key = sseKey(url, token);
  const existing = sseSessions.get(key);
  if (existing) return existing;

  const session: SseSession = {
    key,
    url,
    endpoint: null,
    controller: new AbortController(),
    waiters: new Map(),
    nextId: 1,
    initPromise: null,
    closed: false,
  };

  const promise = (async (): Promise<SseSession> => {
    const headers: Record<string, string> = { Accept: 'text/event-stream' };
    if (token) headers.Authorization = `Bearer ${token}`;

    const endpointReady = new Promise<string>((resolve, reject) => {
      const timer = setTimeout(() => {
        reject(new Error('MCP SSE: timeout esperando el endpoint'));
      }, 20_000);
      session.controller.signal.addEventListener('abort', () => {
        clearTimeout(timer);
        reject(new Error('MCP SSE: conexión abortada'));
      });

      const onEndpoint = (endpoint: string) => {
        clearTimeout(timer);
        session.endpoint = endpoint;
        resolve(endpoint);
      };

      void fetch(url, {
        method: 'GET',
        headers,
        signal: session.controller.signal,
      })
        .then(async (res) => {
          if (!res.ok) throw new Error(`MCP SSE HTTP ${res.status}`);
          if (!res.body) throw new Error('MCP SSE: respuesta sin cuerpo');
          await pumpSse(session, res.body, onEndpoint);
        })
        .catch((err) => {
          if (!session.closed) {
            closeSseSession(session);
            reject(err instanceof Error ? err : new Error(String(err)));
          }
        });
    });

    await endpointReady;
    return session;
  })();

  sseSessions.set(key, promise);
  promise.catch(() => {
    if (sseSessions.get(key) === promise) sseSessions.delete(key);
  });
  return promise;
}

async function postSse(
  session: SseSession,
  body: unknown,
  token?: string,
): Promise<void> {
  if (!session.endpoint) throw new Error('MCP SSE: sesión sin endpoint');
  if (session.closed) throw new Error('MCP SSE: sesión cerrada');
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json, text/event-stream',
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(session.endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) throw new Error(`MCP SSE HTTP ${res.status}`);
}

function rpcSse(
  session: SseSession,
  body: Record<string, unknown>,
  token?: string,
): Promise<JsonRpcResponse> {
  if (session.closed) return Promise.reject(new Error('MCP SSE: sesión cerrada'));
  const id = session.nextId++;
  const payload = { ...body, id };
  return new Promise<JsonRpcResponse>((resolve, reject) => {
    const timer = setTimeout(() => {
      session.waiters.delete(id);
      reject(new Error('MCP SSE: timeout esperando respuesta'));
    }, 20_000);
    session.waiters.set(id, { resolve, reject, timer });
    postSse(session, payload, token).catch((err) => {
      clearTimeout(timer);
      session.waiters.delete(id);
      reject(err instanceof Error ? err : new Error(String(err)));
    });
  });
}

async function ensureSseInitialized(session: SseSession, token?: string): Promise<void> {
  if (session.initPromise) return session.initPromise;
  session.initPromise = (async () => {
    const rpc = await rpcSse(
      session,
      {
        jsonrpc: '2.0',
        method: 'initialize',
        params: {
          protocolVersion: '2025-06-18',
          capabilities: {},
          clientInfo: { name: 'personal-dashboard', version: '0.1.0' },
        },
      },
      token,
    );
    if (rpc.error) throw new Error(`MCP: ${rpc.error.message ?? 'initialize falló'}`);
    try {
      await postSse(session, { jsonrpc: '2.0', method: 'notifications/initialized' }, token);
    } catch {
      /* algunos servidores no responden a la notificación; no es bloqueante */
    }
  })();
  try {
    await session.initPromise;
  } catch (err) {
    closeSseSession(session);
    throw err;
  }
}

async function callSse({ url, token, tool, args }: McpCallOptions): Promise<JsonRpcResponse> {
  const call = async (): Promise<JsonRpcResponse> => {
    const session = await openSseSession(url, token);
    await ensureSseInitialized(session, token);
    return rpcSse(
      session,
      { jsonrpc: '2.0', method: 'tools/call', params: { name: tool, arguments: args ?? {} } },
      token,
    );
  };

  try {
    return await call();
  } catch {
    // La sesión SSE puede haber caducado: cerrar y abrir una nueva una vez.
    const key = sseKey(url, token);
    const pending = sseSessions.get(key);
    if (pending) {
      try {
        closeSseSession(await pending);
      } catch {
        /* la promesa ya falló */
      }
    }
    sseSessions.delete(key);
    return call();
  }
}

/* ------------------------------------------------------------------ */
/* Resultado común                                                     */
/* ------------------------------------------------------------------ */

function extractResult<T>(rpc: JsonRpcResponse): T {
  if (rpc.error) throw new Error(`MCP: ${rpc.error.message ?? 'error desconocido'}`);

  const text = rpc.result?.content?.find((c) => c.type === 'text')?.text;
  if (rpc.result?.isError) throw new Error(typeof text === 'string' && text.trim() ? text : 'MCP: la herramienta devolvió un error');
  if (typeof text === 'string') {
    try {
      return JSON.parse(text) as T;
    } catch {
      return text as unknown as T;
    }
  }
  return (rpc.result?.structuredContent ?? rpc.result) as T;
}

/** Llama a una tool MCP y devuelve su contenido. */
export async function mcpToolCall<T = unknown>(options: McpCallOptions): Promise<T> {
  const rpc = options.transport === 'sse' ? await callSse(options) : await callHttp(options);
  return extractResult<T>(rpc);
}
