'use client';

import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { apiGet } from '@/shared/lib/api/client';
import type { Recibo } from '@/shared/lib/api/types';
import { ReciboForm } from '../../ReciboForm';

export default function EditarReciboPage() {
  const { id } = useParams<{ id: string }>();
  const [recibo, setRecibo] = useState<Recibo | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    apiGet<Recibo>(`/financiero/recibos/${id}`)
      .then(setRecibo)
      .catch((err) => setError(err instanceof Error ? err.message : 'No se pudo cargar el recibo.'));
  }, [id]);
  if (error) return <p role="alert">{error}</p>;
  return recibo && <ReciboForm recibo={recibo} />;
}
