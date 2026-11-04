import { CalendarClock, Check, CloudOff, ListChecks } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { LucideIcon } from 'lucide-react';
import type { Task, TaskPriority, TaskStatus } from '../../types';
import { fmtDue } from '../../lib/format';
import { cn } from '../../lib/cn';
import { Card } from '../ui/Card';
import { useClock } from '../../hooks/useClock';
import { useTasks } from '../../hooks/useTasks';
import { Badge } from '../ui/Badge';
import { DataMeta } from '../ui/DataMeta';

const PRIORITY_ORDER: Record<TaskPriority, number> = {
  urgent: 0,
  high: 1,
  medium: 2,
  low: 3,
};

const PRIORITY_BADGE: Record<TaskPriority, 'red' | 'amber' | 'blue' | 'neutral'> = {
  urgent: 'red',
  high: 'amber',
  medium: 'blue',
  low: 'neutral',
};

const PRIORITY_LABEL: Record<TaskPriority, string> = {
  urgent: 'Urgente',
  high: 'Alta',
  medium: 'Media',
  low: 'Baja',
};

const STATUS_META: Record<Exclude<TaskStatus, 'done'>, { label: string; dot: string }> = {
  todo: { label: 'Pendiente', dot: 'bg-slate-400' },
  in_progress: { label: 'En curso', dot: 'bg-blue-400' },
  review: { label: 'Revisión', dot: 'bg-purple-400' },
};

const ROW_H = 54;
const ROW_GAP = 6;

/** Tareas pendientes de AgentDesk para la Home: tantas como caben en la tarjeta. */
export function TasksPending() {
  const now = useClock(60_000);
  const { data: tasks, loading, error, updatedAt, refresh } = useTasks();
  const [doneExtra, setDoneExtra] = useState<Set<string>>(new Set());
  const listRef = useRef<HTMLUListElement>(null);
  const [capacity, setCapacity] = useState(5);

  const pending = useMemo(
    () =>
      (tasks ?? [])
        .filter((t) => t.status !== 'done' && !doneExtra.has(t.id))
        .sort(
          (a, b) =>
            PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority] ||
            (a.dueDate?.getTime() ?? Infinity) - (b.dueDate?.getTime() ?? Infinity),
        ),
    [tasks, doneExtra],
  );
  const totalPending = pending.length;

  useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      const h = entry.contentRect.height;
      setCapacity(Math.max(1, Math.floor((h + ROW_GAP) / (ROW_H + ROW_GAP))));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [totalPending > 0]);

  // La lista se mide ya con el pie maquetado, así que la capacidad es estable.
  const fits = totalPending <= capacity;
  const visible = pending.slice(0, capacity);

  // Fase 1: el check solo oculta la tarea en la sesión (la escritura en
  // AgentDesk llegará con la fase de Tareas).
  function toggle(id: string) {
    setDoneExtra((prev) => new Set(prev).add(id));
  }

  return (
    <Card className="dashboard-widget dashboard-tasks flex h-full min-h-0 flex-col p-6">
      <div className="flex shrink-0 items-center justify-between">
        <h2 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-[0.18em] text-muted">
          <ListChecks className="h-4 w-4" />
          Tareas
        </h2>
        <div className="flex items-center gap-2">
          <DataMeta updatedAt={updatedAt} loading={loading} error={error} onRefresh={refresh} />
          <span className="rounded-full border border-line bg-elevated px-2.5 py-0.5 text-xs font-semibold tabular-nums text-muted">
            {totalPending}
          </span>
        </div>
      </div>

      {loading && !tasks ? (
        <TasksSkeleton />
      ) : !tasks?.length && error ? (
        <CompactEmpty icon={CloudOff} title="Tareas no disponibles" subtitle="No se pudo conectar con AgentDesk" />
      ) : totalPending === 0 ? (
        <CompactEmpty icon={Check} title="Todo al día" subtitle="Sin tareas pendientes en AgentDesk" />
      ) : (
        <>
          <ul ref={listRef} className="mt-3 flex min-h-0 flex-1 flex-col gap-1.5 overflow-hidden">
            {visible.map((task) => (
              <TaskRow key={task.id} task={task} now={now} onToggle={toggle} />
            ))}
          </ul>
          {!fits && (
            <p className="shrink-0 border-t border-line pt-2.5 text-[11px] tabular-nums text-muted">
              Mostrando {visible.length} de {totalPending} pendientes
            </p>
          )}
        </>
      )}
    </Card>
  );
}

function CompactEmpty({ icon: Icon, title, subtitle }: { icon: LucideIcon; title: string; subtitle: string }) {
  return (
    <div className="flex flex-1 items-center justify-center">
      <div className="flex items-center gap-3 rounded-xl border border-line/60 bg-elevated/40 px-4 py-3">
        <Icon className="h-4 w-4 shrink-0 text-muted" />
        <div className="min-w-0">
          <p className="text-[13px] font-medium text-content">{title}</p>
          <p className="truncate text-[11px] text-muted">{subtitle}</p>
        </div>
      </div>
    </div>
  );
}

/** Esqueleto mientras llega la primera carga de tareas. */
function TasksSkeleton() {
  return (
    <ul className="mt-3 flex flex-1 flex-col gap-1.5 overflow-hidden">
      {Array.from({ length: 5 }).map((_, i) => (
        <li key={i} className="flex h-[54px] shrink-0 animate-pulse flex-col justify-center gap-2 px-2">
          <div className="h-3.5 w-3/4 rounded bg-elevated" />
          <div className="h-2.5 w-1/3 rounded bg-elevated" />
        </li>
      ))}
    </ul>
  );
}

function TaskRow({ task, now, onToggle }: { task: Task; now: Date; onToggle: (id: string) => void }) {
  const status = STATUS_META[task.status as Exclude<TaskStatus, 'done'>] ?? STATUS_META.todo;
  const dueSoon = task.dueDate && task.dueDate.getTime() < now.getTime() + 86_400_000;

  return (
    <li className="flex h-[54px] shrink-0 items-center gap-3 rounded-lg px-2 hover:bg-elevated/60">
      <button
        type="button"
        onClick={() => onToggle(task.id)}
        aria-label={`Marcar "${task.title}" como hecha`}
        className="flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full border border-line transition-colors hover:border-accent hover:bg-accent/10"
      />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[14px] font-medium leading-snug text-content" title={task.title}>
          {task.title}
        </p>
        <div className="mt-1 flex items-center gap-2 overflow-hidden text-[11px] leading-none text-muted">
          <span className="flex shrink-0 items-center gap-1.5">
            <span className={cn('h-1.5 w-1.5 rounded-full', status.dot)} />
            {status.label}
          </span>
          {task.dueDate && (
            <span
              className={cn(
                'flex shrink-0 items-center gap-1 tabular-nums',
                dueSoon && 'font-semibold text-red-400',
              )}
            >
              <CalendarClock className="h-3 w-3" />
              {fmtDue(task.dueDate, now)}
            </span>
          )}
          {task.project && <span className="truncate">· {task.project}</span>}
        </div>
      </div>
      <Badge variant={PRIORITY_BADGE[task.priority]} className="shrink-0">
        {PRIORITY_LABEL[task.priority]}
      </Badge>
    </li>
  );
}
