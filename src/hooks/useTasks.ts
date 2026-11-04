import type { Task } from '../types';
import { useRemoteData, type RemoteData } from './useRemoteData';
import { fetchTasks } from '../services/tasks';

/**
 * Tareas (MCP de AgentDesk). Sin caché local de momento: mismas razones que
 * la agenda (campos Date pendientes de normalizar al cachear).
 */
export function useTasks(): RemoteData<Task[]> {
  return useRemoteData<Task[]>({ ttlMs: 10 * 60_000, fetcher: fetchTasks });
}
