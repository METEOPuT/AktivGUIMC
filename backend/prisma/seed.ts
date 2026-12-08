import { PrismaClient } from '../src/generated/prisma/client.js';
import { PrismaPg } from '@prisma/adapter-pg';
import * as argon2 from 'argon2';
import dotenv from 'dotenv';

dotenv.config();

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error('DATABASE_URL не задан в переменных окружения');
}

// Создаем адаптер (как в PrismaService)
const adapter = new PrismaPg({ connectionString });

// Передаем адаптер в конструктор
const prisma = new PrismaClient({ adapter });

const firstNames = ['Иван', 'Петр', 'Алексей', 'Мария', 'Анна', 'Елена', 'Дмитрий', 'Сергей'];
const lastNames = ['Иванов', 'Петров', 'Смирнов', 'Кузнецов', 'Попов', 'Васильев', 'Соколов', 'Михайлов'];
const tgNames = ['@ivan', '@petr', '@alex', '@maria', '@anna', '@elena', '@dmitry', '@sergey'];

// Вспомогательная функция для случайной даты рождения (от 18 до 25 лет)
function getRandomBirthDate() {
  const year = 2000 + Math.floor(Math.random() * 5); // 2000 - 2004 год
  const month = Math.floor(Math.random() * 12); // 0 - 11
  const day = Math.floor(Math.random() * 28) + 1; // 1 - 28
  return new Date(year, month, day);
}

async function main() {
  console.log('Начинаем заполнение базы...');
  
  const passwordHash = await argon2.hash('password123');
  
  for (let i = 1; i <= 20; i++) {
    const randomName = firstNames[Math.floor(Math.random() * firstNames.length)];
    const randomLast = lastNames[Math.floor(Math.random() * lastNames.length)];
    const randomTg = tgNames[Math.floor(Math.random() * tgNames.length)] + i;
    
    // 1. Создаем User
    const user = await prisma.user.create({
      data: {
        email: `test${i}@mail.ru`,
        passwordHash,
        surname: randomLast,
        name: randomName,
        patronymic: 'Тестович',
        phone: `+7 (999) 000-00-${String(i).padStart(2, '0')}`,
        tg: randomTg,
        birthDate: getRandomBirthDate(),
        status: 'PENDING', // Сразу делаем активными
      },
    });
  }
  
  console.log('Успешно создано 20 пользователей!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });