export interface Activist {
  id: string;
  userId: string;
  photoUrl: string | null;
  rating: number;
  createdAt: string;
  user: {
    surname: string;
    name: string;
    patronymic: string | null;
    tg: string;
    email: string;
  };
}

export interface BirthdayUser {
  id: string;
  surname: string;
  name: string;
  patronymic: string | null;
  birthDate: string; // ISO строка
  activist: {
    photoUrl: string | null;
  } | null;
}