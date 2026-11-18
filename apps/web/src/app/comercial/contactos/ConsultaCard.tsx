'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { apiGet, apiPatch } from '@/shared/lib/api/client';
import type { Consulta, Oferta, OrigenDato } from '@/shared/lib/api/types';
import { varianteEstado } from '@/shared/lib/estado-variant';
import { formatDia, formatMonto } from '@/shared/lib/format';
import { Badge, Button, Card, ProvenanceTag } from '@/shared/ui';
import { EditarConsultaButton } from './EditarConsultaButton';
import styles from './contacto-detail.module.css';

/** Un campo mostrado junto a su proveniencia (docs/00_6_DATA_PHILOSOPHY.md §18.6) — solo si la Consulta tiene un valor para él. */
const CAMPOS: {
  clave: keyof Consulta;
  provKey: string;
  etiqueta: string;
  formatear?: (c: Consulta) => string;
}[] = [
  {
    clave: 'operacionBuscada',
    provKey: 'operacionBuscadaId',
    etiqueta: 'Operación',
    formatear: (c) => c.operacionBuscada?.etiqueta ?? '',
  },
  {
    clave: 'presupuestoMonto',
    provKey: 'presupuestoMonto',
    etiqueta: 'Presupuesto',
    formatear: (c) => formatMonto(c.presupuestoMonto, c.presupuestoMoneda?.codigo),
  },
  { clave: 'ubicacionBuscada', provKey: 'ubicacionBuscada', etiqueta: 'Ubicación buscada' },
  { clave: 'ambientes', provKey: 'ambientes', etiqueta: 'Ambientes' },
  { clave: 'dormitorios', provKey: 'dormitorios', etiqueta: 'Dormitorios' },
  { clave: 'banos', provKey: 'banos', etiqueta: 'Baños' },
  { clave: 'superficieM2', provKey: 'superficieM2', etiqueta: 'Superficie (m²)' },
  {
    clave: 'cochera',
    provKey: 'cochera',
    etiqueta: 'Cochera',
    formatear: (c) => (c.cochera ? 'Sí' : 'No'),
  },
];

const direccion = (o: NonNullable<Consulta['oferta']>) =>
  o.propiedad
    ? `${o.propiedad.direccionCalle} ${o.propiedad.direccionAltura}${o.propiedad.direccionUnidad ? `, ${o.propiedad.direccionUnidad}` : ''}`
    : (o.codigoReferencia ?? 'una propiedad');

/**
 * Qué busca una Consulta, con la proveniencia de cada dato. En la ficha del
 * contacto (`enlace`) el título lleva a la ficha de la consulta; en la de la
 * consulta, las observaciones van en su propia tarjeta (`sinObservaciones`).
 */
export function ConsultaCard({
  consulta,
  titulo,
  enlace = false,
  sinObservaciones = false,
}: {
  consulta: Consulta;
  titulo?: string;
  enlace?: boolean;
  sinObservaciones?: boolean;
}) {
  const router = useRouter();
  const [confirmando, setConfirmando] = useState<string | null>(null);
  const [ofertas, setOfertas] = useState<Oferta[]>([]);
  const [ofertaId, setOfertaId] = useState('');
  const [vinculando, setVinculando] = useState(false);

  useEffect(() => {
    if (consulta.ofertaId) return;
    apiGet<Oferta[]>('/ofertas?soloVigentes=true')
      .then(setOfertas)
      .catch(() => setOfertas([]));
  }, [consulta.ofertaId]);

  async function confirmar(campo: string) {
    setConfirmando(campo);
    try {
      await apiPatch(`/consultas/${consulta.id}/proveniencia`, { campo });
      router.refresh();
    } finally {
      setConfirmando(null);
    }
  }

  async function vincularOferta() {
    if (!ofertaId) return;
    setVinculando(true);
    try {
      await apiPatch(`/consultas/${consulta.id}/oferta`, { ofertaId });
      router.refresh();
    } finally {
      setVinculando(false);
    }
  }

  const filas = CAMPOS.filter((c) => {
    const valor = consulta[c.clave];
    return valor !== null && valor !== undefined && valor !== '';
  });

  return (
    <Card>
      <div className={styles.consultaHead}>
        <div>
          {enlace ? (
            <Link href={`/comercial/consultas/${consulta.id}`} className={styles.consultaTitulo}>
              {titulo ?? consulta.operacionBuscada?.etiqueta ?? 'Consulta'}
            </Link>
          ) : (
            <b>{titulo ?? consulta.operacionBuscada?.etiqueta ?? 'Consulta'}</b>
          )}{' '}
          <span className={styles.fecha}>{formatDia(consulta.fecha)}</span>
        </div>
        <div className={styles.consultaBadges}>
          {enlace && (
            <Badge variant={varianteEstado(consulta.estado.codigo)}>
              {consulta.estado.etiqueta}
            </Badge>
          )}
          {consulta.oferta && (
            <Link href={`/propiedades/ofertas/${consulta.ofertaId}`} className={styles.ofertaLink}>
              Preguntó por {direccion(consulta.oferta)}
            </Link>
          )}
          <EditarConsultaButton consulta={consulta} />
        </div>
      </div>

      <dl className={styles.dl}>
        {filas.map((fila) => {
          const proveniencia = consulta.provenienciaCampos?.[fila.provKey];
          const valor = fila.formatear ? fila.formatear(consulta) : String(consulta[fila.clave]);
          return (
            <div key={fila.provKey} className={styles.dlRow}>
              <dt>{fila.etiqueta}</dt>
              <dd>
                {valor}
                {proveniencia && (
                  <ProvenanceTag
                    origen={proveniencia.origen as OrigenDato}
                    onConfirmar={
                      confirmando === fila.provKey ? undefined : () => confirmar(fila.provKey)
                    }
                  />
                )}
              </dd>
            </div>
          );
        })}
      </dl>

      {!sinObservaciones && consulta.observaciones && (
        <p className={styles.observaciones}>{consulta.observaciones}</p>
      )}

      {filas.length === 0 && (
        <p className={styles.fecha}>Todavía no se cargó qué busca: tocá Editar.</p>
      )}

      {!consulta.ofertaId && (
        <div className={styles.vincular}>
          <span className={styles.vincularRow}>
            <select value={ofertaId} onChange={(e) => setOfertaId(e.target.value)}>
              <option value="">¿Preguntó por una propiedad puntual?</option>
              {ofertas.map((oferta) => (
                <option key={oferta.id} value={oferta.id}>
                  {direccion(oferta)} — {oferta.operacion.etiqueta} —{' '}
                  {formatMonto(oferta.precio, oferta.moneda.codigo)}
                </option>
              ))}
            </select>
            <Button variant="secondary" disabled={!ofertaId || vinculando} onClick={vincularOferta}>
              Vincular
            </Button>
          </span>
        </div>
      )}
    </Card>
  );
}
