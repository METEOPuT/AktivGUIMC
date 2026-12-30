import {
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

export class SaveNewsDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(180)
  title!: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  excerpt?: string;

  @IsString()
  @IsNotEmpty()
  content!: string;

  @IsOptional()
  @IsIn(['DRAFT', 'SCHEDULED', 'PUBLISHED'])
  status?: 'DRAFT' | 'SCHEDULED' | 'PUBLISHED';

  @IsOptional()
  @IsString()
  publishAt?: string;

  @IsOptional()
  @IsString()
  keepImageUrls?: string;

  @IsOptional()
  @IsString()
  @MaxLength(10000)
  imageCrops?: string;
}