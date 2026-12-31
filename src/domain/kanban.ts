import type { KanbanColumn, KanbanState, KanbanSubtask, KanbanTask } from '../types';

function nextOrderInColumn(state: KanbanState, column: KanbanColumn): number {
  const existing = getTasksByColumn(state, column);
  return existing.length === 0 ? 0 : Math.max(...existing.map((t) => t.order)) + 1;
}

function makeSubtaskId(nowMs: number, index: number): string {
  return `sub-${nowMs}-${index}-${Math.random().toString(36).slice(2, 6)}`;
}

export function createInitialKanbanState(): KanbanState {
  return {
    tasksById: {},
  };
}

export function getTasksByColumn(state: KanbanState, column: KanbanColumn): KanbanTask[] {
  return Object.values(state.tasksById)
    .filter((task) => task.archivedAt === null && task.column === column)
    .sort((a, b) => a.order - b.order || a.createdAt - b.createdAt);
}

export function getArchivedTasks(state: KanbanState): KanbanTask[] {
  return Object.values(state.tasksById)
    .filter((task) => task.archivedAt !== null)
    .sort((a, b) => (b.archivedAt ?? 0) - (a.archivedAt ?? 0) || b.order - a.order || b.createdAt - a.createdAt);
}

export function getSubtaskProgress(task: KanbanTask): { done: number; total: number } {
  const done = task.subtasks.filter((s) => s.done).length;
  return { done, total: task.subtasks.length };
}

export function addTask(
  state: KanbanState,
  input: { title: string; note?: string; column?: KanbanColumn; subtasks?: string[] },
  nowMs: number = Date.now(),
): KanbanState {
  const title = input.title.trim();
  if (!title) return state;

  const column = input.column ?? 'todo';
  const nextOrder = nextOrderInColumn(state, column);
  const id = `task-${nowMs}-${Math.random().toString(36).slice(2, 7)}`;
  const subtasks: KanbanSubtask[] = (input.subtasks ?? [])
    .map((raw) => raw.trim())
    .filter(Boolean)
    .map((subTitle, idx) => ({ id: makeSubtaskId(nowMs, idx), title: subTitle, done: false }));

  const task: KanbanTask = {
    id,
    title,
    note: (input.note ?? '').trim(),
    column,
    subtasks,
    createdAt: nowMs,
    order: nextOrder,
    archivedAt: null,
  };

  return {
    ...state,
    tasksById: {
      ...state.tasksById,
      [id]: task,
    },
  };
}

export function addSubtask(
  state: KanbanState,
  taskId: string,
  rawTitle: string,
  nowMs: number = Date.now(),
): KanbanState {
  const task = state.tasksById[taskId];
  const title = rawTitle.trim();
  if (!task || !title) return state;

  const nextSubtask: KanbanSubtask = {
    id: makeSubtaskId(nowMs, task.subtasks.length),
    title,
    done: false,
  };
  const nextColumn = task.column === 'done' ? 'doing' : task.column;
  const nextOrder = nextColumn === task.column ? task.order : nextOrderInColumn(state, nextColumn);

  return {
    ...state,
    tasksById: {
      ...state.tasksById,
      [taskId]: {
        ...task,
        column: nextColumn,
        order: nextOrder,
        subtasks: [...task.subtasks, nextSubtask],
      },
    },
  };
}

export function toggleSubtask(state: KanbanState, taskId: string, subtaskId: string): KanbanState {
  const task = state.tasksById[taskId];
  if (!task || !task.subtasks.some((s) => s.id === subtaskId)) return state;

  const nextSubtasks = task.subtasks.map((s) =>
    s.id === subtaskId ? { ...s, done: !s.done } : s,
  );
  const doneCount = nextSubtasks.filter((s) => s.done).length;
  const total = nextSubtasks.length;

  let nextColumn = task.column;
  if (total > 0 && doneCount === total) {
    nextColumn = 'done';
  } else if (doneCount > 0 && task.column === 'todo') {
    nextColumn = 'doing';
  } else if (task.column === 'done' && doneCount < total) {
    nextColumn = 'doing';
  }

  const nextOrder = nextColumn === task.column ? task.order : nextOrderInColumn(state, nextColumn);

  return {
    tasksById: {
      ...state.tasksById,
      [taskId]: {
        ...task,
        column: nextColumn,
        order: nextOrder,
        subtasks: nextSubtasks,
      },
    },
  };
}

export function updateTask(
  state: KanbanState,
  taskId: string,
  patch: {
    title: string;
    note?: string;
    subtasks?: Array<{ id?: string; title: string; done?: boolean }>;
  },
  nowMs: number = Date.now(),
): KanbanState {
  const task = state.tasksById[taskId];
  const title = patch.title.trim();
  if (!task || !title) return state;

  let nextSubtasks = task.subtasks;
  if (patch.subtasks !== undefined) {
    const existingById = new Map(task.subtasks.map((s) => [s.id, s]));
    nextSubtasks = patch.subtasks
      .map((entry, idx) => {
        const subTitle = entry.title.trim();
        if (!subTitle) return null;
        const existing = entry.id ? existingById.get(entry.id) : undefined;
        if (existing) {
          return { id: existing.id, title: subTitle, done: existing.done };
        }
        return {
          id: makeSubtaskId(nowMs, idx),
          title: subTitle,
          done: Boolean(entry.done),
        };
      })
      .filter((item): item is KanbanSubtask => item !== null);
  }

  const nextColumn =
    task.column === 'done' && nextSubtasks.some((s) => !s.done) ? 'doing' : task.column;
  const nextOrder = nextColumn === task.column ? task.order : nextOrderInColumn(state, nextColumn);

  return {
    ...state,
    tasksById: {
      ...state.tasksById,
      [taskId]: {
        ...task,
        title,
        note: patch.note !== undefined ? patch.note.trim() : task.note,
        column: nextColumn,
        order: nextOrder,
        subtasks: nextSubtasks,
      },
    },
  };
}

export function updateSubtask(
  state: KanbanState,
  taskId: string,
  subtaskId: string,
  rawTitle: string,
): KanbanState {
  const task = state.tasksById[taskId];
  const title = rawTitle.trim();
  if (!task || !title || !task.subtasks.some((s) => s.id === subtaskId)) return state;

  return {
    ...state,
    tasksById: {
      ...state.tasksById,
      [taskId]: {
        ...task,
        subtasks: task.subtasks.map((s) => (s.id === subtaskId ? { ...s, title } : s)),
      },
    },
  };
}

export function deleteSubtask(state: KanbanState, taskId: string, subtaskId: string): KanbanState {
  const task = state.tasksById[taskId];
  if (!task || !task.subtasks.some((s) => s.id === subtaskId)) return state;

  return {
    ...state,
    tasksById: {
      ...state.tasksById,
      [taskId]: {
        ...task,
        subtasks: task.subtasks.filter((s) => s.id !== subtaskId),
      },
    },
  };
}

export function moveTask(state: KanbanState, taskId: string, column: KanbanColumn): KanbanState {
  const task = state.tasksById[taskId];
  if (!task || task.column === column) return state;

  const nextOrder = nextOrderInColumn(state, column);

  return {
    ...state,
    tasksById: {
      ...state.tasksById,
      [taskId]: { ...task, column, order: nextOrder },
    },
  };
}

export function archiveTask(
  state: KanbanState,
  taskId: string,
  nowMs: number = Date.now(),
): KanbanState {
  const task = state.tasksById[taskId];
  if (!task || task.archivedAt !== null) return state;

  return {
    ...state,
    tasksById: {
      ...state.tasksById,
      [taskId]: { ...task, archivedAt: nowMs },
    },
  };
}

export function archiveDoneTasks(state: KanbanState, nowMs: number = Date.now()): KanbanState {
  const doneIds = Object.values(state.tasksById)
    .filter((task) => task.column === 'done' && task.archivedAt === null)
    .map((task) => task.id);
  if (doneIds.length === 0) return state;

  const nextTasks = { ...state.tasksById };
  for (const id of doneIds) {
    nextTasks[id] = { ...nextTasks[id], archivedAt: nowMs };
  }

  return {
    ...state,
    tasksById: nextTasks,
  };
}

export function restoreTask(state: KanbanState, taskId: string): KanbanState {
  const task = state.tasksById[taskId];
  if (!task || task.archivedAt === null) return state;

  const nextOrder = nextOrderInColumn(state, task.column);
  return {
    ...state,
    tasksById: {
      ...state.tasksById,
      [taskId]: { ...task, archivedAt: null, order: nextOrder },
    },
  };
}

export function clearArchivedTasks(state: KanbanState): KanbanState {
  const archivedIds = Object.values(state.tasksById)
    .filter((task) => task.archivedAt !== null)
    .map((task) => task.id);
  if (archivedIds.length === 0) return state;

  const nextTasks = { ...state.tasksById };
  for (const id of archivedIds) {
    delete nextTasks[id];
  }

  return {
    ...state,
    tasksById: nextTasks,
  };
}

export function deleteTask(state: KanbanState, taskId: string): KanbanState {
  if (!state.tasksById[taskId]) return state;

  const nextTasks = { ...state.tasksById };
  delete nextTasks[taskId];

  return {
    tasksById: nextTasks,
  };
}
