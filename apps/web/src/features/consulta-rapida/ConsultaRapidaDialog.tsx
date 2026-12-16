'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useAperturaRemota } from '@/features/nuevo/nuevo';
import { apiPost } from '@/shared/lib/api/client';
import { useSession } from '@/shared/lib/api/session';
import type { Consulta } from '@/shared/lib/api/types';
import {
  Button,
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogTrigger,
} from '@/shared/ui';
import { useBorrador } from './borrador';
import {
  CamposConsulta,
  consultaParaApi,
  consultaVacia,
  crearTareaResponder,
  esConsultaVacia,
  type BorradorConsulta,
} from './CamposConsulta';
import { useCoincidencias } from './useCoincidencias';
import styles from './ConsultaRapida.module.css';

/** Lo escuchan las pantallas que cargan las consultas desde el navegador (el tablero). */
export const EVENTO_CONSULTA_CREADA = 'bancora:consulta-creada';

const soloDigitos = (t: string) => t.replace(/\D/g, '');

interface Persona {
  telefono: string;
  nombre: string;
  email: string;
}
const personaVacia: Persona = { telefono: '', nombre: '', email: '' };

interface Borrador {
  persona: Persona;
  elegido: { id: string; nombreCompleto: string } | null;
  consulta: BorradorConsulta;
}

/**
 * Registro de una consulta "en caliente" (2026-11-18, pedido del usuario):
 * alguien llama o escribe por una propiedad y se carga en una sola
 * pantalla mientras se habla — teléfono primero (si ya existe la persona,
 * se usa esa), qué busca y lo que va contando. Todo queda como borrador
 * hasta guardar. Se abre desde "+ Nuevo" (instancia global, sin `trigger`),
 * desde la lista de consultas o desde la ficha de un contacto (`contacto`).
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
  const [abierto, setAbierto] = useState(false);
  useAperturaRemota(global ? 'consulta' : undefined, () => setAbierto(true));

  const [persona, setPersona] = useState<Persona>(personaVacia);
  const [elegido, setElegido] = useState<Borrador['elegido']>(null);
  const [consulta, setConsulta] = useState<BorradorConsulta>(consultaVacia());
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hecha, setHecha] = useState<{ id: string; nombre: string; tarea: boolean } | null>(
    null,
  );

  // Al abrir: formulario limpio (si había borrador, `useBorrador` lo pone encima).
  useEffect(() => {
    if (!abierto) return;
    setPersona(personaVacia);
    setElegido(null);
    setConsulta(consultaVacia(usuario?.id ?? ''));
    setError(null);
    setHecha(null);
  }, [abierto, usuario?.id]);

  const borrador = useMemo<Borrador>(
    () => ({ persona, elegido, consulta }),
    [persona, elegido, consulta],
  );
  const { recuperado, descartar } = useBorrador<Borrador>(
    usuario ? `bancora-borrador-consulta:${usuario.id}:${contactoFijo?.id ?? 'nueva'}` : null,
    borrador,
    (b) => {
      setPersona(b.persona ?? personaVacia);
      setElegido(b.elegido ?? null);
      setConsulta({ ...consultaVacia(usuario?.id ?? ''), ...b.consulta });
    },
    abierto && !hecha,
    !persona.telefono.trim() && !persona.nombre.trim() && !elegido && esConsultaVacia(consulta),
  );

  const contacto = contactoFijo ?? elegido;
  const coincidencias = useCoincidencias(persona.telefono, persona.nombre, abierto && !contacto);
  const faltaPersona =
    !contacto && (persona.nombre.trim().length < 2 || soloDigitos(persona.telefono).length < 6);
  const puedeGuardar = !faltaPersona && consulta.operacion !== null && !enviando;
  const nombre = contacto?.nombreCompleto ?? persona.nombre;

  function empezarDeCero() {
    descartar();
    setPersona(personaVacia);
    setElegido(null);
    setConsulta(consultaVacia(usuario?.id ?? ''));
  }

  async function guardar() {
    if (!puedeGuardar) return;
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
                  nombreCompleto: persona.nombre.trim(),
                  telefono: persona.telefono.trim(),
                  email: persona.email.trim() || undefined,
                },
              }),
          ...consultaParaApi(consulta),
        },
      );
      await crearTareaResponder(consulta, r.contactoId, nombre.trim(), usuario?.id);
      descartar();
      // Rediseño 2026-12 (maqueta, pantalla 5): se confirma en el mismo
      // cuadro, con "Cargar otra" o "Ver la consulta".
      setHecha({ id: r.consulta.id, nombre: nombre.trim(), tarea: consulta.crearTarea });
      window.dispatchEvent(new Event(EVENTO_CONSULTA_CREADA));
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar la consulta.');
    } finally {
      setEnviando(false);
    }
  }

  function cargarOtra() {
    setPersona(personaVacia);
    setElegido(null);
    setConsulta(consultaVacia(usuario?.id ?? ''));
    setError(null);
    setHecha(null);
  }

  if (hecha)
    return (
      <Dialog open={abierto} onOpenChange={setAbierto}>
        {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
        <DialogContent title="Consulta guardada">
          <DialogBody>
            <p className={styles.hecha}>
              La consulta de <b>{hecha.nombre}</b> quedó en la columna <b>Nuevas</b>
              {hecha.tarea
                ? ` y se creó la tarea “Responder a ${hecha.nombre}” para hoy.`
                : '.'}
            </p>
          </DialogBody>
          <DialogFooter>
            {!contactoFijo && (
              <Button variant="ghost" onClick={cargarOtra}>
                Cargar otra
              </Button>
            )}
            <Button
              variant="secondary"
              onClick={() => {
                setAbierto(false);
                router.push(`/comercial/consultas/${hecha.id}`);
              }}
            >
              Ver la consulta
            </Button>
            <Button variant="primary" onClick={() => setAbierto(false)}>
              Listo
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    );

  return (
    <Dialog open={abierto} onOpenChange={setAbierto}>
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
      <DialogContent
        title={contactoFijo ? `Nueva consulta de ${contactoFijo.nombreCompleto}` : 'Nueva consulta'}
      >
        <DialogBody>
          <div className={styles.form}>
            {recuperado && (
              <div className={styles.borrador}>
                <span>Seguís con lo que habías empezado a cargar.</span>
                <Button variant="ghost" size="sm" onClick={empezarDeCero}>
                  Empezar de cero
                </Button>
              </div>
            )}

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
                        value={persona.telefono}
                        onChange={(e) => setPersona({ ...persona, telefono: e.target.value })}
                        placeholder="294 412 3456"
                        autoFocus
                      />
                    </label>
                    <label>
                      Nombre
                      <input
                        value={persona.nombre}
                        onChange={(e) => setPersona({ ...persona, nombre: e.target.value })}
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
                      value={persona.email}
                      onChange={(e) => setPersona({ ...persona, email: e.target.value })}
                    />
                  </label>
                </fieldset>
              ))}

            <CamposConsulta value={consulta} onChange={setConsulta} nombre={nombre} />

            {error && <p className={styles.error}>{error}</p>}
          </div>
        </DialogBody>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setAbierto(false)}>
            Cerrar
          </Button>
          <Button variant="primary" disabled={!puedeGuardar} onClick={guardar}>
            {enviando ? 'Guardando…' : 'Guardar consulta'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
