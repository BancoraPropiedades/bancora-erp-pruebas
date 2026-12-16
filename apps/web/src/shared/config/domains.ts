import {
  BuildingIcon,
  CalendarIcon,
  CheckCircleIcon,
  DollarSignIcon,
  HomeIcon,
  MegaphoneIcon,
  SettingsIcon,
  UserCheckIcon,
  UsersIcon,
} from '@/shared/lib/icons';
import type { ComponentType, SVGProps } from 'react';

type Icono = ComponentType<SVGProps<SVGSVGElement>>;

/**
 * Navegación de dos niveles (revisión del 2026-11-17, pedido del usuario:
 * "las barras laterales se van a hacer infinitas"):
 * - Primer nivel: pocas áreas fijas en la barra lateral (`NAV_AREAS`).
 * - Segundo nivel: pestañas arriba de la página (`tabs`), iguales en todas
 *   las áreas. Un módulo nuevo se suma como pestaña de su área, NO como
 *   ítem nuevo de la barra.
 * Las rutas de cada pestaña son las páginas reales; la barra, las pestañas,
 * el menú del celular y el buscador (Ctrl+K) salen todos de acá.
 */
export interface NavTab {
  slug: string;
  label: string;
  route: string;
  /** Otras rutas que también marcan esta pestaña (ej. una conversación, dentro de Contactos). */
  tambienEn?: string[];
  /** Solo para estos roles (sin definir = todos). La API controla el acceso igual. */
  roles?: string[];
  /** Rutas con forma variable que también marcan esta pestaña (ej. la ficha `/financiero/<id>`). */
  coincide?: (ruta: string) => boolean;
}

export interface NavArea {
  slug: string;
  label: string;
  route: string;
  icon: Icono;
  /** Rutas que pertenecen al área (para marcarla activa). */
  prefijos: string[];
  tabs: NavTab[];
  roles?: string[];
}

export const NAV_AREAS: NavArea[] = [
  { slug: 'inicio', label: 'Inicio', route: '/', icon: HomeIcon, prefijos: [], tabs: [] },
  {
    slug: 'comercial',
    label: 'Comercial',
    route: '/comercial/consultas',
    icon: UserCheckIcon,
    prefijos: ['/comercial'],
    // Rediseño 2026-12 (maqueta, pantalla 4): las consultas por etapa son la
    // portada de Comercial; el panel de antes queda reemplazado por el tablero.
    tabs: [
      { slug: 'consultas', label: 'Consultas', route: '/comercial/consultas', tambienEn: ['/comercial'] },
      {
        slug: 'contactos',
        label: 'Contactos',
        route: '/comercial/contactos',
        tambienEn: ['/comercial/conversaciones'],
      },
    ],
  },
  {
    slug: 'propiedades',
    label: 'Propiedades',
    route: '/propiedades',
    icon: BuildingIcon,
    prefijos: ['/propiedades'],
    tabs: [
      { slug: 'listado', label: 'Propiedades', route: '/propiedades' },
      { slug: 'ofertas', label: 'Ofertas', route: '/propiedades/ofertas' },
      { slug: 'aumentos', label: 'Aumentos', route: '/propiedades/aumentos' },
      { slug: 'resumen', label: 'Resumen', route: '/propiedades/resumen' },
    ],
  },
  {
    slug: 'tesoreria',
    label: 'Tesorería',
    route: '/financiero',
    icon: DollarSignIcon,
    prefijos: ['/financiero'],
    // Rediseño 2026-12 (maqueta, pantalla 2): de 7 pestañas a 4. Las
    // pantallas de antes siguen existiendo y marcan la pestaña que las agrupa.
    tabs: [
      {
        slug: 'cobros',
        label: 'Cobros',
        route: '/financiero',
        tambienEn: ['/financiero/por-cobrar', '/financiero/recibos', '/financiero/cobranzas'],
      },
      {
        slug: 'pagos',
        label: 'Pagos',
        route: '/financiero/pagos',
        tambienEn: ['/financiero/liquidaciones', '/financiero/gastos', '/financiero/salida'],
      },
      {
        slug: 'cuentas',
        label: 'Cuentas',
        route: '/financiero/cuentas',
        // La ficha de una cuenta vive en /financiero/<id>.
        coincide: (ruta) => /^\/financiero\/[0-9a-f-]{36}(\/|$)/.test(ruta),
      },
      { slug: 'movimientos', label: 'Movimientos', route: '/financiero/movimientos' },
    ],
  },
  {
    slug: 'agenda-tareas',
    label: 'Agenda y tareas',
    route: '/productividad/tareas',
    icon: CalendarIcon,
    prefijos: ['/productividad/tareas', '/productividad/agenda', '/productividad/notas'],
    tabs: [
      { slug: 'tareas', label: 'Tareas', route: '/productividad/tareas' },
      { slug: 'agenda', label: 'Agenda', route: '/productividad/agenda' },
      { slug: 'notas', label: 'Mis notas', route: '/productividad/notas' },
    ],
  },
  {
    // Rediseño 2026-12 (maqueta "Rediseño Bancora ERP", pantalla 8): las
    // presentaciones salen de Agenda y tareas y pasan a un área propia. Las
    // rutas siguen siendo las mismas, para no romper enlaces ya enviados.
    slug: 'marketing',
    label: 'Marketing',
    route: '/productividad/presentaciones',
    icon: MegaphoneIcon,
    prefijos: ['/productividad/presentaciones'],
    tabs: [
      { slug: 'presentaciones', label: 'Presentaciones', route: '/productividad/presentaciones' },
      {
        slug: 'plantillas',
        label: 'Plantillas',
        route: '/productividad/presentaciones/plantillas',
      },
    ],
  },
  {
    slug: 'administracion',
    label: 'Administración',
    route: '/plataforma/usuarios',
    icon: SettingsIcon,
    prefijos: ['/plataforma/usuarios'],
    roles: ['administrador'],
    tabs: [{ slug: 'usuarios', label: 'Usuarios', route: '/plataforma/usuarios' }],
  },
];

/** Pantallas que no están en la barra ni en las pestañas, pero se encuentran con el buscador. */
export const PANTALLAS_EXTRA: {
  slug: string;
  label: string;
  detalle: string;
  route: string;
  icon: Icono;
}[] = [
  {
    slug: 'mi-cuenta',
    label: 'Mi cuenta',
    detalle: 'Perfil, contraseña y Google',
    route: '/plataforma/mi-cuenta',
    icon: UsersIcon,
  },
  {
    slug: 'resumen-tareas',
    label: 'Resumen de tareas',
    detalle: 'Agenda y tareas',
    route: '/productividad/tareas/resumen',
    icon: CheckCircleIcon,
  },
];

/** Accesos de la barra inferior del celular (el quinto botón, "Más", abre el menú completo). */
export const ACCESOS_MOVIL: {
  slug: string;
  label: string;
  route: string;
  icon: Icono;
  prefijos: string[];
}[] = [
  { slug: 'inicio', label: 'Inicio', route: '/', icon: HomeIcon, prefijos: [] },
  {
    slug: 'tareas',
    label: 'Tareas',
    route: '/productividad/tareas',
    icon: CheckCircleIcon,
    prefijos: ['/productividad/tareas'],
  },
  {
    slug: 'contactos',
    label: 'Contactos',
    route: '/comercial/contactos',
    icon: UsersIcon,
    prefijos: ['/comercial/contactos', '/comercial/conversaciones'],
  },
  {
    slug: 'propiedades',
    label: 'Propiedades',
    route: '/propiedades',
    icon: BuildingIcon,
    prefijos: ['/propiedades'],
  },
];

/** `ruta` es `prefijo` o está adentro (`/propiedades/x` sí, `/propiedadesx` no). */
export const estaEn = (ruta: string, prefijo: string) =>
  ruta === prefijo || ruta.startsWith(`${prefijo}/`);

export const puedeVer = (roles: string[] | undefined, delUsuario: string[]) =>
  !roles || roles.some((r) => delUsuario.includes(r));

/** El área de la ruta actual (Inicio solo en `/`). */
export function areaDeRuta(ruta: string): NavArea | undefined {
  if (ruta === '/') return NAV_AREAS[0];
  return NAV_AREAS.find((a) => a.prefijos.some((p) => estaEn(ruta, p)));
}

/** La pestaña activa: la de ruta más larga que contiene a la actual (así `/financiero/123` es Carteras y `/financiero/gastos` es Gastos). */
export function pestanaDeRuta(area: NavArea, ruta: string): NavTab | undefined {
  const porForma = area.tabs.find((t) => t.coincide?.(ruta));
  if (porForma) return porForma;
  let mejor: { tab: NavTab; largo: number } | undefined;
  for (const tab of area.tabs) {
    for (const r of [tab.route, ...(tab.tambienEn ?? [])]) {
      if (estaEn(ruta, r) && (!mejor || r.length > mejor.largo)) mejor = { tab, largo: r.length };
    }
  }
  return mejor?.tab;
}
