import { Bot, Calendar, CircleDot } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { Task, TaskPriority, TaskStatus } from '../../types';
import { fmtDue } from '../../lib/format';
import { cn } from '../../lib/cn';

export const KANBAN_COLUMNS: Array<{ id: TaskStatus; title: string; accent: string }> = [
  { id: 'todo', title: 'Pendiente', accent: '#64748b' },
  { id: 'in_progress', title: 'En progreso', accent: '#3b82f6' },
  { id: 'review', title: 'Revisión', accent: '#a855f7' },
  { id: 'done', title: 'Hecha', accent: '#22c55e' },
];

const PRIORITY_STYLES: Record<TaskPriority, { label: string; dot: string; border: string; badge: string }> = {
  urgent: { label: 'Urgente', dot: 'text-red-400', border: 'border-red-400', badge: 'bg-red-500/10 text-red-500 dark:text-red-400' },
  high: { label: 'Alta', dot: 'text-amber-400', border: 'border-amber-400', badge: 'bg-amber-500/10 text-amber-600 dark:text-amber-400' },
  medium: { label: 'Media', dot: 'text-blue-400', border: 'border-blue-400', badge: 'bg-blue-500/10 text-blue-600 dark:text-blue-400' },
  low: { label: 'Baja', dot: 'text-slate-400', border: 'border-slate-300 dark:border-slate-500', badge: 'bg-slate-500/10 text-slate-600 dark:text-slate-300' },
};

interface TaskCardProps {
  task: Task;
  now: Date;
  onDragStart: (id: string) => void;
}

export function TaskCard({ task, now, onDragStart }: TaskCardProps) {
  const p = PRIORITY_STYLES[task.priority];
  const overdue = task.dueDate != null && task.dueDate.getTime() < now.getTime() && task.status !== 'done';

  return (
    <div
      draggable
      onDragStart={() => onDragStart(task.id)}
      className={cn(
        'group cursor-grab rounded-xl border border-line border-l-4 bg-card p-3.5 transition-colors duration-150 hover:bg-elevated active:cursor-grabbing',
        p.border,
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <p
          className={cn(
            'text-sm font-medium leading-snug',
            task.status === 'done' ? 'text-muted line-through' : 'text-content',
          )}
        >
          {task.title}
        </p>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        <span
          className={cn(
            'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide',
            p.badge,
          )}
        >
          <CircleDot className="h-2.5 w-2.5" />
          {p.label}
        </span>

        {task.project && (
          <span className="inline-flex items-center rounded-full border border-line px-2 py-0.5 text-[10px] font-medium text-muted">
            {task.project}
          </span>
        )}

        {task.dueDate && (
          <span
            className={cn(
              'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold tabular-nums',
              overdue ? 'bg-red-500/10 text-red-500 dark:text-red-400' : 'bg-elevated text-muted',
            )}
          >
            <Calendar className="h-2.5 w-2.5" />
            {fmtDue(task.dueDate, now)}
          </span>
        )}

        {task.source === 'agentdesk' && (
          <span className="inline-flex items-center gap-1 rounded-full bg-purple-500/10 px-2 py-0.5 text-[10px] font-semibold text-purple-500 dark:text-purple-400">
            <Bot className="h-2.5 w-2.5" />
            AgentDesk
          </span>
        )}
      </div>
    </div>
  );
}

/** Cabecera de columna del Kanban. */
export function ColumnHeader({ title, count, accent, icon: Icon }: { title: string; count: number; accent: string; icon: LucideIcon }) {
  return (
    <div className="flex items-center justify-between px-1 pb-2">
      <div className="flex items-center gap-2">
        <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: accent }} />
        <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">{title}</h2>
      </div>
      <span className="flex items-center gap-1 rounded-full border border-line bg-elevated px-2 py-0.5 text-[10px] font-semibold tabular-nums text-muted">
        <Icon className="h-2.5 w-2.5" />
        {count}
      </span>
    </div>
  );
}
