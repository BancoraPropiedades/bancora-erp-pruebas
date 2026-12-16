'use client';

import { useEffect, useState } from 'react';
import { useAperturaRemota } from '@/features/nuevo/nuevo';
import { apiGet, apiPost } from '@/shared/lib/api/client';
import type { Presentacion, PlantillaPresentacion } from '@/shared/lib/api/types';
import { Button, Dialog, DialogBody, DialogContent, DialogFooter, DialogTrigger } from '@/shared/ui';
import styles from '../productividad.module.css';

/** Generación de una Presentacion: la IA redacta el contenido contra la plantilla elegida y el .pptx se arma en el mismo request — puede tardar varios segundos, no es instantáneo. */
export function NuevaPresentacionButton({ onGenerada }: { onGenerada?: () => void }) {
  const [abierto, setAbierto] = useState(false);
  useAperturaRemota('presentacion', () => setAbierto(true));
  const [plantillas, setPlantillas] = useState<PlantillaPresentacion[]>([]);
  const [plantillaId, setPlantillaId] = useState('');
  const [titulo, setTitulo] = useState('');
  const [idea, setIdea] = useState('');
  const [generando, setGenerando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!abierto) return;
    apiGet<PlantillaPresentacion[]>('/productividad/presentaciones/plantillas')
      .then((data) => {
        setPlantillas(data);
        setPlantillaId((actual) => actual || data[0]?.id || '');
      })
      .catch(() => setPlantillas([]));
  }, [abierto]);

  const valido = plantillaId && titulo.trim().length >= 3 && idea.trim().length >= 10;

  async function generar() {
    if (!valido) return;
    setGenerando(true);
    setError(null);
    try {
      await apiPost<Presentacion>('/productividad/presentaciones/generar', { plantillaId, titulo, idea });
      setAbierto(false);
      setTitulo('');
      setIdea('');
      onGenerada?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo generar la presentación.');
    } finally {
      setGenerando(false);
    }
  }

  return (
    <Dialog open={abierto} onOpenChange={(v) => !generando && setAbierto(v)}>
      <DialogTrigger asChild>
        <Button variant="primary">Nueva presentación</Button>
      </DialogTrigger>
      <DialogContent title="Nueva presentación">
        <DialogBody>
          <div className={styles.form}>
            {plantillas.length === 0 ? (
              <p className={styles.subtitle}>Todavía no hay plantillas creadas — creá una primero en Plantillas de presentación.</p>
            ) : (
              <>
                <label>
                  Plantilla
                  <select value={plantillaId} onChange={(e) => setPlantillaId(e.target.value)}>
                    {plantillas.map((plantilla) => (
                      <option key={plantilla.id} value={plantilla.id}>
                        {plantilla.nombre} ({plantilla.slides.length} diapositivas)
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Título de la presentación
                  <input value={titulo} onChange={(e) => setTitulo(e.target.value)} placeholder="Ej. Propuesta — Depto. 2 amb. Bariloche Centro" />
                </label>
                <label>
                  Idea / contenido a desarrollar
                  <textarea
                    value={idea}
                    onChange={(e) => setIdea(e.target.value)}
                    placeholder="Contale a la IA qué querés transmitir: la propiedad, el cliente, el argumento de venta, números clave…"
                  />
                </label>
              </>
            )}
            {error && <p className={styles.error}>{error}</p>}
          </div>
        </DialogBody>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setAbierto(false)} disabled={generando}>
            Cancelar
          </Button>
          <Button variant="primary" disabled={!valido || generando} onClick={generar}>
            {generando ? 'Generando con IA…' : 'Generar'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
