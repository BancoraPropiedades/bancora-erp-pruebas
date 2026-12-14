'use client';

import { useEffect, useState } from 'react';
import { descargar, puedeCompartirPdf } from '@/shared/lib/hoja-pdf';
import { Button } from '@/shared/ui';
import styles from './financiero.module.css';

/**
 * "Descargar PDF" y, si el dispositivo lo permite, "Compartir PDF" (abre el
 * menú para mandarlo por WhatsApp o mail). Los usan recibos y liquidaciones.
 */
export function BotonesPdf({ generar, size = 'md' }: { generar: () => Promise<File>; size?: 'sm' | 'md' }) {
  const [comparte, setComparte] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [fallo, setFallo] = useState(false);

  // Recién en el navegador se sabe si el dispositivo comparte archivos.
  useEffect(() => setComparte(puedeCompartirPdf()), []);

  async function hacer(entregar: (archivo: File) => void | Promise<void>) {
    setOcupado(true);
    setFallo(false);
    try {
      await entregar(await generar());
    } catch {
      setFallo(true);
    } finally {
      setOcupado(false);
    }
  }

  async function compartir(archivo: File) {
    try {
      await navigator.share({ files: [archivo], title: archivo.name });
    } catch (err) {
      // Cerró el menú sin elegir a quién: no es un error. Si el sistema no lo dejó, se descarga.
      if (!(err instanceof DOMException && err.name === 'AbortError')) descargar(archivo);
    }
  }

  return (
    <>
      <Button size={size} disabled={ocupado} onClick={() => void hacer(descargar)}>
        Descargar PDF
      </Button>
      {comparte && (
        <Button size={size} disabled={ocupado} onClick={() => void hacer(compartir)}>
          Compartir PDF
        </Button>
      )}
      {fallo && (
        <span className={styles.error} role="alert">
          No se pudo armar el PDF. Probá de nuevo.
        </span>
      )}
    </>
  );
}
