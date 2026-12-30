import { useRef, type CSSProperties } from 'react';
import paletteSource from '../styles/palette.css?raw';
import './DepartmentColorPicker.css';

const groupLabels: Record<string, string> = {
  blue: 'Синий',
  red: 'Красный',
  yellow: 'Жёлтый',
  orange: 'Оранжевый',
  coral: 'Коралловый',
  scarlet: 'Алый',
  pink: 'Розовый',
  magenta: 'Малиновый',
  purple: 'Фиолетовый',
  cyan: 'Голубой',
  turquoise: 'Бирюзовый',
  mint: 'Мятный',
  green: 'Зелёный',
  lime: 'Лаймовый',
  gray: 'Серый',
  neutral: 'Нейтральные цвета',
};

const source = paletteSource.replace(/\/\*[\s\S]*?\*\//g, '');

const paletteTokens = [
  ...new Set(
    Array.from(
      source.matchAll(/(--[\w-]+)\s*:\s*([^;{}]+);/g),
      (match) => ({
        token: match[1],
        value: match[2].trim(),
      }),
    )
      .filter(({ value }) => CSS.supports('color', value))
      .map(({ token }) => token),
  ),
];

const groups = new Map<string, string[]>();

for (const token of paletteTokens) {
  const name = token.slice(2);
  const match = name.match(/^(.+)-(\d+)$/);
  const key = match ? match[1] : 'neutral';

  const colors = groups.get(key) ?? [];
  colors.push(token);
  groups.set(key, colors);
}

const paletteGroups = [...groups.entries()].map(([key, tokens]) => ({
  key,
  label: groupLabels[key] ?? key,

  tokens: tokens.sort((a, b) =>
    a.localeCompare(b, undefined, { numeric: true }),
  ),
}));

export function normalizeDepartmentColor(color: string) {
  if (paletteTokens.includes(color)) {
    return color;
  }

  // Совместимость со старыми значениями.
  const legacyToken = `--${color}-500`;

  if (paletteTokens.includes(legacyToken)) {
    return legacyToken;
  }

  return '--blue-500';
}

export function departmentColorStyle(color: string): CSSProperties {
  const token = normalizeDepartmentColor(color);

  return {
    '--department-color': `var(${token})`,
    '--department-light': `color-mix(in srgb, var(${token}) 14%, var(--white))`,
    '--department-dark': 'var(--gray-900)',
  } as CSSProperties;
}

interface DepartmentColorPickerProps {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}

export function DepartmentColorPicker({
  value,
  onChange,
  disabled = false,
}: DepartmentColorPickerProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  const selectedColor = normalizeDepartmentColor(value);

  const selectColor = (token: string) => {
    onChange(token);
    dialogRef.current?.close();
  };

  return (
    <div className="department-color-picker">
      <button
        type="button"
        className="department-color-picker__trigger"
        disabled={disabled}
        onClick={() => dialogRef.current?.showModal()}
      >
        <span
          className="department-color-picker__sample"
          style={{ backgroundColor: `var(${selectedColor})` }}
        />

        <span>
          <strong>Выбрать цвет</strong>
          <small>{selectedColor}</small>
        </span>

        <span className="department-color-picker__chevron" aria-hidden="true" />
      </button>

      <dialog
        ref={dialogRef}
        className="department-color-dialog"
        aria-labelledby="department-color-title"
        onClick={(event) => {
          if (event.target === event.currentTarget) {
            dialogRef.current?.close();
          }
        }}
      >
        <div className="department-color-dialog__inner">
          <header className="department-color-dialog__header">
            <h2 id="department-color-title">Выбор цвета</h2>

            <button
              type="button"
              className="department-color-dialog__close"
              aria-label="Закрыть выбор цвета"
              onClick={() => dialogRef.current?.close()}
            >
              <span aria-hidden="true" />
            </button>
          </header>

          <div className="department-color-dialog__content">
            {paletteGroups.map((group) => (
              <section key={group.key} className="department-color-group">
                <h3>{group.label}</h3>

                <div className="department-color-group__grid">
                  {group.tokens.map((token) => (
                    <button
                      key={token}
                      type="button"
                      className={
                        'department-color-option' +
                        (token === selectedColor ? ' is-selected' : '')
                      }
                      aria-label={token}
                      aria-pressed={token === selectedColor}
                      title={token}
                      onClick={() => selectColor(token)}
                    >
                      <span
                        className="department-color-option__sample"
                        style={{ backgroundColor: `var(${token})` }}
                      />

                      <span className="department-color-option__label">
                        {token.match(/-(\d+)$/)?.[1] ?? token.slice(2)}
                      </span>
                    </button>
                  ))}
                </div>
              </section>
            ))}
          </div>
        </div>
      </dialog>
    </div>
  );
}