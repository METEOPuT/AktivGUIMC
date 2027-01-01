export interface TaskDraft {
  key: string;
  title: string;
  dueDate: string;
  dueTime: string;
  assigneeActivistId: string | null;
}

export type DropPosition = 'before' | 'after';

export function moveTask(tasks: TaskDraft[], key: string, targetKey: string, position: DropPosition): TaskDraft[] {
  if (key === targetKey) return tasks;
  const task = tasks.find(item => item.key === key);
  if (!task || !tasks.some(item => item.key === targetKey)) return tasks;
  const remaining = tasks.filter(item => item.key !== key);
  const targetIndex = remaining.findIndex(item => item.key === targetKey);
  const index = targetIndex + Number(position === 'after');
  return [...remaining.slice(0, index), task, ...remaining.slice(index)];
}

export function formatTaskDeadline(task: TaskDraft): string {
  if (!task.dueDate) return 'Дата не указана';
  const date = new Date(`${task.dueDate}T00:00`);
  if (!Number.isFinite(date.getTime())) return 'Дата не указана';
  const formatted = date.toLocaleDateString('ru-RU', {
    day: 'numeric', month: 'long', year: 'numeric',
  });
  return task.dueTime ? `${formatted} · ${task.dueTime}` : formatted;
}
