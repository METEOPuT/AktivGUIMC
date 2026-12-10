import { PrismaClient } from '../src/generated/prisma/client.js';
import { PrismaPg } from '@prisma/adapter-pg';
import dotenv from 'dotenv';

dotenv.config();

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error('DATABASE_URL не задан');

const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter });

async function main() {
  console.log('Начинаем создание мероприятий...');

  // 1. Создаем типы мероприятий
  const types = ['Выезд', 'Спорт', 'Мастер-класс', 'Пост в канале', 'Развлекательное', 'Штраф'];
  const typeMap: Record<string, string> = {};

  for (const typeName of types) {
    const type = await prisma.eventType.upsert({
      where: { name: typeName },
      update: {},
      create: { name: typeName },
    });
    typeMap[typeName] = type.id;
  }
  console.log('Типы мероприятий созданы.');

  // 2. Данные для 10 мероприятий
  const now = new Date();
  const eventsData = [
    { title: 'Осенний выезд актива', type: 'Выезд', points: 200, daysOffset: 7, durationHours: 48, location: 'База отдыха "Лесная"', status: 'PREPARATION' as const },
    { title: 'Сбор макулатуры', type: 'Спорт', points: 50, daysOffset: -10, durationHours: 3, location: 'Главный корпус', status: 'COMPLETED' as const },
    { title: 'Мастер-класс по монтажу', type: 'Мастер-класс', points: 100, daysOffset: 2, durationHours: 2, location: 'Ауд. 512', status: 'PREPARATION' as const },
    { title: 'Пост про набор', type: 'Пост в канале', points: 30, daysOffset: -2, durationHours: 1, location: 'Telegram', status: 'COMPLETED' as const },
    { title: 'Квиз "Что? Где? Когда?"', type: 'Развлекательное', points: 150, daysOffset: 14, durationHours: 3, location: 'Актовый зал', status: 'PREPARATION' as const },
    { title: 'Штраф за просрочку дедлайна', type: 'Штраф', points: -50, daysOffset: -5, durationHours: 1, location: 'Онлайн', status: 'COMPLETED' as const },
    { title: 'Волейбол между отделами', type: 'Спорт', points: 120, daysOffset: 0, durationHours: 2, location: 'Спортзал', status: 'IN_PROGRESS' as const },
    { title: 'Съемка промо-ролика', type: 'Мастер-класс', points: 250, daysOffset: 5, durationHours: 6, location: 'Медиацентр', status: 'PREPARATION' as const },
    { title: 'Новогодний корпоратив', type: 'Развлекательное', points: 300, daysOffset: 20, durationHours: 5, location: 'Кафе "Уют"', status: 'PREPARATION' as const },
    { title: 'Отмененная экскурсия', type: 'Выезд', points: 100, daysOffset: -15, durationHours: 4, location: 'Музей', status: 'CANCELLED' as const },
  ];

  // 3. Создаем мероприятия
  for (const data of eventsData) {
    const startsAt = new Date(now.getTime() + data.daysOffset * 24 * 60 * 60 * 1000);
    const endsAt = new Date(startsAt.getTime() + data.durationHours * 60 * 60 * 1000);

    await prisma.event.create({
      data: {
        title: data.title,
        typeId: typeMap[data.type],
        points: data.points,
        startsAt,
        endsAt,
        location: data.location,
        status: data.status,
        description: `Это тестовое описание для мероприятия "${data.title}".`,
      },
    });
  }

  console.log('✅ Успешно создано 10 мероприятий!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });