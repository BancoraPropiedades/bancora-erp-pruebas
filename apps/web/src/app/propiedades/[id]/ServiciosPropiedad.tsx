'use client';

import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { CampoDirecto } from '@/features/edicion-directa/CampoDirecto';
import { apiDelete, apiPatch, apiPost } from '@/shared/lib/api/client';
import type { Propiedad, PropiedadServicio } from '@/shared/lib/api/types';
import { Button, Card } from '@/shared/ui';
import styles from './propiedad-detail.module.css';

const SERVICIOS = ['Luz', 'Gas', 'Agua', 'Internet', 'Municipal', 'Expensas'];

/**
 * Texto para pegar en WhatsApp. Lleva la dirección, no el título interno, y
 * deja afuera las observaciones: las dos cosas son para el equipo.
 */
function textoServicios(p: Propiedad, servicios: PropiedadServicio[]): string {
  const direccion = `${p.direccionCalle} ${p.direccionAltura}${p.direccionUnidad ? `, ${p.direccionUnidad}` : ''}`;
  const lineas = servicios.map((s) => {
    const datos = [
      s.numeroCuenta && `N.º ${s.numeroCuenta}`,
      s.titular && `a nombre de ${s.titular}`,
    ].filter(Boolean);
    const nombre = `• ${s.servicio}${s.empresa ? ` (${s.empresa})` : ''}`;
    return datos.length ? `${nombre}: ${datos.join(', ')}` : nombre;
  });
  return [`Servicios de ${direccion}`, '', ...lineas].join('\n');
}

/**
 * Servicios con su número de cuenta (2026-12-14, pedido del usuario): un toque
 * agrega la fila y cada dato se completa en el lugar, cuando se tenga.
 */
export function ServiciosPropiedad({
  propiedad,
  personas,
}: {
  propiedad: Propiedad;
  /** Propietarios e inquilinos actuales, para sugerir la titularidad. */
  personas: string[];
}) {
  const router = useRouter();
  const ruta = `/propiedades/${propiedad.id}/servicios`;
  const servicios = propiedad.serviciosCuentas ?? [];
  const [ocupado, setOcupado] = useState(false);
  const [copiado, setCopiado] = useState(false);
  const [textoManual, setTextoManual] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Lo recién escrito, para que "Copiar" lo incluya aunque la ficha todavía no se haya refrescado.
  const recientes = useRef(new Map<string, Partial<PropiedadServicio>>());

  async function hacer(accion: () => Promise<unknown>) {
    setOcupado(true);
    setError(null);
    try {
      await accion();
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar.');
    } finally {
      setOcupado(false);
    }
  }

  function sacar(s: PropiedadServicio) {
    const tieneDatos = s.empresa || s.numeroCuenta || s.titular || s.observaciones;
    if (tieneDatos && !window.confirm(`¿Sacar ${s.servicio} con sus datos de cuenta?`)) return;
    void hacer(() => apiDelete(`${ruta}/${s.id}`));
  }

  async function copiar() {
    const texto = textoServicios(
      propiedad,
      servicios.map((s) => ({ ...s, ...recientes.current.get(s.id) })),
    );
    try {
      await navigator.clipboard.writeText(texto);
      setTextoManual(null);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2500);
    } catch {
      // El navegador no dejó copiar: se muestra el texto para copiarlo a mano.
      setTextoManual(texto);
    }
  }

  const cargados = new Set(servicios.map((s) => s.servicio));

  return (
    <Card title="Servicios y cuentas" className={styles.full}>
      {servicios.length > 0 && (
        <ul className={styles.servicios}>
          {servicios.map((s) => {
            const campo = (nombre: keyof PropiedadServicio) => ({
              valor: s[nombre],
              onGuardar: async (valor: string | number | null) => {
                recientes.current.set(s.id, { ...recientes.current.get(s.id), [nombre]: valor });
                await apiPatch(`${ruta}/${s.id}`, { [nombre]: valor });
                router.refresh();
              },
            });
            return (
              <li key={s.id} className={styles.servicio}>
                <CampoDirecto
                  etiqueta="Servicio"
                  obligatorio
                  maxLength={60}
                  sugerencias={SERVICIOS}
                  {...campo('servicio')}
                />
                <CampoDirecto
                  etiqueta="Empresa"
                  maxLength={120}
                  placeholder="Ej. Camuzzi"
                  {...campo('empresa')}
                />
                <CampoDirecto
                  etiqueta="N.º de cuenta / cliente / medidor"
                  maxLength={120}
                  {...campo('numeroCuenta')}
                />
                <CampoDirecto
                  etiqueta="A nombre de"
                  maxLength={200}
                  sugerencias={personas}
                  {...campo('titular')}
                />
                <CampoDirecto
                  etiqueta="Observaciones (internas)"
                  maxLength={1000}
                  {...campo('observaciones')}
                />
                <button
                  type="button"
                  className={styles.parteQuitar}
                  aria-label={`Sacar ${s.servicio}`}
                  disabled={ocupado}
                  onClick={() => sacar(s)}
                >
                  ×
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <div className={styles.serviciosPie}>
        <div className={styles.caracteristicas}>
          {SERVICIOS.filter((s) => !cargados.has(s)).map((s) => (
            <button
              key={s}
              type="button"
              className={styles.caracteristica}
              disabled={ocupado}
              onClick={() => void hacer(() => apiPost(ruta, { servicio: s }))}
            >
              <span aria-hidden>+</span>
              {s}
            </button>
          ))}
          <button
            type="button"
            className={styles.caracteristica}
            disabled={ocupado}
            onClick={() => void hacer(() => apiPost(ruta, { servicio: 'Otro' }))}
          >
            <span aria-hidden>+</span>
            Otro
          </button>
        </div>
        {servicios.length > 0 && (
          <Button variant="primary" size="sm" onClick={() => void copiar()}>
            {copiado ? 'Copiado ✓' : 'Copiar para el cliente'}
          </Button>
        )}
      </div>
      {error && (
        <p className={styles.errorNota} role="alert">
          {error}
        </p>
      )}
      {textoManual && (
        <div className={styles.campoNota}>
          <span>El navegador no dejó copiar. Seleccioná el texto y copialo:</span>
          <textarea
            readOnly
            autoFocus
            rows={servicios.length + 3}
            value={textoManual}
            onFocus={(e) => e.target.select()}
          />
        </div>
      )}
    </Card>
  );
}
