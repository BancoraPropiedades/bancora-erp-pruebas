import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import * as argon2 from 'argon2';
import { AuditService } from '@infrastructure/audit/audit.service';
import { AccessRole } from '@infrastructure/permissions/access-role.enum';
import { PrismaService } from '@infrastructure/persistence/prisma.service';
import { generarPasswordTemporal, ReglaUsuarioError, validarCambioDeAcceso } from '../domain/usuarios-reglas';
import type { ActualizarUsuarioDto, CrearUsuarioDto } from '../infrastructure/dto/usuario.dto';

// Nunca `passwordHash`: este resultado viaja tal cual a la web.
const SELECT_GESTION = {
  id: true,
  nombreCompleto: true,
  email: true,
  rolAcceso: true,
  debeCambiarPassword: true,
  deletedAt: true,
  createdAt: true,
  googleCalendarConexion: { select: { googleEmail: true } },
} as const;

/**
 * Caso de uso: panel de Usuarios del administrador (2026-10-10, pedido del
 * usuario). Reemplaza al script `usuario:crear` para el día a día. Las
 * contraseñas las genera el sistema (temporal, se muestra una sola vez y el
 * Usuario debe cambiarla al entrar); nunca se guardan ni se auditan en claro.
 * Desactivar no borra: `deletedAt` corta el login y las sesiones abiertas en
 * el siguiente request (ver `JwtStrategy`).
 */
@Injectable()
export class UsuariosGestionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  listar() {
    return this.prisma.usuario.findMany({
      select: SELECT_GESTION,
      orderBy: [{ deletedAt: { sort: 'asc', nulls: 'first' } }, { nombreCompleto: 'asc' }],
    });
  }

  async crear(dto: CrearUsuarioDto, actorId: string) {
    const email = dto.email.trim().toLowerCase();
    const existente = await this.prisma.usuario.findUnique({ where: { email } });
    if (existente) {
      throw new ConflictException(
        existente.deletedAt
          ? `Ya existe un usuario desactivado con ${email}: reactivalo desde el listado.`
          : `Ya existe un usuario con ${email}.`,
      );
    }
    const passwordTemporal = generarPasswordTemporal();
    const usuario = await this.prisma.usuario.create({
      data: {
        nombreCompleto: dto.nombreCompleto.trim(),
        email,
        rolAcceso: dto.rolAcceso,
        passwordHash: await argon2.hash(passwordTemporal),
        debeCambiarPassword: true,
      },
      select: SELECT_GESTION,
    });
    this.registrar('usuario.creado', usuario.id, actorId, { email, rolAcceso: dto.rolAcceso });
    return { usuario, passwordTemporal };
  }

  async actualizar(id: string, dto: ActualizarUsuarioDto, actorId: string) {
    const actual = await this.obtener(id);
    const rolNuevo: string | undefined = dto.rolAcceso;
    if (rolNuevo && rolNuevo !== actual.rolAcceso) {
      await this.validar(actorId, actual, rolNuevo, false);
    }
    const usuario = await this.prisma.usuario.update({
      where: { id },
      data: { nombreCompleto: dto.nombreCompleto?.trim(), rolAcceso: dto.rolAcceso },
      select: SELECT_GESTION,
    });
    this.registrar('usuario.actualizado', id, actorId, { ...dto }, { nombreCompleto: actual.nombreCompleto, rolAcceso: actual.rolAcceso });
    return usuario;
  }

  async desactivar(id: string, actorId: string) {
    const actual = await this.obtener(id);
    if (actual.deletedAt) return this.prisma.usuario.findUniqueOrThrow({ where: { id }, select: SELECT_GESTION });
    await this.validar(actorId, actual, actual.rolAcceso, true);
    const usuario = await this.prisma.usuario.update({ where: { id }, data: { deletedAt: new Date() }, select: SELECT_GESTION });
    this.registrar('usuario.desactivado', id, actorId, { email: actual.email });
    return usuario;
  }

  async reactivar(id: string, actorId: string) {
    await this.obtener(id);
    const usuario = await this.prisma.usuario.update({ where: { id }, data: { deletedAt: null }, select: SELECT_GESTION });
    this.registrar('usuario.reactivado', id, actorId, { email: usuario.email });
    return usuario;
  }

  async restablecerPassword(id: string, actorId: string) {
    const actual = await this.obtener(id);
    if (actual.deletedAt) throw new BadRequestException('Reactivá el usuario antes de restablecer su contraseña.');
    const passwordTemporal = generarPasswordTemporal();
    await this.prisma.usuario.update({
      where: { id },
      data: { passwordHash: await argon2.hash(passwordTemporal), debeCambiarPassword: true },
    });
    this.registrar('usuario.password_restablecida', id, actorId, { email: actual.email });
    return { passwordTemporal };
  }

  private async obtener(id: string) {
    const usuario = await this.prisma.usuario.findUnique({ where: { id } });
    if (!usuario) throw new NotFoundException(`Usuario ${id} no existe.`);
    return usuario;
  }

  private async validar(actorId: string, actual: { id: string; rolAcceso: string }, rolNuevo: string, desactivar: boolean) {
    const administradoresActivos = await this.prisma.usuario.count({
      where: { rolAcceso: AccessRole.ADMINISTRADOR, deletedAt: null },
    });
    try {
      validarCambioDeAcceso({ actorId, objetivoId: actual.id, rolActual: actual.rolAcceso, rolNuevo, desactivar, administradoresActivos });
    } catch (error) {
      if (error instanceof ReglaUsuarioError) throw new BadRequestException(error.message);
      throw error;
    }
  }

  private registrar(action: string, entityId: string, actorId: string, after: Record<string, unknown>, before?: Record<string, unknown>) {
    this.audit.record({ actorId, actorType: 'user', action, entityType: 'Usuario', entityId, before, after, occurredAt: new Date() });
  }
}
