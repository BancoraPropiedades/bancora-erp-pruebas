import { IsEmail, IsString, MinLength } from 'class-validator';

/** Credenciales de login (feat/auth-mvp — docs/00_PROJECT_VISION.md §5.1). */
export class LoginDto {
  @IsEmail()
  email!: string;

  @IsString()
  @MinLength(1)
  password!: string;
}
