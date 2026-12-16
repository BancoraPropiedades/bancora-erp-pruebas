'use client';

import * as RadixDialog from '@radix-ui/react-dialog';
import { ACCIONES_NUEVO, pedirNuevoContacto, useCrearNuevo } from '@/features/nuevo/nuevo';
import { TIPOS_OPERACION } from '@/shared/lib/consultas';
import { cargarEtiquetas } from '@/features/etiquetas/EtiquetasSelector';
import type { CatalogoValor } from '@/shared/lib/api/types';
import { leerRecientes, type Reciente, type TipoReciente } from '@/features/recientes/recientes';
import { NAV_AREAS, PANTALLAS_EXTRA, puedeVer } from '@/shared/config/domains';
import { apiGet } from '@/shared/lib/api/client';
import { useSession } from '@/shared/lib/api/session';
import {
  BuildingIcon,
  CalendarIcon,
  CheckCircleIcon,
  FileTextIcon,
  MoonIcon,
  PencilIcon,
  SearchIcon,
  SunIcon,
  TagIcon,
  UserCheckIcon,
  UsersIcon,
} from '@/shared/lib/icons';
import { useTheme } from 'next-themes';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState, type ComponentType, type SVGProps } from 'react';
import styles from './CommandPalette.module.css';

type Icono = ComponentType<SVGProps<SVGSVGElement>>;

interface Command {
  id: string;
  label: string;
  detalle?: string;
  type: string;
  icon: Icono;
  run: () => void;
}

type GrupoBusqueda =
  'contactos' | 'propiedades' | 'consultas' | 'tareas' | 'eventos' | 'interacciones' | 'notas';

interface ResultadoBusqueda {
  id: string;
  grupo: GrupoBusqueda;
  titulo: string;
  detalle: string;
  href: string;
}

const GRUPOS: Record<GrupoBusqueda, { etiqueta: string; icono: Icono }> = {
  contactos: { etiqueta: 'Contactos', icono: UsersIcon },
  propiedades: { etiqueta: 'Propiedades', icono: BuildingIcon },
  consultas: { etiqueta: 'Consultas', icono: UserCheckIcon },
  tareas: { etiqueta: 'Tareas', icono: CheckCircleIcon },
  eventos: { etiqueta: 'Agenda', icono: CalendarIcon },
  interacciones: { etiqueta: 'Interacciones', icono: FileTextIcon },
  notas: { etiqueta: 'Mis notas', icono: PencilIcon },
};
const ORDEN_GRUPOS = Object.keys(GRUPOS) as GrupoBusqueda[];

const RECIENTE: Record<TipoReciente, { etiqueta: string; icono: Icono }> = {
  contacto: { etiqueta: 'Contacto', icono: UsersIcon },
  consulta: { etiqueta: 'Consulta', icono: UserCheckIcon },
  propiedad: { etiqueta: 'Propiedad', icono: BuildingIcon },
  oferta: { etiqueta: 'Oferta', icono: TagIcon },
};
const MIN_CARACTERES = 2;

/** Sin mayúsculas ni acentos, como compara la API. */
const normalizar = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

export interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * Buscador general (Ctrl+K / el campo "Buscar o ir a…" del encabezado).
 * Desde 2026-11-17 (pedido del usuario) busca en todo el sistema: contactos,
 * propiedades, consultas, tareas, eventos, interacciones y las notas propias
 * (`GET /busqueda`), además de las pantallas del menú y el cambio de tema.
 * Desde la revisión de navegación (2026-11-17): sin texto muestra las fichas
 * vistas recientemente, y ofrece las altas de "+ Nuevo" ("nueva tarea"…).
 * Flechas para moverse, Enter para abrir.
 */
export function CommandPalette({ open, onOpenChange }: CommandPaletteProps) {
  const router = useRouter();
  const { roles, usuario } = useSession();
  const crearNuevo = useCrearNuevo();
  const [recientes, setRecientes] = useState<Reciente[]>([]);
  const [porTipo, setPorTipo] = useState<{ codigo: string; abiertas: number }[]>([]);
  const [etiquetas, setEtiquetas] = useState<CatalogoValor[]>([]);
  const { resolvedTheme, setTheme } = useTheme();
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const [resultados, setResultados] = useState<ResultadoBusqueda[]>([]);
  const [buscando, setBuscando] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  // Pantallas: las secciones y sus subpantallas (las que el rol puede ver).
  const pantallas: Command[] = useMemo(() => {
    const lista: Command[] = [];
    for (const area of NAV_AREAS) {
      if (!puedeVer(area.roles, roles)) continue;
      lista.push({
        id: `nav-${area.slug}`,
        label: area.label,
        type: 'Ir a',
        icon: area.icon,
        run: () => router.push(area.route),
      });
      for (const tab of area.tabs) {
        if (!puedeVer(tab.roles, roles) || tab.route === area.route) continue;
        lista.push({
          id: `nav-${area.slug}-${tab.slug}`,
          label: tab.label,
          detalle: area.label,
          type: 'Ir a',
          icon: area.icon,
          run: () => router.push(tab.route),
        });
      }
    }
    for (const p of PANTALLAS_EXTRA) {
      lista.push({
        id: `nav-${p.slug}`,
        label: p.label,
        detalle: p.detalle,
        type: 'Ir a',
        icon: p.icon,
        run: () => router.push(p.route),
      });
    }
    return lista;
  }, [router, roles]);

  const tema: Command = useMemo(
    () => ({
      id: 'toggle-theme',
      label: resolvedTheme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro',
      type: 'Acción',
      icon: resolvedTheme === 'dark' ? SunIcon : MoonIcon,
      run: () => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark'),
    }),
    [resolvedTheme, setTheme],
  );

  const altas: Command[] = useMemo(
    () =>
      ACCIONES_NUEVO.filter((a) => puedeVer(a.roles, roles)).map((a) => ({
        id: `nuevo-${a.tipo}`,
        label: `Nuevo: ${a.label}`,
        detalle: 'Crear',
        type: 'Crear',
        icon: a.icon,
        run: () => crearNuevo(a.tipo),
      })),
    [crearNuevo, roles],
  );

  const q = query.trim();
  const buscaEnSistema = q.length >= MIN_CARACTERES;

  // Resultados del sistema, con una pequeña espera para no pedir en cada tecla.
  useEffect(() => {
    if (!open || !buscaEnSistema) {
      setResultados([]);
      setBuscando(false);
      return;
    }
    let vigente = true;
    setBuscando(true);
    const timer = setTimeout(() => {
      apiGet<{ resultados: ResultadoBusqueda[] }>(`/busqueda?q=${encodeURIComponent(q)}`)
        .then((r) => vigente && setResultados(r.resultados))
        .catch(() => vigente && setResultados([]))
        .finally(() => vigente && setBuscando(false));
    }, 200);
    return () => {
      vigente = false;
      clearTimeout(timer);
    };
  }, [q, open, buscaEnSistema]);

  // Secciones a mostrar, en orden: pantallas que coinciden y después cada grupo del sistema.
  const secciones = useMemo(() => {
    const filtro = normalizar(q);
    const coincide = (c: Command) =>
      !filtro || normalizar(`${c.label} ${c.detalle ?? ''}`).includes(filtro);
    const comandos = [...pantallas, tema].filter(coincide);
    const lista: { titulo: string; comandos: Command[] }[] = [];
    // Sin texto: primero lo último que se abrió.
    if (!filtro && recientes.length) {
      lista.push({
        titulo: 'Vistos recientemente',
        comandos: recientes.map((r) => ({
          id: `reciente-${r.href}`,
          label: r.titulo,
          type: RECIENTE[r.tipo]?.etiqueta ?? 'Ficha',
          icon: RECIENTE[r.tipo]?.icono ?? FileTextIcon,
          run: () => router.push(r.href),
        })),
      });
    }
    // "nueva tarea", "nuevo contacto"…: también por la palabra "nuevo"/"nueva" o "crear".
    const altasVisibles = filtro
      ? altas.filter((c) => coincide(c) || normalizar(`nueva ${c.label.slice(7)}`).includes(filtro))
      : [];
    if (altasVisibles.length) lista.push({ titulo: 'Crear', comandos: altasVisibles });
    // "compra", "alquiler", "vender"…: acceso a las consultas abiertas de ese tipo (2026-11-24).
    if (filtro.length >= 3) {
      const tipos = TIPOS_OPERACION.filter((t) =>
        t.palabras.some(
          (p) =>
            p.startsWith(filtro) || filtro.startsWith(p) || normalizar(t.plural).includes(filtro),
        ),
      );
      if (tipos.length) {
        lista.push({
          titulo: 'Consultas por tipo',
          comandos: tipos.map((t) => {
            const n = porTipo.find((x) => x.codigo === t.codigo)?.abiertas;
            return {
              id: `tipo-${t.codigo}`,
              label: t.plural,
              detalle:
                n === undefined
                  ? 'Consultas abiertas'
                  : `${n} ${n === 1 ? 'consulta abierta' : 'consultas abiertas'}`,
              type: 'Consultas',
              icon: UserCheckIcon,
              run: () => router.push(`/comercial/consultas?tipo=${t.codigo}`),
            };
          }),
        });
      }
    }
    // "inversor", "propietario"…: contactos con esa etiqueta (2026-11-24).
    if (filtro.length >= 3) {
      const conEtiqueta = etiquetas
        .filter((e) => normalizar(e.etiqueta).includes(filtro))
        .slice(0, 4);
      if (conEtiqueta.length) {
        lista.push({
          titulo: 'Contactos por etiqueta',
          comandos: conEtiqueta.map((e) => ({
            id: `etiqueta-${e.codigo}`,
            label: `Contactos con la etiqueta «${e.etiqueta}»`,
            type: 'Etiqueta',
            icon: TagIcon,
            run: () => router.push(`/comercial/contactos?rol=${e.codigo}`),
          })),
        });
      }
    }
    // Sin texto: solo las secciones principales, para no mostrar una lista larguísima.
    const visibles = filtro ? comandos : comandos.filter((c) => !c.detalle);
    if (visibles.length)
      lista.push({ titulo: 'Pantallas', comandos: visibles.slice(0, filtro ? 6 : undefined) });
    for (const grupo of ORDEN_GRUPOS) {
      const delGrupo = resultados.filter((r) => r.grupo === grupo);
      if (!delGrupo.length) continue;
      lista.push({
        titulo: GRUPOS[grupo].etiqueta,
        comandos: delGrupo.map((r) => ({
          id: `${grupo}-${r.id}`,
          label: r.titulo,
          detalle: r.detalle,
          type: GRUPOS[grupo].etiqueta,
          icon: GRUPOS[grupo].icono,
          run: () => router.push(r.href),
        })),
      });
    }
    // ¿No está la persona? Crearla ahí mismo, con lo escrito (2026-11-24).
    if (q.length >= MIN_CARACTERES) {
      lista.push({
        titulo: 'No la encontrás',
        comandos: [
          {
            id: 'crear-contacto-consulta',
            label: `Crear contacto «${q}» con su consulta`,
            detalle: 'Contacto nuevo y lo que busca, en el mismo formulario',
            type: 'Crear',
            icon: UserCheckIcon,
            run: () => pedirNuevoContacto(q, true),
          },
          {
            id: 'crear-contacto',
            label: `Crear contacto «${q}»`,
            detalle: 'Solo los datos de la persona',
            type: 'Crear',
            icon: UsersIcon,
            run: () => pedirNuevoContacto(q, false),
          },
        ],
      });
    }
    return lista;
  }, [q, pantallas, tema, resultados, router, recientes, altas, porTipo, etiquetas]);

  const planos = useMemo(() => secciones.flatMap((s) => s.comandos), [secciones]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, open, resultados]);

  useEffect(() => {
    if (open) {
      setQuery('');
      setRecientes(leerRecientes(usuario?.id));
      apiGet<{ codigo: string; abiertas: number }[]>('/consultas/por-operacion')
        .then(setPorTipo)
        .catch(() => setPorTipo([]));
      void cargarEtiquetas().then(setEtiquetas);
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [open, usuario?.id]);

  // La opción activa siempre a la vista al moverse con las flechas.
  useEffect(() => {
    listRef.current
      ?.querySelector(`[data-indice="${activeIndex}"]`)
      ?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex]);

  function execute(index: number) {
    const cmd = planos[index];
    if (!cmd) return;
    cmd.run();
    onOpenChange(false);
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((i) => Math.min(i + 1, planos.length - 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((i) => Math.max(i - 1, 0));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      execute(activeIndex);
    }
  }

  let indice = -1;
  return (
    <RadixDialog.Root open={open} onOpenChange={onOpenChange}>
      <RadixDialog.Portal>
        <RadixDialog.Overlay className={styles.overlay}>
          <RadixDialog.Content className={styles.box} aria-describedby={undefined}>
            <RadixDialog.Title className="visually-hidden">Buscador</RadixDialog.Title>
            <div className={styles.inputRow}>
              <SearchIcon />
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={onKeyDown}
                placeholder="Buscar contactos, propiedades, consultas, tareas… o ir a una pantalla"
                autoComplete="off"
                aria-label="Buscar en todo el sistema"
              />
              <kbd>Esc</kbd>
            </div>
            <div className={styles.list} ref={listRef}>
              {secciones.map((seccion) => (
                <div key={seccion.titulo} role="group" aria-label={seccion.titulo}>
                  <div className={styles.grupo}>{seccion.titulo}</div>
                  {seccion.comandos.map((cmd) => {
                    indice++;
                    const i = indice;
                    const Icon = cmd.icon;
                    return (
                      <button
                        key={cmd.id}
                        type="button"
                        data-indice={i}
                        className={`${styles.item} ${i === activeIndex ? styles.active : ''}`}
                        onMouseEnter={() => setActiveIndex(i)}
                        onClick={() => execute(i)}
                      >
                        <span className={styles.itemIcon}>
                          <Icon />
                        </span>
                        <span className={styles.itemTexto}>
                          <span className={styles.itemText}>{cmd.label}</span>
                          {cmd.detalle && <span className={styles.itemDetalle}>{cmd.detalle}</span>}
                        </span>
                        <span className={styles.itemType}>{cmd.type}</span>
                      </button>
                    );
                  })}
                </div>
              ))}
              {buscando && <div className={styles.estado}>Buscando…</div>}
              {!buscando && planos.length === 0 && (
                <div className={styles.empty}>
                  {buscaEnSistema ? (
                    <>Sin resultados para &quot;{q}&quot;</>
                  ) : (
                    'Escribí al menos 2 letras para buscar en todo el sistema.'
                  )}
                </div>
              )}
            </div>
          </RadixDialog.Content>
        </RadixDialog.Overlay>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  );
}
