import type { EventContribution } from './types';

export const DEFAULT_EVENT_ROLE = 'Что-то делает...';

export const contributionLabels: Record<EventContribution, string> = {
  PARTICIPANT: 'Организатор',
  DISTINGUISHED: 'Активный организатор',
  AUTHOR: 'Автор',
};

export function eventPersonName(person: { surname: string; name: string }) {
  return [person.surname, person.name].filter(Boolean).join(' ');
}

