import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsDateString,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';

export type EventContribution =
  | 'PARTICIPANT'
  | 'AUTHOR'
  | 'DISTINGUISHED';

export class CreateEventTaskDto {
  @IsString()
  @MinLength(1)
  @MaxLength(180)
  title!: string;

  @IsOptional()
  @IsDateString()
  dueAt?: string;

  @IsInt()
  @Min(0)
  sortOrder!: number;
}

export class AddEventTaskDto {
  @IsString()
  @MinLength(1)
  @MaxLength(180)
  title!: string;

  @IsOptional()
  @IsDateString()
  dueAt?: string;
}

export class CreateEventParticipantDto {
  @IsUUID()
  activistId!: string;

  @IsIn(['PARTICIPANT', 'AUTHOR', 'DISTINGUISHED'])
  contribution!: EventContribution;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  eventRole?: string;
}

export class CreateEventDto {
  @IsString()
  @MinLength(1)
  @MaxLength(180)
  title!: string;

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  description?: string;

  @IsOptional()
  @IsString()
  @MaxLength(250)
  location?: string;

  @IsInt()
  points!: number;

  @IsDateString()
  startsAt!: string;

  @IsDateString()
  endsAt!: string;

  @IsUUID()
  typeId!: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(200)
  @ValidateNested({ each: true })
  @Type(() => CreateEventTaskDto)
  tasks?: CreateEventTaskDto[];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(300)
  @ValidateNested({ each: true })
  @Type(() => CreateEventParticipantDto)
  participants?: CreateEventParticipantDto[];
}