import Link from 'next/link';
import { SaludarButton } from './SaludarButton';
import styles from './cumpleanos.module.css';

export interface CumpleanosItem {
  contactoId: string;
  nombreCompleto: string;
  telefono: string | null;
  email: string | null;
  enDias: number;
  fecha: string;
  cumple: number | null;
  saludo: string;
}

const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];

function cuando(item: CumpleanosItem): string {
  if (item.enDias === 0) return 'Hoy';
  if (item.enDias === 1) return 'Mañana';
  const f = new Date(`${item.fecha}T12:00:00Z`);
  return `El ${DIAS[f.getUTCDay()]} ${f.getUTCDate()}`;
}

/** Cumpleaños de hoy y de la semana, con el saludo listo (Inicio, 2026-11-18). */
export function CumpleanosProximos({ items }: { items: CumpleanosItem[] }) {
  return (
    <ul className={styles.lista}>
      {items.map((c) => (
        <li key={c.contactoId} className={styles.item}>
          <div className={styles.itemTexto}>
            <Link href={`/comercial/contactos/${c.contactoId}`} className={styles.itemNombre}>
              {c.enDias === 0 && '🎂 '}
              {c.nombreCompleto}
            </Link>
            <span className={styles.itemMeta}>
              {cuando(c)}
              {c.cumple ? ` · cumple ${c.cumple}` : ''}
            </span>
          </div>
          {c.enDias === 0 && <SaludarButton contacto={c} saludo={c.saludo} />}
        </li>
      ))}
    </ul>
  );
}
