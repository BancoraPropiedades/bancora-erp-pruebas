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
