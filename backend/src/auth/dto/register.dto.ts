import {
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MinLength,
  MaxLength,
  IsDateString,
} from 'class-validator';

export class RegisterDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  surname: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  patronymic?: string;

  @IsEmail()
  @MaxLength(254)
  email: string;

  @IsString()
  @Matches(/^\+7 \(\d{3}\) \d{3}-\d{2}-\d{2}$/)
  phone: string;

  @IsString()
  @Matches(/^@?[A-Za-z0-9_]{5,32}$/)
  tg: string;

  @IsOptional()
  @IsDateString({ strict: true }, { message: 'Некорректная дата рождения' })
  birthDate?: string;

  @IsString()
  @MinLength(8)
  @MaxLength(128)
  password: string;
}