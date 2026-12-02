'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { apiPatch } from '@/shared/lib/api/client';
import type { Contrato } from '@/shared/lib/api/types';
import {
  Button,
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogTrigger,
} from '@/shared/ui';
import {
  ComisionCampos,
  comisionCompleta,
  comisionInicial,
  comisionParaApi,
  PartesLista,
  type Comision,
} from './ContratoCampos';
import styles from './propiedad-detail.module.css';

const dia = (iso: string | null | undefined) => (iso ? iso.slice(0, 10) : '');

/**
 * Editar un contrato ya cargado (2026-12-02): fechas, depósito, comisión e
 * inquilinos / garantes (sumar o sacar). Los propietarios del contrato no
 * se tocan acá: salen de la ficha de la propiedad.
 */
export function EditarContratoButton({ contrato }: { contrato: Contrato }) {
  const router = useRouter();
  const esLocacion = contrato.tipoContrato === 'LOCACION';
  const rolDuenos = esLocacion ? 'propietario' : 'vendedor';
  const rolContraparte = esLocacion ? 'inquilino' : 'comprador';
  const [abierto, setAbierto] = useState(false);
  const [contrapartes, setContrapartes] = useState<string[]>([]);
  const [garantes, setGarantes] = useState<string[]>([]);
  const [fechaFirma, setFechaFirma] = useState('');
  const [fechaInicio, setFechaInicio] = useState('');
  const [fechaFin, setFechaFin] = useState('');
  const [depositoImporte, setDepositoImporte] = useState('');
  const [depositoMonedaCodigo, setDepositoMonedaCodigo] = useState('ARS');
  const [comision, setComision] = useState<Comision>(comisionInicial);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const duenos = contrato.partes.filter((p) => p.rolEnContrato.codigo === rolDuenos);

  useEffect(() => {
    if (!abierto) return;
    const de = (rol: string) =>
      contrato.partes.filter((p) => p.rolEnContrato.codigo === rol).map((p) => p.contactoId);
    setContrapartes(de(rolContraparte));
    setGarantes(de('garante'));
    setFechaFirma(dia(contrato.fechaFirma));
    setFechaInicio(dia(contrato.fechaInicio));
    setFechaFin(dia(contrato.fechaFin));
    setDepositoImporte(contrato.depositoImporte ? String(Number(contrato.depositoImporte)) : '');
    setDepositoMonedaCodigo(contrato.depositoMoneda?.codigo ?? 'ARS');
    setComision({
      tipo: contrato.comisionTipo ?? 'PORCENTAJE',
      porcentaje: contrato.comisionPorcentaje ? String(Number(contrato.comisionPorcentaje)) : '',
      monto: contrato.comisionMonto ? String(Number(contrato.comisionMonto)) : '',
      moneda: contrato.comisionMoneda?.codigo ?? 'ARS',
    });
    setError(null);
  }, [abierto, contrato, rolContraparte]);

  const contrapartesElegidas = contrapartes.filter(Boolean);
  const garantesElegidos = garantes.filter(Boolean);
  const duenosIds = duenos.map((p) => p.contactoId);
  const listo =
    contrapartesElegidas.length > 0 &&
    !!fechaFirma &&
    (!esLocacion || comisionCompleta(comision)) &&
    !enviando;

  async function guardar() {
    setEnviando(true);
    setError(null);
    try {
      await apiPatch(`/contratos/${contrato.id}`, {
        fechaFirma,
        fechaInicio: fechaInicio || null,
        fechaFin: fechaFin || null,
        depositoImporte: depositoImporte ? Number(depositoImporte) : null,
        depositoMonedaCodigo: depositoImporte ? depositoMonedaCodigo : undefined,
        ...(esLocacion ? comisionParaApi(comision) : {}),
        partes: [
          ...duenosIds.map((contactoId) => ({ contactoId, rolCodigo: rolDuenos })),
          ...contrapartesElegidas.map((contactoId) => ({ contactoId, rolCodigo: rolContraparte })),
          ...garantesElegidos.map((contactoId) => ({ contactoId, rolCodigo: 'garante' })),
        ],
      });
      setAbierto(false);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar el contrato.');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Dialog open={abierto} onOpenChange={setAbierto}>
      <DialogTrigger asChild>
        <Button size="sm" variant="ghost">
          Editar
        </Button>
      </DialogTrigger>
      <DialogContent title="Editar contrato">
        <DialogBody>
          <div className={styles.form}>
            <div className={styles.formSection}>
              <span className={styles.formSectionTitle}>
                {esLocacion ? 'Propietarios' : 'Vendedores'}
              </span>
              <ul className={styles.propietariosFijos}>
                {duenos.map((p) => (
                  <li key={p.id}>
                    <b>{p.contacto.nombreCompleto}</b>
                  </li>
                ))}
              </ul>
            </div>
            <PartesLista
              titulo={esLocacion ? 'Inquilinos' : 'Compradores'}
              value={contrapartes}
              onChange={setContrapartes}
              excluirIds={[...duenosIds, ...garantesElegidos]}
              textoAgregar={esLocacion ? 'Agregar otro inquilino' : 'Agregar otro comprador'}
              minimo={1}
            />
            {esLocacion && (
              <PartesLista
                titulo="Garantes"
                value={garantes}
                onChange={setGarantes}
                excluirIds={[...duenosIds, ...contrapartesElegidas]}
                textoAgregar="Agregar garante"
              />
            )}
            <div className={styles.formGrid}>
              <label>
                Fecha de firma
                <input
                  type="date"
                  value={fechaFirma}
                  onChange={(e) => setFechaFirma(e.target.value)}
                />
              </label>
              <label>
                Fecha de inicio
                <input
                  type="date"
                  value={fechaInicio}
                  onChange={(e) => setFechaInicio(e.target.value)}
                />
              </label>
            </div>
            <label>
              Fecha de finalización
              <input type="date" value={fechaFin} onChange={(e) => setFechaFin(e.target.value)} />
            </label>
            <div className={styles.formGrid}>
              <label>
                Depósito
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  inputMode="decimal"
                  value={depositoImporte}
                  onChange={(e) => setDepositoImporte(e.target.value)}
                />
              </label>
              <label>
                Moneda del depósito
                <select
                  value={depositoMonedaCodigo}
                  onChange={(e) => setDepositoMonedaCodigo(e.target.value)}
                >
                  <option value="ARS">Pesos</option>
                  <option value="USD">Dólares</option>
                </select>
              </label>
            </div>
            {esLocacion && <ComisionCampos value={comision} onChange={setComision} />}
            {error && <p className={styles.error}>{error}</p>}
          </div>
        </DialogBody>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setAbierto(false)}>
            Cancelar
          </Button>
          <Button variant="primary" disabled={!listo} onClick={guardar}>
            {enviando ? 'Guardando…' : 'Guardar cambios'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
