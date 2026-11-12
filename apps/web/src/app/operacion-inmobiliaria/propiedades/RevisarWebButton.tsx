'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { apiGet } from '@/shared/lib/api/client';
import { useSession } from '@/shared/lib/api/session';
import { estadoPropiedad } from '@/shared/lib/estado-propiedad';
import type { EstadoPropiedad } from '@/shared/lib/api/types';
import { formatFechaHora } from '@/shared/lib/format';
import { Badge, Button, Dialog, DialogBody, DialogContent, DialogFooter, DialogTrigger } from '@/shared/ui';
import styles from './revisar-web.module.css';

interface Diagnostico {
  revisadoEn: string;
  publicadasEnLaWeb: number;
  nuevas: { feedId: number; titulo: string; precio: string | null; link: string | null }[];
  yaNoPublicadas: { propiedadId: string; direccion: string; estado: EstadoPropiedad }[];
  preciosDistintos: { propiedadId: string; direccion: string; operacion: string; enLaWeb: string; enBancora: string }[];
  estadoARevisar: { propiedadId: string; direccion: string; estado: EstadoPropiedad }[];
}

const ficha = (id: string) => `/operacion-inmobiliaria/propiedades/${id}`;

/**
 * Diagnóstico de la página web (2026-11-12, fase 6 del plan de mejoras):
 * compara lo publicado en feed.bancorapropiedades.com.ar con lo cargado en
 * Bancora, sin modificar nada. La importación solo trae propiedades nuevas;
 * esto muestra lo que cambió en la web para decidir qué hacer con cada una.
 */
export function RevisarWebButton() {
  const { usuario } = useSession();
  const [abierto, setAbierto] = useState(false);
  const [diagnostico, setDiagnostico] = useState<Diagnostico | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!abierto) return;
    setDiagnostico(null);
    setError(null);
    apiGet<Diagnostico>('/importaciones/feed-propiedades/diagnostico')
      .then(setDiagnostico)
      .catch((err) => setError(err instanceof Error ? err.message : 'No se pudo leer la página web.'));
  }, [abierto]);

  if (usuario?.rolAcceso !== 'administrador') return null;
  const d = diagnostico;
  const sinNovedades =
    d && d.nuevas.length + d.yaNoPublicadas.length + d.preciosDistintos.length + d.estadoARevisar.length === 0;

  return (
    <Dialog open={abierto} onOpenChange={setAbierto}>
      <DialogTrigger asChild>
        <Button variant="ghost">Revisar cambios de la web</Button>
      </DialogTrigger>
      <DialogContent title="Cambios en la página web">
        <DialogBody>
          <p className={styles.intro}>
            Compara lo publicado en la web con lo cargado en Bancora. <strong>No modifica nada</strong>: cada diferencia se
            resuelve a mano desde la ficha de la propiedad. Las archivadas no se cuentan.
          </p>
          {error && <p className={styles.error}>{error}</p>}
          {!d && !error && <p className={styles.cargando}>Leyendo la página web… puede tardar unos segundos.</p>}
          {d && (
            <>
              <p className={styles.resumen}>
                {d.publicadasEnLaWeb} publicadas en la web · revisado {formatFechaHora(d.revisadoEn)}
              </p>
              {sinNovedades && <p className={styles.ok}>Todo coincide: no hay cambios para revisar.</p>}

              <Seccion titulo="Nuevas en la web" ayuda="Todavía no están en Bancora: se traen con «Importar del feed»." cantidad={d.nuevas.length}>
                {d.nuevas.map((n) => (
                  <li key={n.feedId}>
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
                  </li>
                ))}
              </Seccion>

              <Seccion
                titulo="Ya no se publican"
                ayuda="Se importaron de la web y ya no aparecen: ¿se vendieron, se alquilaron o se retiraron? Actualizá su estado o archivalas."
                cantidad={d.yaNoPublicadas.length}
              >
                {d.yaNoPublicadas.map((p) => (
                  <li key={p.propiedadId}>
                    <Link href={ficha(p.propiedadId)}>{p.direccion}</Link>
                    <Badge variant={estadoPropiedad(p.estado).variante}>{estadoPropiedad(p.estado).etiqueta}</Badge>
                  </li>
                ))}
              </Seccion>

              <Seccion
                titulo="Precio distinto"
                ayuda="La misma operación tiene otro precio o moneda en la web. Si el de la web es el correcto, editá la oferta."
                cantidad={d.preciosDistintos.length}
              >
                {d.preciosDistintos.map((p, i) => (
                  <li key={`${p.propiedadId}-${i}`}>
                    <Link href={ficha(p.propiedadId)}>{p.direccion}</Link>
                    <span className={styles.detalle}>
                      {p.operacion}: web {p.enLaWeb} · Bancora {p.enBancora}
                    </span>
                  </li>
                ))}
              </Seccion>

              <Seccion
                titulo="Estado a revisar"
                ayuda="Siguen publicadas en la web pero en Bancora figuran vendidas, alquiladas o retiradas."
                cantidad={d.estadoARevisar.length}
              >
                {d.estadoARevisar.map((p) => (
                  <li key={p.propiedadId}>
                    <Link href={ficha(p.propiedadId)}>{p.direccion}</Link>
                    <Badge variant={estadoPropiedad(p.estado).variante}>{estadoPropiedad(p.estado).etiqueta}</Badge>
                  </li>
                ))}
              </Seccion>
            </>
          )}
        </DialogBody>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setAbierto(false)}>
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
