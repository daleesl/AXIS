import type { KanbanColumn, KanbanState, KanbanTask } from '../types';

export function createInitialKanbanState(): KanbanState {
  return {
    tasksById: {},
    activeTaskId: null,
  };
}

export function getActiveTask(state: KanbanState): KanbanTask | null {
  if (!state.activeTaskId) return null;
  return state.tasksById[state.activeTaskId] ?? null;
}

export function getTasksByColumn(state: KanbanState, column: KanbanColumn): KanbanTask[] {
  return Object.values(state.tasksById)
    .filter((task) => task.column === column)
    .sort((a, b) => a.order - b.order || a.createdAt - b.createdAt);
}

export function addTask(
  state: KanbanState,
  input: { title: string; note?: string; column?: KanbanColumn },
  nowMs: number = Date.now(),
): KanbanState {
  const title = input.title.trim();
  if (!title) return state;

  const column = input.column ?? 'todo';
  const existing = getTasksByColumn(state, column);
  const nextOrder = existing.length === 0 ? 0 : Math.max(...existing.map((t) => t.order)) + 1;
  const id = `task-${nowMs}-${Math.random().toString(36).slice(2, 7)}`;

  const task: KanbanTask = {
    id,
    title,
    note: (input.note ?? '').trim(),
    column,
    pomodoros: 0,
    createdAt: nowMs,
    order: nextOrder,
  };

  return {
    ...state,
    tasksById: {
      ...state.tasksById,
      [id]: task,
    },
  };
}

export function moveTask(state: KanbanState, taskId: string, column: KanbanColumn): KanbanState {
  const task = state.tasksById[taskId];
  if (!task || task.column === column) return state;

  const target = getTasksByColumn(state, column);
  const nextOrder = target.length === 0 ? 0 : Math.max(...target.map((t) => t.order)) + 1;

  return {
    ...state,
    tasksById: {
      ...state.tasksById,
      [taskId]: { ...task, column, order: nextOrder },
    },
  };
}

export function lockInTask(state: KanbanState, taskId: string): KanbanState {
  const task = state.tasksById[taskId];
  if (!task) return state;

  const moved = task.column === 'doing' ? state : moveTask(state, taskId, 'doing');
  return {
    ...moved,
    activeTaskId: taskId,
  };
}

export function clearActiveTask(state: KanbanState): KanbanState {
  if (state.activeTaskId === null) return state;
  return { ...state, activeTaskId: null };
}

export function incrementActiveTaskPomodoro(state: KanbanState): KanbanState {
  const active = getActiveTask(state);
  if (!active) return state;

  return {
    ...state,
    tasksById: {
      ...state.tasksById,
      [active.id]: { ...active, pomodoros: active.pomodoros + 1 },
    },
  };
}

export function deleteTask(state: KanbanState, taskId: string): KanbanState {
  if (!state.tasksById[taskId]) return state;

  const nextTasks = { ...state.tasksById };
  delete nextTasks[taskId];

  return {
    tasksById: nextTasks,
    activeTaskId: state.activeTaskId === taskId ? null : state.activeTaskId,
  };
}
