# Aktiv

Репозиторий проекта студенческой организации «Актив».

Инструкция для Windows: проверка инструментов, клонирование репозитория, настройка PostgreSQL и локальный запуск frontend/backend.

## 1. Необходимые программы

- **Node.js 26.x** (npm входит в установщик)
- **Git for Windows**
- **PostgreSQL 19.x**
- Visual Studio Code — необязательно
- pgAdmin — необязательно, удобный графический клиент PostgreSQL

Если не уверены, установлены они или нет, чекните 2 пункт

Скачать:
- https://nodejs.org/
- https://git-scm.com/download/win
- https://www.postgresql.org/download/windows/ (установку делайте аккуратно, он должен быть запущен и вы должны знать пароль и все данные к БД)
- https://code.visualstudio.com/

React, Vite, NestJS, Prisma и остальные npm-пакеты отдельно глобально устанавливать не нужно — они устанавливаются из lock-файлов проекта.

## 2. Проверить установленные зависимости

Откройте PowerShell и выполните:

```powershell
node --version
npm --version
git --version
psql --version
```

Ожидается Node.js версии `v26.x`; остальные команды должны вывести версии соответствующих инструментов.

Если команда не распознаётся, установите программу и перезапустите PowerShell. Если `psql` не найден, PostgreSQL может быть установлен, но его папка `bin` не добавлена в `PATH`. Важно, чтобы сервер PostgreSQL был установлен и запущен.

## 3. Клонировать репозиторий

```powershell
New-Item -ItemType Directory -Force "$HOME\Projects"
Set-Location "$HOME\Projects"
git clone https://github.com/METEOPuT/AktivGUIMC.git
Set-Location AktivGUIMC
```

Проверить, что клонирование прошло успешно:

```powershell
git status
git remote -v
```

Должна отображаться текущая ветка (обычно `main`) и URL GitHub.

Если репозиторий уже клонирован, не выполняйте `git clone` повторно:

```powershell
Set-Location "$HOME\Projects\AktivGUIMC"
git pull
git status
```

## 4. Установить npm-зависимости

Установка выполняется отдельно в frontend и backend. `npm ci` устанавливает версии из lock-файла.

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

Если `npm ci` завершился ошибкой, проверьте версии Node.js/npm и убедитесь, что команда выполняется в папке с `package-lock.json`.

## 5. Подготовить PostgreSQL

При установке PostrgreSQL будьте внимательны. Убедитесь, что сервер PostgreSQL запущен. Создайте базу данных `aktiv` через pgAdmin либо SQL-консолью:

```sql
CREATE DATABASE aktiv;
```

Если база уже создана, этот шаг пропустите.

## 6. Настроить локальный `.env`

Создайте файл окружения backend:

```powershell
Set-Location "$HOME\Projects\AktivGUIMC\backend"
New-Item -ItemType File -Force .env
notepad .env
```

Укажите строку подключения, заменив пользователя и пароль на свои:

```dotenv
DATABASE_URL="postgresql://postgres:YOUR_PASSWORD@localhost:5432/aktiv?schema=public"
JWT_SECRET="любая_длинная_случайная_строка"
```

Если у PostgreSQL другой порт или пользователь, подставьте соответствующие значения.

Создайте файл окружения frontend:

```powershell
Set-Location "$HOME\Projects\AktivGUIMC\frontend"
New-Item -ItemType File -Force .env
notepad .env
```

Укажите строку подключения, заменив пользователя и пароль на свои:

```dotenv
VITE_API_URL=http://localhost:3000
```

**Важно:** `.env` содержит секреты. Не добавляйте его в Git и не публикуйте пароль.

## 7. Применить миграции и подготовить Prisma

Из каталога `backend` выполните:

```powershell
npx prisma migrate deploy
npx prisma generate
```

Первая команда применяет миграции к базе, вторая генерирует Prisma Client.

При ошибке подключения проверьте, что PostgreSQL запущен, база `aktiv` существует, а `DATABASE_URL` в `backend\.env` корректен.

## 8. Запустить backend

Откройте первое окно PowerShell:

```powershell
Set-Location "$HOME\Projects\AktivGUIMC\backend"
npm run start:dev
```

Оставьте окно открытым. Backend обычно слушает порт `3000`, если он не переопределён переменной окружения.

## 9. Запустить frontend

Откройте второе окно PowerShell:

```powershell
Set-Location "$HOME\Projects\AktivGUIMC\frontend"
npm run dev
```

Vite выведет локальный URL, обычно:

```text
http://localhost:5173
```

Откройте этот адрес в браузере. Для работы регистрации должны быть запущены оба процесса.

## 10. Проверить Git и не отправить лишнее

```powershell
Set-Location "$HOME\Projects\AktivGUIMC"
git status
```

Перед коммитом убедитесь, что в изменения не попали `.env`, пароли, `node_modules`, локальные дампы базы и другие генерируемые/секретные файлы.

## 11. Остановить приложения

В каждом терминале, где запущен frontend или backend, нажмите `Ctrl + C`.

## Быстрый запуск после первоначальной настройки

После перезагрузки компьютера:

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

4. Откройте URL Vite, показанный в терминале.

`npm ci` и миграции не требуется выполнять при каждом запуске. После `git pull` повторно устанавливайте зависимости, если изменились lock-файлы, и применяйте миграции, если в репозитории появились новые.
