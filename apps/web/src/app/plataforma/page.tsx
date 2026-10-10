import { SettingsIcon } from '@/shared/lib/icons';
import { EmptyState } from '@/shared/ui';

export default function PlataformaPage() {
  return (
    <EmptyState
      icon={SettingsIcon}
      title="Plataforma"
      description="Desde el menú: Mi cuenta (contraseña y Google Calendar) y, para administradores, Usuarios."
    />
  );
}
