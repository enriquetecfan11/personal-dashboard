import type { RemotePayload, Task, TaskPriority, TaskStatus } from '../types';
import { env } from '../config/env';
import { mcpToolCall } from './mcpClient';

/**
 * Tareas vía el MCP de AgentDesk (proyecto configurado).
 *
 * Si está configurado `VITE_TASKS_PROJECT_ID` filtra por `projectId`
 * (parámetro que AgentDesk respeta); en su defecto intenta por nombre.
 * Además se filtra en cliente, tolerando servidores que ignoren el filtro.
 *
 * Sin endpoint configurado devuelve una lista vacía (estado vacío en la UI).
 *
 * AgentDesk no envía cabeceras CORS, así que el navegador llama a
 * `/api/agentdesk` (mismo origen) y Vite (dev/preview) lo reenvía a
 * `VITE_AGENTDESK_MCP_URL`. En producción hace falta el mismo proxy_pass en
 * nginx/Caddy. Ver vite.config.ts.
 */
const AGENTDESK_PROXY_PATH = '/api/agentdesk';

function taskArgs(values: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(values).filter(([, value]) => value !== undefined && value !== ''));
}

function callTaskTool(tool: string, args: Record<string, unknown>): Promise<unknown> {
  if (!env.agentdeskMcpUrl) throw new Error('AgentDesk no está configurado');
  return mcpToolCall({
    url: AGENTDESK_PROXY_PATH,
    token: env.agentdeskMcpToken || undefined,
    tool,
    args,
  });
}

export async function fetchTasks(): Promise<RemotePayload<Task[]>> {
  if (!env.agentdeskMcpUrl) return { data: [] };

  const args: Record<string, unknown> = {};
  if (env.tasksProjectId) args.projectId = env.tasksProjectId;
  else if (env.tasksProject) args.project = env.tasksProject;

  const raw = await mcpToolCall({
    url: AGENTDESK_PROXY_PATH,
    token: env.agentdeskMcpToken || undefined,
    tool: env.agentdeskMcpTool,
    args,
  });
  const tasks = normalizeTasks(raw);
  // Un proyecto sin tareas es un dato válido, no un error: la UI pinta «Todo al día».
  return { data: tasks };
}

export async function createTask(title: string): Promise<void> {
  await callTaskTool(
    'create_task',
    taskArgs({
      title,
      projectId: env.tasksProjectId || undefined,
      project: env.tasksProjectId ? undefined : env.tasksProject || undefined,
      priority: 'normal',
    }),
  );
}

export async function updateTask(taskId: string, title: string): Promise<void> {
  await callTaskTool('update_task', taskArgs({ taskId, title }));
}

export async function updateTaskStatus(taskId: string, status: TaskStatus): Promise<void> {
  await callTaskTool('update_task_status', { taskId, status });
}

export async function completeTask(taskId: string): Promise<void> {
  // complete_task exige lease de agente; desde el dashboard se cierra con update_task.
  await callTaskTool('update_task', { taskId, status: 'done' });
}

/* ----- Normalización tolerante de estados y prioridades ----- */

function normalizeStatus(value: unknown): TaskStatus {
  const v = String(value ?? '').toLowerCase();
  if (v.includes('done') || v.includes('complet') || v.includes('cerrad')) return 'done';
  if (v.includes('review') || v.includes('revis')) return 'review';
  if (v.includes('progress') || v.includes('doing') || v.includes('curso')) return 'in_progress';
  return 'todo';
}

function normalizePriority(value: unknown): TaskPriority {
  const v = String(value ?? '').toLowerCase();
  if (v.includes('urgent') || v.includes('crític') || v.includes('critic')) return 'urgent';
  if (v.includes('high') || v.includes('alta')) return 'high';
  if (v.includes('low') || v.includes('baja')) return 'low';
  return 'medium';
}

function normalizeDate(value: unknown): Date | undefined {
  if (typeof value !== 'string' && typeof value !== 'number') return undefined;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? undefined : d;
}

export function normalizeTasks(raw: unknown): Task[] {
  let list: unknown[] = [];
  if (Array.isArray(raw)) {
    list = raw;
  } else if (raw && typeof raw === 'object') {
    const obj = raw as Record<string, unknown>;
    for (const key of ['tasks', 'data', 'items', 'result']) {
      if (Array.isArray(obj[key])) {
        list = obj[key] as unknown[];
        break;
      }
    }
  }

  return list.flatMap((item, i): Task[] => {
    const it = item as Record<string, unknown>;
    const title = it?.title ?? it?.name ?? it?.summary;
    if (!title) return [];
    const task: Task = {
      id: String(it?.id ?? it?.uid ?? `agentdesk-${i}`),
      title: String(title),
      status: normalizeStatus(it?.status),
      priority: normalizePriority(it?.priority),
      dueDate: normalizeDate(it?.dueDate ?? it?.due ?? it?.date),
      source: 'agentdesk',
      projectId: typeof it?.projectId === 'string' ? it.projectId : undefined,
      project: typeof it?.project === 'string' ? it.project : env.tasksProject,
    };
    // Filtro tolerante por proyecto (algunos servidores ignoran el argumento).
    if (env.tasksProjectId && task.projectId !== env.tasksProjectId) return [];
    if (!env.tasksProjectId && env.tasksProject && task.project !== env.tasksProject) return [];
    return [task];
  });
}
