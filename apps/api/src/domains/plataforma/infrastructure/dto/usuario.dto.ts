import { IsEmail, IsEnum, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { AccessRole } from '@infrastructure/permissions/access-role.enum';

/** Alta de Usuario desde el panel (solo administrador). La contraseña la genera el sistema. */
export class CrearUsuarioDto {
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  nombreCompleto!: string;

  @IsEmail({}, { message: 'El email no es válido.' })
  @MaxLength(200)
  email!: string;

  @IsEnum(AccessRole, { message: 'Rol inválido.' })
  rolAcceso!: AccessRole;
}

export class ActualizarUsuarioDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  nombreCompleto?: string;

  @IsOptional()
  @IsEnum(AccessRole, { message: 'Rol inválido.' })
  rolAcceso?: AccessRole;
}
