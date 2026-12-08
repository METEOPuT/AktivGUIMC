export interface PendingApplication {
  id: string;
  surname: string;
  name: string;
  patronymic: string | null;
  email: string;
  phone: string;
  tg: string;
  birthDate: string | null;
  createdAt: string;
}