import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowLeft, ArrowRight, Play, Plus, Trash2, X } from 'lucide-react';
import { getTasksByColumn } from '../domain/kanban';
import type { KanbanColumn, KanbanState } from '../types';

interface KanbanViewProps {
  kanban: KanbanState;
  isFullscreen: boolean;
  navRevealed: boolean;
  onAddTask: (title: string, note: string) => void;
  onMoveTask: (taskId: string, column: KanbanColumn) => void;
  onDeleteTask: (taskId: string) => void;
  onLockInTask: (taskId: string) => void;
}

const COLUMNS: Array<{ id: KanbanColumn; label: string; prev?: KanbanColumn; next?: KanbanColumn }> = [
  { id: 'todo', label: 'TO DO', next: 'doing' },
  { id: 'doing', label: 'IN PROGRESS', prev: 'todo', next: 'done' },
  { id: 'done', label: 'DONE', prev: 'doing' },
];

export function KanbanView({
  kanban,
  isFullscreen,
  navRevealed,
  onAddTask,
  onMoveTask,
  onDeleteTask,
  onLockInTask,
}: KanbanViewProps) {
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [note, setNote] = useState('');
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOverCol, setDragOverCol] = useState<KanbanColumn | null>(null);
  const titleInputRef = useRef<HTMLInputElement | null>(null);

  const closeAddModal = () => {
    setAddModalOpen(false);
    setTitle('');
    setNote('');
  };

  useEffect(() => {
    if (!addModalOpen) return undefined;
    titleInputRef.current?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setAddModalOpen(false);
        setTitle('');
        setNote('');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [addModalOpen]);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!title.trim()) return;
    onAddTask(title, note);
    setTitle('');
    setNote('');
    setAddModalOpen(false);
  };

  return (
    <>
      <main
        className={`mx-auto flex ${isFullscreen ? 'min-h-screen' : 'min-h-[calc(100vh-61px)]'} w-full max-w-6xl flex-col px-4 py-6 transition-transform duration-150 ease-out motion-reduce:transition-none sm:px-6 sm:py-8 ${navRevealed ? 'translate-y-[104px] sm:translate-y-[61px]' : 'translate-y-0'}`}
      >
        <div className="mb-6 flex flex-col justify-between gap-4 border-b border-[var(--line)] pb-5 sm:flex-row sm:items-end">
          <div>
            <h1 className="font-display-clock text-2xl font-extrabold tracking-[0.06em] text-[var(--ink)]">
              TASK BOARD
            </h1>
            <p className="mt-1 text-xs text-[var(--ink-muted)]">
              Add tasks, drag across columns, or press Lock In to focus.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setAddModalOpen(true)}
            className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-full bg-[var(--invert-bg)] px-4 text-[11px] font-semibold tracking-[0.14em] text-[var(--invert-ink)] transition-opacity hover:opacity-85"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>ADD</span>
          </button>
        </div>

      <div className="grid flex-1 grid-cols-1 gap-4 md:grid-cols-3">
        {COLUMNS.map((col) => {
          const tasks = getTasksByColumn(kanban, col.id);
          const isOver = dragOverCol === col.id;
          return (
            <section
              key={col.id}
              aria-label={col.label}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOverCol(col.id);
              }}
              onDragLeave={() => setDragOverCol((curr) => (curr === col.id ? null : curr))}
              onDrop={(e) => {
                e.preventDefault();
                const droppedId = e.dataTransfer.getData('text/plain') || draggingId;
                if (droppedId) onMoveTask(droppedId, col.id);
                setDraggingId(null);
                setDragOverCol(null);
              }}
              className={[
                'flex flex-col rounded-xl border bg-[var(--surface)] p-3.5 transition-colors',
                col.id === 'doing' ? 'corner-brackets' : '',
                isOver ? 'border-[var(--ink)]' : 'border-[var(--line)]',
              ].join(' ')}
            >
              <div className="mb-3 flex items-baseline justify-between border-b border-[var(--line)] pb-2">
                <h2 className="text-[11px] font-semibold tracking-[0.16em] text-[var(--ink)]">
                  {col.label}
                </h2>
                <span className="font-dot text-lg font-bold leading-none text-[var(--ink)]">
                  {tasks.length}
                </span>
              </div>

              <div className="flex flex-1 flex-col gap-2.5">
                {tasks.length === 0 ? (
                  <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed border-[var(--line)] px-3 py-8 text-center text-[11px] text-[var(--ink-subtle)]">
                    Drop a task here
                  </div>
                ) : (
                  tasks.map((task) => {
                    const isActive = kanban.activeTaskId === task.id;
                    return (
                      <article
                        key={task.id}
                        draggable
                        onDragStart={(e) => {
                          setDraggingId(task.id);
                          e.dataTransfer.setData('text/plain', task.id);
                        }}
                        onDragEnd={() => {
                          setDraggingId(null);
                          setDragOverCol(null);
                        }}
                        className={[
                          'rounded-lg border bg-[var(--surface-elevated)] p-3 transition-colors',
                          isActive ? 'border-[var(--ink)]' : 'border-[var(--line)]',
                        ].join(' ')}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-xs font-medium leading-relaxed text-[var(--ink)]">
                            {task.title}
                          </p>
                          <button
                            type="button"
                            onClick={() => onDeleteTask(task.id)}
                            aria-label={`Delete ${task.title}`}
                            className="shrink-0 p-1 text-[var(--ink-subtle)] hover:text-[var(--ink)]"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>

                        {task.note && (
                          <p className="mt-1 break-words text-[11px] text-[var(--ink-muted)]">
                            {task.note}
                          </p>
                        )}

                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--line)] pt-2.5">
                          <div className="flex items-center gap-1">
                            {col.prev && (
                              <button
                                type="button"
                                onClick={() => onMoveTask(task.id, col.prev!)}
                                aria-label={`Move ${task.title} left`}
                                className="flex h-7 w-7 items-center justify-center rounded border border-[var(--line)] text-[var(--ink)] hover:border-[var(--ink)]"
                              >
                                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            )}
                            {col.next && (
                              <button
                                type="button"
                                onClick={() => onMoveTask(task.id, col.next!)}
                                aria-label={`Move ${task.title} right`}
                                className="flex h-7 w-7 items-center justify-center rounded border border-[var(--line)] text-[var(--ink)] hover:border-[var(--ink)]"
                              >
                                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            )}
                            <span className="font-dot ml-1 text-xs text-[var(--ink-muted)]">
                              {task.pomodoros}P
                            </span>
                          </div>

                          {col.id !== 'done' && (
                            <button
                              type="button"
                              onClick={() => onLockInTask(task.id)}
                              className={[
                                'inline-flex h-7 items-center gap-1 rounded-full px-2.5 text-[10px] font-semibold tracking-[0.1em] transition-colors',
                                isActive
                                  ? 'border border-[var(--ink)] bg-transparent text-[var(--ink)]'
                                  : 'bg-[var(--invert-bg)] text-[var(--invert-ink)] hover:opacity-85',
                              ].join(' ')}
                            >
                              <Play className="h-2.5 w-2.5" fill="currentColor" aria-hidden="true" />
                              <span>{isActive ? 'LOCKED IN' : 'LOCK IN'}</span>
                            </button>
                          )}
                        </div>
                      </article>
                    );
                  })
                )}
              </div>
            </section>
          );
        })}
      </div>
      </main>

      {addModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/45" onClick={closeAddModal} aria-hidden="true" />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Add task"
            className="relative z-10 w-full max-w-md rounded-2xl border border-[var(--line-strong)] bg-[var(--bg)] p-5 shadow-2xl"
          >
            <div className="mb-5 flex items-center justify-between border-b border-[var(--line)] pb-3">
              <h2 className="font-display-clock text-sm font-extrabold tracking-[0.18em] text-[var(--ink)]">
                NEW TASK
              </h2>
              <button
                type="button"
                onClick={closeAddModal}
                aria-label="Close add task modal"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--line)] text-[var(--ink)] hover:border-[var(--ink)]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="new-task-title"
                  className="mb-2 block text-[11px] font-semibold tracking-[0.14em] text-[var(--ink-muted)]"
                >
                  TITLE
                </label>
                <input
                  ref={titleInputRef}
                  id="new-task-title"
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="What are you locking in on?"
                  aria-label="New task title"
                  className="h-10 w-full rounded-lg border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-xs text-[var(--ink)] placeholder:text-[var(--ink-subtle)] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="new-task-note"
                  className="mb-2 block text-[11px] font-semibold tracking-[0.14em] text-[var(--ink-muted)]"
                >
                  NOTE (OPTIONAL)
                </label>
                <textarea
                  id="new-task-note"
                  rows={3}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Context, steps, or reference link..."
                  aria-label="Optional task note"
                  className="w-full resize-none rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-xs text-[var(--ink)] placeholder:text-[var(--ink-subtle)] focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-[var(--line)] pt-4">
                <button
                  type="button"
                  onClick={closeAddModal}
                  className="rounded-full border border-[var(--line)] px-4 py-2 text-[11px] font-semibold tracking-[0.12em] text-[var(--ink-muted)] hover:border-[var(--ink)] hover:text-[var(--ink)]"
                >
                  CANCEL
                </button>
                <button
                  type="submit"
                  disabled={!title.trim()}
                  className="rounded-full bg-[var(--invert-bg)] px-5 py-2 text-[11px] font-semibold tracking-[0.14em] text-[var(--invert-ink)] transition-opacity hover:opacity-85 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  ADD TASK
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
