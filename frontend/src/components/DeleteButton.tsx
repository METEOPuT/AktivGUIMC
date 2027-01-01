import type { ButtonHTMLAttributes } from 'react';
import './IconActionButton.css';

type DeleteButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'>;

export function DeleteButton({
  className = '', type = 'button', title = 'Удалить', 'aria-label': ariaLabel,
  ...props
}: DeleteButtonProps) {
  return (
    <button {...props} type={type}
      className={`icon-action-button icon-action-button--delete ${className}`.trim()}
      aria-label={ariaLabel || title} title={title}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor"
        strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="m6.5 9 .8 10.1a1.8 1.8 0 0 0 1.8 1.7h5.8a1.8 1.8 0 0 0 1.8-1.7L17.5 9M10 12v5.5M14 12v5.5" />
        <g className="icon-action-button__lid">
          <path d="M4.5 7.5h15M9 7.5V6a1.5 1.5 0 0 1 1.5-1.5h3A1.5 1.5 0 0 1 15 6v1.5" />
        </g>
      </svg>
    </button>
  );
}
