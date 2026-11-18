'use client';

import clsx from 'clsx';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useAperturaRemota } from '@/features/nuevo/nuevo';
import { apiGet, apiPost } from '@/shared/lib/api/client';
import { useSession } from '@/shared/lib/api/session';
import { useUsuarios } from '@/shared/lib/api/useUsuarios';
import type { CatalogoValor, Consulta, ConsultaExtraida, Oferta } from '@/shared/lib/api/types';
import { formatMonto, hoyISOArgentina } from '@/shared/lib/format';
import {
  Button,
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogTrigger,
} from '@/shared/ui';
import styles from './ConsultaRapida.module.css';

type Operacion = 'venta' | 'alquiler';

interface Coincidencia {
  id: string;
  titulo: string;
  detalle: string;
}

const soloDigitos = (t: string) => t.replace(/\D/g, '');

const direccionDeOferta = (o: Oferta) =>
  o.propiedad
    ? `${o.propiedad.direccionCalle} ${o.propiedad.direccionAltura}${o.propiedad.direccionUnidad ? `, ${o.propiedad.direccionUnidad}` : ''}`
    : (o.codigoReferencia ?? 'Propiedad');

/**
 * Registro de una consulta "en caliente" (2026-11-18, pedido del usuario):
 * alguien llama o escribe por una propiedad y se carga en una sola
 * pantalla — teléfono primero (si ya existe la persona, se usa esa), qué
 * busca, la propiedad por la que preguntó y lo que contó. Se abre desde
 * "+ Nuevo" en cualquier pantalla (instancia global, sin `trigger`), desde
 * la lista de consultas o desde la ficha de un contacto (`contacto` fijo).
 */
export function ConsultaRapidaDialog({
  contacto: contactoFijo,
  trigger,
  global = false,
}: {
  contacto?: { id: string; nombreCompleto: string };
  trigger?: ReactNode;
  /** La instancia del shell: se abre con "+ Nuevo" → Consulta. */
  global?: boolean;
}) {
  const router = useRouter();
  const { usuario } = useSession();
  const { usuarios } = useUsuarios();
  const [abierto, setAbierto] = useState(false);
  useAperturaRemota(global ? 'consulta' : undefined, () => setAbierto(true));

  const [telefono, setTelefono] = useState('');
  const [nombre, setNombre] = useState('');
  const [email, setEmail] = useState('');
  const [elegido, setElegido] = useState<{ id: string; nombreCompleto: string } | null>(null);
  const [coincidencias, setCoincidencias] = useState<Coincidencia[]>([]);
  const [operacion, setOperacion] = useState<Operacion | null>(null);
  const [ofertaId, setOfertaId] = useState('');
  const [presupuesto, setPresupuesto] = useState('');
  const [moneda, setMoneda] = useState('USD');
  const [zona, setZona] = useState('');
  const [origenCodigo, setOrigenCodigo] = useState('');
  const [agenteId, setAgenteId] = useState('');
  const [detalle, setDetalle] = useState('');
  const [crearTarea, setCrearTarea] = useState(false);
  const [ofertas, setOfertas] = useState<Oferta[]>([]);
  const [origenes, setOrigenes] = useState<CatalogoValor[]>([]);
  const [enviando, setEnviando] = useState(false);
  const [extrayendo, setExtrayendo] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const contacto = contactoFijo ?? elegido;

  // Al abrir: formulario limpio, agente = quien carga, catálogos.
  useEffect(() => {
    if (!abierto) return;
    setTelefono('');
    setNombre('');
    setEmail('');
    setElegido(null);
    setCoincidencias([]);
    setOperacion(null);
    setOfertaId('');
    setPresupuesto('');
    setMoneda('USD');
    setZona('');
    setOrigenCodigo('');
    setAgenteId(usuario?.id ?? '');
    setDetalle('');
    setCrearTarea(false);
    setError(null);
    apiGet<Oferta[]>('/ofertas?soloVigentes=true')
      .then(setOfertas)
      .catch(() => setOfertas([]));
    apiGet<CatalogoValor[]>('/catalogos/origen_lead')
      .then(setOrigenes)
      .catch(() => setOrigenes([]));
  }, [abierto, usuario?.id]);

  // Teléfono (o nombre) → ¿ya existe la persona?
  useEffect(() => {
    if (!abierto || contacto) return;
    const digitos = soloDigitos(telefono);
    const texto = digitos.length >= 6 ? digitos : nombre.trim().length >= 3 ? nombre.trim() : '';
    if (!texto) {
      setCoincidencias([]);
      return;
    }
    let vigente = true;
    const timer = setTimeout(() => {
      apiGet<{ resultados: (Coincidencia & { grupo: string })[] }>(
        `/busqueda?q=${encodeURIComponent(texto)}`,
      )
        .then(
          (r) =>
            vigente &&
            setCoincidencias(r.resultados.filter((x) => x.grupo === 'contactos').slice(0, 3)),
        )
        .catch(() => vigente && setCoincidencias([]));
    }, 250);
    return () => {
      vigente = false;
      clearTimeout(timer);
    };
  }, [telefono, nombre, abierto, contacto]);

  // Alquiler suele ser en pesos; venta, en dólares.
  function elegirOperacion(op: Operacion) {
    setOperacion(op);
    setMoneda(op === 'alquiler' ? 'ARS' : 'USD');
    setOfertaId('');
  }

  const ofertasDeLaOperacion = useMemo(
    () => ofertas.filter((o) => !operacion || o.operacion.codigo === operacion),
    [ofertas, operacion],
  );

  async function completarConIA() {
    if (!detalle.trim()) return;
    setExtrayendo(true);
    setError(null);
    try {
      const s = await apiPost<ConsultaExtraida>('/consultas/extraer', { detalle });
      if (s.operacionBuscadaCodigo === 'venta' || s.operacionBuscadaCodigo === 'alquiler')
        elegirOperacion(s.operacionBuscadaCodigo);
      if (s.ubicacionBuscada) setZona(s.ubicacionBuscada);
      if (s.presupuestoMonto !== null) setPresupuesto(String(s.presupuestoMonto));
      if (s.presupuestoMonedaCodigo) setMoneda(s.presupuestoMonedaCodigo);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo completar con IA.');
    } finally {
      setExtrayendo(false);
    }
  }

  const faltaPersona = !contacto && (nombre.trim().length < 2 || soloDigitos(telefono).length < 6);
  const puedeGuardar = !faltaPersona && operacion !== null && !enviando;

  async function guardar() {
    if (!puedeGuardar || !operacion) return;
    setEnviando(true);
    setError(null);
    try {
      const r = await apiPost<{ consulta: Consulta; contactoId: string; contactoNuevo: boolean }>(
        '/consultas/rapida',
        {
          ...(contacto
            ? { contactoId: contacto.id }
            : {
                contacto: {
                  nombreCompleto: nombre.trim(),
                  telefono: telefono.trim(),
                  email: email.trim() || undefined,
                },
              }),
          operacionBuscadaCodigo: operacion,
          ofertaId: ofertaId || undefined,
          presupuestoMonto: presupuesto ? Number(presupuesto) : undefined,
          presupuestoMonedaCodigo: presupuesto ? moneda : undefined,
          ubicacionBuscada: zona.trim() || undefined,
          origenCodigo: origenCodigo || undefined,
          agenteAsignadoId: agenteId || undefined,
          observaciones: detalle.trim() || undefined,
        },
      );
      if (crearTarea) {
        const quien = contacto?.nombreCompleto ?? nombre.trim();
        await apiPost('/tareas', {
          titulo: `Responder a ${quien}`,
          descripcion: detalle.trim() || undefined,
          prioridad: 'ALTA',
          asignadoAId: agenteId || usuario?.id,
          fechaVencimiento: hoyISOArgentina(),
          contactoId: r.contactoId,
        }).catch(() => undefined);
      }
      setAbierto(false);
      router.push(`/comercial/contactos/${r.contactoId}`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar la consulta.');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Dialog open={abierto} onOpenChange={setAbierto}>
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
      <DialogContent
        title={contactoFijo ? `Nueva consulta de ${contactoFijo.nombreCompleto}` : 'Nueva consulta'}
      >
        <DialogBody>
          <div className={styles.form}>
            {!contactoFijo &&
              (elegido ? (
                <div className={styles.elegido}>
                  <span>
                    Contacto: <b>{elegido.nombreCompleto}</b>
                  </span>
                  <Button variant="ghost" size="sm" onClick={() => setElegido(null)}>
                    Cambiar
                  </Button>
                </div>
              ) : (
                <fieldset className={styles.grupo}>
                  <legend>¿Quién consulta?</legend>
                  <div className={styles.fila}>
                    <label>
                      Teléfono
                      <input
                        type="tel"
                        inputMode="tel"
                        value={telefono}
                        onChange={(e) => setTelefono(e.target.value)}
                        placeholder="294 412 3456"
                        autoFocus
                      />
                    </label>
                    <label>
                      Nombre
                      <input
                        value={nombre}
                        onChange={(e) => setNombre(e.target.value)}
                        placeholder="Nombre y apellido"
                      />
                    </label>
                  </div>
                  {coincidencias.length > 0 && (
                    <div className={styles.coincidencias}>
                      <span>¿Es alguien que ya está cargado?</span>
                      {coincidencias.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          className={styles.coincidencia}
                          onClick={() => setElegido({ id: c.id, nombreCompleto: c.titulo })}
                        >
                          <b>{c.titulo}</b>
                          <small>{c.detalle}</small>
                        </button>
                      ))}
                    </div>
                  )}
                  <label>
                    Email (opcional)
                    <input
                      type="email"
                      inputMode="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </label>
                </fieldset>
              ))}

            <fieldset className={styles.grupo}>
              <legend>¿Qué busca?</legend>
              <div className={styles.segmentos} role="radiogroup" aria-label="Operación">
                {(['venta', 'alquiler'] as const).map((op) => (
                  <button
                    key={op}
                    type="button"
                    role="radio"
                    aria-checked={operacion === op}
                    className={clsx(styles.segmento, operacion === op && styles.segmentoActivo)}
                    onClick={() => elegirOperacion(op)}
                  >
                    {op === 'venta' ? 'Comprar' : 'Alquilar'}
                  </button>
                ))}
              </div>
              <label>
                Propiedad por la que preguntó (opcional)
                <select value={ofertaId} onChange={(e) => setOfertaId(e.target.value)}>
                  <option value="">Ninguna en particular</option>
                  {ofertasDeLaOperacion.map((o) => (
                    <option key={o.id} value={o.id}>
                      {direccionDeOferta(o)} · {o.operacion.etiqueta} ·{' '}
                      {formatMonto(o.precio, o.moneda.codigo)}
                      {o.codigoReferencia ? ` · ${o.codigoReferencia}` : ''}
                    </option>
                  ))}
                </select>
              </label>
              <div className={styles.fila}>
                <label>
                  Presupuesto
                  <span className={styles.monto}>
                    <select
                      value={moneda}
                      onChange={(e) => setMoneda(e.target.value)}
                      aria-label="Moneda"
                    >
                      <option value="USD">USD</option>
                      <option value="ARS">ARS</option>
                    </select>
                    <input
                      type="number"
                      inputMode="numeric"
                      min={0}
                      value={presupuesto}
                      onChange={(e) => setPresupuesto(e.target.value)}
                    />
                  </span>
                </label>
                <label>
                  Zona
                  <input
                    value={zona}
                    onChange={(e) => setZona(e.target.value)}
                    placeholder="Centro, Melipal, Km 8…"
                  />
                </label>
              </div>
            </fieldset>

            <label>
              Qué contó (opcional)
              <textarea
                rows={3}
                value={detalle}
                onChange={(e) => setDetalle(e.target.value)}
                placeholder="Plazos, ambientes, mascotas, cómo prefiere que lo contacten…"
              />
            </label>
            <div>
              <Button
                variant="ghost"
                size="sm"
                disabled={!detalle.trim() || extrayendo}
                onClick={completarConIA}
              >
                {extrayendo ? 'Completando…' : 'Completar los datos con IA'}
              </Button>
            </div>

            <div className={styles.fila}>
              <label>
                De dónde vino
                <select value={origenCodigo} onChange={(e) => setOrigenCodigo(e.target.value)}>
                  <option value="">Sin indicar</option>
                  {origenes.map((o) => (
                    <option key={o.id} value={o.codigo}>
                      {o.etiqueta}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                La sigue
                <select value={agenteId} onChange={(e) => setAgenteId(e.target.value)}>
                  {usuarios.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.id === usuario?.id ? `${u.nombreCompleto} (yo)` : u.nombreCompleto}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label className={styles.check}>
              <input
                type="checkbox"
                checked={crearTarea}
                onChange={(e) => setCrearTarea(e.target.checked)}
              />
              Crear la tarea &quot;Responder a{' '}
              {contacto?.nombreCompleto ?? (nombre.trim() || 'esta persona')}&quot; para hoy
            </label>

            {error && <p className={styles.error}>{error}</p>}
          </div>
        </DialogBody>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setAbierto(false)}>
            Cancelar
          </Button>
          <Button variant="primary" disabled={!puedeGuardar} onClick={guardar}>
            {enviando ? 'Guardando…' : 'Guardar consulta'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
