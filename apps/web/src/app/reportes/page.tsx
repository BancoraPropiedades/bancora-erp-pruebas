import { BarChartIcon } from '@/shared/lib/icons';
import { EmptyState } from '@/shared/ui';

export default function ReportesPage() {
  return (
    <EmptyState
      icon={BarChartIcon}
      title="Reportes"
      description="Los reportes agregan información de los cinco dominios, sin poseer datos propios. Todavía no hay nada que agregar — se habilitarán a medida que existan los dominios de negocio."
    />
  );
}
