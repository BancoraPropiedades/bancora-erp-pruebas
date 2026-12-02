'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ContactoSelector } from '@/features/contacto-selector/ContactoSelector';
import { apiPost, apiPut } from '@/shared/lib/api/client';
import { useSession } from '@/shared/lib/api/session';
import type { Titularidad } from '@/shared/lib/api/types';
import { hoyISOArgentina } from '@/shared/lib/format';
import {
  Button,
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogTrigger,
} from '@/shared/ui';
import styles from './propiedad-detail.module.css';

interface Fila {
  id?: string;
  contactoId: string;
  nombre?: string;
  porcentaje: string;
  vigenteDesde: string;
}

/**
 * Editar los propietarios de una propiedad en una sola ventana (2026-12-02,
 * pedido del usuario: "acceder rápido a editar los propietarios sin pasar
 * por una compraventa"). Se abre desde la ficha y desde el formulario de
 * contrato. Corregir porcentajes o la fecha "desde", sumar o sacar titulares:
 * solo administradores. Si la propiedad todavía no tiene propietarios,
 * cualquiera carga los primeros.
 */
export function EditarPropietariosButton({
  propiedadId,
  titulares,
  desdeSugerido,
  textoBoton,
  onGuardado,
}: {
  propiedadId: string;
  /** Titularidades vigentes. */
  titulares: Titularidad[];
  /** Fecha "desde" para los que se agregan (ej. el inicio del contrato que se está cargando). */
  desdeSugerido?: string;
  textoBoton?: string;
  onGuardado?: () => void;
}) {
  const router = useRouter();
  const { roles } = useSession();
  const esAdmin = roles.includes('administrador');
  const puedeEditar = esAdmin || titulares.length === 0;
  const [abierto, setAbierto] = useState(false);
  const [filas, setFilas] = useState<Fila[]>([]);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const desdeNuevos = desdeSugerido || hoyISOArgentina();

  useEffect(() => {
    if (!abierto) return;
    setError(null);
    setFilas(
      titulares.length
        ? titulares.map((t) => ({
            id: t.id,
            contactoId: t.contacto.id,
            nombre: t.contacto.nombreCompleto,
            porcentaje: String(Number(t.porcentaje)),
            vigenteDesde: t.vigenteDesde.slice(0, 10),
          }))
        : [{ contactoId: '', porcentaje: '100', vigenteDesde: desdeNuevos }],
    );
  }, [abierto, titulares, desdeNuevos]);

  const suma = filas.reduce((s, f) => s + (Number(f.porcentaje) || 0), 0);
  const completas = filas.every((f) => f.contactoId && Number(f.porcentaje) > 0 && f.vigenteDesde);
  const cambiar = (i: number, cambio: Partial<Fila>) =>
    setFilas((fs) => fs.map((f, j) => (j === i ? { ...f, ...cambio } : f)));

  async function guardar() {
    setEnviando(true);
    setError(null);
    try {
      const titularesApi = filas.map((f) => ({
        id: f.id,
        contactoId: f.contactoId,
        porcentaje: Number(f.porcentaje),
        vigenteDesde: f.vigenteDesde,
      }));
      if (esAdmin)
        await apiPut(`/titularidades/propiedad/${propiedadId}`, { titulares: titularesApi });
      else for (const t of titularesApi) await apiPost('/titularidades', { propiedadId, ...t });
      setAbierto(false);
      onGuardado?.();
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudieron guardar los propietarios.');
    } finally {
      setEnviando(false);
    }
  }

  if (!puedeEditar) {
    return (
      <span className={styles.ayudaSuave}>
        Para corregir los propietarios, pedíselo a un administrador.
      </span>
    );
  }

  return (
    <Dialog open={abierto} onOpenChange={setAbierto}>
      <DialogTrigger asChild>
        <Button size="sm" variant="secondary">
          {textoBoton ?? (titulares.length ? 'Editar propietarios' : 'Cargar propietarios')}
        </Button>
      </DialogTrigger>
      <DialogContent title="Propietarios de la propiedad">
        <DialogBody>
          <div className={styles.form}>
            <p className={styles.ayudaSuave}>
              Lo normal es que cambien con un contrato de compraventa. Acá se corrigen a mano: quién
              es, qué porcentaje tiene y desde cuándo. Si un contrato no se guarda porque &quot;no
              figura como propietario&quot;, revisá que la fecha &quot;desde&quot; sea anterior al
              inicio del contrato.
            </p>
            {filas.map((f, i) => (
              <div key={f.id ?? `nuevo-${i}`} className={styles.propietarioFila}>
                <div className={styles.propietarioPersona}>
                  {f.id ? (
                    <b>{f.nombre}</b>
                  ) : (
                    <ContactoSelector
                      value={f.contactoId}
                      onChange={(id) => cambiar(i, { contactoId: id })}
                      excluirIds={filas
                        .filter((_, j) => j !== i)
                        .map((x) => x.contactoId)
                        .filter(Boolean)}
                    />
                  )}
                </div>
                <label>
                  %
                  <input
                    type="number"
                    min="0.01"
                    max="100"
                    step="0.01"
                    inputMode="decimal"
                    value={f.porcentaje}
                    onChange={(e) => cambiar(i, { porcentaje: e.target.value })}
                  />
                </label>
                <label>
                  Desde
                  <input
                    type="date"
                    value={f.vigenteDesde}
                    max={hoyISOArgentina()}
                    onChange={(e) => cambiar(i, { vigenteDesde: e.target.value })}
                  />
                </label>
                {(esAdmin || !f.id) && (
                  <button
                    type="button"
                    className={styles.parteQuitar}
                    aria-label="Sacar propietario"
                    onClick={() => setFilas((fs) => fs.filter((_, j) => j !== i))}
                  >
                    ×
                  </button>
                )}
              </div>
            ))}
            <div className={styles.propietariosPie}>
              <Button
                size="sm"
                variant="ghost"
                onClick={() =>
                  setFilas((fs) => [
                    ...fs,
                    {
                      contactoId: '',
                      porcentaje: String(Math.max(0, 100 - suma)),
                      vigenteDesde: desdeNuevos,
                    },
                  ])
                }
              >
                + Agregar propietario
              </Button>
              <span className={Math.round(suma * 100) > 10000 ? styles.error : styles.ayudaSuave}>
                Suman {Math.round(suma * 100) / 100}%
              </span>
            </div>
            {esAdmin && titulares.length > 0 && (
              <p className={styles.ayudaSuave}>
                Los que saques quedan en el historial, cerrados hoy.
              </p>
            )}
            {error && <p className={styles.error}>{error}</p>}
          </div>
        </DialogBody>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setAbierto(false)}>
            Cancelar
          </Button>
          <Button
            variant="primary"
            disabled={!completas || Math.round(suma * 100) > 10000 || enviando}
            onClick={guardar}
          >
            {enviando ? 'Guardando…' : 'Guardar propietarios'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
