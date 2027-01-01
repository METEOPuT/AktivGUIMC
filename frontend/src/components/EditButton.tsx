import type { ButtonHTMLAttributes } from 'react';
import './IconActionButton.css';

type EditButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'>;

export function EditButton({
  className = '', type = 'button', title = 'Редактировать', 'aria-label': ariaLabel,
  ...props
}: EditButtonProps) {
  return (
    <button {...props} type={type}
      className={`icon-action-button icon-action-button--edit ${className}`.trim()}
      aria-label={ariaLabel || title} title={title}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor"
        strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path className="icon-action-button__trail" d="M3 21c2-3 3.8 1 6-1s3 0 5-1" />
        <g className="icon-action-button__pencil">
          <path d="M5.2 18.8 6.4 14 16.9 3.5a2.1 2.1 0 0 1 3 3L9.4 17zM14.8 5.6l3.6 3.6M6.4 14l3 3" />
        </g>
      </svg>
    </button>
  );
}
