'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { apiGet, apiPost } from '@/shared/lib/api/client';
import { useSession } from '@/shared/lib/api/session';
import { estadoPropiedad } from '@/shared/lib/estado-propiedad';
import type { EstadoPropiedad } from '@/shared/lib/api/types';
import { formatFechaHora } from '@/shared/lib/format';
import { Badge, Button, Dialog, DialogBody, DialogContent, DialogFooter, DialogTrigger } from '@/shared/ui';
import styles from './revisar-web.module.css';

interface Revision {
  id: string;
  automatica: boolean;
  pendientes: number;
  revisadoEn: string;
  publicadasEnLaWeb: number;
  nuevas: { clave: string; feedId: number; titulo: string; precio: string | null; link: string | null }[];
  yaNoPublicadas: { clave: string; propiedadId: string; direccion: string; estado: EstadoPropiedad }[];
  preciosDistintos: { clave: string; propiedadId: string; direccion: string; operacion: string; enLaWeb: string; enBancora: string }[];
  estadoARevisar: { clave: string; propiedadId: string; direccion: string; estado: EstadoPropiedad }[];
}

type Accion = 'importar' | 'actualizar_precio' | 'cambiar_estado' | 'archivar' | 'ignorar';

const ficha = (id: string) => `/operacion-inmobiliaria/propiedades/${id}`;

const ESTADOS_SI_NO_SE_PUBLICA: { valor: EstadoPropiedad; etiqueta: string }[] = [
  { valor: 'VENDIDA', etiqueta: 'Vendida' },
  { valor: 'ALQUILADA', etiqueta: 'Alquilada' },
  { valor: 'RETIRADA', etiqueta: 'Retirada' },
  { valor: 'RESERVADA', etiqueta: 'Reservada' },
];

/**
 * Cambios en la página web (2026-11-12 diagnóstico; 2026-11-17 se aplican
 * desde acá, punto 6.2 del plan de mejoras). Compara lo publicado en
 * feed.bancorapropiedades.com.ar con Bancora. Cada diferencia se resuelve
 * con un botón (importar, tomar el precio de la web, cambiar el estado,
 * archivar) o se ignora; nada se aplica solo. La web se revisa sola cada
 * noche y, si hay diferencias, avisa en la campana (que abre esta ventana).
 */
export function RevisarWebButton() {
  const { usuario } = useSession();
  const router = useRouter();
  const pedidoDesdeCampana = useSearchParams().get('revisarWeb') === '1';
  const [abierto, setAbierto] = useState(false);
  const [revision, setRevision] = useState<Revision | null>(null);
  const [revisando, setRevisando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [ocupada, setOcupada] = useState<string | null>(null);
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [estados, setEstados] = useState<Record<string, EstadoPropiedad>>({});
  const huboCambios = useRef(false);

  // Desde la campana: /operacion-inmobiliaria/propiedades?revisarWeb=1
  useEffect(() => {
    if (pedidoDesdeCampana) setAbierto(true);
  }, [pedidoDesdeCampana]);

  useEffect(() => {
    if (!abierto) return;
    setError(null);
    setAviso(null);
    setErrores({});
    apiGet<Revision | { id: null }>('/importaciones/feed-propiedades/diagnostico/ultima')
      .then((r) => (r.id ? setRevision(r as Revision) : revisarAhora()))
      .catch((err) => setError(err instanceof Error ? err.message : 'No se pudo leer la última revisión.'));
  }, [abierto]);

  async function revisarAhora() {
    setRevisando(true);
    setError(null);
    setAviso(null);
    try {
      setRevision(await apiGet<Revision>('/importaciones/feed-propiedades/diagnostico'));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo leer la página web.');
    } finally {
      setRevisando(false);
    }
  }

  async function aplicar(clave: string, accion: Accion, estado?: EstadoPropiedad) {
    setOcupada(clave);
    setErrores((e) => Object.fromEntries(Object.entries(e).filter(([k]) => k !== clave)));
    try {
      const r = await apiPost<{ mensaje: string }>('/importaciones/feed-propiedades/diferencias/aplicar', { clave, accion, estado });
      setAviso(r.mensaje);
      if (accion !== 'ignorar') huboCambios.current = true;
      setRevision((rev) =>
        rev && {
          ...rev,
          pendientes: rev.pendientes - 1,
          nuevas: rev.nuevas.filter((d) => d.clave !== clave),
          yaNoPublicadas: rev.yaNoPublicadas.filter((d) => d.clave !== clave),
          preciosDistintos: rev.preciosDistintos.filter((d) => d.clave !== clave),
          estadoARevisar: rev.estadoARevisar.filter((d) => d.clave !== clave),
        },
      );
    } catch (err) {
      setErrores((e) => ({ ...e, [clave]: err instanceof Error ? err.message : 'No se pudo aplicar.' }));
    } finally {
      setOcupada(null);
    }
  }

  function cambiarAbierto(valor: boolean) {
    setAbierto(valor);
    if (!valor && huboCambios.current) {
      huboCambios.current = false;
      router.refresh();
    }
  }

  if (usuario?.rolAcceso !== 'administrador') return null;
  const d = revision;
  const sinNovedades = d && d.nuevas.length + d.yaNoPublicadas.length + d.preciosDistintos.length + d.estadoARevisar.length === 0;

  const acciones = (clave: string, botones: { accion: Accion; texto: string; estado?: EstadoPropiedad; principal?: boolean }[]) => (
    <span className={styles.acciones}>
      {botones.map((b) => (
        <Button
          key={b.accion}
          size="sm"
          variant={b.principal ? 'secondary' : 'ghost'}
          disabled={ocupada !== null}
          onClick={() => void aplicar(clave, b.accion, b.estado)}
        >
          {ocupada === clave && b.principal ? 'Aplicando…' : b.texto}
        </Button>
      ))}
    </span>
  );
  const errorDe = (clave: string) => errores[clave] && <span className={styles.errorFila}>{errores[clave]}</span>;

  return (
    <Dialog open={abierto} onOpenChange={cambiarAbierto}>
      <DialogTrigger asChild>
        <Button variant="ghost">Revisar cambios de la web</Button>
      </DialogTrigger>
      <DialogContent title="Cambios en la página web">
        <DialogBody>
          <p className={styles.intro}>
            Compara lo publicado en la web con lo cargado en Bancora. Cada diferencia se aplica con su botón o se ignora;{' '}
            <strong>nada cambia solo</strong>. La web se revisa sola todas las noches. Las archivadas no se cuentan.
          </p>
          {error && <p className={styles.error}>{error}</p>}
          {revisando && <p className={styles.cargando}>Leyendo la página web… puede tardar unos segundos.</p>}
          {!d && !error && !revisando && <p className={styles.cargando}>Cargando…</p>}
          {d && !revisando && (
            <>
              <p className={styles.resumen}>
                {d.publicadasEnLaWeb} publicadas en la web · revisado {formatFechaHora(d.revisadoEn)}
                {d.automatica ? ' (revisión automática)' : ''}
              </p>
              {aviso && <p className={styles.ok}>{aviso}</p>}
              {sinNovedades && <p className={styles.ok}>Todo coincide: no hay cambios para revisar.</p>}

              <Seccion titulo="Nuevas en la web" ayuda="Todavía no están en Bancora: «Importar» la trae con sus ofertas y fotos." cantidad={d.nuevas.length}>
                {d.nuevas.map((n) => (
                  <li key={n.clave}>
                    <span className={styles.dato}>
                      <span>{n.titulo}</span>
                      <span className={styles.detalle}>
                        {n.precio ?? 'Sin precio'}
                        {n.link && (
                          <>
                            {' · '}
                            <a href={n.link} target="_blank" rel="noopener noreferrer">
                              Ver en la web
                            </a>
                          </>
                        )}
                      </span>
                      {errorDe(n.clave)}
                    </span>
                    {acciones(n.clave, [
                      { accion: 'importar', texto: 'Importar', principal: true },
                      { accion: 'ignorar', texto: 'Ignorar' },
                    ])}
                  </li>
                ))}
              </Seccion>

              <Seccion
                titulo="Ya no se publican"
                ayuda="Se importaron de la web y ya no aparecen: elegí cómo quedó (se anota en su bitácora) o archivala."
                cantidad={d.yaNoPublicadas.length}
              >
                {d.yaNoPublicadas.map((p) => {
                  const elegido = estados[p.clave] ?? 'VENDIDA';
                  return (
                    <li key={p.clave}>
                      <span className={styles.dato}>
                        <span>
                          <Link href={ficha(p.propiedadId)}>{p.direccion}</Link>{' '}
                          <Badge variant={estadoPropiedad(p.estado).variante}>{estadoPropiedad(p.estado).etiqueta}</Badge>
                        </span>
                        {errorDe(p.clave)}
                      </span>
                      <span className={styles.acciones}>
                        <select
                          className={styles.selector}
                          value={elegido}
                          aria-label={`Nuevo estado de ${p.direccion}`}
                          onChange={(e) => setEstados((s) => ({ ...s, [p.clave]: e.target.value as EstadoPropiedad }))}
                        >
                          {ESTADOS_SI_NO_SE_PUBLICA.map((e) => (
                            <option key={e.valor} value={e.valor}>
                              {e.etiqueta}
                            </option>
                          ))}
                        </select>
                        {acciones(p.clave, [
                          { accion: 'cambiar_estado', texto: 'Cambiar estado', estado: elegido, principal: true },
                          { accion: 'archivar', texto: 'Archivar' },
                          { accion: 'ignorar', texto: 'Ignorar' },
                        ])}
                      </span>
                    </li>
                  );
                })}
              </Seccion>

              <Seccion
                titulo="Precio distinto"
                ayuda="La misma operación tiene otro precio o moneda en la web. «Usar el de la web» actualiza la oferta de Bancora."
                cantidad={d.preciosDistintos.length}
              >
                {d.preciosDistintos.map((p) => (
                  <li key={p.clave}>
                    <span className={styles.dato}>
                      <Link href={ficha(p.propiedadId)}>{p.direccion}</Link>
                      <span className={styles.detalle}>
                        {p.operacion}: web <strong>{p.enLaWeb}</strong> · Bancora {p.enBancora}
                      </span>
                      {errorDe(p.clave)}
                    </span>
                    {acciones(p.clave, [
                      { accion: 'actualizar_precio', texto: 'Usar el de la web', principal: true },
                      { accion: 'ignorar', texto: 'Ignorar' },
                    ])}
                  </li>
                ))}
              </Seccion>

              <Seccion
                titulo="Estado a revisar"
                ayuda="Siguen publicadas en la web pero en Bancora figuran vendidas, alquiladas o retiradas. Si la web tiene razón, pasala a disponible; si no, hay que despublicarla en la web."
                cantidad={d.estadoARevisar.length}
              >
                {d.estadoARevisar.map((p) => (
                  <li key={p.clave}>
                    <span className={styles.dato}>
                      <span>
                        <Link href={ficha(p.propiedadId)}>{p.direccion}</Link>{' '}
                        <Badge variant={estadoPropiedad(p.estado).variante}>{estadoPropiedad(p.estado).etiqueta}</Badge>
                      </span>
                      {errorDe(p.clave)}
                    </span>
                    {acciones(p.clave, [
                      { accion: 'cambiar_estado', texto: 'Pasar a disponible', principal: true },
                      { accion: 'ignorar', texto: 'Ignorar' },
                    ])}
                  </li>
                ))}
              </Seccion>
            </>
          )}
        </DialogBody>
        <DialogFooter>
          <Button variant="ghost" disabled={revisando} onClick={() => void revisarAhora()}>
            Revisar ahora
          </Button>
          <Button variant="secondary" onClick={() => cambiarAbierto(false)}>
            Cerrar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Seccion({ titulo, ayuda, cantidad, children }: { titulo: string; ayuda: string; cantidad: number; children: React.ReactNode }) {
  if (cantidad === 0) return null;
  return (
    <section className={styles.seccion}>
      <h3>
        {titulo} <span className={styles.cantidad}>{cantidad}</span>
      </h3>
      <p className={styles.ayuda}>{ayuda}</p>
      <ul className={styles.lista}>{children}</ul>
    </section>
  );
}
