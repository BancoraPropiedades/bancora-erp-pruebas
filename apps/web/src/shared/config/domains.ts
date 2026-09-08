import {
  BarChartIcon,
  BuildingIcon,
  CalendarIcon,
  DollarSignIcon,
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
export interface DomainNavItem {
  slug: string;
  label: string;
  route: string;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
}

export const DOMAIN_NAV_ITEMS: DomainNavItem[] = [
  { slug: 'comercial', label: 'Comercial', route: '/comercial', icon: UserCheckIcon },
  {
    slug: 'operacion-inmobiliaria',
    label: 'Operación Inmobiliaria',
    route: '/operacion-inmobiliaria',
    icon: BuildingIcon,
  },
  { slug: 'financiero', label: 'Financiero', route: '/financiero', icon: DollarSignIcon },
  { slug: 'productividad', label: 'Productividad', route: '/productividad', icon: CalendarIcon },
  { slug: 'plataforma', label: 'Plataforma', route: '/plataforma', icon: SettingsIcon },
];

export const REPORTS_NAV_ITEM: DomainNavItem = {
  slug: 'reportes',
  label: 'Reportes',
  route: '/reportes',
  icon: BarChartIcon,
};
