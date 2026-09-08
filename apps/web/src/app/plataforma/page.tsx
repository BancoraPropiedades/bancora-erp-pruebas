import { SettingsIcon } from '@/shared/lib/icons';
import { EmptyState } from '@/shared/ui';

export default function PlataformaPage() {
  return (
    <EmptyState
      icon={SettingsIcon}
      title="Plataforma"
      description="Este Workspace todavía no tiene pantallas funcionales. Su contenido (Usuarios y Roles, Configuración) se construirá junto con el diseño de este dominio."
    />
  );
}
