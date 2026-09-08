import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ApiError, apiGet } from '@/shared/lib/api/client';
import type { Contrato, Propiedad, Titularidad } from '@/shared/lib/api/types';
import { PropiedadDetail } from './PropiedadDetail';
import styles from './propiedad-detail.module.css';

export default async function PropiedadDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const { id } = await params;
  const { tab } = await searchParams;

  let propiedad: Propiedad;
  try {
    propiedad = await apiGet<Propiedad>(`/propiedades/${id}`);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  }
  const [titularidades, contratos] = await Promise.all([
    apiGet<Titularidad[]>(`/titularidades?propiedadId=${id}`),
    apiGet<Contrato[]>(`/contratos?propiedadId=${id}`),
  ]);

  return (
    <div>
      <p className={styles.breadcrumb}>
        <Link href="/operacion-inmobiliaria">← Propiedades y Ofertas</Link>
      </p>
      <PropiedadDetail propiedad={propiedad} titularidades={titularidades} contratos={contratos} tabInicial={tab} />
    </div>
  );
}

export const dynamic = 'force-dynamic';
