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
  Max,
  Matches,
  Min,
  MinLength,
  ValidateNested,
  ValidateIf,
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

  @IsOptional()
  @IsUUID()
  assigneeActivistId?: string;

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

  @IsString()
  @MinLength(1)
  @MaxLength(5000)
  description!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(250)
  location!: string;

  @IsDateString({ strict: true })
  @Matches(/T\d{2}:\d{2}.*(?:Z|[+-]\d{2}:\d{2})$/)
  startsAt!: string;

  @IsDateString({ strict: true })
  @Matches(/T\d{2}:\d{2}.*(?:Z|[+-]\d{2}:\d{2})$/)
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
export class SaveEventTypeRatingDto {
  @IsInt()
  @Min(-100000)
  @Max(100000)
  defaultPoints!: number;

  @IsInt()
  @Min(0)
  @Max(1000)
  orgPercent!: number;

  @IsInt()
  @Min(0)
  @Max(1000)
  activeOrgPercent!: number;

  @IsInt()
  @Min(0)
  @Max(1000)
  authorPercent!: number;
}

export class UpdateEventPointsDto {
  @IsInt()
  @Min(-100000)
  @Max(100000)
  points!: number;
}


export class UpdateEventCoefficientsDto {
  @ValidateIf((_object, value) => value !== undefined)
  @IsInt()
  @Min(0)
  @Max(1000)
  orgPercent?: number;

  @ValidateIf((_object, value) => value !== undefined)
  @IsInt()
  @Min(0)
  @Max(1000)
  activeOrgPercent?: number;

  @ValidateIf((_object, value) => value !== undefined)
  @IsInt()
  @Min(0)
  @Max(1000)
  authorPercent?: number;
}

export class SaveEventTypeDto extends SaveEventTypeRatingDto {
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  name!: string;
}
