import { Injectable, type CanActivate, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { IS_PUBLIC_KEY } from '../auth/public.decorator';
import type { AuthenticatedUser } from '../auth/types';
import type { AccessRole } from './access-role.enum';
import { ROLES_KEY } from './roles.decorator';

/**
 * Verifica que el usuario autenticado tenga alguno de los roles de acceso
 * requeridos por `@Roles(...)`. Se ejecuta siempre después de
 * `JwtAuthGuard` — nunca reemplaza la validación de autenticación, solo
 * agrega la de autorización (docs/01_SYSTEM_ARCHITECTURE.md §15.5: ambas
 * capas se validan siempre).
 *
 * Excepción explícita para `@Public()` (bug encontrado y corregido al
 * implementar docs/03_TECHNICAL_SPEC_FINANCIAL_SLICE_1.md): sin esta
 * excepción, un endpoint `@Public()` que además declara `@Roles(...)`
 * queda inaccesible para todo el mundo — `JwtAuthGuard` no llena
 * `request.user` en un endpoint público, así que este guard rechazaba
 * *cualquier* request con 403, incluso uno que debería pasar sin
 * autenticación. Ningún controller existente combinaba `@Public()` con
 * `@Roles(...)` hasta Financiero, así que esta corrección no cambia el
 * comportamiento de ningún endpoint ya en uso — deja los `@Roles(...)`
 * de Financiero declarados y listos, sin efecto real de autorización
 * mientras el endpoint siga público (mismo estado temporal que el resto
 * del sistema — ver `docs/03_TECHNICAL_SPEC_FINANCIAL_SLICE_1.md` sección S.1).
 */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const requiredRoles = this.reflector.getAllAndOverride<AccessRole[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!requiredRoles || requiredRoles.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest<Request & { user?: AuthenticatedUser }>();
    const user = request.user;
    if (!user) {
      return false;
    }

    return requiredRoles.some((role) => user.roles.includes(role));
  }
}
