'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { apiGet, apiPatch } from '@/shared/lib/api/client';
import type { CatalogoValor, Propiedad } from '@/shared/lib/api/types';
import { esCaracteristicaComercial } from '@/shared/lib/caracteristicas';
import { Badge, Button, Card } from '@/shared/ui';
import styles from './propiedad-detail.module.css';

/**
 * Pestaña Características (2026-10-10): las físicas del inmueble se marcan y
 * guardan acá; las comerciales (amoblado, acepta mascotas, apto crédito) se
 * muestran por Oferta y se editan desde cada Oferta.
 */
export function CaracteristicasPropiedad({ propiedad }: { propiedad: Propiedad }) {
  const router = useRouter();
  const [catalogo, setCatalogo] = useState<CatalogoValor[]>([]);
  const guardadas = useMemo(
    () => (propiedad.caracteristicas ?? []).map((c) => c.caracteristica.codigo),
    [propiedad.caracteristicas],
  );
  const [seleccion, setSeleccion] = useState<string[]>(guardadas);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [guardado, setGuardado] = useState(false);

  useEffect(() => {
    apiGet<CatalogoValor[]>('/catalogos/caracteristica_propiedad')
      .then((lista) => setCatalogo(lista.filter((c) => !esCaracteristicaComercial(c.codigo))))
      .catch(() => setCatalogo([]));
  }, []);

  useEffect(() => setSeleccion(guardadas), [guardadas]);

  const cambios =
    seleccion.length !== guardadas.length || seleccion.some((codigo) => !guardadas.includes(codigo));

  function alternar(codigo: string) {
    setGuardado(false);
    setSeleccion((prev) => (prev.includes(codigo) ? prev.filter((c) => c !== codigo) : [...prev, codigo]));
  }

  async function guardar() {
    setEnviando(true);
    setError(null);
    try {
      await apiPatch(`/propiedades/${propiedad.id}`, { caracteristicasCodigos: seleccion });
      setGuardado(true);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudieron guardar las características.');
    } finally {
      setEnviando(false);
    }
  }

  const ofertasVigentes = (propiedad.ofertas ?? []).filter((o) => !o.vigenteHasta);

  return (
    <div className={styles.grid}>
      <Card title="Del inmueble" className={styles.full}>
        <div className={styles.caracteristicas}>
          {catalogo.map((c) => {
            const activa = seleccion.includes(c.codigo);
            return (
              <button
                key={c.id}
                type="button"
                className={styles.caracteristica}
                data-activa={activa ? 'true' : 'false'}
                aria-pressed={activa}
                onClick={() => alternar(c.codigo)}
              >
                <span aria-hidden>{activa ? '✓' : '+'}</span>
                {c.etiqueta}
              </button>
            );
          })}
        </div>
        <div className={styles.bitacoraAcciones}>
          <span className={styles.ayudaNota}>
            {guardado && !cambios ? 'Guardado.' : 'Tocá para marcar o desmarcar; después guardá.'}
          </span>
          <Button variant="primary" size="sm" disabled={!cambios || enviando} onClick={guardar}>
            {enviando ? 'Guardando…' : 'Guardar características'}
          </Button>
        </div>
        {error && <p className={styles.errorNota}>{error}</p>}
      </Card>

      <Card title="Servicios">
        <p className={styles.descripcion}>{propiedad.servicios ?? 'Sin servicios cargados. Se editan desde “Editar”.'}</p>
      </Card>

      <Card title="Condiciones de cada operación">
        {ofertasVigentes.length === 0 ? (
          <p className={styles.empty}>Sin Ofertas vigentes.</p>
        ) : (
          <ul className={styles.list}>
            {ofertasVigentes.map((o) => (
              <li key={o.id} className={styles.row}>
                <Link href={`/operacion-inmobiliaria/ofertas/${o.id}`} className={styles.rowTitle}>
                  {o.operacion.etiqueta}
                </Link>
                <span className={styles.rowMeta}>
                  {o.caracteristicas?.length ? (
                    o.caracteristicas.map((c) => (
                      <Badge key={c.caracteristica.codigo} variant="neutral">
                        {c.caracteristica.codigo === 'amoblado' ? 'Con muebles' : c.caracteristica.etiqueta}
                      </Badge>
                    ))
                  ) : (
                    <span className={styles.ayudaNota}>Sin condiciones marcadas</span>
                  )}
                </span>
              </li>
            ))}
          </ul>
        )}
        <p className={styles.ayudaNota}>Amoblado, acepta mascotas y apto crédito se editan desde cada Oferta.</p>
      </Card>
    </div>
  );
}
