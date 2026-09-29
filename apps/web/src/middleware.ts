import { NextResponse, type NextRequest } from 'next/server';
import { ACCESS_TOKEN_COOKIE, API_INTERNAL_URL, REFRESH_TOKEN_COOKIE } from '@/shared/lib/api/config';

/** Se renueva un poco antes del vencimiento real, para que no venza a mitad del render. */
const MARGEN_SEGUNDOS = 30;

/**
 * Sesión del lado del servidor (2026-09-24). Las pantallas que leen desde
 * Server Components reenvían el access token a la API (`api/server.ts`),
 * pero ese token dura 15 minutos: acá, antes de armar cada página, si falta
 * o está por vencer se renueva con la cookie de refresh — igual que hace
 * `client.ts` en el navegador ante un 401 — y el token nuevo se usa en
 * este mismo request y se le devuelve al navegador. Sin sesión alguna,
 * redirige a /login antes de tocar datos (la guardia de
 * `NavigationShell` sigue existiendo del lado del cliente).
 *
 * Solo decodifica el `exp` del JWT para decidir si renovar; la validación
 * real de la firma la sigue haciendo la API en cada request.
 */
export async function middleware(request: NextRequest) {
  if (!venceProntoOAusente(request.cookies.get(ACCESS_TOKEN_COOKIE)?.value)) {
    return NextResponse.next();
  }

  const refresh = request.cookies.get(REFRESH_TOKEN_COOKIE)?.value;
  if (!refresh) return redirigirALogin(request);

  let respuesta: Response;
  try {
    respuesta = await fetch(`${API_INTERNAL_URL}/auth/refresh`, {
      method: 'POST',
      headers: { Cookie: `${REFRESH_TOKEN_COOKIE}=${refresh}` },
      cache: 'no-store',
    });
  } catch {
    // API caída: se deja pasar y la página muestra su propio error, en vez
    // de expulsar al usuario de una sesión que puede seguir siendo válida.
    return NextResponse.next();
  }
  if (!respuesta.ok) return redirigirALogin(request);

  const setCookies = leerSetCookies(respuesta.headers);
  const nuevoAccess = setCookies
    .map((c) => c.split(';')[0]!)
    .find((c) => c.startsWith(`${ACCESS_TOKEN_COOKIE}=`))
    ?.slice(ACCESS_TOKEN_COOKIE.length + 1);
  if (!nuevoAccess) return NextResponse.next();

  // Para los Server Components de este mismo request…
  request.cookies.set(ACCESS_TOKEN_COOKIE, nuevoAccess);
  const res = NextResponse.next({ request: { headers: request.headers } });
  // …y para el navegador, tal cual la API la emitió (mismos atributos HttpOnly/SameSite/Domain).
  for (const cookie of setCookies) res.headers.append('set-cookie', cookie);
  return res;
}

function venceProntoOAusente(token: string | undefined): boolean {
  if (!token) return true;
  try {
    const base64 = token.split('.')[1]!.replace(/-/g, '+').replace(/_/g, '/');
    const { exp } = JSON.parse(atob(base64)) as { exp?: number };
    return typeof exp !== 'number' || exp - MARGEN_SEGUNDOS < Date.now() / 1000;
  } catch {
    return true;
  }
}

function leerSetCookies(headers: Headers): string[] {
  if (typeof headers.getSetCookie === 'function') return headers.getSetCookie();
  const unico = headers.get('set-cookie');
  return unico ? unico.split(/,(?=\s*[^;,\s]+=)/) : [];
}

function redirigirALogin(request: NextRequest) {
  return NextResponse.redirect(new URL('/login', request.url));
}

export const config = {
  // Todo menos /login, /api (el proxy hacia la API: login y refresh pasan
  // por ahí todavía sin sesión — si el middleware los interceptara,
  // redirigiría a /login y el login sería imposible), los assets de Next
  // y cualquier archivo estático (con extensión).
  matcher: ['/((?!api(?:/|$)|login|_next/static|_next/image|.*\\..*).*)'],
};
