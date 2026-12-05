import { Activity, CalendarDays, Home, LineChart, ListTodo, PanelsTopLeft } from 'lucide-react';
import type { Page } from '../../types';

/** Accesos compartidos por la barra lateral y la barra inferior compacta. */
export const NAV_ITEMS: Array<{ id: Page; label: string; shortLabel: string; icon: typeof Home }> = [
  { id: 'home', label: 'Inicio', shortLabel: 'Inicio', icon: Home },
  { id: 'calendar', label: 'Calendario', shortLabel: 'Agenda', icon: CalendarDays },
  { id: 'tasks', label: 'Tareas', shortLabel: 'Tareas', icon: ListTodo },
  { id: 'uptime', label: 'Uptime', shortLabel: 'Uptime', icon: Activity },
  { id: 'services', label: 'Servicios', shortLabel: 'Servicios', icon: PanelsTopLeft },
  { id: 'tradingview', label: 'TradingView', shortLabel: 'Trading', icon: LineChart },
];
