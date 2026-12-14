'use client';

import { apiGet } from '@/shared/lib/api/client';
import type { Propiedad } from '@/shared/lib/api/types';
import { ComboboxConAlta } from '@/shared/ui';
import { PropiedadAltaRapidaForm } from './PropiedadAltaRapidaForm';

export function etiquetaPropiedad(
  p: Pick<Propiedad, 'direccionCalle' | 'direccionAltura' | 'direccionUnidad'>,
): string {
  return [`${p.direccionCalle} ${p.direccionAltura}`, p.direccionUnidad]
    .filter(Boolean)
    .join(' · ');
}

/**
 * Selector de Propiedad con búsqueda por dirección, título interno, etiqueta, barrio o zona (2026-10-07):
 * reemplaza a los `<select>` que cargaban todas las Propiedades. Ofrece
 * "+ Crear nueva propiedad" (alta rápida en línea, ver `ComboboxConAlta`);
 * `permitirAlta={false}` la quita donde una Propiedad nueva no sirve (p. ej.
 * Cobranza, que necesita un Contrato existente).
 */
export function PropiedadSelector({
  value,
  onChange,
  placeholder = 'Buscar por dirección, título o etiqueta…',
  textoQuitar = 'Cambiar',
  permitirAlta = true,
}: {
  value: string;
  onChange: (propiedadId: string, propiedad: Propiedad | null) => void;
  placeholder?: string;
  textoQuitar?: string;
  permitirAlta?: boolean;
}) {
  return (
    <ComboboxConAlta<Propiedad>
      value={value}
      onChange={onChange}
      placeholder={placeholder}
      textoQuitar={textoQuitar}
      textoVacio="Sin propiedades."
      buscar={(texto) =>
        apiGet<Propiedad[]>(texto ? `/propiedades?q=${encodeURIComponent(texto)}` : '/propiedades')
      }
      cargar={(id) => apiGet<Propiedad>(`/propiedades/${id}`)}
      getId={(p) => p.id}
      getEtiqueta={etiquetaPropiedad}
      getDetalle={(p) =>
        [p.tituloInterno, p.etiquetas?.join(', '), p.tipoPropiedad?.etiqueta, p.direccionBarrio ?? p.direccionZona]
          .filter(Boolean)
          .join(' · ')
      }
      alta={
        permitirAlta
          ? {
              textoOpcion: 'Crear nueva propiedad',
              titulo: 'Nueva propiedad',
              formulario: ({ textoInicial, onCreado, onCancelar }) => (
                <PropiedadAltaRapidaForm
                  textoInicial={textoInicial}
                  onCreada={onCreado}
                  onCancelar={onCancelar}
                />
              ),
            }
          : undefined
      }
    />
  );
}
