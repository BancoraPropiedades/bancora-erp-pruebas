import { redirect } from 'next/navigation';

/** Rediseño 2026-12: la portada de Comercial es el tablero de consultas. */
export default function ComercialPage() {
  redirect('/comercial/consultas');
}
