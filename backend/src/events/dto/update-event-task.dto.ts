import { IsIn } from 'class-validator';

export type EventTaskStatusDto = 'TODO' | 'DONE' | 'NOT_DONE';

export class UpdateEventTaskDto {
  @IsIn(['TODO', 'DONE', 'NOT_DONE'])
  status!: EventTaskStatusDto;
}