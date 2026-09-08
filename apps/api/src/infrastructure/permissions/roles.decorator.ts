import { SetMetadata } from '@nestjs/common';
import type { AccessRole } from './access-role.enum';

export const ROLES_KEY = 'roles';

/**
 * Declara qué roles de acceso pueden ejecutar un endpoint. Principio de
 * mínimo privilegio (docs/01_SYSTEM_ARCHITECTURE.md §15.3): un endpoint
 * sin `@Roles(...)` no otorga por sí solo acceso amplio — solo exige
 * autenticación (vía `JwtAuthGuard`); restringir por rol es una decisión
 * explícita de quien define el endpoint.
 */
export const Roles = (...roles: AccessRole[]) => SetMetadata(ROLES_KEY, roles);
