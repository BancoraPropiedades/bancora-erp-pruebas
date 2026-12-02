'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { apiGet, apiPost } from '@/shared/lib/api/client';
import type { CatalogoValor, Contrato, Titularidad } from '@/shared/lib/api/types';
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
 * - Comisión: porcentaje, suma fija por mes o sin comisión.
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
  const [depositoImporte, setDepositoImporte] = useState('');
  const [depositoMonedaCodigo, setDepositoMonedaCodigo] = useState('ARS');
  const [comision, setComision] = useState(comisionInicial);
  const [monedas, setMonedas] = useState<CatalogoValor[]>([]);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!abierto) return;
    apiGet<CatalogoValor[]>('/catalogos/moneda')
      .then(setMonedas)
      .catch(() => setMonedas([]));
  }, [abierto]);

  const esLocacion = tipoContrato === 'LOCACION';
  const rolDuenos = esLocacion ? 'propietario' : 'vendedor';
  const rolContraparte = esLocacion ? 'inquilino' : 'comprador';
  const duenosIds = titularesVigentes.map((t) => t.contacto.id);
  const contrapartesElegidas = contrapartes.filter(Boolean);
  const garantesElegidos = garantes.filter(Boolean);
  const listo =
    duenosIds.length > 0 &&
    contrapartesElegidas.length > 0 &&
    !!fechaFirma &&
    (!esLocacion || comisionCompleta(comision)) &&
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
        depositoImporte: depositoImporte ? Number(depositoImporte) : undefined,
        depositoMonedaCodigo: depositoImporte ? depositoMonedaCodigo : undefined,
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
            />
            {esLocacion && (
              <PartesLista
                titulo="Garantes (opcional)"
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
              Fecha de finalización {esLocacion ? '' : '(opcional)'}
              <input type="date" value={fechaFin} onChange={(e) => setFechaFin(e.target.value)} />
            </label>

            <div className={styles.formGrid}>
              <label>
                Depósito (opcional)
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
                  {monedas.map((m) => (
                    <option key={m.id} value={m.codigo}>
                      {m.etiqueta}
                    </option>
                  ))}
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
          <Button variant="primary" disabled={!listo} onClick={crear}>
            {enviando ? 'Creando…' : 'Crear contrato'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
