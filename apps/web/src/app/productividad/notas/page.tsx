import { NotasPersonales } from '@/features/notas-personales/NotasPersonales';
import styles from '../productividad.module.css';

/** Mis notas (2026-11-12, fase 7 del plan de mejoras): notas personales estilo Keep, privadas. */
export default function NotasPage() {
  return (
    <div>
      <div className={styles.header}>
        <div>
          <h1>Mis notas</h1>
          <p className={styles.subtitle}>
            Notas y listas rápidas, solo para vos. Se pueden atar a un contacto o una propiedad y convertir en tareas.
          </p>
        </div>
      </div>
      <NotasPersonales />
    </div>
  );
}
