import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Archive, ArrowLeft, ArrowRight, Check, Pencil, Plus, Trash2, X } from 'lucide-react';
import { getArchivedTasks, getSubtaskProgress, getTasksByColumn } from '../domain/kanban';
import type { KanbanColumn, KanbanState, KanbanTask } from '../types';
import { ArchiveDrawer } from './ArchiveDrawer';

interface DraftSubtask {
  key: string;
  id?: string;
  title: string;
  done: boolean;
}

interface KanbanViewProps {
  kanban: KanbanState;
  isFullscreen: boolean;
  navRevealed: boolean;
  onAddTask: (title: string, note: string, subtasks: string[]) => void;
  onUpdateTask: (
    taskId: string,
    patch: {
      title: string;
      note: string;
      subtasks: Array<{ id?: string; title: string; done?: boolean }>;
    },
  ) => void;
  onAddSubtask: (taskId: string, title: string) => void;
  onUpdateSubtask: (taskId: string, subtaskId: string, title: string) => void;
  onToggleSubtask: (taskId: string, subtaskId: string) => void;
  onDeleteSubtask: (taskId: string, subtaskId: string) => void;
  onMoveTask: (taskId: string, column: KanbanColumn) => void;
  onDeleteTask: (taskId: string) => void;
  onArchiveTask: (taskId: string) => void;
  onArchiveDoneTasks: () => void;
  onRestoreTask: (taskId: string) => void;
  onClearArchive: () => void;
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
  onUpdateTask,
  onAddSubtask,
  onUpdateSubtask,
  onToggleSubtask,
  onDeleteSubtask,
  onMoveTask,
  onDeleteTask,
  onArchiveTask,
  onArchiveDoneTasks,
  onRestoreTask,
  onClearArchive,
}: KanbanViewProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [note, setNote] = useState('');
  const [draftSubtasks, setDraftSubtasks] = useState<DraftSubtask[]>([]);
  const [draftStep, setDraftStep] = useState('');
  const [addingStepForId, setAddingStepForId] = useState<string | null>(null);
  const [inlineStepText, setInlineStepText] = useState('');
  const [editingSubtask, setEditingSubtask] = useState<{ taskId: string; subtaskId: string } | null>(
    null,
  );
  const [editingSubtaskText, setEditingSubtaskText] = useState('');
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOverCol, setDragOverCol] = useState<KanbanColumn | null>(null);
  const titleInputRef = useRef<HTMLInputElement | null>(null);
  const inlineStepInputRef = useRef<HTMLInputElement | null>(null);
  const editSubtaskInputRef = useRef<HTMLInputElement | null>(null);
  const draftInputRefs = useRef<Map<string, HTMLInputElement>>(new Map());
  const draftKeySeqRef = useRef(0);

  const nextDraftKey = () => {
    draftKeySeqRef.current += 1;
    return `draft-${draftKeySeqRef.current}`;
  };

  const closeModal = () => {
    setModalOpen(false);
    setEditingTaskId(null);
    setTitle('');
    setNote('');
    setDraftSubtasks([]);
    setDraftStep('');
  };

  const openAddModal = () => {
    setEditingTaskId(null);
    setTitle('');
    setNote('');
    setDraftSubtasks([]);
    setDraftStep('');
    setModalOpen(true);
  };

  const openEditModal = (task: KanbanTask) => {
    setEditingTaskId(task.id);
    setTitle(task.title);
    setNote(task.note);
    setDraftSubtasks(
      task.subtasks.map((sub) => ({
        key: nextDraftKey(),
        id: sub.id,
        title: sub.title,
        done: sub.done,
      })),
    );
    setDraftStep('');
    setModalOpen(true);
  };

  const stageDraftStep = () => {
    const trimmed = draftStep.trim();
    if (!trimmed) return;
    setDraftSubtasks((prev) => [...prev, { key: nextDraftKey(), title: trimmed, done: false }]);
    setDraftStep('');
  };

  const submitInlineStep = (taskId: string) => {
    const trimmed = inlineStepText.trim();
    if (!trimmed) return;
    onAddSubtask(taskId, trimmed);
    setInlineStepText('');
  };

  const commitSubtaskEdit = () => {
    if (!editingSubtask) return;
    const trimmed = editingSubtaskText.trim();
    if (trimmed) {
      onUpdateSubtask(editingSubtask.taskId, editingSubtask.subtaskId, trimmed);
    }
    setEditingSubtask(null);
    setEditingSubtaskText('');
  };

  useEffect(() => {
    if (!modalOpen) return undefined;
    titleInputRef.current?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closeModal();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modalOpen]);

  useEffect(() => {
    if (addingStepForId) {
      inlineStepInputRef.current?.focus();
    }
  }, [addingStepForId]);

  useEffect(() => {
    if (editingSubtask) {
      editSubtaskInputRef.current?.focus();
    }
  }, [editingSubtask]);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!title.trim()) return;
    const trailingStep = draftStep.trim();
    const nextDrafts = trailingStep
      ? [...draftSubtasks, { key: nextDraftKey(), title: trailingStep, done: false }]
      : draftSubtasks;

    if (editingTaskId) {
      onUpdateTask(editingTaskId, {
        title,
        note,
        subtasks: nextDrafts.map(({ id, title: subTitle, done }) => ({ id, title: subTitle, done })),
      });
    } else {
      onAddTask(
        title,
        note,
        nextDrafts.map((item) => item.title),
      );
    }
    closeModal();
  };

  const archivedTasks = getArchivedTasks(kanban);

  return (
    <>
      <main
        className={`mx-auto flex ${isFullscreen ? 'min-h-screen' : 'flex-1'} w-full max-w-6xl flex-col px-4 py-6 transition-transform duration-150 ease-out motion-reduce:transition-none sm:px-6 sm:py-8 ${navRevealed ? 'translate-y-[104px] sm:translate-y-[61px]' : 'translate-y-0'}`}
      >
        <div className="mb-6 flex flex-col justify-between gap-4 border-b border-[var(--line)] pb-5 sm:flex-row sm:items-end">
          <div>
            <h1 className="font-display-clock text-2xl font-extrabold tracking-[0.06em] text-[var(--ink)]">
              TASK BOARD
            </h1>
            <p className="mt-1 text-xs text-[var(--ink-muted)]">
              Add tasks, check off steps, or drag across columns.
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setArchiveOpen(true)}
              aria-label={`Open archive (${archivedTasks.length})`}
              className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-full border border-[var(--line-strong)] bg-[var(--surface)] px-3.5 text-[11px] font-semibold tracking-[0.12em] text-[var(--ink)] transition-colors hover:border-[var(--ink)]"
            >
              <Archive className="h-3.5 w-3.5" aria-hidden="true" />
              <span>ARCHIVE</span>
              {archivedTasks.length > 0 && (
                <span className="font-dot text-xs leading-none text-[var(--ink-muted)]">
                  {archivedTasks.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={openAddModal}
              className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-full bg-[var(--invert-bg)] px-4 text-[11px] font-semibold tracking-[0.14em] text-[var(--invert-ink)] transition-opacity hover:opacity-85"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>ADD</span>
            </button>
          </div>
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
              <div className="mb-3 flex items-center justify-between gap-2 border-b border-[var(--line)] pb-2">
                <h2 className="text-[11px] font-semibold tracking-[0.16em] text-[var(--ink)]">
                  {col.label}
                </h2>
                <div className="flex items-center gap-2">
                  {col.id === 'done' && tasks.length > 0 && (
                    <button
                      type="button"
                      onClick={onArchiveDoneTasks}
                      aria-label="Archive all done tasks"
                      className="text-[10px] font-semibold tracking-[0.1em] text-[var(--ink-subtle)] transition-colors hover:text-[var(--ink)]"
                    >
                      ARCHIVE ALL
                    </button>
                  )}
                  <span className="font-dot text-lg font-bold leading-none text-[var(--ink)]">
                    {tasks.length}
                  </span>
                </div>
              </div>

              <div className="flex flex-1 flex-col gap-2.5">
                {tasks.length === 0 ? (
                  <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed border-[var(--line)] px-3 py-8 text-center text-[11px] text-[var(--ink-subtle)]">
                    Drop a task here
                  </div>
                ) : (
                  tasks.map((task) => {
                    const { done, total } = getSubtaskProgress(task);
                    const pct = total > 0 ? Math.round((done / total) * 100) : 0;
                    const isAddingStep = addingStepForId === task.id;
                    const isEditingCardStep = editingSubtask?.taskId === task.id;
                    return (
                      <article
                        key={task.id}
                        draggable={!isAddingStep && !isEditingCardStep}
                        onDragStart={(e) => {
                          setDraggingId(task.id);
                          e.dataTransfer.setData('text/plain', task.id);
                        }}
                        onDragEnd={() => {
                          setDraggingId(null);
                          setDragOverCol(null);
                        }}
                        className="rounded-lg border border-[var(--line)] bg-[var(--surface-elevated)] p-3 transition-colors"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-xs font-medium leading-relaxed text-[var(--ink)]">
                            {task.title}
                          </p>
                          <div className="flex shrink-0 items-center gap-0.5">
                            <button
                              type="button"
                              onClick={() => openEditModal(task)}
                              aria-label={`Edit ${task.title}`}
                              className="p-1 text-[var(--ink-subtle)] hover:text-[var(--ink)]"
                            >
                              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteTask(task.id)}
                              aria-label={`Delete ${task.title}`}
                              className="p-1 text-[var(--ink-subtle)] hover:text-[var(--ink)]"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </div>

                        {task.note && (
                          <p className="mt-1 break-words text-[11px] text-[var(--ink-muted)]">
                            {task.note}
                          </p>
                        )}

                        {total > 0 && (
                          <div className="mt-2.5">
                            <div className="flex items-center gap-2">
                              <div className="h-[2px] flex-1 overflow-hidden rounded-full bg-[var(--line)]">
                                <div
                                  className="h-full bg-[var(--ink)] transition-all duration-150"
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                              <span className="font-dot shrink-0 text-[11px] leading-none text-[var(--ink-muted)]">
                                {done}/{total}
                              </span>
                            </div>

                            <ul className="mt-2 space-y-1.5">
                              {task.subtasks.map((sub) => {
                                const isEditingThisSub =
                                  editingSubtask?.taskId === task.id &&
                                  editingSubtask.subtaskId === sub.id;
                                if (isEditingThisSub) {
                                  return (
                                    <li key={sub.id} className="flex items-center gap-1">
                                      <input
                                        ref={editSubtaskInputRef}
                                        type="text"
                                        value={editingSubtaskText}
                                        onChange={(e) => setEditingSubtaskText(e.target.value)}
                                        onKeyDown={(e) => {
                                          if (e.key === 'Enter') {
                                            e.preventDefault();
                                            commitSubtaskEdit();
                                          } else if (e.key === 'Escape') {
                                            setEditingSubtask(null);
                                            setEditingSubtaskText('');
                                          }
                                        }}
                                        aria-label={`Edit step input for ${sub.title}`}
                                        className="h-7 min-w-0 flex-1 rounded border border-[var(--line-strong)] bg-[var(--surface)] px-2 text-[11px] text-[var(--ink)] focus:outline-none"
                                      />
                                      <button
                                        type="button"
                                        onClick={commitSubtaskEdit}
                                        aria-label="Save step"
                                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded bg-[var(--invert-bg)] text-[var(--invert-ink)] hover:opacity-85"
                                      >
                                        <Check className="h-3 w-3" aria-hidden="true" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setEditingSubtask(null);
                                          setEditingSubtaskText('');
                                        }}
                                        aria-label="Cancel editing step"
                                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded border border-[var(--line)] text-[var(--ink-subtle)] hover:border-[var(--ink)] hover:text-[var(--ink)]"
                                      >
                                        <X className="h-3 w-3" aria-hidden="true" />
                                      </button>
                                    </li>
                                  );
                                }

                                return (
                                  <li
                                    key={sub.id}
                                    className="group -mx-1 flex items-start justify-between gap-1.5 rounded px-1 py-0.5 transition-colors hover:bg-[var(--surface)]"
                                  >
                                    <label className="flex min-w-0 flex-1 cursor-pointer items-start gap-2 text-[11px] leading-snug">
                                      <input
                                        type="checkbox"
                                        checked={sub.done}
                                        onChange={() => onToggleSubtask(task.id, sub.id)}
                                        className="mt-0.5 h-3.5 w-3.5 shrink-0 cursor-pointer accent-[var(--ink)]"
                                      />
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
                                    </label>
                                    <div className="hover-reveal-actions flex shrink-0 items-center gap-0.5 opacity-60 transition-opacity duration-150">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setEditingSubtask({ taskId: task.id, subtaskId: sub.id });
                                          setEditingSubtaskText(sub.title);
                                        }}
                                        aria-label={`Edit step ${sub.title}`}
                                        className="p-0.5 text-[var(--ink-subtle)] hover:text-[var(--ink)]"
                                      >
                                        <Pencil className="h-3 w-3" aria-hidden="true" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => onDeleteSubtask(task.id, sub.id)}
                                        aria-label={`Remove step ${sub.title}`}
                                        className="p-0.5 text-[var(--ink-subtle)] hover:text-[var(--ink)]"
                                      >
                                        <X className="h-3 w-3" aria-hidden="true" />
                                      </button>
                                    </div>
                                  </li>
                                );
                              })}
                            </ul>
                          </div>
                        )}

                        <div className="mt-2">
                          {isAddingStep ? (
                            <div className="flex items-center gap-1.5">
                              <input
                                ref={inlineStepInputRef}
                                type="text"
                                value={inlineStepText}
                                onChange={(e) => setInlineStepText(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    submitInlineStep(task.id);
                                  } else if (e.key === 'Escape') {
                                    setAddingStepForId(null);
                                    setInlineStepText('');
                                  }
                                }}
                                placeholder="New step..."
                                aria-label={`New step for ${task.title}`}
                                className="h-7 min-w-0 flex-1 rounded border border-[var(--line-strong)] bg-[var(--surface)] px-2 text-[11px] text-[var(--ink)] placeholder:text-[var(--ink-subtle)] focus:outline-none"
                              />
                              <button
                                type="button"
                                onClick={() => submitInlineStep(task.id)}
                                disabled={!inlineStepText.trim()}
                                className="h-7 shrink-0 rounded bg-[var(--invert-bg)] px-2 text-[10px] font-semibold tracking-[0.08em] text-[var(--invert-ink)] disabled:opacity-40"
                              >
                                ADD
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setAddingStepForId(null);
                                  setInlineStepText('');
                                }}
                                aria-label="Cancel adding step"
                                className="flex h-7 w-7 shrink-0 items-center justify-center rounded border border-[var(--line)] text-[var(--ink-subtle)] hover:border-[var(--ink)] hover:text-[var(--ink)]"
                              >
                                <X className="h-3 w-3" aria-hidden="true" />
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setAddingStepForId(task.id);
                                setInlineStepText('');
                              }}
                              aria-label={`Add step to ${task.title}`}
                              className="inline-flex items-center gap-1 text-[10px] font-medium tracking-[0.06em] text-[var(--ink-subtle)] transition-colors hover:text-[var(--ink)]"
                            >
                              <Plus className="h-3 w-3" aria-hidden="true" />
                              <span>Add step</span>
                            </button>
                          )}
                        </div>

                        <div className="mt-3 flex items-center justify-between gap-2 border-t border-[var(--line)] pt-2.5">
                          <div>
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
                          </div>

                          <div>
                            {col.next ? (
                              <button
                                type="button"
                                onClick={() => onMoveTask(task.id, col.next!)}
                                aria-label={`Move ${task.title} right`}
                                className="flex h-7 w-7 items-center justify-center rounded border border-[var(--line)] text-[var(--ink)] hover:border-[var(--ink)]"
                              >
                                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            ) : (
                              col.id === 'done' && (
                                <button
                                  type="button"
                                  onClick={() => onArchiveTask(task.id)}
                                  aria-label={`Archive ${task.title}`}
                                  className="inline-flex h-7 items-center gap-1 rounded-full border border-[var(--line)] px-2.5 text-[10px] font-semibold tracking-[0.1em] text-[var(--ink-muted)] transition-colors hover:border-[var(--ink)] hover:text-[var(--ink)]"
                                >
                                  <Archive className="h-3 w-3" aria-hidden="true" />
                                  <span>ARCHIVE</span>
                                </button>
                              )
                            )}
                          </div>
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

      <ArchiveDrawer
        open={archiveOpen}
        tasks={archivedTasks}
        onClose={() => setArchiveOpen(false)}
        onRestoreTask={onRestoreTask}
        onDeleteTask={onDeleteTask}
        onClearAll={onClearArchive}
      />

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/45" onClick={closeModal} aria-hidden="true" />
          <div
            role="dialog"
            aria-modal="true"
            aria-label={editingTaskId ? 'Edit task' : 'Add task'}
            className="relative z-10 max-h-[85vh] w-full max-w-md overflow-y-auto rounded-2xl border border-[var(--line-strong)] bg-[var(--bg)] p-5 shadow-2xl"
          >
            <div className="mb-5 flex items-center justify-between border-b border-[var(--line)] pb-3">
              <h2 className="font-display-clock text-sm font-extrabold tracking-[0.18em] text-[var(--ink)]">
                {editingTaskId ? 'EDIT TASK' : 'NEW TASK'}
              </h2>
              <button
                type="button"
                onClick={closeModal}
                aria-label={editingTaskId ? 'Close edit task modal' : 'Close add task modal'}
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
                  aria-label={editingTaskId ? 'Edit task title' : 'New task title'}
                  className="h-10 w-full rounded-lg border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-xs text-[var(--ink)] placeholder:text-[var(--ink-subtle)] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="new-task-step"
                  className="mb-2 block text-[11px] font-semibold tracking-[0.14em] text-[var(--ink-muted)]"
                >
                  CHECKLIST (OPTIONAL)
                </label>
                {draftSubtasks.length > 0 && (
                  <ul className="mb-2 space-y-1.5">
                    {draftSubtasks.map((item, idx) => (
                      <li
                        key={item.key}
                        className="group flex items-center gap-2 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1.5 text-xs text-[var(--ink)] transition-colors focus-within:border-[var(--ink)]"
                      >
                        <span
                          className={[
                            'flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-[2px] border',
                            item.done
                              ? 'border-[var(--ink)] bg-[var(--ink)] text-[var(--bg)]'
                              : 'border-[var(--line-strong)]',
                          ].join(' ')}
                          aria-hidden="true"
                        >
                          {item.done && <Check className="h-2.5 w-2.5" strokeWidth={3} />}
                        </span>
                        <input
                          ref={(el) => {
                            if (el) draftInputRefs.current.set(item.key, el);
                            else draftInputRefs.current.delete(item.key);
                          }}
                          type="text"
                          value={item.title}
                          onChange={(e) => {
                            const nextVal = e.target.value;
                            setDraftSubtasks((prev) =>
                              prev.map((row) =>
                                row.key === item.key ? { ...row, title: nextVal } : row,
                              ),
                            );
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                            }
                          }}
                          aria-label={`Checklist item ${idx + 1}`}
                          className="min-w-0 flex-1 bg-transparent text-xs text-[var(--ink)] focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => draftInputRefs.current.get(item.key)?.focus()}
                          aria-label={`Edit draft step ${item.title}`}
                          className="hover-reveal-actions shrink-0 p-0.5 text-[var(--ink-subtle)] opacity-60 transition-opacity duration-150 hover:text-[var(--ink)]"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setDraftSubtasks((prev) => prev.filter((row) => row.key !== item.key))
                          }
                          aria-label={`Remove draft step ${item.title}`}
                          className="shrink-0 p-0.5 text-[var(--ink-subtle)] opacity-50 transition-opacity hover:opacity-100 hover:text-[var(--ink)]"
                        >
                          <X className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                <div className="flex gap-2">
                  <input
                    id="new-task-step"
                    type="text"
                    value={draftStep}
                    onChange={(e) => setDraftStep(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        stageDraftStep();
                      }
                    }}
                    placeholder="Add a step... (press Enter)"
                    aria-label="Add checklist step"
                    className="h-9 min-w-0 flex-1 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 text-xs text-[var(--ink)] placeholder:text-[var(--ink-subtle)] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={stageDraftStep}
                    disabled={!draftStep.trim()}
                    aria-label="Add checklist step button"
                    className="inline-flex h-9 shrink-0 items-center gap-1 rounded-lg border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-[10px] font-semibold tracking-[0.12em] text-[var(--ink)] hover:border-[var(--ink)] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Plus className="h-3 w-3" aria-hidden="true" />
                    <span>ADD</span>
                  </button>
                </div>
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
                  aria-label={editingTaskId ? 'Edit task note' : 'Optional task note'}
                  className="w-full resize-none rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-xs text-[var(--ink)] placeholder:text-[var(--ink-subtle)] focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-[var(--line)] pt-4">
                <button
                  type="button"
                  onClick={closeModal}
                  className="rounded-full border border-[var(--line)] px-4 py-2 text-[11px] font-semibold tracking-[0.12em] text-[var(--ink-muted)] hover:border-[var(--ink)] hover:text-[var(--ink)]"
                >
                  CANCEL
                </button>
                <button
                  type="submit"
                  disabled={!title.trim()}
                  className="rounded-full bg-[var(--invert-bg)] px-5 py-2 text-[11px] font-semibold tracking-[0.14em] text-[var(--invert-ink)] transition-opacity hover:opacity-85 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {editingTaskId ? 'SAVE CHANGES' : 'ADD TASK'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
