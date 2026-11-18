import Link from 'next/link';
import { ConsultaRapidaDialog } from '@/features/consulta-rapida/ConsultaRapidaDialog';
import { apiGetServidor } from '@/shared/lib/api/server';
import type { Consulta, Contacto } from '@/shared/lib/api/types';
import { resumenBusqueda } from '@/shared/lib/consultas';
import { formatDia } from '@/shared/lib/format';
import { varianteEstado } from '@/shared/lib/estado-variant';
import { Badge, Button, Card, Stat, StatStrip } from '@/shared/ui';
import styles from './dashboard.module.css';

const ABIERTAS = new Set(['nueva', 'contactada', 'activa', 'propuesta', 'negociacion']);

/** Panel Comercial: el embudo de consultas de un vistazo y los contactos recientes. */
export default async function ComercialPage() {
  const [consultas, contactosRecientes, { total: totalContactos }] = await Promise.all([
    apiGetServidor<Consulta[]>('/consultas'),
    apiGetServidor<Contacto[]>('/contactos?orden=recientes&porPagina=8'),
    apiGetServidor<{ total: number }>('/contactos/total'),
  ]);

  const cuenta = (codigo: string) => consultas.filter((c) => c.estado.codigo === codigo).length;
  const abiertas = consultas.filter((c) => ABIERTAS.has(c.estado.codigo));

  return (
    <div>
      <div className={styles.header}>
        <div>
          <h1>Panel Comercial</h1>
          <p className={styles.subtitle}>
            Quién está buscando, en qué etapa está cada consulta y los contactos nuevos.
          </p>
        </div>
        <ConsultaRapidaDialog trigger={<Button variant="primary">Nueva consulta</Button>} />
      </div>

      <StatStrip>
        <Stat value={totalContactos} label="Contactos" />
        <Stat value={cuenta('nueva')} label="Consultas nuevas" />
        <Stat value={abiertas.length} label="En curso" />
        <Stat value={cuenta('negociacion')} label="En negociación" />
        <Stat value={cuenta('ganada')} label="Concretadas" />
      </StatStrip>

      <div className={styles.columns}>
        <Card title="Consultas en curso">
          <ul className={styles.list}>
            {abiertas.slice(0, 8).map((c) => (
              <li key={c.id} className={styles.row}>
                <Link href={`/comercial/consultas/${c.id}`} className={styles.rowTitle}>
                  {c.contacto?.nombreCompleto ?? 'Contacto'}
                </Link>
                <span className={styles.rowMeta}>
                  <Badge variant={varianteEstado(c.estado.codigo)}>{c.estado.etiqueta}</Badge>
                  <span>{resumenBusqueda(c) || formatDia(c.fecha)}</span>
                </span>
              </li>
            ))}
            {abiertas.length === 0 && <li className={styles.empty}>No hay consultas en curso.</li>}
          </ul>
          <Link href="/comercial/consultas" className={styles.verTodos}>
            Ver todas las consultas →
          </Link>
        </Card>

        <Card title="Contactos recientes">
          <ul className={styles.list}>
            {contactosRecientes.slice(0, 8).map((contacto) => (
              <li key={contacto.id} className={styles.row}>
                <Link href={`/comercial/contactos/${contacto.id}`} className={styles.rowTitle}>
                  {contacto.nombreCompleto}
                </Link>
                <span className={styles.rowMeta}>
                  <span>{contacto.telefono ?? contacto.email ?? '—'}</span>
                </span>
              </li>
            ))}
            {contactosRecientes.length === 0 && (
              <li className={styles.empty}>Sin contactos todavía.</li>
            )}
          </ul>
          <Link href="/comercial/contactos" className={styles.verTodos}>
            Ver todos los contactos →
          </Link>
        </Card>
      </div>
    </div>
  );
}

export const dynamic = 'force-dynamic';
