import { Calendar, Check, CloudOff, ListTodo, Plus, RefreshCw } from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import type { Task, TaskPriority } from '../types';
import { PageHeader } from '../components/ui/EmptyState';
import { useClock } from '../hooks/useClock';
import { useTasks } from '../hooks/useTasks';
import { fmtDue, isSameDay } from '../lib/format';
import { cn } from '../lib/cn';

const LOCAL_TASKS_KEY = 'pd.tasks.local';
const LOCAL_DONE_KEY = 'pd.tasks.done';

const PRIORITY_META: Record<TaskPriority, { label: string; dot: string }> = {
  urgent: { label: 'Urgente', dot: 'bg-red-400' },
  high: { label: 'Alta', dot: 'bg-amber-400' },
  medium: { label: 'Media', dot: 'bg-blue-400' },
  low: { label: 'Baja', dot: 'bg-slate-400' },
};

const PRIORITY_ORDER: Record<TaskPriority, number> = {
  urgent: 0,
  high: 1,
  medium: 2,
  low: 3,
};

function readLocalTasks(): Task[] {
  try {
    const raw = localStorage.getItem(LOCAL_TASKS_KEY);
    if (!raw) return [];
    return (JSON.parse(raw) as Array<Omit<Task, 'dueDate'> & { dueDate?: string }>).map((task) => ({
      ...task,
      dueDate: task.dueDate ? new Date(task.dueDate) : undefined,
    }));
  } catch {
    return [];
  }
}

function readDoneIds(): Set<string> {
  try {
    const raw = localStorage.getItem(LOCAL_DONE_KEY);
    return new Set(raw ? (JSON.parse(raw) as string[]) : []);
  } catch {
    return new Set();
  }
}

/** Lista rápida de tareas: añadir, completar y consultar de un vistazo. */
export function TasksPage() {
  const now = useClock(60_000);
  const { data: remoteTasks, loading, error, updatedAt, refresh } = useTasks();
  const [localTasks, setLocalTasks] = useState<Task[]>(readLocalTasks);
  const [doneIds, setDoneIds] = useState<Set<string>>(readDoneIds);
  const [title, setTitle] = useState('');

  useEffect(() => {
    localStorage.setItem(LOCAL_TASKS_KEY, JSON.stringify(localTasks));
  }, [localTasks]);

  useEffect(() => {
    localStorage.setItem(LOCAL_DONE_KEY, JSON.stringify([...doneIds]));
  }, [doneIds]);

  const tasks = useMemo(() => {
    const remote = (remoteTasks ?? []).map((task) =>
      doneIds.has(task.id) ? { ...task, status: 'done' as const } : task,
    );
    return [...remote, ...localTasks];
  }, [remoteTasks, localTasks, doneIds]);

  const pending = useMemo(
    () =>
      tasks
        .filter((task) => task.status !== 'done')
        .sort(
          (a, b) =>
            PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority] ||
            (a.dueDate?.getTime() ?? Infinity) - (b.dueDate?.getTime() ?? Infinity),
        ),
    [tasks],
  );
  const completed = useMemo(() => tasks.filter((task) => task.status === 'done'), [tasks]);
  const today = pending.filter((task) => task.dueDate && isSameDay(task.dueDate, now));
  const upcoming = pending.filter((task) => !task.dueDate || !isSameDay(task.dueDate, now));

  function addTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) return;

    setLocalTasks((current) => [
      {
        id: `local-${Date.now()}`,
        title: cleanTitle,
        status: 'todo',
        priority: 'medium',
        source: 'local',
      },
      ...current,
    ]);
    setTitle('');
  }

  function completeTask(task: Task) {
    if (task.source === 'local') {
      setLocalTasks((current) =>
        current.map((item) => (item.id === task.id ? { ...item, status: 'done' } : item)),
      );
      return;
    }
    setDoneIds((current) => new Set(current).add(task.id));
  }

  return (
    <div className="flex h-full min-h-0 flex-col gap-5 p-6">
      <PageHeader
        title="Tareas"
        subtitle={`${pending.length} pendiente${pending.length === 1 ? '' : 's'}`}
        actions={
          <button
            type="button"
            onClick={refresh}
            disabled={loading}
            aria-label="Actualizar tareas"
            className="rounded-lg border border-line bg-card p-2 text-muted transition-colors hover:bg-elevated hover:text-content disabled:opacity-50"
          >
            <RefreshCw className={cn('h-4 w-4', loading && 'animate-spin')} />
          </button>
        }
      />

      <form onSubmit={addTask} className="flex shrink-0 gap-2">
        <div className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-line bg-card px-3 focus-within:border-accent">
          <Plus className="h-4 w-4 shrink-0 text-muted" />
          <input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="¿Qué tienes que hacer?"
            aria-label="Nueva tarea"
            className="min-w-0 flex-1 bg-transparent py-3 text-sm text-content outline-none placeholder:text-muted"
          />
        </div>
        <button
          type="submit"
          className="rounded-xl bg-accent px-4 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
          disabled={!title.trim()}
        >
          Añadir
        </button>
      </form>

      <div className="scroll-slim min-h-0 flex-1 overflow-y-auto pr-1">
        {loading && !remoteTasks && <Message icon={RefreshCw} title="Cargando tareas…" />}
        {!loading && error && !tasks.length && (
          <Message icon={CloudOff} title="No se pudieron cargar las tareas" subtitle="Prueba a actualizar de nuevo" />
        )}
        {!loading && !error && !tasks.length && (
          <Message icon={Check} title="Todo al día" subtitle="Añade una tarea para empezar" />
        )}

        {today.length > 0 && (
          <TaskSection title="Hoy" tasks={today} now={now} onComplete={completeTask} />
        )}
        {upcoming.length > 0 && (
          <TaskSection title="Próximamente" tasks={upcoming} now={now} onComplete={completeTask} />
        )}
        {completed.length > 0 && (
          <TaskSection title="Completadas" tasks={completed} now={now} onComplete={completeTask} completed />
        )}
      </div>

      {updatedAt && (
        <p className="shrink-0 text-right text-[11px] text-muted">
          Actualizado {updatedAt.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}
        </p>
      )}
    </div>
  );
}

function TaskSection({
  title,
  tasks,
  now,
  onComplete,
  completed = false,
}: {
  title: string;
  tasks: Task[];
  now: Date;
  onComplete: (task: Task) => void;
  completed?: boolean;
}) {
  return (
    <section className="mb-5">
      <h2 className="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-muted">{title}</h2>
      <div className="overflow-hidden rounded-xl border border-line bg-card">
        {tasks.map((task) => (
          <TaskRow key={task.id} task={task} now={now} completed={completed} onComplete={onComplete} />
        ))}
      </div>
    </section>
  );
}

function TaskRow({
  task,
  now,
  completed,
  onComplete,
}: {
  task: Task;
  now: Date;
  completed: boolean;
  onComplete: (task: Task) => void;
}) {
  const priority = PRIORITY_META[task.priority];
  const overdue = task.dueDate && task.dueDate.getTime() < now.getTime() && !completed;

  return (
    <div className="flex items-center gap-3 border-b border-line/70 px-3 py-3 last:border-b-0">
      {completed ? (
        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-green-500 bg-green-500 text-white">
          <Check className="h-3 w-3" />
        </span>
      ) : (
        <button
          type="button"
          onClick={() => onComplete(task)}
          aria-label={`Marcar ${task.title} como hecha`}
          className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-line transition-colors hover:border-accent hover:bg-accent/10"
        />
      )}
      <div className="min-w-0 flex-1">
        <p className={cn('truncate text-sm font-medium', completed ? 'text-muted line-through' : 'text-content')}>
          {task.title}
        </p>
        {(task.dueDate || task.project) && (
          <div className={cn('mt-1 flex items-center gap-2 text-[11px]', overdue ? 'text-red-400' : 'text-muted')}>
            {task.dueDate && (
              <span className="flex items-center gap-1">
                <Calendar className="h-3 w-3" />
                {overdue ? 'Vencida' : fmtDue(task.dueDate, now)}
              </span>
            )}
            {task.project && <span className="truncate">· {task.project}</span>}
          </div>
        )}
      </div>
      {!completed && (
        <span className="flex shrink-0 items-center gap-1.5 text-[10px] font-semibold text-muted">
          <span className={cn('h-2 w-2 rounded-full', priority.dot)} />
          <span className="hidden sm:inline">{priority.label}</span>
        </span>
      )}
    </div>
  );
}

function Message({ icon: Icon, title, subtitle }: { icon: typeof ListTodo; title: string; subtitle?: string }) {
  return (
    <div className="flex h-full min-h-40 flex-col items-center justify-center gap-2 text-center">
      <Icon className="h-5 w-5 text-muted" />
      <p className="text-sm font-medium text-content">{title}</p>
      {subtitle && <p className="text-xs text-muted">{subtitle}</p>}
    </div>
  );
}
