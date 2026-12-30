# Aktiv

Репозиторий проекта студенческой организации «Актив» ГУИМЦ.

Система включает гостевой сайт, личные страницы активистов, новости и SMM, мероприятия и рейтинг, отделы, заявки на вступление и историю действий.

Инструкция для локальной разработки на Windows. Правила разработки и архитектурные соглашения для команды и ИИ-агентов описаны в [AGENTS.md](AGENTS.md).

> Проект находится в разработке. Полноценная система прав доступа пока не завершена. Не выставляйте локальные административные API в открытый интернет и не используйте такую конфигурацию в production.

## 1. Необходимые программы

Рекомендуемое окружение команды:

- **Node.js 26.x** (npm входит в установщик).
- **Git for Windows**.
- **PostgreSQL 19.x**.
- Visual Studio Code — необязательно.
- pgAdmin — необязательно, графический клиент PostgreSQL.

Скачать:

- [Node.js](https://nodejs.org/)
- [Git for Windows](https://git-scm.com/download/win)
- [PostgreSQL](https://www.postgresql.org/download/windows/)
- [Visual Studio Code](https://code.visualstudio.com/)

React, Vite, NestJS, Prisma и остальные npm-пакеты не требуется устанавливать глобально. Они устанавливаются из lock-файлов проекта. Используйте версии зависимостей репозитория; на текущем этапе проект использует Prisma 7.

## 2. Проверить установленные инструменты

Откройте PowerShell:

```powershell
node --version
npm --version
git --version
psql --version
```

Если команда не распознаётся, установите соответствующую программу и перезапустите PowerShell. Если `psql` не найден, PostgreSQL может быть установлен, но его каталог `bin` не добавлен в `PATH`. Можно использовать SQL-консоль pgAdmin.

Проверьте службу PostgreSQL:

```powershell
Get-Service *postgres*
```

Сервер должен быть запущен. При установке запомните имя пользователя, пароль и порт БД. Обычно порт PostgreSQL — `5432`.

## 3. Клонировать репозиторий

```powershell
New-Item -ItemType Directory -Force "$HOME\Projects"
Set-Location "$HOME\Projects"
git clone https://github.com/METEOPuT/AktivGUIMC.git
Set-Location AktivGUIMC
git status
git remote -v
```

Если репозиторий уже клонирован, не выполняйте `git clone` повторно. Для обновления используйте раздел 12.

## 4. Структура проекта и установка зависимостей

```text
AktivGUIMC/
├── AGENTS.md
├── README.md
├── backend/   # NestJS, Prisma, PostgreSQL
└── frontend/  # React, TypeScript, Vite, CSS
```

Backend и frontend — самостоятельные npm-пакеты. Зависимости устанавливаются отдельно.

**Backend:**

```powershell
Set-Location "$HOME\Projects\AktivGUIMC\backend"
npm ci
```

**Frontend:**

```powershell
Set-Location "$HOME\Projects\AktivGUIMC\frontend"
npm ci
```

`npm ci` использует `package-lock.json`. Не удаляйте lock-файлы для устранения ошибок установки и не обновляйте зависимости без необходимости.

## 5. Подготовить PostgreSQL

Создайте локальную базу данных `aktiv` через pgAdmin либо SQL-консолью, подключившись к базе `postgres`:

```sql
CREATE DATABASE aktiv;
```

Если доступна команда `psql`, то же самое можно сделать из PowerShell:

```powershell
psql -h localhost -p 5432 -U postgres -d postgres -c "CREATE DATABASE aktiv;"
```

Если база уже существует, пропустите этот шаг. Не удаляйте и не пересоздавайте существующую базу при обновлении проекта.

## 6. Настроить локальные файлы `.env`

### Backend

```powershell
Set-Location "$HOME\Projects\AktivGUIMC\backend"
if (-not (Test-Path .env)) { New-Item -ItemType File .env }
notepad .env
```

Содержимое:

```dotenv
DATABASE_URL="postgresql://postgres:YOUR_PASSWORD@localhost:5432/aktiv?schema=public"
JWT_SECRET="YOUR_RANDOM_SECRET"
PORT=3000
```

Замените `YOUR_PASSWORD`, имя пользователя и порт на свои значения. Если пароль включает спецсимволы URI (например, `@`, `#`, `%`), закодируйте их в URL: `@` → `%40`, `#` → `%23`, `%` → `%25`.

Сгенерировать случайный секрет JWT можно командой:

```powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Вставьте полученное значение вместо `YOUR_RANDOM_SECRET`. Не меняйте рабочий секрет при каждом запуске — существующие токены перестанут действовать.

### Frontend

```powershell
Set-Location "$HOME\Projects\AktivGUIMC\frontend"
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
notepad .env
```

Содержимое:

```dotenv
VITE_API_URL=http://localhost:3000
```

Если меняете порт backend, обновите `VITE_API_URL`. После изменения `.env` перезапустите соответствующий процесс.

Переменные `VITE_*` доступны браузеру — не размещайте в них пароли и JWT-секреты. Реальные `.env` не должны попадать в Git.

## 7. Применить миграции и подготовить Prisma

Все команды Prisma выполняются **только из каталога backend**, после установки npm-зависимостей:

```powershell
Set-Location "$HOME\Projects\AktivGUIMC\backend"
npx prisma --version
npx prisma validate
npx prisma migrate deploy
npx prisma generate
npx prisma migrate status
```

- `validate` — проверка схемы.
- `migrate deploy` — применение уже существующих миграций, включая миграции данных.
- `generate` — генерация Prisma Client в `backend/src/generated/prisma`.
- `migrate status` — проверка состояния миграций.

На чистой базе применяются все миграции, на существующей — только отсутствующие. Схема находится в `backend/prisma/schema.prisma`, настройки — в `backend/prisma7.config.ts`.

Если нужно явно использовать локальный CLI и конфигурацию проекта, например при ошибке с Prisma 8:

```powershell
.\node_modules\.bin\prisma.cmd --version
.\node_modules\.bin\prisma.cmd migrate deploy --config prisma7.config.ts
.\node_modules\.bin\prisma.cmd generate --config prisma7.config.ts
```

Не выполняйте `prisma migrate reset` или принудительную синхронизацию схемы с потерей данных. Перед миграциями, изменяющими существующие данные, сделайте резервную копию.

## 8. Запустить backend

В первом PowerShell:

```powershell
Set-Location "$HOME\Projects\AktivGUIMC\backend"
npm run start:dev
```

Оставьте терминал открытым. По умолчанию API доступен по адресу `http://localhost:3000`.

Проверка из другого терминала:

```powershell
Invoke-RestMethod http://localhost:3000/
```

## 9. Запустить frontend

Во втором PowerShell:

```powershell
Set-Location "$HOME\Projects\AktivGUIMC\frontend"
npm run dev
```

Откройте `http://localhost:5173` в браузере.

В текущей конфигурации backend разрешает запросы с `http://localhost:5173`. Если этот порт занят, не переходите молча на другой порт: остановите старый процесс. При необходимости можно запретить автоматический выбор другого порта:

```powershell
npm run dev -- --port 5173 --strictPort
```

Для работы регистрации, новостей, мероприятий и панели управления должны быть запущены оба приложения и PostgreSQL.

## 10. Первый пользователь на чистой локальной базе

1. Откройте сайт и подайте заявку на вступление.
2. После одобрения обычным способом (Панель управления → Заявки на вступление) пользователь получает статус `ACTIVE` и профиль `Activist`.
3. Если на чистой базе ещё нет аккаунта, способного открыть панель управления, используйте Prisma Studio **только для своего тестового аккаунта на локальной БД**:

   ```powershell
   Set-Location "$HOME\Projects\AktivGUIMC\backend"
   npx prisma studio
   ```

   В таблице `User` найдите созданного пользователя, установите `status = ACTIVE`. В таблице `Activist` создайте запись с его `userId`, если такой записи ещё нет. Не изменяйте пароль или `passwordHash` вручную. После этого войдите на сайт.

Наличие активной учётной записи `User` без профиля `Activist` не делает человека активистом: он может отсутствовать в списках руководителей и организаторов.

Для создания первого мероприятия добавьте тип мероприятия в Панели управления → Управление мероприятиями и рейтингом. Баллы и коэффициенты берутся из его настроек.

Тестовые seed-скрипты существуют, но не запускаются автоматически при миграции. Не запускайте их на рабочей БД и не используйте их вместо регистрации пользователя.

## 11. Проверить сборку и остановить приложения

Перед отправкой изменений проверьте сборку затронутых частей.

```powershell
Set-Location "$HOME\Projects\AktivGUIMC\backend"
npm run build
npm run lint
```

```powershell
Set-Location "$HOME\Projects\AktivGUIMC\frontend"
npm run build
npm run lint
```

Для остановки приложений нажмите `Ctrl + C` в каждом терминале, где они запущены. PostgreSQL можно оставить запущенным.

## 12. Обновить проект после `git pull`

Сначала остановите frontend и backend. Из корня репозитория:

```powershell
Set-Location "$HOME\Projects\AktivGUIMC"
git status
git pull
git status
```

Если есть незакоммиченные изменения или конфликты, сначала разберитесь с ними. Не выполняйте команды принудительного удаления своей работы.

### Backend

```powershell
Set-Location "$HOME\Projects\AktivGUIMC\backend"
# Если изменились package.json или package-lock.json:
npm ci
# Если добавились миграции или менялась схема Prisma:
npx prisma validate
npx prisma migrate deploy
npx prisma generate
npx prisma migrate status
npm run start:dev
```

### Frontend

```powershell
Set-Location "$HOME\Projects\AktivGUIMC\frontend"
# Если изменились package.json или package-lock.json:
npm ci
npm run dev
```

Комментарии указывают, какие команды необходимы только при соответствующих изменениях. При сомнении можно выполнить весь этот набор. `npm ci` и миграции не требуется запускать перед каждым обычным стартом.

Если вы сами изменили `schema.prisma` при разработке, создайте новую миграцию в backend:

```powershell
npx prisma migrate dev --name descriptive_name
npx prisma generate
```

При `git pull` новую миграцию создавать не нужно: применяйте уже пришедшие миграции командой `migrate deploy`. Не редактируйте ранее применённые миграции.

## 13. Частые ошибки

| Ошибка | Что проверить |
|---|---|
| `EADDRINUSE`, порт 3000 занят | Уже запущенный backend или другой процесс |
| Vite сообщает о другом dev-процессе | Старый frontend на порту 5173 |
| `EPERM: operation not permitted` при `npm ci` | Остановите dev-серверы и процессы, использующие файлы `node_modules`, затем повторите установку |
| Prisma 8 вместо Prisma 7 | Перейдите в backend, выполните `npm ci`, проверьте локальный CLI |
| `auditLog`, `imageCrops` или другие поля отсутствуют в TypeScript | Проверьте актуальность schema.prisma, примените миграции и выполните `prisma generate`, перезапустите backend и при необходимости TypeScript Server в VS Code |
| `relation ... does not exist`, HTTP 500 | Проверьте `DATABASE_URL`, `prisma migrate status` и примените отсутствующие миграции |
| Не подключается PostgreSQL | Служба, порт, имя пользователя, пароль и существование БД |
| CORS или ошибки запросов frontend | Убедитесь, что оба приложения запущены, URL API соответствует порту backend, а адрес страницы — `http://localhost:5173` |

Узнать, какие процессы слушают порты 5173 и 3000:

```powershell
Get-NetTCPConnection -LocalPort 5173,3000 -State Listen -ErrorAction SilentlyContinue |
  Select-Object LocalAddress, LocalPort, OwningProcess,
    @{Name='ProcessName'; Expression={(Get-Process -Id $_.OwningProcess).ProcessName}}
```

Сначала остановите нужный процесс через `Ctrl + C` в его терминале. Если это невозможно, проверьте PID и только после этого завершите конкретный процесс (вместо `12345` подставьте проверенный PID):

```powershell
Get-CimInstance Win32_Process -Filter "ProcessId = 12345" |
  Select-Object ProcessId, Name, CommandLine
Stop-Process -Id 12345 -Force
```

Не завершайте все процессы Node.js вслепую. Не удаляйте БД для решения ошибок миграции.

## 14. Хранение фотографий и резервные копии

Фотографии новостей в текущей реализации хранятся в `backend/uploads/news/`, а PostgreSQL содержит ссылки и параметры кадрирования. Локальные файлы фотографий не синхронизируются с другом через Git.

Для полной резервной копии нужны и база PostgreSQL, и `backend/uploads/`. Желательно делать их при остановленном backend, чтобы база и файлы соответствовали друг другу.

Пример резервной копии перед миграцией из корня проекта:

```powershell
Set-Location "$HOME\Projects\AktivGUIMC"
$backup = Join-Path "$HOME\AktivBackups" (Get-Date -Format 'yyyyMMdd-HHmmss')
New-Item -ItemType Directory -Force $backup
pg_dump -h localhost -p 5432 -U postgres -Fc -f "$backup\aktiv.dump" aktiv
if ($LASTEXITCODE -ne 0) { throw 'Ошибка резервного копирования PostgreSQL' }
if (Test-Path backend\uploads) { Copy-Item backend\uploads "$backup\uploads" -Recurse }
```

Подставьте собственные параметры БД. Для `pg_dump` необходим каталог PostgreSQL `bin` в PATH (либо укажите полный путь). Храните резервные копии вне репозитория, ограничьте доступ к ним и периодически проверяйте восстановление на отдельной тестовой БД.

Запланированное production-окружение — один сервер, Docker и Nginx. Перед развёртыванием необходимы постоянные тома PostgreSQL и uploads, резервное копирование, HTTPS, настройки окружения и полноценная авторизация административных API. Инфраструктура и автоматические бэкапы пока являются отдельным этапом разработки.

## 15. Перед отправкой изменений в Git

```powershell
Set-Location "$HOME\Projects\AktivGUIMC"
git status
git diff --stat
```

В репозитории должны быть исходники, `package-lock.json`, схема Prisma и миграции. Не отправляйте реальные `.env`, пароли, JWT-секреты, `node_modules`, сборки, локальные дампы базы, uploads и сгенерированный Prisma Client. Проверьте, что соответствующие пути действительно игнорируются `.gitignore`, и что не добавлены ранее как отслеживаемые файлы.

## Быстрый запуск после первоначальной настройки

1. Убедитесь, что PostgreSQL запущен.
2. В первом PowerShell:

   ```powershell
   cd "$HOME\Projects\AktivGUIMC\backend"
   npm run start:dev
   ```

3. Во втором PowerShell:

   ```powershell
   cd "$HOME\Projects\AktivGUIMC\frontend"
   npm run dev
   ```

4. Откройте `http://localhost:5173`.

После `git pull` используйте раздел 12. Для обычного запуска переустанавливать зависимости или пересоздавать БД не требуется.
