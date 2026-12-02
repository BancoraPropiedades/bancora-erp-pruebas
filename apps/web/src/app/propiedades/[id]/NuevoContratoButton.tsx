'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { apiPost } from '@/shared/lib/api/client';
import type { Contrato, Titularidad } from '@/shared/lib/api/types';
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
  depositosParaApi,
  PartesLista,
} from './ContratoCampos';
import { EditarPropietariosButton } from './EditarPropietariosButton';
import styles from './propiedad-detail.module.css';

const hoy = () => new Date().toISOString().slice(0, 10);

/**
 * Alta de Contrato (rediseño del 2026-12-02, pedido del usuario):
 * - Los propietarios salen de la ficha de la propiedad y se muestran fijos;
 *   si hay que corregirlos, "Editar propietarios" abre la ventana ahí mismo
 *   (con la fecha de inicio del contrato como "desde" sugerido).
 * - Varios inquilinos (o compradores) y varios garantes.
 * - Comisión: porcentaje, cobro único, suma fija por mes o sin comisión.
 * - Depósito en garantía por persona, con forma de pago y cuotas (va a "Por cobrar").
 */
export function NuevoContratoButton({
  propiedadId,
  titularesVigentes,
}: {
  propiedadId: string;
  titularesVigentes: Titularidad[];
}) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [tipoContrato, setTipoContrato] = useState<'LOCACION' | 'VENTA'>('LOCACION');
  const [contrapartes, setContrapartes] = useState<string[]>(['']);
  const [garantes, setGarantes] = useState<string[]>([]);
  const [fechaFirma, setFechaFirma] = useState(hoy);
  const [fechaInicio, setFechaInicio] = useState(hoy);
  const [fechaFin, setFechaFin] = useState('');
  const [depositos, setDepositos] = useState<DepositoFila[]>([]);
  const [nombres, setNombres] = useState<Record<string, string>>({});
  const [comision, setComision] = useState(comisionInicial);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const esLocacion = tipoContrato === 'LOCACION';
  const rolDuenos = esLocacion ? 'propietario' : 'vendedor';
  const rolContraparte = esLocacion ? 'inquilino' : 'comprador';
  const duenosIds = titularesVigentes.map((t) => t.contacto.id);
  const contrapartesElegidas = contrapartes.filter(Boolean);
  const garantesElegidos = garantes.filter(Boolean);
  const recordarNombre = (id: string, nombre: string) =>
    setNombres((n) => ({ ...n, [id]: nombre }));
  const personasDeposito = [...contrapartesElegidas, ...garantesElegidos].map((id) => ({
    id,
    nombre: nombres[id] ?? 'Contacto elegido',
  }));
  // Si se saca a alguien de las partes, su depósito deja de tener sentido.
  const depositosValidos = depositos.filter(
    (d) => !d.contactoId || personasDeposito.some((p) => p.id === d.contactoId),
  );
  const depositosIncompletos = depositosValidos.some(
    (d) => !d.contactoId || !(Number(d.importe) > 0) || !d.primerVencimiento,
  );
  const listo =
    duenosIds.length > 0 &&
    contrapartesElegidas.length > 0 &&
    !!fechaFirma &&
    (!esLocacion || comisionCompleta(comision)) &&
    !depositosIncompletos &&
    !enviando;

  async function crear() {
    if (!listo) return;
    setEnviando(true);
    setError(null);
    try {
      const partes = [
        ...duenosIds.map((contactoId) => ({ contactoId, rolCodigo: rolDuenos })),
        ...contrapartesElegidas.map((contactoId) => ({ contactoId, rolCodigo: rolContraparte })),
        ...garantesElegidos.map((contactoId) => ({ contactoId, rolCodigo: 'garante' })),
      ];
      const contrato = await apiPost<Contrato>('/contratos', {
        tipoContrato,
        propiedadId,
        fechaFirma,
        fechaInicio: fechaInicio || undefined,
        fechaFin: fechaFin || undefined,
        depositos: esLocacion ? depositosParaApi(depositosValidos) : undefined,
        ...(esLocacion ? comisionParaApi(comision) : { comisionTipo: 'NINGUNA' }),
        partes,
      });
      setAbierto(false);
      router.push(`/propiedades/${propiedadId}?tab=contratos&contrato=${contrato.id}`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo crear el contrato.');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Dialog open={abierto} onOpenChange={setAbierto}>
      <DialogTrigger asChild>
        <Button variant="primary">Nuevo contrato</Button>
      </DialogTrigger>
      <DialogContent title="Nuevo contrato">
        <DialogBody>
          <div className={styles.form}>
            <div className={styles.segmentos} role="radiogroup" aria-label="Tipo de contrato">
              {(['LOCACION', 'VENTA'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  role="radio"
                  aria-checked={tipoContrato === t}
                  className={`${styles.segmento} ${tipoContrato === t ? styles.segmentoActivo : ''}`}
                  onClick={() => setTipoContrato(t)}
                >
                  {t === 'LOCACION' ? 'Alquiler' : 'Compraventa'}
                </button>
              ))}
            </div>

            <div className={styles.formSection}>
              <div className={styles.propietariosCabecera}>
                <span className={styles.formSectionTitle}>
                  {esLocacion ? 'Propietarios' : 'Vendedores'} (de la ficha de la propiedad)
                </span>
                <EditarPropietariosButton
                  propiedadId={propiedadId}
                  titulares={titularesVigentes}
                  desdeSugerido={fechaInicio || fechaFirma}
                />
              </div>
              {titularesVigentes.length === 0 ? (
                <p className={styles.error}>
                  La propiedad todavía no tiene propietarios: cargalos con el botón de arriba.
                </p>
              ) : (
                <ul className={styles.propietariosFijos}>
                  {titularesVigentes.map((t) => (
                    <li key={t.id}>
                      <b>{t.contacto.nombreCompleto}</b> · {Number(t.porcentaje)}%
                    </li>
                  ))}
                </ul>
              )}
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
                titulo="Garantes (opcional)"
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
              Fecha de finalización {esLocacion ? '' : '(opcional)'}
              <input type="date" value={fechaFin} onChange={(e) => setFechaFin(e.target.value)} />
            </label>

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
          <Button variant="primary" disabled={!listo} onClick={crear}>
            {enviando ? 'Creando…' : 'Crear contrato'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
