'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { apiPostFormulario } from '@/shared/lib/api/client';
import { useSession } from '@/shared/lib/api/session';
import { Button, Dialog, DialogBody, DialogContent, DialogFooter, DialogTrigger } from '@/shared/ui';
import styles from './importar-contactos.module.css';

interface Previsualizacion {
  formato: 'whatsapp' | 'generico';
  totalFilas: number;
  sinNombre: number;
  duplicadasEnArchivo: number;
  invalidas: { fila: number; motivo: string }[];
  nuevas: { fila: number; nombre: string; telefono: string; email: string | null }[];
  yaExisten: { fila: number; nombre: string; telefono: string; contacto: { id: string; nombreCompleto: string } }[];
}

interface Resultado {
  creados: number;
  yaExistian: number;
  errores: number;
  detalleErrores: { fila: number; motivo: string }[];
}

const MOSTRAR = 30;

/**
 * Importar Contactos desde un CSV (2026-11-12, punto 4.3 del plan de
 * mejoras; solo administradores). Se elige el archivo, se ve qué se va a
 * crear y qué ya existe, y recién ahí se confirma. Nunca modifica un
 * contacto que ya estaba cargado.
 */
export function ImportarContactosButton() {
  const router = useRouter();
  const { usuario } = useSession();
  const [abierto, setAbierto] = useState(false);
  const [archivo, setArchivo] = useState<File | null>(null);
  const [previa, setPrevia] = useState<Previsualizacion | null>(null);
  const [resultado, setResultado] = useState<Resultado | null>(null);
  const [trabajando, setTrabajando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (usuario?.rolAcceso !== 'administrador') return null;

  function reiniciar() {
    setArchivo(null);
    setPrevia(null);
    setResultado(null);
    setError(null);
  }

  async function enviar(paso: 'previsualizar' | 'confirmar') {
    if (!archivo) return;
    setTrabajando(true);
    setError(null);
    try {
      const formulario = new FormData();
      formulario.append('archivo', archivo);
      if (paso === 'previsualizar') {
        setPrevia(await apiPostFormulario<Previsualizacion>('/contactos/importacion/previsualizar', formulario));
      } else {
        setResultado(await apiPostFormulario<Resultado>('/contactos/importacion/confirmar', formulario));
        router.refresh();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo leer el archivo.');
    } finally {
      setTrabajando(false);
    }
  }

  return (
    <Dialog
      open={abierto}
      onOpenChange={(v) => {
        setAbierto(v);
        if (!v) reiniciar();
      }}
    >
      <DialogTrigger asChild>
        <Button variant="ghost">Importar contactos</Button>
      </DialogTrigger>
      <DialogContent title="Importar contactos desde un archivo">
        <DialogBody>
          {resultado ? (
            <div className={styles.bloque}>
              <p className={styles.ok}>
                Se importaron <strong>{resultado.creados}</strong> contactos nuevos.
                {resultado.yaExistian > 0 && ` ${resultado.yaExistian} ya estaban cargados y no se tocaron.`}
              </p>
              {resultado.errores > 0 && (
                <div className={styles.error}>
                  {resultado.errores} no se pudieron crear:
                  <ul>
                    {resultado.detalleErrores.slice(0, 10).map((e) => (
                      <li key={e.fila}>
                        Fila {e.fila}: {e.motivo}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <p className={styles.ayuda}>
                Quedan con documento «Sin documentar» y el teléfono como identificación, hasta que se cargue su DNI o CUIT.
              </p>
            </div>
          ) : (
            <div className={styles.bloque}>
              <p className={styles.ayuda}>
                Un archivo <strong>.csv</strong> con columnas de nombre y teléfono (y email, si hay). También sirve el export de
                contactos de WhatsApp: se toman solo los números agendados con nombre. Primero vas a ver qué se crearía.
              </p>
              <input
                type="file"
                accept=".csv,text/csv"
                onChange={(e) => {
                  reiniciar();
                  setArchivo(e.target.files?.[0] ?? null);
                }}
              />
              {previa && (
                <>
                  <p className={styles.resumen}>
                    {previa.formato === 'whatsapp' ? 'Export de WhatsApp' : 'CSV'} con {previa.totalFilas} filas:{' '}
                    <strong>{previa.nuevas.length} nuevas</strong> · {previa.yaExisten.length} ya cargadas
                    {previa.sinNombre > 0 && ` · ${previa.sinNombre} sin nombre (no se importan)`}
                    {previa.duplicadasEnArchivo > 0 && ` · ${previa.duplicadasEnArchivo} repetidas en el archivo`}
                    {previa.invalidas.length > 0 && ` · ${previa.invalidas.length} con errores`}
                  </p>
                  {previa.nuevas.length > 0 && (
                    <section>
                      <h3 className={styles.titulo}>Se van a crear</h3>
                      <ul className={styles.lista}>
                        {previa.nuevas.slice(0, MOSTRAR).map((n) => (
                          <li key={n.fila}>
                            <span>{n.nombre}</span>
                            <span className={styles.detalle}>
                              {n.telefono}
                              {n.email ? ` · ${n.email}` : ''}
                            </span>
                          </li>
                        ))}
                      </ul>
                      {previa.nuevas.length > MOSTRAR && <p className={styles.ayuda}>y {previa.nuevas.length - MOSTRAR} más.</p>}
                    </section>
                  )}
                  {previa.yaExisten.length > 0 && (
                    <section>
                      <h3 className={styles.titulo}>Ya están cargados (no se tocan)</h3>
                      <ul className={styles.lista}>
                        {previa.yaExisten.slice(0, MOSTRAR).map((n) => (
                          <li key={n.fila}>
                            <span>{n.nombre}</span>
                            <span className={styles.detalle}>
                              {n.telefono} → <Link href={`/comercial/contactos/${n.contacto.id}`}>{n.contacto.nombreCompleto}</Link>
                            </span>
                          </li>
                        ))}
                      </ul>
                      {previa.yaExisten.length > MOSTRAR && <p className={styles.ayuda}>y {previa.yaExisten.length - MOSTRAR} más.</p>}
                    </section>
                  )}
                  {previa.invalidas.length > 0 && (
                    <section>
                      <h3 className={styles.titulo}>Con errores (no se importan)</h3>
                      <ul className={styles.lista}>
                        {previa.invalidas.slice(0, MOSTRAR).map((n) => (
                          <li key={n.fila}>
                            <span>Fila {n.fila}</span>
                            <span className={styles.detalle}>{n.motivo}</span>
                          </li>
                        ))}
                      </ul>
                    </section>
                  )}
                </>
              )}
              {error && <p className={styles.error}>{error}</p>}
            </div>
          )}
        </DialogBody>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setAbierto(false)}>
            {resultado ? 'Cerrar' : 'Cancelar'}
          </Button>
          {!resultado &&
            (previa && previa.nuevas.length > 0 ? (
              <Button variant="primary" disabled={trabajando} onClick={() => void enviar('confirmar')}>
                {trabajando ? 'Importando…' : `Importar ${previa.nuevas.length} contactos`}
              </Button>
            ) : (
              <Button variant="primary" disabled={!archivo || trabajando || Boolean(previa)} onClick={() => void enviar('previsualizar')}>
                {trabajando ? 'Leyendo…' : previa ? 'No hay contactos nuevos' : 'Ver qué se importaría'}
              </Button>
            ))}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
