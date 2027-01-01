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
    departments?: {
      department: { id: string; name: string; color: string };
    }[];
  };
}

export interface DashboardMember {
  userId: string;
  photoUrl: string | null;
  rating: number;

  user: {
    name: string;
    surname: string;
  };
}

export interface DashboardEvent {
  id: string;
  title: string;
  startsAt: string;
  endsAt: string;
  status: 'PREPARATION' | 'IN_PROGRESS';
  type: { name: string };
  points: number;

  tasks: {
    id: string;
    title: string;
    dueAt: string | null;
  }[];
}

export interface ActivistDashboard {
  departments: {
    name: string;
    roles: string[];
  }[];

  ranking: DashboardMember[];

  awards: {
    id: string;
    title: string;
    date: string;
    points: number;
  }[];

  events: DashboardEvent[];
}

export interface BirthdayUser {
  id: string;
  surname: string;
  name: string;
  patronymic: string | null;
  birthDate: string;

  activist: {
    photoUrl: string | null;
  } | null;

  departments: {
    department: {
      id: string;
      name: string;
      color: string;
    };
  }[];
}