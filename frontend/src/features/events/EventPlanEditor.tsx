import { useId, useLayoutEffect, useRef, useState, type PointerEvent } from 'react';
import { DeleteButton } from '../../components/DeleteButton';
import { EditButton } from '../../components/EditButton';
import type { Activist } from '../activists/types';
import { OrganizerRow } from './OrganizerControls';
import { eventPersonName } from './organizer-utils';
import { formatTaskDeadline, moveTask, type TaskDraft } from './event-plan-utils';
import './EventPlanEditor.css';

const MAX_TASKS = 200;
const DRAG_THRESHOLD = 5;
const ANIMATION_DURATION = 220;

interface DragSession {
  key: string;
  pointerId: number;
  startY: number;
  pointerY: number;
  grabOffset: number;
  height: number;
  scrollY: number;
  started: boolean;
  order: string[];
}

function itemsIn(list: HTMLOListElement) {
  return Array.from(list.querySelectorAll<HTMLLIElement>(':scope > .event-plan__item'));
}

function sameOrder(a: string[], b: string[]) {
  return a.length === b.length && a.every((key, index) => key === b[index]);
}

function baseTop(item: HTMLLIElement, list: HTMLOListElement) {
  return list.getBoundingClientRect().top + item.offsetTop;
}

function readPositions(list: HTMLOListElement) {
  return new Map(itemsIn(list).map(item => [item.dataset.taskKey!, item.getBoundingClientRect().top]));
}

interface EventPlanEditorProps {
  tasks: TaskDraft[];
  assignees: Activist[];
  disabled?: boolean;
  onChange: (tasks: TaskDraft[]) => void;
}

export function EventPlanEditor({ tasks, assignees, disabled = false, onChange }: EventPlanEditorProps) {
  const panelId = useId();
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [draggingKey, setDraggingKey] = useState<string | null>(null);
  const [previewOrder, setPreviewOrder] = useState<string[] | null>(null);
  const listRef = useRef<HTMLOListElement>(null);
  const dragRef = useRef<DragSession | null>(null);
  const oldPositions = useRef<Map<string, number> | null>(null);
  const animations = useRef(new WeakMap<HTMLLIElement, Animation>());
  const scrollFrame = useRef(0);

  const taskMap = new Map(tasks.map(task => [task.key, task]));
  const orderedTasks = previewOrder
    ? previewOrder.flatMap(key => taskMap.has(key) ? [taskMap.get(key)!] : [])
    : tasks;

  function stopAnimation(item: HTMLLIElement) {
    animations.current.get(item)?.cancel();
    animations.current.delete(item);
  }

  function placeDraggedItem(list: HTMLOListElement, drag: DragSession) {
    const item = itemsIn(list).find(row => row.dataset.taskKey === drag.key);
    if (!item) return;
    stopAnimation(item);
    const offset = drag.pointerY - drag.grabOffset - baseTop(item, list);
    item.style.transform = `translateY(${offset}px)`;
  }

  // FLIP: animate from each item's previous visual position to its new layout position.
  // The dragged item is positioned independently, directly under the pointer.
  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const drag = dragRef.current;
    const previous = oldPositions.current;
    oldPositions.current = null;

    if (previous) {
      const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      for (const item of itemsIn(list)) {
        const key = item.dataset.taskKey!;
        if (drag?.started && key === drag.key) continue;
        stopAnimation(item);
        item.style.transform = '';
        const before = previous.get(key);
        if (before === undefined || reduceMotion) continue;
        const delta = before - item.getBoundingClientRect().top;
        if (Math.abs(delta) < 0.5) continue;
        const animation = item.animate(
          [{ transform: `translateY(${delta}px)` }, { transform: 'translateY(0)' }],
          { duration: ANIMATION_DURATION, easing: 'cubic-bezier(.2,.8,.2,1)' },
        );
        animations.current.set(item, animation);
        animation.onfinish = () => {
          if (animations.current.get(item) === animation) animations.current.delete(item);
        };
      }
    }

    if (drag?.started) placeDraggedItem(list, drag);
  });

  useLayoutEffect(() => () => cancelAnimationFrame(scrollFrame.current), []);

  function addTask() {
    if (disabled || dragRef.current || tasks.length >= MAX_TASKS) return;
    const task: TaskDraft = {
      key: crypto.randomUUID(), title: '', dueDate: '', dueTime: '', assigneeActivistId: null,
    };
    onChange([...tasks, task]);
    setEditingKey(task.key);
  }

  function updateTask(key: string, patch: Partial<TaskDraft>) {
    if (!disabled && !dragRef.current) onChange(tasks.map(task => task.key === key ? { ...task, ...patch } : task));
  }

  function removeTask(key: string) {
    if (disabled || dragRef.current) return;
    onChange(tasks.filter(task => task.key !== key));
    if (editingKey === key) setEditingKey(null);
  }

  function reorder(key: string, offset: -1 | 1) {
    if (disabled || dragRef.current) return;
    const index = tasks.findIndex(task => task.key === key);
    const target = tasks[index + offset];
    if (index < 0 || !target) return;
    onChange(moveTask(tasks, key, target.key, offset < 0 ? 'before' : 'after'));
  }

  function pointerDown(event: PointerEvent<HTMLDivElement>, key: string) {
    if (disabled || dragRef.current || !event.isPrimary || event.button !== 0) return;
    const target = event.target;
    if (!(target instanceof Element) || target.closest('.event-plan__assignee, .event-plan__actions')) return;

    const list = listRef.current;
    const item = event.currentTarget.closest<HTMLLIElement>('.event-plan__item');
    if (!list || !item) return;

    const rect = item.getBoundingClientRect();
    dragRef.current = {
      key,
      pointerId: event.pointerId,
      startY: event.clientY,
      pointerY: event.clientY,
      grabOffset: event.clientY - rect.top,
      height: rect.height,
      scrollY: window.scrollY,
      started: false,
      order: tasks.map(task => task.key),
    };

    // Capture on the stable list, not the row that will change position in the DOM.
    list.setPointerCapture(event.pointerId);
    if (event.pointerType === 'mouse') event.preventDefault();
  }

  function updateDragPosition(list: HTMLOListElement, drag: DragSession) {
    const rows = itemsIn(list);
    placeDraggedItem(list, drag);

    const center = drag.pointerY - drag.grabOffset + drag.height / 2;
    const otherRows = rows.filter(row => row.dataset.taskKey !== drag.key);
    const nextOrder = otherRows.map(row => row.dataset.taskKey!);
    const insertionIndex = otherRows.filter(row =>
      center > baseTop(row, list) + row.offsetHeight / 2,
    ).length;
    nextOrder.splice(insertionIndex, 0, drag.key);

    if (sameOrder(nextOrder, drag.order)) return;
    oldPositions.current = readPositions(list);
    drag.order = nextOrder;
    setPreviewOrder(nextOrder);
  }

  function autoScroll() {
    const drag = dragRef.current;
    const list = listRef.current;
    if (!drag?.started || !list) return;
    const edge = 85;
    const distance = drag.pointerY < edge ? drag.pointerY - edge
      : drag.pointerY > window.innerHeight - edge ? drag.pointerY - (window.innerHeight - edge)
      : 0;
    if (distance) {
      window.scrollBy({ top: Math.max(-18, Math.min(18, distance * 0.3)), behavior: 'instant' });
    }
    if (drag.scrollY !== window.scrollY) {
      drag.scrollY = window.scrollY;
      updateDragPosition(list, drag);
    }
    scrollFrame.current = requestAnimationFrame(autoScroll);
  }

  function pointerMove(event: PointerEvent<HTMLOListElement>) {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    drag.pointerY = event.clientY;

    if (!drag.started) {
      if (Math.abs(drag.pointerY - drag.startY) < DRAG_THRESHOLD) return;
      drag.started = true;
      setDraggingKey(drag.key);
      scrollFrame.current = requestAnimationFrame(autoScroll);
    }

    event.preventDefault();
    updateDragPosition(event.currentTarget, drag);
  }

  function finishDrag(event: PointerEvent<HTMLOListElement>, commit: boolean) {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const list = event.currentTarget;
    dragRef.current = null;
    cancelAnimationFrame(scrollFrame.current);

    if (drag.started) {
      oldPositions.current = readPositions(list);
      if (commit && !disabled && !sameOrder(drag.order, tasks.map(task => task.key))) {
        const ordered = drag.order.flatMap(key => taskMap.has(key) ? [taskMap.get(key)!] : []);
        if (ordered.length === tasks.length) onChange(ordered);
      }
    }

    setDraggingKey(null);
    setPreviewOrder(null);
    if (list.hasPointerCapture(event.pointerId)) list.releasePointerCapture(event.pointerId);
  }

  return (
    <section className="event-builder__section event-plan">
      <div className="event-builder__section-heading event-builder__section-heading--action">
        <div>
          <h2>План и сроки</h2>
          <p>Перетаскивайте карточки вверх или вниз, чтобы изменить порядок.</p>
        </div>
        <button type="button" className="event-builder__secondary" onClick={addTask}
          disabled={disabled || tasks.length >= MAX_TASKS}>+ Добавить пункт</button>
      </div>

      {tasks.length === 0 ? (
        <p className="event-builder__empty">Пунктов пока нет. Добавьте первый этап плана.</p>
      ) : (
        <ol className={`event-plan__list${draggingKey ? ' is-sorting' : ''}`} ref={listRef}
          onPointerMove={pointerMove}
          onPointerUp={event => finishDrag(event, true)}
          onPointerCancel={event => finishDrag(event, false)}
          onLostPointerCapture={event => finishDrag(event, false)}>
          {orderedTasks.map((task, index) => {
            const responsible = assignees.find(person => person.id === task.assigneeActivistId);
            const editing = editingKey === task.key;
            const editorId = `${panelId}-${task.key}`;
            return (
              <li key={task.key} data-task-key={task.key}
                className={`event-plan__item${draggingKey === task.key ? ' is-dragging' : ''}`}>
                <div className="event-plan__row" onPointerDown={event => pointerDown(event, task.key)}>
                  <button type="button" className="event-plan__number"
                    disabled={disabled}
                    title="Перетащите карточку или используйте стрелки клавиатуры"
                    aria-label={`Пункт ${index + 1}. Изменить порядок стрелками вверх и вниз`}
                    onKeyDown={event => {
                      if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
                        event.preventDefault();
                        reorder(task.key, event.key === 'ArrowUp' ? -1 : 1);
                      }
                    }}>{index + 1}</button>

                  <div className="event-plan__summary">
                    <strong>{task.title.trim() || 'Новый пункт плана'}</strong>
                    <span>{formatTaskDeadline(task)}</span>
                  </div>

                  <div className="event-plan__assignee">
                    {responsible ? (
                      <OrganizerRow person={responsible.user} photoUrl={responsible.photoUrl}
                        color={responsible.user.departments?.[0]?.department.color} />
                    ) : (
                      <span className="event-plan__unassigned">Ответственный не назначен</span>
                    )}
                  </div>

                  <div className="event-plan__actions">
                    <EditButton disabled={disabled} aria-label={`Редактировать пункт ${index + 1}`}
                      aria-expanded={editing} aria-controls={editing ? editorId : undefined}
                      onClick={() => setEditingKey(editing ? null : task.key)} />
                    <DeleteButton disabled={disabled} aria-label={`Удалить пункт ${index + 1}`}
                      onClick={() => removeTask(task.key)} />
                  </div>
                </div>

                {editing && (
                  <div className="event-plan__editor" id={editorId}
                    onKeyDown={event => {
                      if (event.key === 'Enter' && event.target instanceof HTMLInputElement) {
                        event.preventDefault();
                        if (task.title.trim() && task.dueDate) setEditingKey(null);
                      }
                    }}>
                    <label className="event-builder__field event-plan__title-field">
                      <span>Название пункта <span className="event-builder__required">*</span></span>
                      <input autoFocus value={task.title} required maxLength={180}
                        placeholder="Например: Подготовить сценарий" disabled={disabled}
                        onChange={event => updateTask(task.key, { title: event.target.value })} />
                    </label>
                    <label className="event-builder__field">
                      <span>Дата <span className="event-builder__required">*</span></span>
                      <input type="date" value={task.dueDate} required disabled={disabled}
                        onChange={event => updateTask(task.key, { dueDate: event.target.value })} />
                    </label>
                    <label className="event-builder__field">
                      Время
                      <input type="time" value={task.dueTime} disabled={disabled}
                        onChange={event => updateTask(task.key, { dueTime: event.target.value })} />
                    </label>
                    <label className="event-builder__field event-plan__assignee-field">
                      Ответственный
                      <select value={task.assigneeActivistId ?? ''} disabled={disabled}
                        onChange={event => updateTask(task.key, { assigneeActivistId: event.target.value || null })}>
                        <option value="">Не назначен</option>
                        {assignees.map(person => <option key={person.id} value={person.id}>{eventPersonName(person.user)}</option>)}
                      </select>
                    </label>
                    <div className="event-plan__editor-actions">
                      <button type="button" className="event-builder__secondary"
                        disabled={disabled || !task.title.trim() || !task.dueDate}
                        onClick={() => setEditingKey(null)}>Готово</button>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
