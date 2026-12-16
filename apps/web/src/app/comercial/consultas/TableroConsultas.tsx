'use client';

import clsx from 'clsx';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ConsultaRapidaDialog,
  EVENTO_CONSULTA_CREADA,
} from '@/features/consulta-rapida/ConsultaRapidaDialog';
import { apiGet } from '@/shared/lib/api/client';
import type { Consulta } from '@/shared/lib/api/types';
import { useUsuarios } from '@/shared/lib/api/useUsuarios';
import { infoTipoOperacion, TIPOS_OPERACION } from '@/shared/lib/consultas';
import { varianteEstado } from '@/shared/lib/estado-variant';
import { formatDiaCorto, formatMonto } from '@/shared/lib/format';
import { Badge, Button, DataTable, dataTable } from '@/shared/ui';
import styles from './tablero.module.css';

type Vista = 'abiertas' | 'sin-agente' | 'cerradas';
type Forma = 'tablero' | 'lista';

const VISTAS: { clave: Vista; etiqueta: string }[] = [
  { clave: 'abiertas', etiqueta: 'Abiertas' },
  { clave: 'sin-agente', etiqueta: 'Sin agente' },
  { clave: 'cerradas', etiqueta: 'Cerradas' },
];

/** Columnas del tablero, en el orden del embudo (catálogo `estado_consulta`). */
const ETAPAS_ABIERTAS = ['nueva', 'contactada', 'activa', 'propuesta', 'negociacion', 'pausada'];
const ETAPAS_CERRADAS = ['ganada', 'perdida'];
const NOMBRE_COLUMNA: Record<string, string> = {
  nueva: 'Nuevas',
  contactada: 'Contactadas',
  activa: 'Buscando opciones',
  propuesta: 'Propuesta',
  negociacion: 'En negociación',
  pausada: 'Pausadas',
  ganada: 'Concretadas',
  perdida: 'Perdidas',
};

const CLAVE_FORMA = 'bancora-consultas-forma';

/** Links viejos (`?vista=ganadas`, `?vista=todas`…) caen en la vista que los contiene. */
function vistaDe(valor: string | null): Vista {
  if (valor === 'sin-agente') return 'sin-agente';
  if (valor === 'cerradas' || valor === 'ganadas' || valor === 'perdidas') return 'cerradas';
  return 'abiertas';
}

const DIA = 86_400_000;
const diasDesde = (iso: string) => {
  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  const dia = new Date(iso.slice(0, 10) + 'T00:00:00');
  return Math.round((hoy.getTime() - dia.getTime()) / DIA);
};

/** "hoy", "ayer", "hace 3 días" o la fecha. */
function antiguedad(iso: string): string {
  const d = diasDesde(iso);
  if (d <= 0) return 'hoy';
  if (d === 1) return 'ayer';
  if (d < 7) return `hace ${d} días`;
  return formatDiaCorto(iso);
}

/** Nueva y sin respuesta desde antes de ayer: hay que contestarle. */
const atrasada = (c: Consulta) => c.estado.codigo === 'nueva' && diasDesde(c.fecha) >= 2;

/** Zona y presupuesto; si no hay, el comienzo de lo que contó. */
function detalle(c: Consulta): string {
  const partes = [
    c.ubicacionBuscada,
    c.presupuestoMonto
      ? `${infoTipoOperacion(c.operacionBuscada?.codigo)?.captacion ? '' : 'hasta '}${formatMonto(c.presupuestoMonto, c.presupuestoMoneda?.codigo)}`
      : null,
  ].filter(Boolean);
  if (partes.length) return partes.join(' · ');
  return c.observaciones?.slice(0, 80) ?? '';
}

const iniciales = (nombre: string) =>
  nombre
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');

/**
 * Consultas por etapa (rediseño 2026-12, pantalla 4 de la maqueta): un
 * tablero con una columna por etapa del embudo, o la misma información en
 * lista. Filtros: abiertas / sin agente / cerradas y qué buscan.
 */
export function TableroConsultas() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const vista = vistaDe(params.get('vista'));
  const tipo = infoTipoOperacion(params.get('tipo'));
  const { usuarios } = useUsuarios();

  const [forma, setForma] = useState<Forma>('tablero');
  const [consultas, setConsultas] = useState<Consulta[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const guardada = window.localStorage.getItem(CLAVE_FORMA);
    if (guardada === 'lista' || guardada === 'tablero') setForma(guardada);
  }, []);
  const elegirForma = (f: Forma) => {
    setForma(f);
    window.localStorage.setItem(CLAVE_FORMA, f);
  };

  const cargar = useCallback(() => {
    const op = tipo ? `&operacion=${tipo.codigo}` : '';
    const pedidos =
      vista === 'cerradas'
        ? ETAPAS_CERRADAS.map((e) => apiGet<Consulta[]>(`/consultas?estadoCodigo=${e}${op}`))
        : [
            apiGet<Consulta[]>(
              `/consultas?abiertas=true${vista === 'sin-agente' ? '&sinAgente=true' : ''}${op}`,
            ),
          ];
    Promise.all(pedidos)
      .then((listas) => {
        setConsultas(listas.flat());
        setError(null);
      })
      .catch((e: unknown) =>
        setError(e instanceof Error ? e.message : 'No se pudieron cargar las consultas.'),
      );
  }, [vista, tipo]);

  useEffect(() => {
    cargar();
    const alVolver = () => document.visibilityState === 'visible' && cargar();
    document.addEventListener('visibilitychange', alVolver);
    window.addEventListener(EVENTO_CONSULTA_CREADA, cargar);
    return () => {
      document.removeEventListener('visibilitychange', alVolver);
      window.removeEventListener(EVENTO_CONSULTA_CREADA, cargar);
    };
  }, [cargar]);

  const cambiar = (cambios: { vista?: Vista; tipo?: string | null }) => {
    const p = new URLSearchParams();
    const v = cambios.vista ?? vista;
    const t = cambios.tipo === undefined ? tipo?.codigo : cambios.tipo;
    if (v !== 'abiertas') p.set('vista', v);
    if (t) p.set('tipo', t);
    setConsultas(null);
    router.replace(`${pathname}${p.size ? `?${p.toString()}` : ''}`, { scroll: false });
  };

  const nombreAgente = (id: string | null) =>
    id ? (usuarios.find((u) => u.id === id)?.nombreCompleto ?? '') : '';

  const columnas = useMemo(() => {
    if (!consultas) return [];
    const etapas = vista === 'cerradas' ? ETAPAS_CERRADAS : ETAPAS_ABIERTAS;
    return etapas
      .map((codigo) => ({
        codigo,
        nombre: NOMBRE_COLUMNA[codigo] ?? codigo,
        items: consultas.filter((c) => c.estado.codigo === codigo),
      }))
      .filter((col) => col.codigo !== 'pausada' || col.items.length > 0);
  }, [consultas, vista]);

  const ordenadas = useMemo(
    () =>
      consultas
        ? [...consultas].sort(
            (a, b) =>
              ETAPAS_ABIERTAS.concat(ETAPAS_CERRADAS).indexOf(a.estado.codigo) -
                ETAPAS_ABIERTAS.concat(ETAPAS_CERRADAS).indexOf(b.estado.codigo) ||
              b.fecha.localeCompare(a.fecha),
          )
        : [],
    [consultas],
  );

  const hayFiltros = vista !== 'abiertas' || Boolean(tipo);

  return (
    <div>
      <div className={styles.encabezado}>
        <h1>
          Consultas
          {consultas && vista !== 'cerradas' && (
            <span className={styles.cuenta}>{consultas.length}</span>
          )}
        </h1>
        <div className={styles.botones}>
          <Link href="/comercial/contactos?nuevo=contacto" className={styles.botonSecundario}>
            Nuevo contacto
          </Link>
          <ConsultaRapidaDialog trigger={<Button variant="primary">+ Nueva consulta</Button>} />
        </div>
      </div>

      <div className={styles.barra}>
        <div className={styles.filtros}>
          <div className={styles.segmento} role="group" aria-label="Qué consultas ver">
            {VISTAS.map((v) => (
              <button
                key={v.clave}
                type="button"
                className={clsx(v.clave === vista && styles.segmentoActivo)}
                aria-pressed={v.clave === vista}
                onClick={() => cambiar({ vista: v.clave })}
              >
                {v.etiqueta}
              </button>
            ))}
          </div>
          <select
            aria-label="Qué buscan"
            value={tipo?.codigo ?? ''}
            onChange={(e) => cambiar({ tipo: e.target.value || null })}
          >
            <option value="">Qué buscan: todos</option>
            {TIPOS_OPERACION.map((t) => (
              <option key={t.codigo} value={t.codigo}>
                {t.boton}
              </option>
            ))}
          </select>
        </div>
        <div className={styles.segmento} role="group" aria-label="Cómo verlas">
          {(['tablero', 'lista'] as const).map((f) => (
            <button
              key={f}
              type="button"
              className={clsx(f === forma && styles.segmentoActivo)}
              aria-pressed={f === forma}
              onClick={() => elegirForma(f)}
            >
              {f === 'tablero' ? 'Tablero' : 'Lista'}
            </button>
          ))}
        </div>
      </div>

      {error && <p className={styles.error}>{error}</p>}

      {consultas === null && !error ? (
        <p className={styles.cargando}>Cargando…</p>
      ) : consultas && consultas.length === 0 ? (
        <div className={styles.vacio}>
          <p>No hay consultas con estos filtros.</p>
          {hayFiltros && (
            <Button variant="ghost" size="sm" onClick={() => cambiar({ vista: 'abiertas', tipo: null })}>
              Quitar filtros
            </Button>
          )}
        </div>
      ) : forma === 'tablero' ? (
        <div className={styles.tablero}>
          {columnas.map((col) => (
            <section key={col.codigo} className={styles.columna} aria-label={col.nombre}>
              <h2 className={styles.columnaTitulo}>
                {col.nombre}
                <span>{col.items.length}</span>
              </h2>
              {col.items.map((c) => {
                const agente = nombreAgente(c.agenteAsignadoId);
                const tarde = atrasada(c);
                return (
                  <Link
                    key={c.id}
                    href={`/comercial/consultas/${c.id}`}
                    className={clsx(
                      styles.tarjeta,
                      (tarde || !c.agenteAsignadoId) && vista !== 'cerradas' && styles.tarjetaAlerta,
                    )}
                  >
                    <span className={styles.tarjetaFila}>
                      <b>{c.contacto?.nombreCompleto ?? 'Sin nombre'}</b>
                      <span className={clsx(styles.edad, tarde && styles.edadTarde)}>
                        {antiguedad(c.fecha)}
                      </span>
                    </span>
                    {c.operacionBuscada && (
                      <span>
                        <Badge variant={infoTipoOperacion(c.operacionBuscada.codigo)?.variante ?? 'neutral'}>
                          {c.operacionBuscada.etiqueta}
                        </Badge>
                      </span>
                    )}
                    {detalle(c) && <span className={styles.detalle}>{detalle(c)}</span>}
                    {c.agenteAsignadoId ? (
                      <span className={styles.agente}>
                        <span className={styles.avatar} aria-hidden>
                          {iniciales(agente)}
                        </span>
                        {agente}
                      </span>
                    ) : (
                      vista !== 'cerradas' && (
                        <span className={styles.sinAgente}>Sin agente · asignar</span>
                      )
                    )}
                  </Link>
                );
              })}
            </section>
          ))}
        </div>
      ) : (
        <DataTable minWidth={760}>
          <thead>
            <tr>
              <th>Contacto</th>
              <th>Qué busca</th>
              <th>Detalle</th>
              <th>Etapa</th>
              <th>La sigue</th>
            </tr>
          </thead>
          <tbody>
            {ordenadas.map((c) => (
              <tr key={c.id}>
                <td>
                  <Link href={`/comercial/consultas/${c.id}`}>
                    {c.contacto?.nombreCompleto ?? 'Sin nombre'}
                  </Link>
                  <span className={clsx(dataTable.secundario, atrasada(c) && styles.edadTarde)}>
                    {antiguedad(c.fecha)}
                  </span>
                </td>
                <td>{c.operacionBuscada?.etiqueta ?? '—'}</td>
                <td>{detalle(c) || '—'}</td>
                <td>
                  <Badge variant={varianteEstado(c.estado.codigo)}>{c.estado.etiqueta}</Badge>
                </td>
                <td className={c.agenteAsignadoId ? undefined : styles.sinAgente}>
                  {nombreAgente(c.agenteAsignadoId) || 'Sin agente'}
                </td>
              </tr>
            ))}
          </tbody>
        </DataTable>
      )}
    </div>
  );
}
