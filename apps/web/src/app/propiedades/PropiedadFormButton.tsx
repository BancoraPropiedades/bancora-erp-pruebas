'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useAperturaRemota, type TipoNuevo } from '@/features/nuevo/nuevo';
import { apiGet, apiPatch, apiPost } from '@/shared/lib/api/client';
import type { CatalogoValor, Propiedad } from '@/shared/lib/api/types';
import { Button, Dialog, DialogBody, DialogContent, DialogFooter, DialogTrigger } from '@/shared/ui';
import styles from './[id]/propiedad-detail.module.css';

type Campos = {
  tipoPropiedadCodigo: string;
  direccionCalle: string;
  direccionAltura: string;
  direccionUnidad: string;
  direccionBarrio: string;
  direccionZona: string;
  ambientes: string;
  dormitorios: string;
  banos: string;
  cocheras: string;
  m2Cubiertos: string;
  m2Totales: string;
  expensasMonto: string;
  expensasMonedaCodigo: string;
  servicios: string;
  ubicacionLlaves: string;
  instruccionesAcceso: string;
  descripcion: string;
  notasInternas: string;
};

const VACIO: Campos = {
  tipoPropiedadCodigo: '',
  direccionCalle: '',
  direccionAltura: '',
  direccionUnidad: '',
  direccionBarrio: '',
  direccionZona: '',
  ambientes: '',
  dormitorios: '',
  banos: '',
  cocheras: '',
  m2Cubiertos: '',
  m2Totales: '',
  expensasMonto: '',
  expensasMonedaCodigo: 'ARS',
  servicios: '',
  ubicacionLlaves: '',
  instruccionesAcceso: '',
  descripcion: '',
  notasInternas: '',
};

/** Campos que no aplican a un terreno: se ocultan y no se envían (en una edición quedan como estaban). */
const SOLO_CONSTRUIDA: (keyof Campos)[] = [
  'direccionUnidad',
  'ambientes',
  'dormitorios',
  'banos',
  'cocheras',
  'm2Cubiertos',
  'expensasMonto',
  'expensasMonedaCodigo',
  'servicios',
  'ubicacionLlaves',
  'instruccionesAcceso',
];
const ENTEROS: (keyof Campos)[] = ['ambientes', 'dormitorios', 'banos', 'cocheras'];
const ETIQUETA_NUMERICA: Partial<Record<keyof Campos, string>> = {
  ambientes: 'Ambientes',
  dormitorios: 'Dormitorios',
  banos: 'Baños',
  cocheras: 'Cocheras',
  m2Cubiertos: 'm² cubiertos',
  m2Totales: 'm² totales',
  expensasMonto: 'Expensas',
};
const DECIMALES: (keyof Campos)[] = ['m2Cubiertos', 'm2Totales', 'expensasMonto'];

function desdePropiedad(p: Propiedad): Campos {
  const texto = (v: string | number | null | undefined) => (v === null || v === undefined ? '' : String(v));
  return {
    tipoPropiedadCodigo: p.tipoPropiedad.codigo,
    direccionCalle: p.direccionCalle,
    direccionAltura: p.direccionAltura,
    direccionUnidad: texto(p.direccionUnidad),
    direccionBarrio: texto(p.direccionBarrio),
    direccionZona: texto(p.direccionZona),
    ambientes: texto(p.ambientes),
    dormitorios: texto(p.dormitorios),
    banos: texto(p.banos),
    cocheras: texto(p.cocheras),
    m2Cubiertos: texto(p.m2Cubiertos),
    m2Totales: texto(p.m2Totales),
    expensasMonto: texto(p.expensasMonto),
    expensasMonedaCodigo: p.expensasMoneda?.codigo ?? 'ARS',
    servicios: texto(p.servicios),
    ubicacionLlaves: texto(p.ubicacionLlaves),
    instruccionesAcceso: texto(p.instruccionesAcceso),
    descripcion: texto(p.descripcion),
    notasInternas: texto(p.notasInternas),
  };
}

/** Valida en el navegador lo mismo que la API, para avisar antes de enviar. Devuelve el cuerpo listo o un error. */
function armarCuerpo(c: Campos): { cuerpo: Record<string, unknown> } | { error: string } {
  if (!c.tipoPropiedadCodigo) return { error: 'Elegí el tipo de propiedad.' };
  if (!c.direccionCalle.trim() || !c.direccionAltura.trim()) return { error: 'La calle y la altura son obligatorias (para terrenos sin número, "s/n").' };

  const esTerreno = c.tipoPropiedadCodigo === 'terreno';
  const cuerpo: Record<string, unknown> = {};
  for (const [campo, valor] of Object.entries(c) as [keyof Campos, string][]) {
    if (esTerreno && SOLO_CONSTRUIDA.includes(campo)) continue;
    const limpio = valor.trim();
    if (ENTEROS.includes(campo) || DECIMALES.includes(campo)) {
      if (limpio === '') {
        cuerpo[campo] = null;
        continue;
      }
      const numero = Number(limpio.replace(',', '.'));
      const etiqueta = ETIQUETA_NUMERICA[campo] ?? campo;
      if (!Number.isFinite(numero) || numero < 0) return { error: `"${etiqueta}" tiene que ser un número mayor o igual a 0.` };
      if (ENTEROS.includes(campo) && !Number.isInteger(numero)) return { error: `"${etiqueta}" tiene que ser un número entero.` };
      cuerpo[campo] = numero;
    } else {
      cuerpo[campo] = limpio === '' ? null : limpio;
    }
  }
  if (!esTerreno && cuerpo.expensasMonto === null) cuerpo.expensasMonedaCodigo = null;
  return { cuerpo };
}

function PropiedadFormDialog({
  titulo,
  trigger,
  inicial,
  onGuardar,
  textoGuardar,
  aperturaRemota,
}: {
  aperturaRemota?: TipoNuevo;
  titulo: string;
  trigger: React.ReactNode;
  inicial: Campos;
  onGuardar: (cuerpo: Record<string, unknown>) => Promise<void>;
  textoGuardar: string;
}) {
  const [abierto, setAbierto] = useState(false);
  useAperturaRemota(aperturaRemota, () => setAbierto(true));
  const [c, setC] = useState<Campos>(inicial);
  const [tipos, setTipos] = useState<CatalogoValor[] | null>(null);
  const [monedas, setMonedas] = useState<CatalogoValor[]>([]);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!abierto) return;
    setC(inicial);
    setError(null);
    Promise.all([apiGet<CatalogoValor[]>('/catalogos/tipo_propiedad'), apiGet<CatalogoValor[]>('/catalogos/moneda')])
      .then(([t, m]) => {
        setTipos(t);
        setMonedas(m);
      })
      .catch(() => setError('No se pudieron cargar los tipos de propiedad — cerrá y volvé a intentar.'));
    // `inicial` se toma al abrir: no se resetea el formulario mientras se edita.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [abierto]);

  const set = (campo: keyof Campos) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setC((prev) => ({ ...prev, [campo]: e.target.value }));
  const esTerreno = c.tipoPropiedadCodigo === 'terreno';

  async function guardar() {
    const resultado = armarCuerpo(c);
    if ('error' in resultado) return setError(resultado.error);
    setEnviando(true);
    setError(null);
    try {
      await onGuardar(resultado.cuerpo);
      setAbierto(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar la propiedad.');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Dialog open={abierto} onOpenChange={setAbierto}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent title={titulo}>
        <DialogBody>
          {tipos === null && !error ? (
            <p className={styles.empty}>Cargando…</p>
          ) : (
            <div className={styles.form}>
              <label>
                Tipo de propiedad
                <select value={c.tipoPropiedadCodigo} onChange={set('tipoPropiedadCodigo')}>
                  <option value="">Elegir…</option>
                  {(tipos ?? []).map((t) => (
                    <option key={t.id} value={t.codigo}>
                      {t.etiqueta}
                    </option>
                  ))}
                </select>
              </label>

              <div className={styles.formSection}>
                <span className={styles.formSectionTitle}>Dirección</span>
                <div className={styles.formGrid}>
                  <label>
                    Calle
                    <input value={c.direccionCalle} onChange={set('direccionCalle')} />
                  </label>
                  <label>
                    Altura
                    <input value={c.direccionAltura} onChange={set('direccionAltura')} placeholder={esTerreno ? 's/n' : ''} />
                  </label>
                  {!esTerreno && (
                    <label>
                      Depto / piso
                      <input value={c.direccionUnidad} onChange={set('direccionUnidad')} placeholder="Ej. 3° B" />
                    </label>
                  )}
                  <label>
                    Barrio
                    <input value={c.direccionBarrio} onChange={set('direccionBarrio')} />
                  </label>
                  <label>
                    Zona
                    <input value={c.direccionZona} onChange={set('direccionZona')} />
                  </label>
                </div>
              </div>

              <div className={styles.formSection}>
                <span className={styles.formSectionTitle}>{esTerreno ? 'Superficie' : 'Composición'}</span>
                <div className={styles.formGrid}>
                  {!esTerreno && (
                    <>
                      <label>
                        Ambientes
                        <input inputMode="numeric" value={c.ambientes} onChange={set('ambientes')} />
                      </label>
                      <label>
                        Dormitorios
                        <input inputMode="numeric" value={c.dormitorios} onChange={set('dormitorios')} />
                      </label>
                      <label>
                        Baños
                        <input inputMode="numeric" value={c.banos} onChange={set('banos')} />
                      </label>
                      <label>
                        Cocheras
                        <input inputMode="numeric" value={c.cocheras} onChange={set('cocheras')} />
                      </label>
                      <label>
                        m² cubiertos
                        <input inputMode="decimal" value={c.m2Cubiertos} onChange={set('m2Cubiertos')} />
                      </label>
                    </>
                  )}
                  <label>
                    m² totales
                    <input inputMode="decimal" value={c.m2Totales} onChange={set('m2Totales')} />
                  </label>
                </div>
              </div>

              {!esTerreno && (
                <div className={styles.formSection}>
                  <span className={styles.formSectionTitle}>Gastos y servicios</span>
                  <div className={styles.formGrid}>
                    <label>
                      Expensas (monto mensual)
                      <input inputMode="decimal" value={c.expensasMonto} onChange={set('expensasMonto')} />
                    </label>
                    <label>
                      Moneda de las expensas
                      <select value={c.expensasMonedaCodigo} onChange={set('expensasMonedaCodigo')}>
                        {monedas.map((m) => (
                          <option key={m.id} value={m.codigo}>
                            {m.etiqueta}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <label>
                    Servicios
                    <input value={c.servicios} onChange={set('servicios')} placeholder="Ej. agua, gas natural, luz, internet" />
                  </label>
                </div>
              )}

              {!esTerreno && (
                <div className={styles.formSection}>
                  <span className={styles.formSectionTitle}>Acceso</span>
                  <label>
                    Dónde están las llaves
                    <input value={c.ubicacionLlaves} onChange={set('ubicacionLlaves')} />
                  </label>
                  <label>
                    Cómo entrar
                    <textarea rows={2} value={c.instruccionesAcceso} onChange={set('instruccionesAcceso')} />
                  </label>
                </div>
              )}

              <div className={styles.formSection}>
                <span className={styles.formSectionTitle}>Textos</span>
                <label>
                  Descripción (comercial)
                  <textarea rows={3} value={c.descripcion} onChange={set('descripcion')} />
                </label>
                <label>
                  Notas internas (solo el equipo)
                  <textarea rows={2} value={c.notasInternas} onChange={set('notasInternas')} />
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
          <Button variant="primary" disabled={enviando || tipos === null} onClick={guardar}>
            {enviando ? 'Guardando…' : textoGuardar}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Alta de Propiedad — al guardar lleva a la ficha nueva (ahí se cargan titulares, ofertas y contratos). */
export function NuevaPropiedadButton() {
  const router = useRouter();
  return (
    <PropiedadFormDialog
      titulo="Nueva propiedad"
      textoGuardar="Crear propiedad"
      aperturaRemota="propiedad"
      inicial={VACIO}
      trigger={<Button variant="primary">Nueva propiedad</Button>}
      onGuardar={async (cuerpo) => {
        const creada = await apiPost<Propiedad>('/propiedades', cuerpo);
        router.push(`/propiedades/${creada.id}`);
      }}
    />
  );
}

/** Edición de Propiedad desde su ficha. */
export function EditarPropiedadButton({ propiedad }: { propiedad: Propiedad }) {
  const router = useRouter();
  return (
    <PropiedadFormDialog
      titulo="Editar propiedad"
      textoGuardar="Guardar cambios"
      inicial={desdePropiedad(propiedad)}
      trigger={<Button variant="ghost">Editar</Button>}
      onGuardar={async (cuerpo) => {
        await apiPatch<Propiedad>(`/propiedades/${propiedad.id}`, cuerpo);
        router.refresh();
      }}
    />
  );
}
