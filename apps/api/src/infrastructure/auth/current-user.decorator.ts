import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import type { AuthenticatedUser } from './types';

/**
 * Inyecta el usuario autenticado (resuelto por `JwtStrategy`) en el
 * handler de un controller. Debe usarse solo en endpoints protegidos por
 * `JwtAuthGuard` (es decir, no marcados con `@Public()`).
 */
export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthenticatedUser => {
    const request = ctx.switchToHttp().getRequest<Request & { user: AuthenticatedUser }>();
    return request.user;
  },
);

/**
 * Identidad del actor humano detrás de una escritura, resuelta
 * exclusivamente desde `request.user.sub` (feat/auth-mvp — reemplaza al
 * extinto `@ActorId()`, que la leía de un header `X-Usuario-Id`
 * controlado por el cliente). Mismo tipo de retorno (`string`) que
 * `@ActorId()` tenía, así que ningún service de Aplicación necesitó
 * cambiar su firma — solo el borde del controller.
 */
export const CurrentUserId = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): string => {
    const request = ctx.switchToHttp().getRequest<Request & { user: AuthenticatedUser }>();
    return request.user.sub;
  },
);

/**
 * Variante para lecturas que pueden auditarse (docs/02_DATABASE_DESIGN.md
 * §29.5): a diferencia de `@CurrentUserId()`, no asume que `request.user`
 * exista — en un endpoint todavía `@Public()` simplemente no hay actor
 * conocido, y la lectura no se audita (ver `ConversacionesService`), en
 * vez de bloquear la lectura o inventar un actor.
 */
export const OptionalCurrentUserId = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): string | undefined => {
    const request = ctx.switchToHttp().getRequest<Request & { user?: AuthenticatedUser }>();
    return request.user?.sub;
  },
);
