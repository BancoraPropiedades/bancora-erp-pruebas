'use client';

import { useEffect, useState } from 'react';
import { apiGet, apiPost } from '@/shared/lib/api/client';
import type { CatalogoValor, Propiedad } from '@/shared/lib/api/types';
import { Button, DialogBody, DialogFooter } from '@/shared/ui';
import styles from '../contacto-selector/ContactoForm.module.css';

/**
 * Alta rápida de Propiedad para la creación en línea (2026-10-07): solo lo
 * que identifica al inmueble — tipo y dirección. El resto (composición,
 * expensas, llaves, fotos, ofertas) se completa después desde su ficha.
 */
export function PropiedadAltaRapidaForm({
  textoInicial = '',
  onCreada,
  onCancelar,
}: {
  /** Lo que el usuario venía escribiendo: "Mitre 1250" → calle y altura. */
  textoInicial?: string;
  onCreada: (propiedad: Propiedad) => void;
  onCancelar: () => void;
}) {
  const partes = /^(.*?)\s+(\d+\w*)$/.exec(textoInicial.trim());
  const [tipos, setTipos] = useState<CatalogoValor[]>([]);
  const [tipoPropiedadCodigo, setTipoPropiedadCodigo] = useState('');
  const [direccionCalle, setDireccionCalle] = useState(partes ? partes[1]! : textoInicial.trim());
  const [direccionAltura, setDireccionAltura] = useState(partes ? partes[2]! : '');
  const [direccionUnidad, setDireccionUnidad] = useState('');
  const [direccionBarrio, setDireccionBarrio] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiGet<CatalogoValor[]>('/catalogos/tipo_propiedad')
      .then(setTipos)
      .catch(() => setTipos([]));
  }, []);

  const esTerreno = tipoPropiedadCodigo === 'terreno';
  const valido =
    tipoPropiedadCodigo !== '' && direccionCalle.trim() !== '' && direccionAltura.trim() !== '';

  async function crear() {
    if (!valido) return;
    setEnviando(true);
    setError(null);
    try {
      const propiedad = await apiPost<Propiedad>('/propiedades', {
        tipoPropiedadCodigo,
        direccionCalle: direccionCalle.trim(),
        direccionAltura: direccionAltura.trim(),
        direccionUnidad: !esTerreno && direccionUnidad.trim() ? direccionUnidad.trim() : undefined,
        direccionBarrio: direccionBarrio.trim() || undefined,
      });
      onCreada(propiedad);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo crear la Propiedad.');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <>
      <DialogBody>
        <div className={styles.form}>
          <label>
            Tipo
            <select
              value={tipoPropiedadCodigo}
              onChange={(e) => setTipoPropiedadCodigo(e.target.value)}
            >
              <option value="">Elegir…</option>
              {tipos.map((t) => (
                <option key={t.id} value={t.codigo}>
                  {t.etiqueta}
                </option>
              ))}
            </select>
          </label>
          <div className={styles.formGrid}>
            <label>
              Calle
              <input value={direccionCalle} onChange={(e) => setDireccionCalle(e.target.value)} />
            </label>
            <label>
              Altura
              <input
                value={direccionAltura}
                onChange={(e) => setDireccionAltura(e.target.value)}
                placeholder="Ej. 1250 o s/n"
              />
            </label>
          </div>
          <div className={styles.formGrid}>
            {!esTerreno && (
              <label>
                Piso / depto (opcional)
                <input
                  value={direccionUnidad}
                  onChange={(e) => setDireccionUnidad(e.target.value)}
                />
              </label>
            )}
            <label>
              Barrio (opcional)
              <input value={direccionBarrio} onChange={(e) => setDireccionBarrio(e.target.value)} />
            </label>
          </div>
          <p className={styles.nota}>
            El resto de los datos (composición, expensas, fotos…) se completa después desde la
            ficha.
          </p>
          {error && <p className={styles.error}>{error}</p>}
        </div>
      </DialogBody>
      <DialogFooter>
        <Button variant="ghost" onClick={onCancelar}>
          Cancelar
        </Button>
        <Button variant="primary" disabled={!valido || enviando} onClick={crear}>
          {enviando ? 'Creando…' : 'Crear Propiedad'}
        </Button>
      </DialogFooter>
    </>
  );
}
