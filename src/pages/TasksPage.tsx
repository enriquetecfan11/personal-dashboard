import { KanbanSquare, Inbox } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { Task, TaskStatus } from '../types';
import { KANBAN_COLUMNS, ColumnHeader, TaskCard } from '../components/tasks/TaskCard';
import { PageHeader } from '../components/ui/EmptyState';
import { useClock } from '../hooks/useClock';
import { cn } from '../lib/cn';

/** Kanban con drag & drop nativo, preparado para sincronizar con AgentDesk. */
export function TasksPage() {
  const now = useClock(60_000);
  // Punto de corte: las tareas llegarán de AgentDesk vía MCP (endpoint HTTP).
  const [tasks, setTasks] = useState<Task[]>([]);
  const [dragging, setDragging] = useState<string | null>(null);
  const [overColumn, setOverColumn] = useState<TaskStatus | null>(null);

  const byColumn = useMemo(() => {
    const map = new Map<TaskStatus, Task[]>();
    for (const col of KANBAN_COLUMNS) map.set(col.id, []);
    for (const t of tasks) map.get(t.status)?.push(t);
    return map;
  }, [tasks]);

  function drop(status: TaskStatus) {
    if (!dragging) return;
    setTasks((prev) => prev.map((t) => (t.id === dragging ? { ...t, status } : t)));
    setDragging(null);
    setOverColumn(null);
  }

  return (
    <div className="flex h-full min-h-0 flex-col gap-4 p-6">
      <PageHeader
        title="Tareas"
        subtitle="Kanban listo para sincronizar con AgentDesk · arrastra las tarjetas"
      />

      <div className="flex min-h-0 flex-1 gap-4">
        {KANBAN_COLUMNS.map((col) => {
          const items = byColumn.get(col.id) ?? [];
          const isOver = overColumn === col.id && dragging != null;

          return (
            <section
              key={col.id}
              onDragOver={(e) => {
                e.preventDefault();
                setOverColumn(col.id);
              }}
              onDragLeave={() => setOverColumn((c) => (c === col.id ? null : c))}
              onDrop={() => drop(col.id)}
              className={cn(
                'flex min-h-0 flex-1 flex-col rounded-2xl border bg-elevated/40 p-3 transition-colors duration-150',
                isOver ? 'border-accent bg-accent/5' : 'border-line',
              )}
            >
              <ColumnHeader title={col.title} count={items.length} accent={col.accent} icon={Inbox} />

              <div className="scroll-slim flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto pr-0.5">
                {items.map((t) => (
                  <TaskCard key={t.id} task={t} now={now} onDragStart={setDragging} />
                ))}
                {items.length === 0 && (
                  <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-line p-4">
                    <KanbanSquare className="h-4 w-4 text-muted" />
                  </div>
                )}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
