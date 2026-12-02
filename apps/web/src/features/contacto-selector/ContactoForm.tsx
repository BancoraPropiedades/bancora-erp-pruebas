'use client';

import { useMemo, useState } from 'react';
import {
  CampoCumpleanos,
  cumpleanosParaApi,
  cumpleanosVacio,
  type ValorCumpleanos,
} from '@/features/cumpleanos/CampoCumpleanos';
import { useBorrador } from '@/features/consulta-rapida/borrador';
import {
  CamposConsulta,
  consultaParaApi,
  consultaVacia,
  crearTareaResponder,
  esConsultaVacia,
  type BorradorConsulta,
} from '@/features/consulta-rapida/CamposConsulta';
import { useCoincidencias } from '@/features/consulta-rapida/useCoincidencias';
import { EtiquetasSelector } from '@/features/etiquetas/EtiquetasSelector';
import consultaStyles from '@/features/consulta-rapida/ConsultaRapida.module.css';
import { apiGet, apiPost } from '@/shared/lib/api/client';
import { useSession } from '@/shared/lib/api/session';
import type { Contacto } from '@/shared/lib/api/types';
import { errorCuit, errorDni } from '@/shared/lib/documentos';
import { Button, DialogBody, DialogFooter, Switch } from '@/shared/ui';
import styles from './ContactoForm.module.css';

const soloDigitos = (t: string) => t.replace(/\D/g, '');

interface Campos {
  tipoPersona: 'FISICA' | 'JURIDICA';
  /** DNI y CUIT (2026-12-02): independientes, uno, otro o ambos. */
  dni: string;
  cuit: string;
  /** Otro documento (pasaporte), si no tiene DNI ni CUIT argentino. */
  pasaporte: string;
  nombreCompleto: string;
  email: string;
  telefono: string;
  direccionCalle: string;
  direccionAltura: string;
  direccionBarrio: string;
  notas: string;
  cumpleanos: ValorCumpleanos;
  /** Códigos de etiquetas (2026-11-24). */
  etiquetas: string[];
}

interface Borrador {
  campos: Campos;
  conConsulta: boolean;
  consulta: BorradorConsulta;
  elegido: { id: string; nombreCompleto: string } | null;
}

/**
 * Lo escrito antes de abrir el alta: si son números, es el documento (desde
 * un selector: DNI si tiene 7-8 cifras, CUIT si tiene 11) o el teléfono
 * (alta con consulta, que se carga hablando); si no, el nombre.
 */
const camposIniciales = (textoInicial: string, numeroEsTelefono = false): Campos => {
  const esNumero = /^[\d.\s()+-]+$/.test(textoInicial) && soloDigitos(textoInicial).length > 0;
  const digitos = soloDigitos(textoInicial);
  const comoDocumento = esNumero && !numeroEsTelefono;
  return {
    tipoPersona: 'FISICA',
    dni: comoDocumento && digitos.length <= 8 ? digitos : '',
    cuit: comoDocumento && digitos.length === 11 ? digitos : '',
    pasaporte: '',
    nombreCompleto: esNumero ? '' : textoInicial,
    email: '',
    telefono: esNumero && numeroEsTelefono ? textoInicial.trim() : '',
    direccionCalle: '',
    direccionAltura: '',
    direccionBarrio: '',
    notas: '',
    cumpleanos: cumpleanosVacio,
    etiquetas: [],
  };
};

/**
 * Alta de Contacto (docs/02_DATABASE_DESIGN.md §5). Renderiza el cuerpo y el
 * pie de un diálogo; quien lo usa decide qué hacer con el Contacto creado.
 *
 * - Desde un selector (creación en línea, 2026-10-07): solo los datos de la persona.
 * - Con `conConsulta` (botón "Nuevo contacto", 2026-11-18, pedido del
 *   usuario): pensado para cargar mientras se habla — nombre y teléfono
 *   arriba, enseguida qué busca (la consulta se crea junto con el contacto)
 *   y el resto de los datos plegado. Sin documento: queda "Sin
 *   documentar" con el teléfono. Si el teléfono ya es de alguien, ofrece
 *   cargarle la consulta a esa persona. Todo queda como borrador hasta guardar.
 */
export function ContactoForm({
  textoInicial = '',
  onCreado,
  onCancelar,
  conConsulta: permitirConsulta = false,
  conConsultaInicial = true,
}: {
  /** Lo que el usuario venía escribiendo en el buscador: si son solo dígitos es el documento; si no, el nombre. */
  textoInicial?: string;
  onCreado: (contacto: Contacto) => void;
  onCancelar: () => void;
  conConsulta?: boolean;
  /** Con `conConsulta`: si la consulta arranca desplegada (se puede cambiar en el formulario). */
  conConsultaInicial?: boolean;
}) {
  const { usuario } = useSession();
  const [c, setC] = useState<Campos>(() => camposIniciales(textoInicial, permitirConsulta));
  const [conConsulta, setConConsulta] = useState(permitirConsulta && conConsultaInicial);
  const [consulta, setConsulta] = useState<BorradorConsulta>(consultaVacia(usuario?.id ?? ''));
  const [elegido, setElegido] = useState<Borrador['elegido']>(null);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = <K extends keyof Campos>(campo: K, v: Campos[K]) =>
    setC((prev) => ({ ...prev, [campo]: v }));

  const borrador = useMemo<Borrador>(
    () => ({ campos: c, conConsulta, consulta, elegido }),
    [c, conConsulta, consulta, elegido],
  );
  // Si se abrió con algo escrito (desde el buscador), arranca de eso y no del borrador anterior.
  const { recuperado, descartar } = useBorrador<Borrador>(
    permitirConsulta && usuario ? `bancora-borrador-contacto:${usuario.id}` : null,
    borrador,
    (b) => {
      if (textoInicial.trim()) return false;
      setC({ ...camposIniciales(''), ...b.campos });
      setConConsulta(b.conConsulta ?? true);
      setConsulta({ ...consultaVacia(usuario?.id ?? ''), ...b.consulta });
      setElegido(b.elegido ?? null);
    },
    permitirConsulta,
    !c.nombreCompleto.trim() && !c.telefono.trim() && !elegido && esConsultaVacia(consulta),
  );

  const coincidencias = useCoincidencias(
    c.telefono,
    c.nombreCompleto,
    permitirConsulta && !elegido,
  );
  // Con DNI, CUIT, pasaporte o al menos teléfono alcanza para identificarlo ("sin documentar").
  const documentosBien = !errorDni(c.dni) && !errorCuit(c.cuit);
  const sinDocumento = !c.dni.trim() && !c.cuit.trim() && !c.pasaporte.trim();
  const documentoOk = documentosBien && (!sinDocumento || soloDigitos(c.telefono).length >= 6);
  const consultaOk = !conConsulta || consulta.operacion !== null;
  const valido = elegido
    ? consulta.operacion !== null
    : c.nombreCompleto.trim().length >= 2 && documentoOk && consultaOk;

  function empezarDeCero() {
    descartar();
    setC(camposIniciales(''));
    setConConsulta(true);
    setConsulta(consultaVacia(usuario?.id ?? ''));
    setElegido(null);
  }

  async function crearConsulta(contactoId: string, nombre: string) {
    await apiPost('/consultas', { contactoId, ...consultaParaApi(consulta) });
    await crearTareaResponder(consulta, contactoId, nombre, usuario?.id);
  }

  async function crear() {
    if (!valido) return;
    setEnviando(true);
    setError(null);
    try {
      // La persona ya estaba cargada: solo su consulta nueva.
      if (elegido) {
        await crearConsulta(elegido.id, elegido.nombreCompleto);
        descartar();
        onCreado(await apiGet<Contacto>(`/contactos/${elegido.id}`));
        return;
      }
      const contacto = await apiPost<Contacto>('/contactos', {
        tipoPersona: c.tipoPersona,
        dni: c.dni.trim() || undefined,
        cuit: c.cuit.trim() || undefined,
        ...(c.pasaporte.trim()
          ? { tipoDocumentoCodigo: 'PASAPORTE', numeroDocumento: c.pasaporte.trim() }
          : {}),
        nombreCompleto: c.nombreCompleto.trim(),
        email: c.email.trim() || undefined,
        telefono: c.telefono.trim() || undefined,
        direccionCalle: c.direccionCalle || undefined,
        direccionAltura: c.direccionAltura || undefined,
        direccionBarrio: c.direccionBarrio || undefined,
        notas: c.notas || undefined,
        ...(c.cumpleanos.dia || c.cumpleanos.mes ? cumpleanosParaApi(c.cumpleanos) : {}),
        etiquetas: c.etiquetas.length ? c.etiquetas : undefined,
      });
      if (conConsulta) {
        try {
          await crearConsulta(contacto.id, contacto.nombreCompleto);
        } catch (err) {
          // El contacto ya existe: reintentar solo crea la consulta.
          setElegido({ id: contacto.id, nombreCompleto: contacto.nombreCompleto });
          setError(
            `El contacto quedó creado, pero la consulta no: ${err instanceof Error ? err.message : 'error desconocido'}. Probá guardar de nuevo.`,
          );
          return;
        }
      }
      descartar();
      onCreado(contacto);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo crear el contacto.');
    } finally {
      setEnviando(false);
    }
  }

  const persona = (
    <>
      <label>
        Nombre completo / razón social
        <input
          value={c.nombreCompleto}
          onChange={(e) => set('nombreCompleto', e.target.value)}
          autoFocus={permitirConsulta}
        />
      </label>
      <div className={styles.formGrid}>
        <label>
          Teléfono{sinDocumento ? '' : ' (opcional)'}
          <input
            type="tel"
            inputMode="tel"
            value={c.telefono}
            onChange={(e) => set('telefono', e.target.value)}
            placeholder="294 412 3456"
          />
        </label>
        <label>
          Email (opcional)
          <input
            type="email"
            inputMode="email"
            value={c.email}
            onChange={(e) => set('email', e.target.value)}
          />
        </label>
      </div>
      <div className={styles.campoEtiquetas}>
        <span>Etiquetas (opcional)</span>
        <EtiquetasSelector value={c.etiquetas ?? []} onChange={(v) => set('etiquetas', v)} />
      </div>
    </>
  );

  const documento = (
    <>
      <div className={styles.formGrid}>
        <label>
          Tipo
          <select
            value={c.tipoPersona}
            onChange={(e) => set('tipoPersona', e.target.value as 'FISICA' | 'JURIDICA')}
          >
            <option value="FISICA">Persona física</option>
            <option value="JURIDICA">Persona jurídica</option>
          </select>
        </label>
        <label>
          Pasaporte u otro documento (opcional)
          <input value={c.pasaporte} onChange={(e) => set('pasaporte', e.target.value)} />
        </label>
      </div>
      <div className={styles.formGrid}>
        <label>
          DNI (opcional)
          <input
            inputMode="numeric"
            value={c.dni}
            onChange={(e) => set('dni', e.target.value)}
            placeholder="30.123.456"
          />
          {errorDni(c.dni) && <span className={styles.error}>{errorDni(c.dni)}</span>}
        </label>
        <label>
          CUIT / CUIL (opcional)
          <input
            inputMode="numeric"
            value={c.cuit}
            onChange={(e) => set('cuit', e.target.value)}
            placeholder="20-30123456-1"
          />
          {errorCuit(c.cuit) && <span className={styles.error}>{errorCuit(c.cuit)}</span>}
        </label>
      </div>
      {sinDocumento && (
        <p className={styles.nota}>
          Sin documento por ahora: se identifica por el teléfono. El DNI o el CUIT (o los dos) se
          cargan después, cuando haga falta.
        </p>
      )}
    </>
  );

  const resto = (
    <>
      <div className={styles.formGrid}>
        <label>
          Calle (opcional)
          <input value={c.direccionCalle} onChange={(e) => set('direccionCalle', e.target.value)} />
        </label>
        <label>
          Altura (opcional)
          <input
            value={c.direccionAltura}
            onChange={(e) => set('direccionAltura', e.target.value)}
          />
        </label>
      </div>
      <label>
        Barrio (opcional)
        <input value={c.direccionBarrio} onChange={(e) => set('direccionBarrio', e.target.value)} />
      </label>
      <CampoCumpleanos value={c.cumpleanos} onChange={(v) => set('cumpleanos', v)} />
      <label>
        Notas sobre la persona (opcional)
        <textarea rows={2} value={c.notas} onChange={(e) => set('notas', e.target.value)} />
      </label>
    </>
  );

  return (
    <>
      <DialogBody>
        <div className={styles.form}>
          {!permitirConsulta ? (
            <>
              {documento}
              {persona}
              {resto}
            </>
          ) : (
            <>
              {recuperado && (
                <div className={consultaStyles.borrador}>
                  <span>Seguís con lo que habías empezado a cargar.</span>
                  <Button variant="ghost" size="sm" onClick={empezarDeCero}>
                    Empezar de cero
                  </Button>
                </div>
              )}

              {elegido ? (
                <div className={consultaStyles.elegido}>
                  <span>
                    Ya estaba cargado: <b>{elegido.nombreCompleto}</b>. Se le suma esta consulta.
                  </span>
                  <Button variant="ghost" size="sm" onClick={() => setElegido(null)}>
                    No, es otra persona
                  </Button>
                </div>
              ) : (
                <>
                  {persona}
                  {coincidencias.length > 0 && (
                    <div className={consultaStyles.coincidencias}>
                      <span>
                        ¿Es alguien que ya está cargado? Tocalo para cargarle la consulta a esa
                        persona.
                      </span>
                      {coincidencias.map((x) => (
                        <button
                          key={x.id}
                          type="button"
                          className={consultaStyles.coincidencia}
                          onClick={() => {
                            setElegido({ id: x.id, nombreCompleto: x.titulo });
                            setConConsulta(true);
                          }}
                        >
                          <b>{x.titulo}</b>
                          <small>{x.detalle}</small>
                        </button>
                      ))}
                    </div>
                  )}
                </>
              )}

              {!elegido && (
                <label className={consultaStyles.interruptor}>
                  <span>Consulta por una propiedad</span>
                  <Switch
                    checked={conConsulta}
                    onCheckedChange={setConConsulta}
                    aria-label="Cargar también la consulta"
                  />
                </label>
              )}
              {(conConsulta || elegido) && (
                <CamposConsulta
                  value={consulta}
                  onChange={setConsulta}
                  nombre={elegido?.nombreCompleto ?? c.nombreCompleto}
                />
              )}

              {!elegido && (
                <details className={consultaStyles.masDatos}>
                  <summary>
                    Más datos de la persona (documento, dirección, cumpleaños, notas)
                  </summary>
                  <div className={consultaStyles.masDatosCuerpo}>
                    {documento}
                    {resto}
                  </div>
                </details>
              )}
            </>
          )}
          {error && <p className={styles.error}>{error}</p>}
        </div>
      </DialogBody>
      <DialogFooter>
        <Button variant="ghost" onClick={onCancelar}>
          {permitirConsulta ? 'Cerrar' : 'Cancelar'}
        </Button>
        <Button variant="primary" disabled={!valido || enviando} onClick={crear}>
          {enviando
            ? 'Guardando…'
            : elegido
              ? 'Guardar consulta'
              : conConsulta
                ? 'Crear contacto y consulta'
                : 'Crear contacto'}
        </Button>
      </DialogFooter>
    </>
  );
}
