import Link from 'next/link';
import styles from '../contacto-detail.module.css';

export default function ContactoNoEncontrado() {
  return (
    <div>
      <p className={styles.breadcrumb}>
        <Link href="/comercial/contactos">← Contactos</Link>
      </p>
      <h1>Contacto no encontrado</h1>
      <p className={styles.subtitle}>Puede que este Contacto haya sido eliminado, o el enlace sea incorrecto.</p>
    </div>
  );
}
