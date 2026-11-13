import {
  BarChartIcon,
  BuildingIcon,
  CalendarIcon,
  DollarSignIcon,
  HomeIcon,
  SettingsIcon,
  UserCheckIcon,
} from '@/shared/lib/icons';
import type { ComponentType, SVGProps } from 'react';

/**
 * Los cinco dominios principales del sistema (docs/01_SYSTEM_ARCHITECTURE.md
 * §5) son también la organización de navegación de primer nivel del
 * Navigation Shell. Cada uno apunta a una ruta placeholder — los
 * Workspaces y pantallas funcionales todavía no existen (ver README de
 * cada dominio en apps/api/src/domains).
 */
export interface DomainNavChild {
  slug: string;
  label: string;
  route: string;
  /** Solo se muestra a estos roles de acceso (sin definir = a todos). La API controla el acceso igual. */
  roles?: string[];
}

export interface DomainNavItem {
  slug: string;
  label: string;
  route: string;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  /**
   * Vistas propias del dominio que no tienen todavía su propio ítem de
   * primer nivel (docs — decisión: el riel queda fijo en 5 dominios +
   * Reportes, así que una vista nueva dentro de un dominio se suma acá
   * como desplegable en vez de sobrecargar el riel). Agregar una entrada
   * cuando se agregue una vista nueva y funcional a un dominio existente.
   */
  children?: DomainNavChild[];
}

export const DOMAIN_NAV_ITEMS: DomainNavItem[] = [
  {
    slug: 'comercial',
    label: 'Comercial',
    route: '/comercial',
    icon: UserCheckIcon,
    children: [
      { slug: 'contactos', label: 'Contactos', route: '/comercial/contactos' },
      { slug: 'leads', label: 'Leads', route: '/comercial/leads' },
    ],
  },
  {
    slug: 'operacion-inmobiliaria',
    label: 'Operación Inmobiliaria',
    route: '/operacion-inmobiliaria',
    icon: BuildingIcon,
  },
  { slug: 'financiero', label: 'Financiero', route: '/financiero', icon: DollarSignIcon },
  {
    slug: 'productividad',
    label: 'Productividad',
    route: '/productividad',
    icon: CalendarIcon,
    children: [
      { slug: 'tareas', label: 'Tareas', route: '/productividad/tareas' },
      { slug: 'resumen-tareas', label: 'Resumen de tareas', route: '/productividad/tareas/resumen' },
      { slug: 'agenda', label: 'Agenda', route: '/productividad/agenda' },
      { slug: 'notas', label: 'Mis notas', route: '/productividad/notas' },
      { slug: 'presentaciones', label: 'Presentaciones', route: '/productividad/presentaciones' },
      { slug: 'plantillas-presentacion', label: 'Plantillas de presentación', route: '/productividad/presentaciones/plantillas' },
    ],
  },
  {
    slug: 'plataforma',
    label: 'Plataforma',
    route: '/plataforma',
    icon: SettingsIcon,
    children: [
      { slug: 'mi-cuenta', label: 'Mi cuenta', route: '/plataforma/mi-cuenta' },
      { slug: 'usuarios', label: 'Usuarios', route: '/plataforma/usuarios', roles: ['administrador'] },
    ],
  },
];

/**
 * Pantalla de Inicio ("Hoy en Bancora", `app/page.tsx`) — primer ítem del
 * riel (2026-09-24: antes solo se llegaba entrando a la raíz del sitio, no
 * había forma de volver desde la navegación). No es un dominio: vive
 * aparte de `DOMAIN_NAV_ITEMS` y se marca activo solo en la ruta exacta.
 */
export const HOME_NAV_ITEM: DomainNavItem = {
  slug: 'inicio',
  label: 'Inicio',
  route: '/',
  icon: HomeIcon,
};

export const REPORTS_NAV_ITEM: DomainNavItem = {
  slug: 'reportes',
  label: 'Reportes',
  route: '/reportes',
  icon: BarChartIcon,
};
