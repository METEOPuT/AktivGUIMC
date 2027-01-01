import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type DragEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { RowCard } from '../../components/RowCard';
import type { Activist } from '../activists/types';
import type { EventContribution } from './types';
import { contributionLabels, eventPersonName } from './organizer-utils';
import './OrganizerControls.css';

export function OrganizerRow({ person, photoUrl, color, children }: {
  person: { surname: string; name: string };
  photoUrl?: string | null;
  color?: string | null;
  children?: ReactNode;
}) {
  return (
    <div className="organizer-row">
      <RowCard surname={person.surname} name={person.name} photoUrl={photoUrl} color={color}>
        {children}
      </RowCard>
    </div>
  );
}

interface OrganizerSearchListProps {
  people: Activist[];
  disabled?: boolean;
  remainingSlots?: number;
  bulk?: boolean;
  compact?: boolean;
  onAdd: (ids: string[]) => void;
  onDragStart?: (event: DragEvent, id: string) => void;
  onDragEnd?: () => void;
}

export function OrganizerSearchList({
  people, disabled = false, remainingSlots = Infinity, bulk = false, compact = false,
  onAdd, onDragStart, onDragEnd,
}: OrganizerSearchListProps) {
  const [query, setQuery] = useState('');
  const available = useMemo(() => {
    const words = query.toLocaleLowerCase('ru-RU').trim().split(/\s+/).filter(Boolean);
    return people
      .filter(person => words.every(word => eventPersonName(person.user).toLocaleLowerCase('ru-RU').includes(word)))
      .sort((a, b) => eventPersonName(a.user).localeCompare(eventPersonName(b.user), 'ru'));
  }, [people, query]);
  const blocked = disabled || remainingSlots <= 0;

  return (
    <div className={`organizer-search${compact ? " organizer-search--compact" : ""}`}>
      <div className="organizer-search__toolbar">
        <label className="organizer-search__input">
          <span className="organizer-search__sr-only">Поиск по фамилии и имени</span>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
            strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
            <circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 4 4" />
          </svg>
          <input type="search" value={query} placeholder="Поиск по ФИ"
            onChange={event => setQuery(event.target.value)} />
        </label>
        <span className="organizer-search__count">Доступно: {available.length}</span>
        {bulk && available.length > 1 && remainingSlots > 0 && (
          <button type="button" className="organizer-search__bulk" disabled={blocked}
            onClick={() => onAdd(available.slice(0, remainingSlots).map(person => person.id))}>
            Добавить {Math.min(remainingSlots, available.length)}
          </button>
        )}
      </div>
      {available.length === 0 ? (
        <p className="organizer-search__empty">
          {query.trim() ? 'Активисты не найдены.' : 'Все доступные активисты уже добавлены.'}
        </p>
      ) : (
        <div className="organizer-search__list">
          {available.map(person => (
            <div className="organizer-search__person" key={person.id}
              draggable={!!onDragStart && !blocked}
              onDragStart={event => {
                if (blocked || !onDragStart) { event.preventDefault(); return; }
                onDragStart(event, person.id);
              }}
              onDragEnd={onDragEnd}>
              <OrganizerRow person={person.user} photoUrl={person.photoUrl}
                color={person.user.departments?.[0]?.department.color}>
                <span className="organizer-search__plus" aria-hidden="true">+</span>
              </OrganizerRow>
              <button type="button" className="organizer-search__hit" disabled={blocked}
                aria-label={`Добавить ${eventPersonName(person.user)}`}
                onClick={() => onAdd([person.id])} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

interface ContributionPickerProps {
  value: EventContribution;
  canChooseAuthor?: boolean;
  editable?: boolean;
  disabled?: boolean;
  label?: string;
  onChange?: (value: EventContribution) => void;
}

export function ContributionPicker({
  value, canChooseAuthor = false, editable = true, disabled = false,
  label, onChange,
}: ContributionPickerProps) {
  const [open, setOpen] = useState(false);
  const anchor = useRef<HTMLButtonElement>(null);
  const popup = useRef<HTMLDivElement>(null);
  const menuId = useId();
  const options = (Object.keys(contributionLabels) as EventContribution[])
    .filter(option => option !== 'AUTHOR' || canChooseAuthor || value === 'AUTHOR');
  const inactive = !editable || disabled || !onChange;
  const visible = open && !inactive;

  useLayoutEffect(() => {
    if (!visible || !anchor.current || !popup.current) return;
    const rect = anchor.current.getBoundingClientRect();
    const menu = popup.current;
    const width = Math.min(256, window.innerWidth - 16);
    const left = Math.max(8, Math.min(rect.right - width, window.innerWidth - width - 8));
    menu.style.width = `${width}px`;
    const below = window.innerHeight - rect.bottom - 12;
    const above = rect.top - 12;
    const menuHeight = menu.scrollHeight;
    const upward = below < menuHeight && above > below;
    menu.style.maxHeight = `${Math.max(60, upward ? above : below)}px`;
    menu.style.left = `${left}px`;
    menu.style.top = `${upward ? Math.max(8, rect.top - 6 - menu.offsetHeight) : rect.bottom + 6}px`;
    menu.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.focus({ preventScroll: true });
  }, [visible]);

  useEffect(() => {
    if (!visible) return;
    const close = () => setOpen(false);
    function pointer(event: PointerEvent) {
      if (!(event.target instanceof Node)) return;
      if (!anchor.current?.contains(event.target) && !popup.current?.contains(event.target)) close();
    }
    function key(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault();
        close();
        anchor.current?.focus({ preventScroll: true });
      }
    }
    function scroll(event: Event) {
      if (event.target instanceof Node && popup.current?.contains(event.target)) return;
      close();
    }
    function focus(event: FocusEvent) {
      if (!(event.target instanceof Node)) return;
      if (!anchor.current?.contains(event.target) && !popup.current?.contains(event.target)) close();
    }
    document.addEventListener('pointerdown', pointer);
    document.addEventListener('keydown', key);
    document.addEventListener('focusin', focus);
    document.addEventListener('scroll', scroll, true);
    window.addEventListener('resize', close);
    return () => {
      document.removeEventListener('pointerdown', pointer);
      document.removeEventListener('keydown', key);
      document.removeEventListener('focusin', focus);
      document.removeEventListener('scroll', scroll, true);
      window.removeEventListener('resize', close);
    };
  }, [visible]);

  const className = `organizer-contribution organizer-contribution--${value.toLowerCase()}`;
  if (!editable || !onChange) {
    return <span className={className} title={label}>{contributionLabels[value]}</span>;
  }

  return (
    <>
      <button type="button" ref={anchor} className={className} disabled={disabled}
        title={label} aria-label={label || `Метка: ${contributionLabels[value]}. Изменить`}
        aria-expanded={visible} aria-controls={visible ? menuId : undefined}
        onClick={() => setOpen(current => !current)}>
        {contributionLabels[value]}
        <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor"
          strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="m4 6 4 4 4-4" />
        </svg>
      </button>
      {visible && createPortal(
        <div ref={popup} id={menuId} className="organizer-contribution__popup" role="group" aria-label="Выбрать метку">
          {options.map(option => (
            <button type="button" key={option} aria-pressed={option === value}
              onClick={() => {
                setOpen(false);
                anchor.current?.focus({ preventScroll: true });
                if (option !== value) onChange?.(option);
              }}>
              <span>{contributionLabels[option]}</span>
              {option === value && <span aria-hidden="true">✓</span>}
            </button>
          ))}
        </div>,
        document.body,
      )}
    </>
  );
}
