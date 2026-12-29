import { IsBoolean } from 'class-validator';

export class SetNewsFeaturedDto {
  @IsBoolean()
  isFeatured!: boolean;
}