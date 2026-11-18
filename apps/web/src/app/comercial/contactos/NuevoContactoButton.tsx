'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useAperturaRemota } from '@/features/nuevo/nuevo';
import { ContactoForm } from '@/features/contacto-selector/ContactoForm';
import { Button, Dialog, DialogContent, DialogTrigger } from '@/shared/ui';

/** Alta de Contacto (docs/02_DATABASE_DESIGN.md §5) — vertical slice Contacto → Asignación de Rol → Titularidad → Contrato → Alquiler (docs/02_DATABASE_DESIGN.md v1.3 §31). */
export function NuevoContactoButton() {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  useAperturaRemota('contacto', () => setAbierto(true));

  return (
    <Dialog open={abierto} onOpenChange={setAbierto}>
      <DialogTrigger asChild>
        <Button variant="primary">Nuevo Contacto</Button>
      </DialogTrigger>
      <DialogContent title="Nuevo Contacto">
        {abierto && (
          <ContactoForm
            onCreado={(contacto) => {
              setAbierto(false);
              router.push(`/comercial/contactos/${contacto.id}`);
              router.refresh();
            }}
            onCancelar={() => setAbierto(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
