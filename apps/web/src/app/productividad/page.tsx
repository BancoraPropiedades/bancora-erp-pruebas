import { CalendarIcon } from '@/shared/lib/icons';
import { EmptyState } from '@/shared/ui';

export default function ProductividadPage() {
  return (
    <EmptyState
      icon={CalendarIcon}
      title="Productividad"
      description="Este Workspace todavía no tiene pantallas funcionales. Su contenido (Agenda, Documentos) se construirá junto con el diseño de este dominio."
    />
  );
}
