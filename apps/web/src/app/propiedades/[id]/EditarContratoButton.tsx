'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { apiPatch } from '@/shared/lib/api/client';
import type { Contrato } from '@/shared/lib/api/types';
import { formatMonto } from '@/shared/lib/format';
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
  type DepositoFila,
  DepositosCampos,
  depositosDesde,
  depositosParaApi,
  PartesLista,
  type Comision,
} from './ContratoCampos';
import styles from './propiedad-detail.module.css';

const dia = (iso: string | null | undefined) => (iso ? iso.slice(0, 10) : '');

/**
 * Editar un contrato ya cargado (2026-12-02): fechas, depósito por persona,
 * comisión e inquilinos / garantes (sumar o sacar). Si se cambia el depósito,
 * las cuotas pendientes se anulan y se reprograman; las cobradas quedan. Los propietarios del contrato no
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
  const [depositos, setDepositos] = useState<DepositoFila[]>([]);
  const [nombres, setNombres] = useState<Record<string, string>>({});
  const [comision, setComision] = useState<Comision>(comisionInicial);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const duenos = contrato.partes.filter((p) => p.rolEnContrato.codigo === rolDuenos);
  const depositosIniciales = useMemo(
    () => depositosDesde(contrato.cobrosProgramados ?? []),
    [contrato.cobrosProgramados],
  );
  const depositoSinAgenda =
    !depositosIniciales.length && contrato.depositoImporte ? contrato.depositoImporte : null;

  useEffect(() => {
    if (!abierto) return;
    const de = (rol: string) =>
      contrato.partes.filter((p) => p.rolEnContrato.codigo === rol).map((p) => p.contactoId);
    setContrapartes(de(rolContraparte));
    setGarantes(de('garante'));
    setFechaFirma(dia(contrato.fechaFirma));
    setFechaInicio(dia(contrato.fechaInicio));
    setFechaFin(dia(contrato.fechaFin));
    setDepositos(depositosIniciales);
    setNombres(
      Object.fromEntries(contrato.partes.map((p) => [p.contactoId, p.contacto.nombreCompleto])),
    );
    setComision({
      tipo: contrato.comisionTipo ?? 'PORCENTAJE',
      porcentaje: contrato.comisionPorcentaje ? String(Number(contrato.comisionPorcentaje)) : '',
      monto: contrato.comisionMonto ? String(Number(contrato.comisionMonto)) : '',
      moneda: contrato.comisionMoneda?.codigo ?? 'ARS',
      pagador: contrato.comisionPagador ?? 'INQUILINO',
      beneficiarios: (contrato.comisionBeneficiarios ?? []).map((b) => ({
        contactoId: b.contacto.id,
        porcentaje: String(Number(b.porcentaje)),
      })),
    });
    setError(null);
  }, [abierto, contrato, rolContraparte, depositosIniciales]);

  const contrapartesElegidas = contrapartes.filter(Boolean);
  const garantesElegidos = garantes.filter(Boolean);
  const duenosIds = duenos.map((p) => p.contactoId);
  const recordarNombre = (id: string, nombre: string) =>
    setNombres((n) => ({ ...n, [id]: nombre }));
  const personasDeposito = [...contrapartesElegidas, ...garantesElegidos].map((id) => ({
    id,
    nombre: nombres[id] ?? 'Contacto elegido',
  }));
  const depositosValidos = depositos.filter(
    (d) => !d.contactoId || personasDeposito.some((p) => p.id === d.contactoId),
  );
  const depositosIncompletos = depositosValidos.some(
    (d) => !d.contactoId || !(Number(d.importe) > 0) || !d.primerVencimiento,
  );
  const depositoCambio =
    JSON.stringify(depositosParaApi(depositosValidos)) !==
    JSON.stringify(depositosParaApi(depositosIniciales));
  const listo =
    contrapartesElegidas.length > 0 &&
    !!fechaFirma &&
    (!esLocacion || comisionCompleta(comision)) &&
    !depositosIncompletos &&
    !enviando;

  async function guardar() {
    setEnviando(true);
    setError(null);
    try {
      await apiPatch(`/contratos/${contrato.id}`, {
        fechaFirma,
        fechaInicio: fechaInicio || null,
        fechaFin: fechaFin || null,
        ...(esLocacion && depositoCambio ? { depositos: depositosParaApi(depositosValidos) } : {}),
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
              onNombre={recordarNombre}
            />
            {esLocacion && (
              <PartesLista
                titulo="Garantes"
                value={garantes}
                onChange={setGarantes}
                excluirIds={[...duenosIds, ...contrapartesElegidas]}
                textoAgregar="Agregar garante"
                onNombre={recordarNombre}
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
            {esLocacion && depositoSinAgenda && !depositos.length && (
              <p className={styles.ayudaSuave}>
                Depósito cargado antes:{' '}
                {formatMonto(depositoSinAgenda, contrato.depositoMoneda?.codigo ?? 'ARS')} (sin
                detalle por persona). Si lo cargás por persona abajo, lo reemplaza.
              </p>
            )}
            {esLocacion && (
              <DepositosCampos
                value={depositosValidos}
                onChange={setDepositos}
                personas={personasDeposito}
                vencimientoSugerido={fechaInicio || fechaFirma}
              />
            )}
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
