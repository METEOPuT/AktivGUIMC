
import { useState, type FormEvent } from 'react';
import './ApplyPage.css';

const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';

type FieldName =
  | 'surname'
  | 'name'
  | 'patronymic'
  | 'birthDate'
  | 'email'
  | 'phone'
  | 'tg'
  | 'password';

type FieldErrors = Partial<Record<FieldName, string>>;

function EyeIcon({ crossed = false }: { crossed?: boolean }) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z" />
      <circle cx="12" cy="12" r="3" />
      {crossed && <path d="m3 3 18 18" />}
    </svg>
  );
}

function formatRussianPhone(value: string): string | null {
  const cleaned = value.replace(/[\s()-]/g, '');

  if (!/^(8\d{10}|\+7\d{10})$/.test(cleaned)) {
    return null;
  }

  const digits = cleaned.startsWith('+7')
    ? cleaned.slice(2)
    : cleaned.slice(1);

  return `+7 (${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6, 8)}-${digits.slice(8, 10)}`;
}

export function ApplyPage() {
  const [passwordError, setPasswordError] = useState('');
  const [formMessage, setFormMessage] = useState('');
  const [formError, setFormError] = useState('');
  const [phone, setPhone] = useState('');
  const [phoneError, setPhoneError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [showPassword, setShowPassword] = useState(false);
  const [showPasswordConfirmation, setShowPasswordConfirmation] = useState(false);

  function clearFieldError(field: FieldName) {
    setFieldErrors((prev) => ({
      ...prev,
      [field]: undefined,
    }));
  }

  function handleServerErrors(messages: string[], status: number) {
    const errors: FieldErrors = {};

    for (const message of messages) {
      const field = message.match(/^([a-zA-Z]+)\s/)?.[1];

      if (
        field &&
        [
          'surname',
          'name',
          'patronymic',
          'birthDate',
          'email',
          'phone',
          'tg',
          'password',
        ].includes(field)
      ) {
        errors[field as FieldName] = message;
      }
    }

    if (status === 409) {
      errors.email =
        'Пользователь с таким email уже зарегистрирован.';
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
    } else {
      setFormError(messages.join(' '));
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setPhoneError('');
    setPasswordError('');
    setFormMessage('');
    setFormError('');
    setFieldErrors({});

    const form = event.currentTarget;
    const formData = new FormData(form);

    const password = String(formData.get('password') ?? '');
    const passwordConfirmation = String(
      formData.get('passwordConfirmation') ?? '',
    );

    if (password.length < 8) {
      setPasswordError(
        'Пароль должен содержать не менее 8 символов.',
      );
      return;
    }

    if (password !== passwordConfirmation) {
      setPasswordError('Пароли не совпадают.');
      return;
    }

    const formattedPhone = formatRussianPhone(phone);

    if (!formattedPhone) {
      setPhoneError('Введите корректный номер телефона.');
      return;
    }

    setPhone(formattedPhone);
    setIsSubmitting(true);

    const registrationData = {
      surname: String(formData.get('surname') ?? '').trim(),
      name: String(formData.get('name') ?? '').trim(),
      patronymic: String(formData.get('patronymic') ?? '').trim(),
      birthDate: String(formData.get('birthDate') ?? ''),
      email: String(formData.get('email') ?? '').trim(),
      phone: formattedPhone,
      tg: String(formData.get('tg') ?? '').trim(),
      password,
    };

    try {
      const response = await fetch(`${API_URL}/auth/register`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(registrationData),
      });

      if (!response.ok) {
        const errorData: {
          message?: string | string[];
        } = await response.json();

        const messages = Array.isArray(errorData.message)
          ? errorData.message
          : errorData.message
            ? [errorData.message]
            : ['Не удалось отправить заявку.'];

        handleServerErrors(messages, response.status);
        return;
      }

      setFormMessage(
        'Заявка успешно отправлена! Ожидайте решения администратора.',
      );

      form.reset();
      setPhone('');
    } catch {
      setFormError(
        'Не удалось связаться с сервером. Попробуйте позже.',
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="apply-page">
      <section className="apply-card">
        <header className="apply-header">
          <h1>Вступить в Актив</h1>
          <p>
            Заполни форму, чтобы подать заявку на вступление
            в студенческую организацию МГТУ им. Н.Э. Баумана.
          </p>
        </header>

        <form className="apply-form" onSubmit={handleSubmit}>
          <div className="form-section">
            <h2>Личные данные</h2>

            <label>
              Фамилия *
              <input
                type="text"
                name="surname"
                placeholder="Иванов"
                autoComplete="family-name"
                required
                onChange={() => clearFieldError('surname')}
              />
              {fieldErrors.surname && (
                <p className="form-error">{fieldErrors.surname}</p>
              )}
            </label>

            <label>
              Имя *
              <input
                type="text"
                name="name"
                placeholder="Иван"
                autoComplete="given-name"
                required
                onChange={() => clearFieldError('name')}
              />
              {fieldErrors.name && (
                <p className="form-error">{fieldErrors.name}</p>
              )}
            </label>

            <label>
              Отчество
              <input
                type="text"
                name="patronymic"
                placeholder="Иванович"
                onChange={() => clearFieldError('patronymic')}
              />
              {fieldErrors.patronymic && (
                <p className="form-error">{fieldErrors.patronymic}</p>
              )}
            </label>
            <label>
              Дата рождения *
              <input
                type="date"
                name="birthDate"
                required
                onChange={() => clearFieldError('birthDate')}
              />
              {fieldErrors.birthDate && (
                <p className="form-error">{fieldErrors.birthDate}</p>
              )}
            </label>
          </div>

          <div className="form-section">
            <h2>Контактные данные</h2>

            <label>
              Электронная почта *
              <input
                type="email"
                name="email"
                placeholder="example@mail.ru"
                autoComplete="email"
                required
                onChange={() => clearFieldError('email')}
              />
              {fieldErrors.email && (
                <p className="form-error">{fieldErrors.email}</p>
              )}
            </label>

            <label>
              Номер телефона *
              <input
                type="tel"
                name="phone"
                placeholder="+7 (985) 555-12-34"
                autoComplete="tel"
                value={phone}
                onChange={(event) => {
                  setPhone(event.target.value);
                  setPhoneError('');
                  clearFieldError('phone');
                }}
                onBlur={() => {
                  if (!phone.trim()) return;

                  const formatted = formatRussianPhone(phone);

                  if (formatted) {
                    setPhone(formatted);
                    setPhoneError('');
                  } else {
                    setPhoneError(
                      'Введите корректный номер телефона.',
                    );
                  }
                }}
                required
              />
              {phoneError && (
                <p className="form-error">{phoneError}</p>
              )}
              {fieldErrors.phone && (
                <p className="form-error">{fieldErrors.phone}</p>
              )}
            </label>

            <label>
              Telegram *
              <input
                type="text"
                name="tg"
                placeholder="@username"
                pattern="@?[A-Za-z0-9_]{5,32}"
                title="Введите Telegram username"
                required
                onChange={() => clearFieldError('tg')}
              />
              {fieldErrors.tg && (
                <p className="form-error">{fieldErrors.tg}</p>
              )}
            </label>
          </div>

          
          <div className="form-section">
            <h2>Данные для входа</h2>

            <label>
              Пароль *
              <div className="password-input-wrapper">
                <input
                  type={showPassword ? 'text' : 'password'}
                  name="password"
                  placeholder="Придумай пароль"
                  autoComplete="new-password"
                  minLength={8}
                  required
                  onChange={() => {
                    setPasswordError('');
                    clearFieldError('password');
                  }}
                />

                <button
                  className="password-toggle"
                  type="button"
                  aria-label="Удерживайте, чтобы показать пароль"
                  onPointerDown={() => setShowPassword(true)}
                  onPointerUp={() => setShowPassword(false)}
                  onPointerLeave={() => setShowPassword(false)}
                  onPointerCancel={() => setShowPassword(false)}
                >
                  <EyeIcon crossed={showPassword} />
                </button>
              </div>

              {fieldErrors.password && (
                <p className="form-error">{fieldErrors.password}</p>
              )}
            </label>

            <label>
              Повтори пароль *
              <div className="password-input-wrapper">
                <input
                  type={showPasswordConfirmation ? 'text' : 'password'}
                  name="passwordConfirmation"
                  placeholder="Повтори пароль"
                  autoComplete="new-password"
                  minLength={8}
                  required
                  onChange={() => setPasswordError('')}
                />

                <button
                  className="password-toggle"
                  type="button"
                  aria-label="Удерживайте, чтобы показать пароль"
                  onPointerDown={() => setShowPasswordConfirmation(true)}
                  onPointerUp={() => setShowPasswordConfirmation(false)}
                  onPointerLeave={() => setShowPasswordConfirmation(false)}
                  onPointerCancel={() => setShowPasswordConfirmation(false)}
                >
                  <EyeIcon crossed={showPasswordConfirmation} />
                </button>
              </div>
            </label>

            {passwordError && (
              <p className="form-error">{passwordError}</p>
            )}
          </div>

          <p className="apply-note">
            После отправки заявки администратор рассмотрит её.
            О результатах мы сообщим дополнительно.
          </p>

          {formError && (
            <p className="form-error">{formError}</p>
          )}

          {formMessage && (
            <p className="form-message">{formMessage}</p>
          )}

          <button
            className="apply-submit"
            type="submit"
            disabled={isSubmitting}
          >
            {isSubmitting ? 'Отправка...' : 'Подать заявку'}
          </button>
        </form>
      </section>
    </main>
  );
}
