import { Suspense } from 'react';
import { TableroConsultas } from './TableroConsultas';

/**
 * Consultas (2026-11-18: reemplaza a la lista de Leads). Rediseño 2026-12:
 * tablero por etapa, con la lista como alternativa.
 */
export default function ConsultasPage() {
  return (
    <Suspense>
      <TableroConsultas />
    </Suspense>
  );
}
