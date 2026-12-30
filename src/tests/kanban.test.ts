import { describe, expect, it } from 'vitest';
import {
  addSubtask,
  addTask,
  createInitialKanbanState,
  deleteSubtask,
  deleteTask,
  getActiveTask,
  getSubtaskProgress,
  getTasksByColumn,
  incrementActiveTaskPomodoro,
  lockInTask,
  moveTask,
  toggleSubtask,
  updateSubtask,
  updateTask,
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

  it('creates tasks with empty subtasks by default or trimmed non-empty subtasks when given', () => {
    let state = addTask(createInitialKanbanState(), { title: 'Flat task' }, 100);
    const flatId = Object.keys(state.tasksById)[0];
    expect(state.tasksById[flatId].subtasks).toEqual([]);

    state = addTask(
      state,
      { title: 'Tingi', subtasks: ['  Receipt scanner  ', '   ', 'Debt tab'] },
      200,
    );
    const tingi = getTasksByColumn(state, 'todo').find((t) => t.title === 'Tingi')!;
    expect(tingi.subtasks.map((s) => ({ title: s.title, done: s.done }))).toEqual([
      { title: 'Receipt scanner', done: false },
      { title: 'Debt tab', done: false },
    ]);
    expect(getSubtaskProgress(tingi)).toEqual({ done: 0, total: 2 });
  });

  it('adds inline subtasks, ignores blank ones, and reopens done cards to doing', () => {
    let state = addTask(createInitialKanbanState(), { title: 'Tingi', subtasks: ['Step 1'] }, 100);
    const taskId = Object.keys(state.tasksById)[0];

    expect(addSubtask(state, taskId, '   ', 200)).toBe(state);
    state = addSubtask(state, taskId, '  Step 2  ', 200);
    expect(state.tasksById[taskId].subtasks.map((s) => s.title)).toEqual(['Step 1', 'Step 2']);

    state = moveTask(state, taskId, 'done');
    state = addSubtask(state, taskId, 'Step 3', 300);
    expect(state.tasksById[taskId].column).toBe('doing');
    expect(getSubtaskProgress(state.tasksById[taskId])).toEqual({ done: 0, total: 3 });
  });

  it('auto-moves cards on subtask toggle and clears activeTaskId when completed', () => {
    let state = addTask(
      createInitialKanbanState(),
      { title: 'Tingi', subtasks: ['Receipt scanner', 'Debt tab'] },
      100,
    );
    const taskId = Object.keys(state.tasksById)[0];
    const [sub1, sub2] = state.tasksById[taskId].subtasks;

    state = toggleSubtask(state, taskId, sub1.id);
    expect(state.tasksById[taskId].column).toBe('doing');
    expect(getSubtaskProgress(state.tasksById[taskId])).toEqual({ done: 1, total: 2 });

    // unchecking the only checked item while doing keeps it in doing
    state = toggleSubtask(state, taskId, sub1.id);
    expect(state.tasksById[taskId].column).toBe('doing');
    expect(getSubtaskProgress(state.tasksById[taskId])).toEqual({ done: 0, total: 2 });

    state = lockInTask(state, taskId);
    state = toggleSubtask(state, taskId, sub1.id);
    state = toggleSubtask(state, taskId, sub2.id);
    expect(state.tasksById[taskId].column).toBe('done');
    expect(state.activeTaskId).toBeNull();
    expect(getSubtaskProgress(state.tasksById[taskId])).toEqual({ done: 2, total: 2 });

    state = toggleSubtask(state, taskId, sub1.id);
    expect(state.tasksById[taskId].column).toBe('doing');
    expect(getSubtaskProgress(state.tasksById[taskId])).toEqual({ done: 1, total: 2 });
  });

  it('deletes subtasks without force-moving cards to done', () => {
    let state = addTask(
      createInitialKanbanState(),
      { title: 'Tingi', subtasks: ['Done step', 'Open step'] },
      100,
    );
    const taskId = Object.keys(state.tasksById)[0];
    const [sub1, sub2] = state.tasksById[taskId].subtasks;

    state = toggleSubtask(state, taskId, sub1.id);
    expect(state.tasksById[taskId].column).toBe('doing');

    state = deleteSubtask(state, taskId, sub2.id);
    expect(state.tasksById[taskId].column).toBe('doing');
    expect(getSubtaskProgress(state.tasksById[taskId])).toEqual({ done: 1, total: 1 });

    state = deleteSubtask(state, taskId, sub1.id);
    expect(state.tasksById[taskId].column).toBe('doing');
    expect(state.tasksById[taskId].subtasks).toEqual([]);
  });

  it('updates task title, note, and subtasks while preserving ids, done states, and metadata', () => {
    let state = addTask(
      createInitialKanbanState(),
      { title: 'OJT Application', note: 'Initial note', subtasks: ['Xurpass', 'Elinnov', 'Drop me'] },
      100,
    );
    const taskId = Object.keys(state.tasksById)[0];
    const [sub1, sub2] = state.tasksById[taskId].subtasks;
    state = lockInTask(state, taskId);
    state = incrementActiveTaskPomodoro(state);
    state = toggleSubtask(state, taskId, sub1.id);
    const originalCreatedAt = state.tasksById[taskId].createdAt;
    const originalOrder = state.tasksById[taskId].order;

    expect(updateTask(state, taskId, { title: '   ' }, 200)).toBe(state);

    state = updateTask(
      state,
      taskId,
      {
        title: '  OJT Applications  ',
        note: '  Apply with MOA  ',
        subtasks: [
          { id: sub1.id, title: '  Xurpass PH  ', done: false },
          { id: sub2.id, title: 'Elinnov Technologies' },
          { title: '   ' },
          { title: '  Pixel 8  ' },
        ],
      },
      200,
    );

    const updated = state.tasksById[taskId];
    expect(updated.title).toBe('OJT Applications');
    expect(updated.note).toBe('Apply with MOA');
    expect(updated.pomodoros).toBe(1);
    expect(updated.createdAt).toBe(originalCreatedAt);
    expect(updated.order).toBe(originalOrder);
    expect(state.activeTaskId).toBe(taskId);
    expect(updated.subtasks.map((s) => ({ title: s.title, done: s.done }))).toEqual([
      { title: 'Xurpass PH', done: true },
      { title: 'Elinnov Technologies', done: false },
      { title: 'Pixel 8', done: false },
    ]);
    expect(updated.subtasks[0].id).toBe(sub1.id);
    expect(updated.subtasks[1].id).toBe(sub2.id);
  });

  it('reopens done cards when updateTask introduces an unchecked step and never forces done on delete', () => {
    let state = addTask(
      createInitialKanbanState(),
      { title: 'OJT', subtasks: ['Xurpass', 'Elinnov'] },
      100,
    );
    const taskId = Object.keys(state.tasksById)[0];
    const [sub1, sub2] = state.tasksById[taskId].subtasks;

    state = toggleSubtask(state, taskId, sub1.id);
    state = toggleSubtask(state, taskId, sub2.id);
    expect(state.tasksById[taskId].column).toBe('done');

    state = updateTask(
      state,
      taskId,
      {
        title: 'OJT',
        subtasks: [
          { id: sub1.id, title: 'Xurpass' },
          { id: sub2.id, title: 'Elinnov' },
          { title: 'Ally Techno' },
        ],
      },
      200,
    );
    expect(state.tasksById[taskId].column).toBe('doing');

    // Removing the only unchecked item via updateTask does not force-move to done
    state = updateTask(
      state,
      taskId,
      {
        title: 'OJT',
        subtasks: [
          { id: sub1.id, title: 'Xurpass' },
          { id: sub2.id, title: 'Elinnov' },
        ],
      },
      300,
    );
    expect(state.tasksById[taskId].column).toBe('doing');
  });

  it('updates a single subtask title and ignores blank or missing targets', () => {
    let state = addTask(
      createInitialKanbanState(),
      { title: 'OJT', subtasks: ['Xurpass'] },
      100,
    );
    const taskId = Object.keys(state.tasksById)[0];
    const [sub1] = state.tasksById[taskId].subtasks;
    state = toggleSubtask(state, taskId, sub1.id);
    state = moveTask(state, taskId, 'doing');

    expect(updateSubtask(state, taskId, sub1.id, '   ')).toBe(state);
    expect(updateSubtask(state, 'missing', sub1.id, 'New')).toBe(state);
    expect(updateSubtask(state, taskId, 'missing', 'New')).toBe(state);

    state = updateSubtask(state, taskId, sub1.id, '  Xurpass Inc.  ');
    expect(state.tasksById[taskId].subtasks[0]).toEqual({
      id: sub1.id,
      title: 'Xurpass Inc.',
      done: true,
    });
    expect(state.tasksById[taskId].column).toBe('doing');
    expect(state.tasksById[taskId].pomodoros).toBe(0);
  });
});
