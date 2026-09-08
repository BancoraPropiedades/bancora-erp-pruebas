import { BadRequestException, createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';

/**
 * Identidad del actor humano detrás de una escritura, mientras no exista
 * login real (dominio Plataforma completo — ver notas en JwtStrategy y en
 * los controllers `@Public()` del CRM). Se lee del header `X-Usuario-Id`,
 * que el frontend envía a partir de un selector "actuando como" respaldado
 * por `GET /usuarios` (UsuariosService.listarActivos) — nunca se inventa un
 * uuid de sistema para no atribuir falsamente una acción a nadie.
 *
 * Mecanismo explícitamente temporal y reportado como tal (informe Etapa 3,
 * decisión D5): reemplazarlo por `@CurrentUser()` es el único cambio que
 * hará falta cuando el login exista, porque toda la Aplicación ya recibe
 * este valor como un simple `string` (un id de Usuario), no como parte del
 * contrato JWT.
 */
export const ActorId = createParamDecorator((_data: unknown, ctx: ExecutionContext): string => {
  const actorId = leerHeaderActor(ctx);
  if (!actorId) {
    throw new BadRequestException(
      'Falta el header X-Usuario-Id: toda escritura debe indicar qué Usuario la realiza (sin login real todavía).',
    );
  }
  return actorId;
});

/**
 * Variante para lecturas que pueden auditarse (docs/02_DATABASE_DESIGN.md
 * §29.5): a diferencia de `@ActorId()`, no falla si falta el header — una
 * lectura sin actor conocido simplemente no se audita (ver
 * `ConversacionesService`), en vez de bloquear la lectura o inventar un
 * actor.
 */
export const OptionalActorId = createParamDecorator((_data: unknown, ctx: ExecutionContext): string | undefined => {
  return leerHeaderActor(ctx);
});

function leerHeaderActor(ctx: ExecutionContext): string | undefined {
  const request = ctx.switchToHttp().getRequest<Request>();
  const header = request.headers['x-usuario-id'];
  const actorId = Array.isArray(header) ? header[0] : header;
  return actorId || undefined;
}
