import { describe, expect, it } from 'vitest';
import {
  addTask,
  createInitialKanbanState,
  deleteTask,
  getActiveTask,
  getTasksByColumn,
  incrementActiveTaskPomodoro,
  lockInTask,
  moveTask,
} from '../domain/kanban';

describe('kanban domain', () => {
  it('adds tasks to todo and orders them within each column', () => {
    let state = createInitialKanbanState();
    state = addTask(state, { title: 'Write spec', note: 'https://example.com' }, 100);
    state = addTask(state, { title: 'Build map', note: '' }, 200);

    const todo = getTasksByColumn(state, 'todo');
    expect(todo).toHaveLength(2);
    expect(todo[0].title).toBe('Write spec');
    expect(todo[1].title).toBe('Build map');
  });

  it('ignores blank task titles', () => {
    const state = createInitialKanbanState();
    expect(addTask(state, { title: '   ', note: '' }, 100)).toBe(state);
  });

  it('locks in a task by moving it to doing and binding activeTaskId', () => {
    let state = addTask(createInitialKanbanState(), { title: 'Ship timer', note: '' }, 100);
    const taskId = Object.keys(state.tasksById)[0];

    state = lockInTask(state, taskId);
    expect(state.activeTaskId).toBe(taskId);
    expect(getActiveTask(state)?.title).toBe('Ship timer');
    expect(state.tasksById[taskId].column).toBe('doing');
  });

  it('increments pomodoro count on the active task and moves across columns', () => {
    let state = addTask(createInitialKanbanState(), { title: 'Audio engine', note: '' }, 100);
    const taskId = Object.keys(state.tasksById)[0];

    state = lockInTask(state, taskId);
    state = incrementActiveTaskPomodoro(state);
    state = incrementActiveTaskPomodoro(state);
    expect(state.tasksById[taskId].pomodoros).toBe(2);

    state = moveTask(state, taskId, 'done');
    expect(state.tasksById[taskId].column).toBe('done');
  });

  it('clears activeTaskId cleanly when the active task is deleted', () => {
    let state = addTask(createInitialKanbanState(), { title: 'Temp task', note: '' }, 100);
    const taskId = Object.keys(state.tasksById)[0];
    state = lockInTask(state, taskId);

    const next = deleteTask(state, taskId);
    expect(next.tasksById[taskId]).toBeUndefined();
    expect(next.activeTaskId).toBeNull();
    expect(getActiveTask(next)).toBeNull();
  });
});
