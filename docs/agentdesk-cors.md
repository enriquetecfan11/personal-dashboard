# Habilitar CORS en el MCP de AgentDesk (`/api/mcp`)

El navegador bloquea las peticiones del dashboard: el preflight `OPTIONS` de
`/api/mcp` responde `204` pero **sin cabeceras `Access-Control-Allow-Origin`**
(verificado con curl, independiente del navegador y de la extensión Moesif).
La extensión «Enable CORS» de Moesif solo sirve para desarrollar en local:
el kiosco en producción necesita CORS real emitido por el servidor.

## Qué debe devolver el servidor

En el preflight **y en cada respuesta POST** del route `/api/mcp`:

```
Access-Control-Allow-Origin: <origen del dashboard o *>
Access-Control-Allow-Methods: OPTIONS, GET, POST
Access-Control-Allow-Headers: Content-Type, Authorization, Accept, Mcp-Session-Id
Access-Control-Max-Age: 300
```

Como el dashboard usa `Authorization` por header (no cookies), `*` es válido.

## Parche en Next.js (App Router)

En `app/api/mcp/route.ts` (o en el `middleware.ts` que le aplique):

```ts
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'OPTIONS, GET, POST',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, Accept, Mcp-Session-Id',
  'Access-Control-Max-Age': '300',
};

export async function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS });
}

// En cada handler (GET/POST) añade las cabeceras a la respuesta:
// return new NextResponse(stream, { headers: { ...CORS, 'Content-Type': 'text/event-stream' } })
```

## Cómo verificarlo (sin navegador)

```bash
curl -i -X OPTIONS https://<host>/api/mcp \
  -H 'Origin: http://localhost:5173' \
  -H 'Access-Control-Request-Method: POST' \
  -H 'Access-Control-Request-Headers: content-type,authorization,accept,mcp-session-id'
# Debe incluir access-control-allow-origin en la respuesta
```
