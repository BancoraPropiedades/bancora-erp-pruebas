'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useNuevoContactoPedido, type PedidoNuevoContacto } from '@/features/nuevo/nuevo';
import { Dialog, DialogContent } from '@/shared/ui';
import { ContactoForm } from './ContactoForm';

/**
 * Alta de contacto encima de cualquier pantalla (2026-11-24, pedido del
 * usuario): desde el buscador, cuando la persona no aparece — con lo que se
 * escribió ya cargado (nombre o teléfono) y, si se eligió, la consulta.
 */
export function NuevoContactoGlobal() {
  const router = useRouter();
  const [pedido, setPedido] = useState<PedidoNuevoContacto | null>(null);
  useNuevoContactoPedido(setPedido);

  return (
    <Dialog open={pedido !== null} onOpenChange={(abierto) => !abierto && setPedido(null)}>
      <DialogContent
        title={pedido?.conConsulta ? 'Nuevo contacto y su consulta' : 'Nuevo contacto'}
      >
        {pedido && (
          <ContactoForm
            key={`${pedido.texto}:${pedido.conConsulta}`}
            conConsulta
            conConsultaInicial={pedido.conConsulta}
            textoInicial={pedido.texto}
            onCreado={(contacto) => {
              setPedido(null);
              router.push(`/comercial/contactos/${contacto.id}`);
              router.refresh();
            }}
            onCancelar={() => setPedido(null)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
