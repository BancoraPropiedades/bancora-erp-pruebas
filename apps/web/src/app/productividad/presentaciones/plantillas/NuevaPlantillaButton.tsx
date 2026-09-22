'use client';

import { useState } from 'react';
import { apiPost } from '@/shared/lib/api/client';
import type { PlantillaPresentacion, SlideBlueprint, TipoSlidePresentacion } from '@/shared/lib/api/types';
import { Button, Dialog, DialogBody, DialogContent, DialogFooter, DialogTrigger } from '@/shared/ui';
import styles from '../../productividad.module.css';

const ETIQUETA_TIPO_SLIDE: Record<TipoSlidePresentacion, string> = {
  portada: 'Portada',
  contenido: 'Contenido (título + viñetas)',
  imagen_texto: 'Imagen + texto',
  cierre: 'Cierre',
};

const SLIDE_INICIAL: SlideBlueprint = { tipo: 'portada', etiqueta: 'Portada' };

/** Alta de PlantillaPresentacion — identidad visual (colores/tipografías) + blueprint de diapositivas. Sin edición: una plantilla que ya generó Presentaciones se desactiva y se reemplaza por una nueva. */
export function NuevaPlantillaButton({ onCreada }: { onCreada?: () => void }) {
  const [abierto, setAbierto] = useState(false);
  const [nombre, setNombre] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [colorPrimario, setColorPrimario] = useState('#1B2A4A');
  const [colorSecundario, setColorSecundario] = useState('#FFFFFF');
  const [colorAcento, setColorAcento] = useState('#C9A24B');
  const [fuenteTitulo, setFuenteTitulo] = useState('Georgia');
  const [fuenteTexto, setFuenteTexto] = useState('Arial');
  const [slides, setSlides] = useState<SlideBlueprint[]>([SLIDE_INICIAL]);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function agregarSlide() {
    setSlides((actuales) => [...actuales, { tipo: 'contenido', etiqueta: '' }]);
  }

  function quitarSlide(indice: number) {
    setSlides((actuales) => actuales.filter((_, i) => i !== indice));
  }

  function actualizarSlide(indice: number, cambios: Partial<SlideBlueprint>) {
    setSlides((actuales) => actuales.map((slide, i) => (i === indice ? { ...slide, ...cambios } : slide)));
  }

  const valido = nombre.trim() !== '' && slides.length > 0 && slides.every((slide) => slide.etiqueta.trim() !== '');

  async function crear() {
    if (!valido) return;
    setEnviando(true);
    setError(null);
    try {
      await apiPost<PlantillaPresentacion>('/productividad/presentaciones/plantillas', {
        nombre,
        descripcion: descripcion.trim() || undefined,
        colorPrimario,
        colorSecundario,
        colorAcento,
        fuenteTitulo,
        fuenteTexto,
        slides,
      });
      setAbierto(false);
      setNombre('');
      setDescripcion('');
      setSlides([SLIDE_INICIAL]);
      onCreada?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo crear la plantilla.');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Dialog open={abierto} onOpenChange={setAbierto}>
      <DialogTrigger asChild>
        <Button variant="primary">Nueva plantilla</Button>
      </DialogTrigger>
      <DialogContent title="Nueva plantilla de presentación">
        <DialogBody>
          <div className={styles.form}>
            <label>
              Nombre
              <input value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Ej. Propuesta comercial" />
            </label>
            <label>
              Descripción (opcional)
              <input value={descripcion} onChange={(e) => setDescripcion(e.target.value)} placeholder="Cuándo usar esta plantilla" />
            </label>

            <div className={styles.formGrid}>
              <label>
                Color primario
                <div className={styles.colorRow}>
                  <input type="color" value={colorPrimario} onChange={(e) => setColorPrimario(e.target.value)} />
                  <input type="text" value={colorPrimario} onChange={(e) => setColorPrimario(e.target.value)} />
                </div>
              </label>
              <label>
                Color secundario
                <div className={styles.colorRow}>
                  <input type="color" value={colorSecundario} onChange={(e) => setColorSecundario(e.target.value)} />
                  <input type="text" value={colorSecundario} onChange={(e) => setColorSecundario(e.target.value)} />
                </div>
              </label>
            </div>
            <label>
              Color de acento
              <div className={styles.colorRow}>
                <input type="color" value={colorAcento} onChange={(e) => setColorAcento(e.target.value)} />
                <input type="text" value={colorAcento} onChange={(e) => setColorAcento(e.target.value)} />
              </div>
            </label>

            <div className={styles.formGrid}>
              <label>
                Tipografía de títulos
                <input value={fuenteTitulo} onChange={(e) => setFuenteTitulo(e.target.value)} placeholder="Ej. Georgia" />
              </label>
              <label>
                Tipografía de texto
                <input value={fuenteTexto} onChange={(e) => setFuenteTexto(e.target.value)} placeholder="Ej. Arial" />
              </label>
            </div>

            <label>Diapositivas de la plantilla</label>
            <div className={styles.slideList}>
              {slides.map((slide, indice) => (
                <div key={indice} className={styles.slideRow}>
                  <select value={slide.tipo} onChange={(e) => actualizarSlide(indice, { tipo: e.target.value as TipoSlidePresentacion })}>
                    {(Object.keys(ETIQUETA_TIPO_SLIDE) as TipoSlidePresentacion[]).map((tipo) => (
                      <option key={tipo} value={tipo}>
                        {ETIQUETA_TIPO_SLIDE[tipo]}
                      </option>
                    ))}
                  </select>
                  <input
                    value={slide.etiqueta}
                    onChange={(e) => actualizarSlide(indice, { etiqueta: e.target.value })}
                    placeholder="Etiqueta, ej. Beneficios clave"
                  />
                  <Button variant="ghost" size="sm" onClick={() => quitarSlide(indice)} disabled={slides.length === 1}>
                    Quitar
                  </Button>
                </div>
              ))}
              <Button variant="secondary" size="sm" onClick={agregarSlide}>
                + Agregar diapositiva
              </Button>
            </div>

            {error && <p className={styles.error}>{error}</p>}
          </div>
        </DialogBody>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setAbierto(false)}>
            Cancelar
          </Button>
          <Button variant="primary" disabled={!valido || enviando} onClick={crear}>
            {enviando ? 'Creando…' : 'Crear plantilla'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
