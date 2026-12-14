'use client';

import { apiGet } from '@/shared/lib/api/client';
import type { Contacto } from '@/shared/lib/api/types';
import { ComboboxConAlta } from '@/shared/ui';
import { ContactoForm } from './ContactoForm';

/**
 * Selector de Contacto con búsqueda (2026-10-01): busca en todos (nombre,
 * documento, teléfono o email) en vez de cargar los primeros 50. Desde
 * 2026-10-07 ofrece "+ Crear nuevo contacto" sin salir del formulario
 * (`ComboboxConAlta`, regla de creación en línea).
 *
 * Controlado por id: `value` vacío = nada elegido. `excluirIds` oculta
 * contactos ya elegidos en otro campo (ej. el garante no puede ser el
 * inquilino). `permitirAlta={false}` quita la opción de alta.
 */
export function ContactoSelector({
  value,
  onChange,
  placeholder = 'Buscar por nombre, documento o teléfono…',
  excluirIds = [],
  textoQuitar = 'Cambiar',
  permitirAlta = true,
}: {
  value: string;
  onChange: (contactoId: string, contacto: Contacto | null) => void;
  placeholder?: string;
  excluirIds?: string[];
  textoQuitar?: string;
  permitirAlta?: boolean;
}) {
  return (
    <ComboboxConAlta<Contacto>
      value={value}
      onChange={onChange}
      placeholder={placeholder}
      excluirIds={excluirIds}
      textoQuitar={textoQuitar}
      textoVacio="Sin contactos."
      buscar={(texto) => {
        const params = new URLSearchParams({ porPagina: String(10 + excluirIds.length) });
        if (texto) params.set('q', texto);
        return apiGet<Contacto[]>(`/contactos?${params.toString()}`);
      }}
      cargar={(id) => apiGet<Contacto>(`/contactos/${id}`)}
      getId={(c) => c.id}
      getEtiqueta={(c) => c.nombreCompleto}
      getDetalle={(c) =>
        [
          c.telefono,
          c.dni ? `DNI ${c.dni}` : null,
          c.cuit ? `CUIT ${c.cuit}` : null,
          !c.dni && !c.cuit && c.tipoDocumento?.codigo !== 'SIN_DOC' ? c.numeroDocumento : null,
          c.email,
        ]
          .filter(Boolean)
          .join(' · ')
      }
      alta={
        permitirAlta
          ? {
              textoOpcion: 'Crear nuevo contacto',
              titulo: 'Nuevo Contacto',
              formulario: ({ textoInicial, onCreado, onCancelar }) => (
                <ContactoForm
                  textoInicial={textoInicial}
                  onCreado={onCreado}
                  onCancelar={onCancelar}
                />
              ),
            }
          : undefined
      }
    />
  );
}
