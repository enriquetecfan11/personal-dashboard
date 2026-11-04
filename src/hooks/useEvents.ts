import { useCallback } from 'react';
import type { CalendarEvent } from '../types';
import { useRemoteData, type RemoteData } from './useRemoteData';
import { fetchEvents } from '../services/events';

/**
 * Agenda de Home: Maestro por el MCP de n8n + F1/MotoGP por Google Calendar
 * API. Sin caché local: los eventos llevan campos `Date` que la caché JSON no
 * conserva.
 */
export function useEvents(): RemoteData<CalendarEvent[]> {
  const fetcher = useCallback(() => fetchEvents(), []);
  return useRemoteData<CalendarEvent[]>({ ttlMs: 5 * 60_000, fetcher });
}
