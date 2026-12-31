import { describe, expect, it } from 'vitest';
import {
  addSubtask,
  addTask,
  archiveDoneTasks,
  archiveTask,
  clearArchivedTasks,
  createInitialKanbanState,
  deleteSubtask,
  deleteTask,
  getArchivedTasks,
  getSubtaskProgress,
  getTasksByColumn,
  moveTask,
  restoreTask,
  toggleSubtask,
  updateSubtask,
  updateTask,
} from '../domain/kanban';

describe('kanban domain', () => {
  it('initializes with an empty task map and no active task tracking', () => {
    expect(createInitialKanbanState()).toEqual({ tasksById: {} });
  });

  it('adds tasks to todo and orders them within each column', () => {
    let state = createInitialKanbanState();
    state = addTask(state, { title: 'Write spec', note: 'https://example.com' }, 100);
    state = addTask(state, { title: 'Build map', note: '' }, 200);

    const todo = getTasksByColumn(state, 'todo');
    expect(todo).toHaveLength(2);
    expect(todo[0].title).toBe('Write spec');
    expect(todo[1].title).toBe('Build map');
    expect('pomodoros' in todo[0]).toBe(false);
  });

  it('ignores blank task titles', () => {
    const state = createInitialKanbanState();
    expect(addTask(state, { title: '   ', note: '' }, 100)).toBe(state);
  });

  it('moves tasks across columns and deletes them cleanly', () => {
    let state = addTask(createInitialKanbanState(), { title: 'Ship board', note: '' }, 100);
    const taskId = Object.keys(state.tasksById)[0];

    state = moveTask(state, taskId, 'doing');
    expect(state.tasksById[taskId].column).toBe('doing');

    state = moveTask(state, taskId, 'done');
    expect(state.tasksById[taskId].column).toBe('done');

    const next = deleteTask(state, taskId);
    expect(next.tasksById[taskId]).toBeUndefined();
    expect('activeTaskId' in next).toBe(false);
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

  it('auto-moves cards on subtask toggle across todo, doing, and done', () => {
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

    state = toggleSubtask(state, taskId, sub1.id);
    state = toggleSubtask(state, taskId, sub2.id);
    expect(state.tasksById[taskId].column).toBe('done');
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
    expect(updated.createdAt).toBe(originalCreatedAt);
    expect(updated.order).toBe(originalOrder);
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
  });

  it('archives single and bulk DONE tasks, orders newest-archived first, restores, and clears archive', () => {
    let state = createInitialKanbanState();
    state = addTask(state, { title: 'Keep todo' }, 100);
    state = addTask(state, { title: 'Keep doing' }, 110);
    state = addTask(state, { title: 'First done', note: 'Notes A', subtasks: ['Step A'] }, 120);
    state = addTask(state, { title: 'Second done' }, 130);
    state = addTask(state, { title: 'Third done' }, 140);

    const byTitle = (title: string) =>
      Object.values(state.tasksById).find((t) => t.title === title)!;

    expect(byTitle('Keep todo').archivedAt).toBeNull();

    const doingId = byTitle('Keep doing').id;
    const firstId = byTitle('First done').id;
    const secondId = byTitle('Second done').id;
    const thirdId = byTitle('Third done').id;

    state = moveTask(state, doingId, 'doing');
    state = moveTask(state, firstId, 'done');
    state = moveTask(state, secondId, 'done');
    state = moveTask(state, thirdId, 'done');

    state = archiveTask(state, firstId, 1000);
    expect(state.tasksById[firstId].archivedAt).toBe(1000);
    expect(getTasksByColumn(state, 'done').map((t) => t.title)).toEqual([
      'Second done',
      'Third done',
    ]);
    expect(getArchivedTasks(state).map((t) => t.title)).toEqual(['First done']);

    // re-archiving an already archived task or missing id is a no-op
    expect(archiveTask(state, firstId, 2000)).toBe(state);
    expect(archiveTask(state, 'missing', 2000)).toBe(state);

    // bulk archive sweeps remaining DONE tasks while keeping todo/doing active; ties break deterministically
    state = archiveDoneTasks(state, 2000);
    expect(getTasksByColumn(state, 'todo').map((t) => t.title)).toEqual(['Keep todo']);
    expect(getTasksByColumn(state, 'doing').map((t) => t.title)).toEqual(['Keep doing']);
    expect(getTasksByColumn(state, 'done')).toEqual([]);
    expect(getArchivedTasks(state).map((t) => t.title)).toEqual([
      'Third done',
      'Second done',
      'First done',
    ]);
    expect(archiveDoneTasks(state, 3000)).toBe(state);

    // restoring returns the card to done with note and subtasks intact
    state = restoreTask(state, firstId);
    expect(state.tasksById[firstId].archivedAt).toBeNull();
    expect(state.tasksById[firstId].note).toBe('Notes A');
    expect(state.tasksById[firstId].subtasks).toHaveLength(1);
    expect(getTasksByColumn(state, 'done').map((t) => t.title)).toEqual(['First done']);
    expect(restoreTask(state, firstId)).toBe(state);

    // clearArchivedTasks removes only archived cards
    state = clearArchivedTasks(state);
    expect(getArchivedTasks(state)).toEqual([]);
    expect(Object.values(state.tasksById).map((t) => t.title).sort()).toEqual([
      'First done',
      'Keep doing',
      'Keep todo',
    ]);
    expect(clearArchivedTasks(state)).toBe(state);
  });
});
