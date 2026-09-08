'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useActor } from '@/shared/lib/api/actor';
import { apiGet, apiPatch } from '@/shared/lib/api/client';
import type { Consulta, Lead, Oferta, OrigenDato } from '@/shared/lib/api/types';
import { varianteEstado } from '@/shared/lib/estado-variant';
import { formatFecha, formatMonto } from '@/shared/lib/format';
import { Badge, Button, Card, ProvenanceTag } from '@/shared/ui';
import styles from './contacto-detail.module.css';

/** Un campo mostrado junto a su proveniencia (docs/00_6_DATA_PHILOSOPHY.md §18.6) — solo si la Consulta tiene un valor para él. */
const CAMPOS: { clave: keyof Consulta; provKey: string; etiqueta: string; formatear?: (c: Consulta) => string }[] = [
  { clave: 'operacionBuscada', provKey: 'operacionBuscadaId', etiqueta: 'Operación', formatear: (c) => c.operacionBuscada?.etiqueta ?? '' },
  { clave: 'presupuestoMonto', provKey: 'presupuestoMonto', etiqueta: 'Presupuesto', formatear: (c) => formatMonto(c.presupuestoMonto, c.presupuestoMoneda?.codigo) },
  { clave: 'ubicacionBuscada', provKey: 'ubicacionBuscada', etiqueta: 'Ubicación buscada' },
  { clave: 'ambientes', provKey: 'ambientes', etiqueta: 'Ambientes' },
  { clave: 'dormitorios', provKey: 'dormitorios', etiqueta: 'Dormitorios' },
  { clave: 'banos', provKey: 'banos', etiqueta: 'Baños' },
  { clave: 'superficieM2', provKey: 'superficieM2', etiqueta: 'Superficie (m²)' },
  { clave: 'cochera', provKey: 'cochera', etiqueta: 'Cochera', formatear: (c) => (c.cochera ? 'Sí' : 'No') },
];

export function ConsultaCard({ consulta, leadsDelContacto = [] }: { consulta: Consulta; leadsDelContacto?: Lead[] }) {
  const router = useRouter();
  const { actorId } = useActor();
  const [confirmando, setConfirmando] = useState<string | null>(null);
  const [ofertas, setOfertas] = useState<Oferta[]>([]);
  const [ofertaId, setOfertaId] = useState('');
  const [leadId, setLeadId] = useState('');
  const [vinculando, setVinculando] = useState(false);

  useEffect(() => {
    if (consulta.ofertaId) return;
    apiGet<Oferta[]>('/ofertas?soloVigentes=true').then(setOfertas).catch(() => setOfertas([]));
  }, [consulta.ofertaId]);

  async function confirmar(campo: string) {
    if (!actorId) return;
    setConfirmando(campo);
    try {
      await apiPatch(`/consultas/${consulta.id}/proveniencia`, { campo }, actorId);
      router.refresh();
    } finally {
      setConfirmando(null);
    }
  }

  async function vincularOferta() {
    if (!actorId || !ofertaId) return;
    setVinculando(true);
    try {
      await apiPatch(`/consultas/${consulta.id}/oferta`, { ofertaId }, actorId);
      router.refresh();
    } finally {
      setVinculando(false);
    }
  }

  async function vincularLead() {
    if (!actorId || !leadId) return;
    setVinculando(true);
    try {
      await apiPatch(`/consultas/${consulta.id}/lead`, { leadId }, actorId);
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
          <b>{consulta.operacionBuscada?.etiqueta ?? 'Consulta'}</b>{' '}
          <span className={styles.fecha}>{formatFecha(consulta.fecha)}</span>
        </div>
        <div className={styles.consultaBadges}>
          <Badge variant={varianteEstado(consulta.estado.codigo)}>{consulta.estado.etiqueta}</Badge>
          {!consulta.leadId && <Badge variant="neutral">sin Lead</Badge>}
          {consulta.oferta && (
            <Link href={`/operacion-inmobiliaria/ofertas/${consulta.ofertaId}`} className={styles.ofertaLink}>
              Interesado en {consulta.oferta.codigoReferencia ?? 'una Oferta'}
            </Link>
          )}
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
                    onConfirmar={confirmando === fila.provKey ? undefined : () => confirmar(fila.provKey)}
                  />
                )}
              </dd>
            </div>
          );
        })}
      </dl>

      {consulta.observaciones && <p className={styles.observaciones}>{consulta.observaciones}</p>}

      {(!consulta.leadId || !consulta.ofertaId) && (
        <div className={styles.vincular}>
          {!consulta.leadId && leadsDelContacto.length > 0 && (
            <span className={styles.vincularRow}>
              <select value={leadId} onChange={(e) => setLeadId(e.target.value)}>
                <option value="">Vincular a un Lead de este Contacto…</option>
                {leadsDelContacto.map((lead) => (
                  <option key={lead.id} value={lead.id}>
                    {lead.origen.etiqueta} — {lead.estado.etiqueta}
                  </option>
                ))}
              </select>
              <Button variant="secondary" disabled={!leadId || vinculando} onClick={vincularLead}>
                Vincular
              </Button>
            </span>
          )}
          {!consulta.ofertaId && (
            <span className={styles.vincularRow}>
              <select value={ofertaId} onChange={(e) => setOfertaId(e.target.value)}>
                <option value="">Marcar interés explícito en una Oferta…</option>
                {ofertas.map((oferta) => (
                  <option key={oferta.id} value={oferta.id}>
                    {oferta.codigoReferencia ?? oferta.id.slice(0, 8)} — {oferta.operacion.etiqueta} —{' '}
                    {formatMonto(oferta.precio, oferta.moneda.codigo)}
                  </option>
                ))}
              </select>
              <Button variant="secondary" disabled={!ofertaId || vinculando} onClick={vincularOferta}>
                Vincular
              </Button>
            </span>
          )}
        </div>
      )}
    </Card>
  );
}
