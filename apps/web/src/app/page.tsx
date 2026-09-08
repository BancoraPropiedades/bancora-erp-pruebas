import Link from 'next/link';
import { apiGet } from '@/shared/lib/api/client';
import type { Consulta, Lead, Oferta, Propiedad } from '@/shared/lib/api/types';
import { formatFecha } from '@/shared/lib/format';
import { varianteEstado } from '@/shared/lib/estado-variant';
import { Badge, Card, Stat, StatStrip } from '@/shared/ui';
import styles from './page.module.css';

// Cordillera y Lago Nahuel Huapi, San Carlos de Bariloche (Jeffrey Eisen,
// Unsplash — licencia libre, sin atribución requerida). Mismo recurso que
// usa el prototipo (prototype/js/data.js, foto "montana") para el hero.
const HERO_FOTO =
  'https://images.unsplash.com/photo-1589836106091-4d33bb027708?w=1920&h=900&fit=crop&auto=format&q=75';

const ESTADOS_LEAD_CERRADOS = new Set(['convertido', 'perdido']);

function saludo(hora: number): string {
  if (hora < 12) return 'Buenos días';
  if (hora < 19) return 'Buenas tardes';
  return 'Buenas noches';
}

function capitalizar(texto: string): string {
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

/**
 * Dashboard — landing `/` del sistema (docs — decisión aprobada en esta
 * sesión: vive en la raíz, sin ítem propio en el riel de navegación, que
 * ya está fijado a los 5 dominios + Reportes).
 *
 * Es una visión ejecutiva transversal, no un panel del dominio Comercial:
 * a medida que se implementen Contratos, Financiero, Productividad, etc.
 * en el backend, este panel va a sumar sus stats/paneles reales acá. Por
 * ahora solo puede alimentarse con lo que ya existe de verdad en
 * PostgreSQL — Leads, Consultas, Propiedades, Ofertas — sin inventar
 * cifras ni mostrar EmptyState de módulos futuros (docs/00_6_DATA_PHILOSOPHY.md).
 */
export default async function DashboardPage() {
  const [leads, consultas, propiedades, ofertas] = await Promise.all([
    apiGet<Lead[]>('/leads'),
    apiGet<Consulta[]>('/consultas'),
    apiGet<Propiedad[]>('/propiedades'),
    apiGet<Oferta[]>('/ofertas'),
  ]);

  const leadsActivos = leads.filter(
    (lead) => !ESTADOS_LEAD_CERRADOS.has(lead.estado.codigo) && lead.estado.codigo !== 'pausado',
  );
  const ofertasPublicadas = ofertas.filter((oferta) => oferta.estadoPublicacion.codigo === 'publicada');

  const ahora = new Date();
  const fechaLarga = capitalizar(
    ahora.toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }),
  );

  const leadsRecientes = [...leads].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 6);
  const consultasRecientes = [...consultas].sort((a, b) => b.fecha.localeCompare(a.fecha)).slice(0, 6);

  return (
    <div>
      <div className={styles.hero}>
        <img
          className={styles.heroImg}
          src={HERO_FOTO}
          alt="Cordillera y Lago Nahuel Huapi, San Carlos de Bariloche"
        />
        <div className={styles.heroOverlay} />
        <div className={styles.heroCopy}>
          <div className={styles.eyebrow}>{fechaLarga}</div>
          <h1>{saludo(ahora.getHours())}, Bancora</h1>
          <p className={styles.tagline}>Panel ejecutivo del sistema.</p>
        </div>
      </div>

      <StatStrip>
        <Stat value={leadsActivos.length} label="Leads activos" />
        <Stat value={consultas.length} label="Consultas totales" />
        <Stat value={propiedades.length} label="Propiedades cargadas" />
        <Stat value={ofertasPublicadas.length} label="Ofertas publicadas" />
      </StatStrip>

      <div className={styles.columns}>
        <Card title="Leads recientes">
          <ul className={styles.list}>
            {leadsRecientes.map((lead) => (
              <li key={lead.id} className={styles.row}>
                <Link href={`/comercial/leads/${lead.id}`} className={styles.rowTitle}>
                  {lead.contacto?.nombreCompleto ?? 'Contacto'}
                </Link>
                <span className={styles.rowMeta}>
                  <Badge variant={varianteEstado(lead.estado.codigo)}>{lead.estado.etiqueta}</Badge>
                  <span>{formatFecha(lead.createdAt)}</span>
                </span>
              </li>
            ))}
            {leadsRecientes.length === 0 && <li className={styles.empty}>Sin Leads todavía.</li>}
          </ul>
          <Link href="/comercial/leads" className={styles.verTodos}>
            Ver todos los Leads →
          </Link>
        </Card>

        <Card title="Consultas recientes">
          <ul className={styles.list}>
            {consultasRecientes.map((consulta) => (
              <li key={consulta.id} className={styles.row}>
                <Link href={`/comercial/contactos/${consulta.contactoId}`} className={styles.rowTitle}>
                  {consulta.contacto?.nombreCompleto ?? 'Contacto'}
                </Link>
                <span className={styles.rowMeta}>
                  <Badge variant={varianteEstado(consulta.estado.codigo)}>{consulta.estado.etiqueta}</Badge>
                  <span>{formatFecha(consulta.fecha)}</span>
                </span>
              </li>
            ))}
            {consultasRecientes.length === 0 && <li className={styles.empty}>Sin Consultas todavía.</li>}
          </ul>
          <Link href="/comercial" className={styles.verTodos}>
            Ver panel Comercial →
          </Link>
        </Card>
      </div>
    </div>
  );
}

export const dynamic = 'force-dynamic';
