import { useEffect, useState } from 'react';
import { Check, CheckCircle2, ChevronDown, RotateCcw, Trash2, X } from 'lucide-react';
import { getSubtaskProgress } from '../domain/kanban';
import type { KanbanTask } from '../types';

interface ArchiveDrawerProps {
  open: boolean;
  tasks: KanbanTask[];
  onClose: () => void;
  onRestoreTask: (taskId: string) => void;
  onDeleteTask: (taskId: string) => void;
  onClearAll: () => void;
}

function formatArchivedDate(timestamp: number | null): string {
  if (timestamp === null) return '';
  const date = new Date(timestamp);
  const sameYear = date.getFullYear() === new Date().getFullYear();
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    ...(sameYear ? {} : { year: 'numeric' }),
  }).format(date);
}

export function ArchiveDrawer({
  open,
  tasks,
  onClose,
  onRestoreTask,
  onDeleteTask,
  onClearAll,
}: ArchiveDrawerProps) {
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    if (!open) return undefined;
    // bubble phase lets ConfirmDialog capture Escape first
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const toggleExpanded = (taskId: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(taskId)) next.delete(taskId);
      else next.add(taskId);
      return next;
    });
  };

  return (
    <div className="fixed inset-0 z-40">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} aria-hidden="true" />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Archived tasks"
        className="absolute inset-y-0 right-0 flex w-full max-w-md flex-col border-l border-[var(--line-strong)] bg-[var(--bg)] shadow-2xl"
      >
        <div className="flex items-center justify-between gap-3 border-b border-[var(--line)] px-5 py-4">
          <div className="flex items-baseline gap-2.5">
            <h2 className="font-display-clock text-sm font-extrabold tracking-[0.18em] text-[var(--ink)]">
              ARCHIVE
            </h2>
            <span className="font-dot text-sm font-bold leading-none text-[var(--ink-muted)]">
              {tasks.length}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {tasks.length > 0 && (
              <button
                type="button"
                onClick={onClearAll}
                aria-label="Clear all archived tasks"
                className="rounded-full border border-[var(--line)] px-3 py-1 text-[10px] font-semibold tracking-[0.12em] text-[var(--ink-muted)] transition-colors hover:border-[var(--ink)] hover:text-[var(--ink)]"
              >
                CLEAR ALL
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close archive drawer"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--line)] text-[var(--ink)] hover:border-[var(--ink)]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          {tasks.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[var(--line-strong)] bg-[var(--surface)] px-4 py-10 text-center text-xs leading-relaxed text-[var(--ink-subtle)]">
              Archived tasks appear here once you sweep finished cards off the DONE column.
            </div>
          ) : (
            <div className="space-y-2.5">
              {tasks.map((task) => {
                const isExpanded = expandedIds.has(task.id);
                const { done, total } = getSubtaskProgress(task);
                const dateLabel = formatArchivedDate(task.archivedAt);
                return (
                  <article
                    key={task.id}
                    className={[
                      'rounded-xl border bg-[var(--surface)] transition-colors',
                      isExpanded ? 'border-[var(--line-strong)]' : 'border-[var(--line)]',
                    ].join(' ')}
                  >
                    <button
                      type="button"
                      aria-expanded={isExpanded}
                      onClick={() => toggleExpanded(task.id)}
                      className="flex w-full items-start gap-2.5 rounded-xl p-3.5 text-left transition-colors hover:bg-[var(--surface-elevated)]"
                    >
                      <CheckCircle2
                        className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--ink-muted)]"
                        aria-hidden="true"
                      />
                      <div className="min-w-0 flex-1">
                        <p
                          className={[
                            'text-xs font-medium leading-snug text-[var(--ink)]',
                            isExpanded ? 'break-words' : 'truncate',
                          ].join(' ')}
                        >
                          {task.title}
                        </p>
                        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-[var(--ink-muted)]">
                          {total > 0 && (
                            <span>
                              <span className="font-dot">{done}/{total}</span> steps
                            </span>
                          )}
                          {dateLabel && <span>{dateLabel}</span>}
                        </div>
                        {!isExpanded && task.note && (
                          <p className="mt-1 truncate text-[11px] text-[var(--ink-subtle)]">
                            {task.note}
                          </p>
                        )}
                      </div>
                      <ChevronDown
                        className={[
                          'mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--ink-subtle)] transition-transform duration-150',
                          isExpanded ? 'rotate-180' : '',
                        ].join(' ')}
                        aria-hidden="true"
                      />
                    </button>

                    {isExpanded && (
                      <div className="border-t border-[var(--line)] px-3.5 pb-3.5 pt-3">
                        {task.note && (
                          <p className="whitespace-pre-wrap break-words text-[11px] leading-relaxed text-[var(--ink-muted)]">
                            {task.note}
                          </p>
                        )}

                        {total > 0 && (
                          <ul className={`${task.note ? 'mt-3' : ''} space-y-1.5`}>
                            {task.subtasks.map((sub) => (
                              <li
                                key={sub.id}
                                className="flex items-start gap-2 text-[11px] leading-snug"
                              >
                                <span
                                  className={[
                                    'mt-0.5 flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-[2px] border',
                                    sub.done
                                      ? 'border-[var(--ink)] bg-[var(--ink)] text-[var(--bg)]'
                                      : 'border-[var(--line-strong)]',
                                  ].join(' ')}
                                  aria-hidden="true"
                                >
                                  {sub.done && <Check className="h-2.5 w-2.5" strokeWidth={3} />}
                                </span>
                                <span
                                  className={[
                                    'break-words',
                                    sub.done
                                      ? 'text-[var(--ink-subtle)] line-through'
                                      : 'text-[var(--ink)]',
                                  ].join(' ')}
                                >
                                  {sub.title}
                                </span>
                              </li>
                            ))}
                          </ul>
                        )}

                        <div className="mt-3 flex items-center justify-end gap-2 border-t border-[var(--line)] pt-2.5">
                          <button
                            type="button"
                            onClick={() => onRestoreTask(task.id)}
                            aria-label={`Restore ${task.title}`}
                            className="inline-flex h-7 items-center gap-1 rounded-full border border-[var(--line-strong)] px-3 text-[10px] font-semibold tracking-[0.1em] text-[var(--ink)] transition-colors hover:border-[var(--ink)] hover:bg-[var(--surface-elevated)]"
                          >
                            <RotateCcw className="h-3 w-3" aria-hidden="true" />
                            <span>RESTORE</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteTask(task.id)}
                            aria-label={`Delete archived task ${task.title}`}
                            className="inline-flex h-7 items-center gap-1 rounded-full border border-[var(--line)] px-3 text-[10px] font-semibold tracking-[0.1em] text-[var(--ink-muted)] transition-colors hover:border-[var(--ink)] hover:text-[var(--ink)]"
                          >
                            <Trash2 className="h-3 w-3" aria-hidden="true" />
                            <span>DELETE</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
