import Link from 'next/link';
import { apiGetServidor } from '@/shared/lib/api/server';
import type { Oferta, Propiedad } from '@/shared/lib/api/types';
import { varianteEstado } from '@/shared/lib/estado-variant';
import { formatMonto } from '@/shared/lib/format';
import { Badge, Card, Stat, StatStrip } from '@/shared/ui';
import styles from './operacion-inmobiliaria.module.css';

export default async function OperacionInmobiliariaPage() {
  const [propiedades, ofertas] = await Promise.all([
    apiGetServidor<Propiedad[]>('/propiedades'),
    apiGetServidor<Oferta[]>('/ofertas'),
  ]);
  const ofertasPorPropiedad = new Map<string, Oferta[]>();
  for (const oferta of ofertas) {
    const lista = ofertasPorPropiedad.get(oferta.propiedadId) ?? [];
    lista.push(oferta);
    ofertasPorPropiedad.set(oferta.propiedadId, lista);
  }
  const vigentes = ofertas.filter((o) => !o.vigenteHasta);
  const publicadas = ofertas.filter((o) => o.estadoPublicacion.codigo === 'publicada');

  return (
    <div>
      <h1>Propiedades y Ofertas</h1>
      <p className={styles.subtitle}>
        Identidad física (Propiedad) y comercialización vigente (Oferta) — pueden coexistir venta y alquiler sobre la
        misma Propiedad (docs/02_DATABASE_DESIGN.md §29.6).
      </p>

      <StatStrip>
        <Stat value={propiedades.length} label="Propiedades" />
        <Stat value={vigentes.length} label="Ofertas vigentes" />
        <Stat value={publicadas.length} label="Ofertas publicadas" />
      </StatStrip>

      <div className={styles.grid}>
        {propiedades.map((propiedad) => (
          <Card
            key={propiedad.id}
            title={
              <Link href={`/operacion-inmobiliaria/propiedades/${propiedad.id}`} className={styles.tituloPropiedad}>
                {propiedad.direccionCalle} {propiedad.direccionAltura}
              </Link>
            }
          >
            <p className={styles.zona}>
              {propiedad.tipoPropiedad.etiqueta} · {propiedad.direccionBarrio ?? propiedad.direccionZona ?? '—'}
            </p>
            <p className={styles.composicion}>
              {propiedad.dormitorios ?? '—'} dorm. · {propiedad.banos ?? '—'} baños · {propiedad.ambientes ?? '—'} amb.
              {propiedad.cocheras ? ` · ${propiedad.cocheras} cochera(s)` : ''}
            </p>
            <ul className={styles.ofertas}>
              {(ofertasPorPropiedad.get(propiedad.id) ?? []).map((oferta) => (
                <li key={oferta.id}>
                  <Link href={`/operacion-inmobiliaria/ofertas/${oferta.id}`} className={styles.ofertaRow}>
                    <span>
                      {oferta.operacion.etiqueta} — {formatMonto(oferta.precio, oferta.moneda.codigo)}
                    </span>
                    <Badge variant={oferta.vigenteHasta ? 'neutral' : varianteEstado(oferta.estadoPublicacion.codigo)}>
                      {oferta.vigenteHasta ? 'Finalizada' : oferta.estadoPublicacion.etiqueta}
                    </Badge>
                  </Link>
                </li>
              ))}
              {(ofertasPorPropiedad.get(propiedad.id) ?? []).length === 0 && <li className={styles.empty}>Sin Ofertas.</li>}
            </ul>
          </Card>
        ))}
        {propiedades.length === 0 && <p className={styles.empty}>Sin Propiedades cargadas.</p>}
      </div>
    </div>
  );
}

export const dynamic = 'force-dynamic';
