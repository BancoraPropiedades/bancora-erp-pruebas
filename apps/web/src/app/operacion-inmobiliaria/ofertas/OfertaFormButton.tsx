'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { apiGet, apiPatch, apiPost } from '@/shared/lib/api/client';
import type { CatalogoValor, Oferta } from '@/shared/lib/api/types';
import { esCaracteristicaComercial } from '@/shared/lib/caracteristicas';
import { Button, Dialog, DialogBody, DialogContent, DialogFooter, DialogTrigger } from '@/shared/ui';
import styles from '../propiedades/[id]/propiedad-detail.module.css';

/** Las características que pidió el cliente van primero; el resto del catálogo, después. */
const DESTACADAS = ['amoblado', 'acepta_mascotas', 'apto_credito'];
/** Solo tiene sentido en una venta. */
const SOLO_VENTA = ['apto_credito'];

type Campos = {
  operacionCodigo: string;
  precio: string;
  monedaCodigo: string;
  estadoPublicacionCodigo: string;
  vigenteDesde: string;
  codigoReferencia: string;
  caracteristicas: string[];
  noNegociables: string;
  condicionesComerciales: string;
  linkPublicacion: string;
};

type Catalogos = { operaciones: CatalogoValor[]; monedas: CatalogoValor[]; estados: CatalogoValor[]; caracteristicas: CatalogoValor[] };

function hoy() {
  return new Date().toISOString().slice(0, 10);
}

function OfertaFormDialog({
  modo,
  titulo,
  trigger,
  inicial,
  esTerreno,
  onGuardar,
}: {
  modo: 'alta' | 'edicion';
  titulo: string;
  trigger: React.ReactNode;
  inicial: Campos;
  esTerreno: boolean;
  onGuardar: (cuerpo: Record<string, unknown>) => Promise<void>;
}) {
  const [abierto, setAbierto] = useState(false);
  const [c, setC] = useState<Campos>(inicial);
  const [cat, setCat] = useState<Catalogos | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!abierto) return;
    setC(inicial);
    setError(null);
    Promise.all([
      apiGet<CatalogoValor[]>('/catalogos/operacion_oferta'),
      apiGet<CatalogoValor[]>('/catalogos/moneda'),
      apiGet<CatalogoValor[]>('/catalogos/estado_publicacion_oferta'),
      apiGet<CatalogoValor[]>('/catalogos/caracteristica_propiedad'),
    ])
      .then(([operaciones, monedas, estados, caracteristicas]) => setCat({ operaciones, monedas, estados, caracteristicas }))
      .catch(() => setError('No se pudieron cargar las opciones — cerrá y volvé a intentar.'));
    // `inicial` se toma al abrir: no se resetea el formulario mientras se edita.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [abierto]);

  const set = (campo: keyof Campos) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setC((prev) => ({ ...prev, [campo]: e.target.value }));
  const alternar = (codigo: string) =>
    setC((prev) => ({
      ...prev,
      caracteristicas: prev.caracteristicas.includes(codigo)
        ? prev.caracteristicas.filter((x) => x !== codigo)
        : [...prev.caracteristicas, codigo],
    }));

  const esVenta = c.operacionCodigo === 'venta';
  // Solo las comerciales: las físicas (pileta, parrilla…) son de la Propiedad desde 2026-10-10.
  const visibles = (cat?.caracteristicas ?? [])
    .filter((x) => esCaracteristicaComercial(x.codigo))
    .filter((x) => esVenta || !SOLO_VENTA.includes(x.codigo))
    .filter((x) => !esTerreno || SOLO_VENTA.includes(x.codigo))
    .sort((a, b) => {
      const ia = DESTACADAS.indexOf(a.codigo);
      const ib = DESTACADAS.indexOf(b.codigo);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });

  async function guardar() {
    if (modo === 'alta' && !c.operacionCodigo) return setError('Elegí si es venta o alquiler.');
    const precio = Number(c.precio.trim().replace(',', '.'));
    if (c.precio.trim() === '' || !Number.isFinite(precio) || precio < 0) return setError('Indicá un valor mayor o igual a 0.');
    const link = c.linkPublicacion.trim();
    if (link && !/^https?:\/\/\S+$/i.test(link)) return setError('El link tiene que empezar con https:// (copialo completo del navegador).');

    const visiblesCodigos = new Set(visibles.map((x) => x.codigo));
    const cuerpo: Record<string, unknown> = {
      precio,
      estadoPublicacionCodigo: c.estadoPublicacionCodigo,
      codigoReferencia: c.codigoReferencia.trim() || null,
      caracteristicasCodigos: c.caracteristicas.filter((x) => visiblesCodigos.has(x)),
      noNegociables: c.noNegociables.trim() || null,
      condicionesComerciales: c.condicionesComerciales.trim() || null,
      linkPublicacion: link || null,
    };
    if (modo === 'alta') {
      cuerpo.operacionCodigo = c.operacionCodigo;
      cuerpo.monedaCodigo = c.monedaCodigo;
      cuerpo.vigenteDesde = c.vigenteDesde;
      // En el alta no hace falta mandar los textos vacíos.
      for (const k of Object.keys(cuerpo)) if (cuerpo[k] === null) delete cuerpo[k];
    }

    setEnviando(true);
    setError(null);
    try {
      await onGuardar(cuerpo);
      setAbierto(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar la oferta.');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Dialog open={abierto} onOpenChange={setAbierto}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent title={titulo}>
        <DialogBody>
          {cat === null && !error ? (
            <p className={styles.empty}>Cargando…</p>
          ) : (
            <div className={styles.form}>
              {modo === 'alta' && (
                <div className={styles.formGrid}>
                  <label>
                    Operación
                    <select value={c.operacionCodigo} onChange={set('operacionCodigo')}>
                      <option value="">Elegir…</option>
                      {(cat?.operaciones ?? []).map((o) => (
                        <option key={o.id} value={o.codigo}>
                          {o.etiqueta}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Publicada desde
                    <input type="date" value={c.vigenteDesde} onChange={set('vigenteDesde')} />
                  </label>
                </div>
              )}

              <div className={styles.formGrid}>
                <label>
                  Valor {esVenta ? 'de venta' : c.operacionCodigo === 'alquiler' ? 'mensual' : ''}
                  <input inputMode="decimal" value={c.precio} onChange={set('precio')} />
                </label>
                {modo === 'alta' ? (
                  <label>
                    Moneda
                    <select value={c.monedaCodigo} onChange={set('monedaCodigo')}>
                      {(cat?.monedas ?? []).map((m) => (
                        <option key={m.id} value={m.codigo}>
                          {m.etiqueta}
                        </option>
                      ))}
                    </select>
                  </label>
                ) : (
                  <label>
                    Moneda
                    <input value={c.monedaCodigo} disabled />
                  </label>
                )}
                <label>
                  Estado de publicación
                  <select value={c.estadoPublicacionCodigo} onChange={set('estadoPublicacionCodigo')}>
                    {(cat?.estados ?? []).map((e) => (
                      <option key={e.id} value={e.codigo}>
                        {e.etiqueta}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Código de referencia
                  <input value={c.codigoReferencia} onChange={set('codigoReferencia')} placeholder="Opcional" />
                </label>
              </div>

              {visibles.length > 0 && (
                <div className={styles.formSection}>
                  <span className={styles.formSectionTitle}>Condiciones de esta operación</span>
                  <div className={styles.formGrid}>
                    {visibles.map((x) => (
                      <label key={x.id} className={styles.checkboxRow}>
                        <input type="checkbox" checked={c.caracteristicas.includes(x.codigo)} onChange={() => alternar(x.codigo)} />
                        {x.codigo === 'amoblado' ? 'Con muebles' : x.etiqueta}
                      </label>
                    ))}
                  </div>
                </div>
              )}

              <div className={styles.formSection}>
                <span className={styles.formSectionTitle}>Condiciones</span>
                <label>
                  No negociables
                  <textarea rows={2} value={c.noNegociables} onChange={set('noNegociables')} placeholder="Lo que el propietario no está dispuesto a negociar" />
                </label>
                <label>
                  Otras condiciones comerciales
                  <textarea rows={2} value={c.condicionesComerciales} onChange={set('condicionesComerciales')} />
                </label>
                <label>
                  Link de la publicación
                  <input value={c.linkPublicacion} onChange={set('linkPublicacion')} placeholder="https://…" />
                </label>
              </div>

              {error && <p className={styles.error}>{error}</p>}
            </div>
          )}
        </DialogBody>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setAbierto(false)}>
            Cancelar
          </Button>
          <Button variant="primary" disabled={enviando || cat === null} onClick={guardar}>
            {enviando ? 'Guardando…' : modo === 'alta' ? 'Publicar oferta' : 'Guardar cambios'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Alta de Oferta desde la ficha de la Propiedad — al guardar lleva a la ficha de la oferta. */
export function NuevaOfertaButton({ propiedadId, esTerreno }: { propiedadId: string; esTerreno: boolean }) {
  const router = useRouter();
  return (
    <OfertaFormDialog
      modo="alta"
      titulo="Nueva oferta"
      esTerreno={esTerreno}
      trigger={<Button variant="ghost">Nueva oferta</Button>}
      inicial={{
        operacionCodigo: esTerreno ? 'venta' : '',
        precio: '',
        monedaCodigo: 'USD',
        estadoPublicacionCodigo: 'publicada',
        vigenteDesde: hoy(),
        codigoReferencia: '',
        caracteristicas: [],
        noNegociables: '',
        condicionesComerciales: '',
        linkPublicacion: '',
      }}
      onGuardar={async (cuerpo) => {
        const creada = await apiPost<Oferta>('/ofertas', { ...cuerpo, propiedadId });
        router.push(`/operacion-inmobiliaria/ofertas/${creada.id}`);
      }}
    />
  );
}

/** Edición de una Oferta vigente (operación y moneda no cambian: eso sería otra oferta). */
export function EditarOfertaButton({ oferta }: { oferta: Oferta }) {
  const router = useRouter();
  return (
    <OfertaFormDialog
      modo="edicion"
      titulo={`Editar oferta de ${oferta.operacion.etiqueta.toLowerCase()}`}
      esTerreno={oferta.propiedad?.tipoPropiedad.codigo === 'terreno'}
      trigger={<Button variant="secondary">Editar oferta</Button>}
      inicial={{
        operacionCodigo: oferta.operacion.codigo,
        precio: String(Number(oferta.precio)),
        monedaCodigo: oferta.moneda.codigo,
        estadoPublicacionCodigo: oferta.estadoPublicacion.codigo,
        vigenteDesde: oferta.vigenteDesde.slice(0, 10),
        codigoReferencia: oferta.codigoReferencia ?? '',
        caracteristicas: oferta.caracteristicas.map((x) => x.caracteristica.codigo),
        noNegociables: oferta.noNegociables ?? '',
        condicionesComerciales: oferta.condicionesComerciales ?? '',
        linkPublicacion: oferta.linkPublicacion ?? '',
      }}
      onGuardar={async (cuerpo) => {
        await apiPatch<Oferta>(`/ofertas/${oferta.id}`, cuerpo);
        router.refresh();
      }}
    />
  );
}
