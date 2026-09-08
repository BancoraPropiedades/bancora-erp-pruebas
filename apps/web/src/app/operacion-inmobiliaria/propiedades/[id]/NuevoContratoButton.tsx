'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useActor } from '@/shared/lib/api/actor';
import { apiGet, apiPost } from '@/shared/lib/api/client';
import type { CatalogoValor, Contacto, Contrato, Titularidad } from '@/shared/lib/api/types';
import { Button, Dialog, DialogBody, DialogContent, DialogFooter, DialogTrigger } from '@/shared/ui';
import styles from './propiedad-detail.module.css';

/**
 * Alta de Contrato (docs/02_DATABASE_DESIGN.md §6, ampliado v1.3).
 * Deliberadamente NO pide importe de alquiler ni mecanismo de
 * actualización — eso es responsabilidad de AlquilerCondicionEconomica,
 * se pide recién al activar el Alquiler. El/los Propietario/s se toman de
 * la Titularidad vigente de la Propiedad (regla cerrada de la microfase de
 * definición de negocio: todo Propietario de un Contrato debe tener
 * Titularidad vigente) — no se buscan por fuera de esa lista.
 */
export function NuevoContratoButton({ propiedadId, titularesVigentes }: { propiedadId: string; titularesVigentes: Titularidad[] }) {
  const router = useRouter();
  const { actorId } = useActor();
  const [abierto, setAbierto] = useState(false);
  const [contactos, setContactos] = useState<Contacto[]>([]);
  const [tipoContrato, setTipoContrato] = useState<'LOCACION' | 'VENTA'>('LOCACION');
  const [propietariosSeleccionados, setPropietariosSeleccionados] = useState<Set<string>>(new Set());
  const [contraparteId, setContraparteId] = useState('');
  const [garanteId, setGaranteId] = useState('');
  const [fechaFirma, setFechaFirma] = useState(() => new Date().toISOString().slice(0, 10));
  const [fechaInicio, setFechaInicio] = useState(() => new Date().toISOString().slice(0, 10));
  const [fechaFin, setFechaFin] = useState('');
  const [depositoImporte, setDepositoImporte] = useState('');
  const [depositoMonedaCodigo, setDepositoMonedaCodigo] = useState('ARS');
  const [comisionPorcentaje, setComisionPorcentaje] = useState('8');
  const [monedas, setMonedas] = useState<CatalogoValor[]>([]);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!abierto) return;
    apiGet<Contacto[]>('/contactos').then(setContactos).catch(() => setContactos([]));
    apiGet<CatalogoValor[]>('/catalogos/moneda').then(setMonedas).catch(() => setMonedas([]));
    setPropietariosSeleccionados(new Set(titularesVigentes.map((t) => t.contacto.id)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [abierto]);

  function alternarPropietario(contactoId: string) {
    setPropietariosSeleccionados((actual) => {
      const nuevo = new Set(actual);
      if (nuevo.has(contactoId)) nuevo.delete(contactoId);
      else nuevo.add(contactoId);
      return nuevo;
    });
  }

  const rolParteA = tipoContrato === 'LOCACION' ? 'propietario' : 'vendedor';
  const rolParteB = tipoContrato === 'LOCACION' ? 'inquilino' : 'comprador';

  async function crear() {
    if (!actorId || propietariosSeleccionados.size === 0 || !contraparteId || !fechaFirma) return;
    if (tipoContrato === 'LOCACION' && !comisionPorcentaje) return;
    setEnviando(true);
    setError(null);
    try {
      const partes = [
        ...[...propietariosSeleccionados].map((contactoId) => ({ contactoId, rolCodigo: rolParteA })),
        { contactoId: contraparteId, rolCodigo: rolParteB },
        ...(garanteId ? [{ contactoId: garanteId, rolCodigo: 'garante' }] : []),
      ];
      const contrato = await apiPost<Contrato>(
        '/contratos',
        {
          tipoContrato,
          propiedadId,
          fechaFirma,
          fechaInicio: fechaInicio || undefined,
          fechaFin: fechaFin || undefined,
          depositoImporte: depositoImporte ? Number(depositoImporte) : undefined,
          depositoMonedaCodigo: depositoImporte ? depositoMonedaCodigo : undefined,
          comisionPorcentaje: tipoContrato === 'LOCACION' ? Number(comisionPorcentaje) : undefined,
          partes,
        },
        actorId,
      );
      setAbierto(false);
      router.push(`/operacion-inmobiliaria/propiedades/${propiedadId}?tab=contratos&contrato=${contrato.id}`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo crear el Contrato.');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Dialog open={abierto} onOpenChange={setAbierto}>
      <DialogTrigger asChild>
        <Button variant="primary">Nuevo Contrato</Button>
      </DialogTrigger>
      <DialogContent title="Nuevo Contrato">
        <DialogBody>
          <div className={styles.form}>
            <label>
              Tipo de contrato
              <select value={tipoContrato} onChange={(e) => setTipoContrato(e.target.value as 'LOCACION' | 'VENTA')}>
                <option value="LOCACION">Locación</option>
                <option value="VENTA">Venta</option>
              </select>
            </label>

            <div className={styles.formSection}>
              <span className={styles.formSectionTitle}>
                {tipoContrato === 'LOCACION' ? 'Propietario/s' : 'Vendedor/es'} (con Titularidad vigente)
              </span>
              {titularesVigentes.length === 0 && (
                <p className={styles.error}>Esta Propiedad no tiene Titularidad vigente todavía — agregá un titular antes de crear el Contrato.</p>
              )}
              {titularesVigentes.map((t) => (
                <label key={t.id} className={styles.checkboxRow}>
                  <input
                    type="checkbox"
                    checked={propietariosSeleccionados.has(t.contacto.id)}
                    onChange={() => alternarPropietario(t.contacto.id)}
                  />
                  {t.contacto.nombreCompleto} ({t.porcentaje}%)
                </label>
              ))}
            </div>

            <div className={styles.formSection}>
              <span className={styles.formSectionTitle}>{tipoContrato === 'LOCACION' ? 'Inquilino' : 'Comprador'}</span>
              <select value={contraparteId} onChange={(e) => setContraparteId(e.target.value)}>
                <option value="">Elegir Contacto…</option>
                {contactos.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nombreCompleto}
                  </option>
                ))}
              </select>
              <span className={styles.formSectionTitle}>Garante (opcional)</span>
              <select value={garanteId} onChange={(e) => setGaranteId(e.target.value)}>
                <option value="">Sin garante</option>
                {contactos.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nombreCompleto}
                  </option>
                ))}
              </select>
            </div>

            <div className={styles.formGrid}>
              <label>
                Fecha de firma
                <input type="date" value={fechaFirma} onChange={(e) => setFechaFirma(e.target.value)} />
              </label>
              <label>
                Fecha de inicio
                <input type="date" value={fechaInicio} onChange={(e) => setFechaInicio(e.target.value)} />
              </label>
            </div>
            <label>
              Fecha de finalización {tipoContrato === 'VENTA' ? '(opcional)' : ''}
              <input type="date" value={fechaFin} onChange={(e) => setFechaFin(e.target.value)} />
            </label>

            <div className={styles.formGrid}>
              <label>
                Depósito (opcional)
                <input type="number" min="0" step="0.01" value={depositoImporte} onChange={(e) => setDepositoImporte(e.target.value)} />
              </label>
              <label>
                Moneda del depósito
                <select value={depositoMonedaCodigo} onChange={(e) => setDepositoMonedaCodigo(e.target.value)}>
                  {monedas.map((m) => (
                    <option key={m.id} value={m.codigo}>
                      {m.etiqueta}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {tipoContrato === 'LOCACION' && (
              <label>
                Comisión Báncora (%)
                <input type="number" min="0.01" step="0.01" value={comisionPorcentaje} onChange={(e) => setComisionPorcentaje(e.target.value)} />
              </label>
            )}

            {error && <p className={styles.error}>{error}</p>}
          </div>
        </DialogBody>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setAbierto(false)}>
            Cancelar
          </Button>
          <Button
            variant="primary"
            disabled={
              propietariosSeleccionados.size === 0 ||
              !contraparteId ||
              !fechaFirma ||
              (tipoContrato === 'LOCACION' && !comisionPorcentaje) ||
              enviando
            }
            onClick={crear}
          >
            {enviando ? 'Creando…' : 'Crear Contrato'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
