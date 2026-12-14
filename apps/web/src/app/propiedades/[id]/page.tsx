import { AnotarReciente } from '@/features/recientes/AnotarReciente';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ApiError } from '@/shared/lib/api/client';
import { apiGetServidor } from '@/shared/lib/api/server';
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
    propiedad = await apiGetServidor<Propiedad>(`/propiedades/${id}`);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  }
  const [titularidades, contratos] = await Promise.all([
    apiGetServidor<Titularidad[]>(`/titularidades?propiedadId=${id}`),
    apiGetServidor<Contrato[]>(`/contratos?propiedadId=${id}`),
  ]);

  return (
    <div>
      <AnotarReciente href={`/propiedades/${id}`} titulo={[propiedad.tituloInterno, `${propiedad.direccionCalle} ${propiedad.direccionAltura}`].filter(Boolean).join(' · ')} tipo="propiedad" />
      <p className={styles.breadcrumb}>
        <Link href="/propiedades">← Propiedades</Link>
      </p>
      <PropiedadDetail propiedad={propiedad} titularidades={titularidades} contratos={contratos} tabInicial={tab} />
    </div>
  );
}

export const dynamic = 'force-dynamic';
