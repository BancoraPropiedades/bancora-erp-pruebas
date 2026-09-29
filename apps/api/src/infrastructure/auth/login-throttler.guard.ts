import { Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import type { AuthenticatedUser } from './types';

/**
 * Límite de intentos para los endpoints que verifican una contraseña
 * (`POST /auth/login`, `POST /auth/cambiar-password`). Se aplica solo ahí
 * con `@UseGuards`, no a toda la API.
 *
 * La clave es IP + cuenta (email del body, o el Usuario de la sesión): un
 * atacante no puede probar contraseñas sin freno contra una cuenta, y un
 * compañero que se equivoca varias veces desde la misma oficina (misma IP
 * pública) no bloquea al resto del equipo. Almacenamiento en memoria —
 * alcanza con una sola réplica de la API (así se despliega en producción).
 */
@Injectable()
export class LoginThrottlerGuard extends ThrottlerGuard {
  protected override getTracker(req: Record<string, unknown>): Promise<string> {
    const body = req.body as { email?: unknown } | undefined;
    const user = req.user as AuthenticatedUser | undefined;
    const cuenta = user?.sub ?? (typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '-');
    return Promise.resolve(`${String(req.ip)}|${cuenta}`);
  }
}
