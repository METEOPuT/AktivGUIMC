export interface Event {
  id: string;
  title: string;
  description: string | null;
  location: string | null;
  coverUrl: string | null;
  points: number;
  startsAt: string;
  endsAt: string;
  status: 'PREPARATION' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
  type: {
    name: string;
  };
  _count: {
    participants: number;
  };
}