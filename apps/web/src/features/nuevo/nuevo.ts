'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, type ComponentType, type SVGProps } from 'react';
import {
  BellIcon,
  BuildingIcon,
  CalendarIcon,
  CheckCircleIcon,
  CreditCardIcon,
  DollarSignIcon,
  MegaphoneIcon,
  PencilIcon,
  UserCheckIcon,
  UsersIcon,
} from '@/shared/lib/icons';

/**
 * "+ Nuevo" (revisión de navegación, 2026-11-17): crear algo desde cualquier
 * pantalla sin tener que ir a buscar el botón. Cada alta sigue viviendo en
 * su pantalla; el menú lleva ahí con `?nuevo=<tipo>` y el botón de esa
 * pantalla se abre solo (`useAperturaRemota`). Si ya se está en la
 * pantalla, se le avisa con un evento, sin navegar. Las altas sin `ruta`
 * (la consulta en caliente) se abren encima de cualquier pantalla.
 */
export type TipoNuevo =
  | 'consulta'
  | 'cobro'
  | 'gasto'
  | 'tarea'
  | 'recordatorio'
  | 'evento'
  | 'nota'
  | 'contacto'
  | 'propiedad'
  | 'presentacion';

/** Roles que ven Tesorería (la API controla el acceso igual). */
export const ROLES_TESORERIA = ['administrador', 'administracion_contable'];

export const ACCIONES_NUEVO: {
  tipo: TipoNuevo;
  label: string;
  ruta?: string;
  /** La ruta ya es el alta (una pantalla propia), sin `?nuevo=`. */
  directa?: boolean;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  /** Solo para estos roles (sin definir = todos). */
  roles?: string[];
}[] = [
  { tipo: 'consulta', label: 'Consulta (alguien pregunta por una propiedad)', icon: UserCheckIcon },
  // Rediseño 2026-12: cobrar y registrar gastos desde cualquier pantalla.
  {
    tipo: 'cobro',
    label: 'Cobro (con su recibo)',
    ruta: '/financiero/recibos/nuevo',
    directa: true,
    icon: DollarSignIcon,
    roles: ROLES_TESORERIA,
  },
  {
    tipo: 'gasto',
    label: 'Gasto o pago a propietario',
    ruta: '/financiero/salida',
    directa: true,
    icon: CreditCardIcon,
    roles: ROLES_TESORERIA,
  },
  { tipo: 'tarea', label: 'Tarea', ruta: '/productividad/tareas', icon: CheckCircleIcon },
  { tipo: 'recordatorio', label: 'Recordatorio', ruta: '/productividad/tareas', icon: BellIcon },
  {
    tipo: 'evento',
    label: 'Evento en la agenda',
    ruta: '/productividad/agenda',
    icon: CalendarIcon,
  },
  { tipo: 'nota', label: 'Nota', ruta: '/productividad/notas', icon: PencilIcon },
  { tipo: 'contacto', label: 'Contacto', ruta: '/comercial/contactos', icon: UsersIcon },
  { tipo: 'propiedad', label: 'Propiedad', ruta: '/propiedades', icon: BuildingIcon },
  {
    tipo: 'presentacion',
    label: 'Presentación para un cliente',
    ruta: '/productividad/presentaciones',
    icon: MegaphoneIcon,
  },
];

const EVENTO = 'bancora:nuevo';
const EVENTO_CONTACTO = 'bancora:crear-contacto';

export interface PedidoNuevoContacto {
  /** Lo que se escribió en el buscador: nombre, o teléfono si son números. */
  texto: string;
  conConsulta: boolean;
}

/** Abre el alta de contacto encima de cualquier pantalla (desde el buscador, 2026-11-24). */
export function pedirNuevoContacto(texto: string, conConsulta: boolean) {
  window.dispatchEvent(
    new CustomEvent<PedidoNuevoContacto>(EVENTO_CONTACTO, { detail: { texto, conConsulta } }),
  );
}

/** Para el diálogo global de alta de contacto. */
export function useNuevoContactoPedido(abrir: (pedido: PedidoNuevoContacto) => void) {
  const abrirRef = useRef(abrir);
  abrirRef.current = abrir;
  useEffect(() => {
    const alPedir = (e: Event) => abrirRef.current((e as CustomEvent<PedidoNuevoContacto>).detail);
    window.addEventListener(EVENTO_CONTACTO, alPedir);
    return () => window.removeEventListener(EVENTO_CONTACTO, alPedir);
  }, []);
}
const PARAMETRO = 'nuevo';

/** Abre el alta de ese tipo: en la misma pantalla con un evento, en otra navegando. */
export function useCrearNuevo(): (tipo: TipoNuevo) => void {
  const router = useRouter();
  const pathname = usePathname();
  return useCallback(
    (tipo: TipoNuevo) => {
      const accion = ACCIONES_NUEVO.find((a) => a.tipo === tipo);
      if (!accion) return;
      if (accion.directa && accion.ruta) router.push(accion.ruta);
      else if (!accion.ruta || pathname === accion.ruta)
        window.dispatchEvent(new CustomEvent(EVENTO, { detail: tipo }));
      else router.push(`${accion.ruta}?${PARAMETRO}=${tipo}`);
    },
    [router, pathname],
  );
}

/**
 * Para el botón de alta de una pantalla: se abre si la URL trae
 * `?nuevo=<tipo>` (y lo saca de la URL, para que recargar no lo vuelva a
 * abrir) o si llega el evento. Sin `tipo` no hace nada (ej. el mismo botón
 * usado dentro de una ficha).
 */
export function useAperturaRemota(tipo: TipoNuevo | undefined, abrir: () => void): void {
  const abrirRef = useRef(abrir);
  abrirRef.current = abrir;

  useEffect(() => {
    if (!tipo) return;
    const url = new URL(window.location.href);
    if (url.searchParams.get(PARAMETRO) === tipo) {
      url.searchParams.delete(PARAMETRO);
      window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
      abrirRef.current();
    }
    const alPedir = (e: Event) => {
      if ((e as CustomEvent<TipoNuevo>).detail === tipo) abrirRef.current();
    };
    window.addEventListener(EVENTO, alPedir);
    return () => window.removeEventListener(EVENTO, alPedir);
  }, [tipo]);
}
