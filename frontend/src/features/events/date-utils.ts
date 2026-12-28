export function dateAndOptionalTimeToIso(
  date: string,
  time: string,
  defaultTime: '00:00' | '23:59',
): string {
  if (!date) {
    throw new Error('Укажите дату');
  }

  const value = `${date}T${time || defaultTime}:00`;
  const result = new Date(value);

  if (Number.isNaN(result.getTime())) {
    throw new Error('Укажите корректную дату');
  }

  return result.toISOString();
}

export function formatEventDateTime(value: string): string {
  const date = new Date(value);
  const dateText = date.toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  if (date.getHours() === 0 && date.getMinutes() === 0) {
    return dateText;
  }

  if (date.getHours() === 23 && date.getMinutes() === 59) {
    return dateText;
  }

  return `${dateText}, ${date.toLocaleTimeString('ru-RU', {
    hour: '2-digit',
    minute: '2-digit',
  })}`;
}