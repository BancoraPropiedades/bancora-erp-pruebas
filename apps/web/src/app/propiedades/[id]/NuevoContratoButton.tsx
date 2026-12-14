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
  BeneficiariosCampos,
  ComisionCampos,
  comisionCompleta,
  comisionInicial,
  comisionParaApi,
  type Comision,
  type DepositoFila,
  DepositosCampos,
  depositosParaApi,
  PartesLista,
} from './ContratoCampos';
import {
  type Custodia,
  CustodiaCampos,
  honorarioCompleto,
  type HonorarioFila,
  HonorariosCampos,
  honorariosParaApi,
  type ParteElegida,
} from './HonorariosCampos';
import { EditarPropietariosButton } from './EditarPropietariosButton';
import { unirRoles } from './ocupantes';
import styles from './propiedad-detail.module.css';

const hoy = () => new Date().toISOString().slice(0, 10);

/**
 * Alta de Contrato (rediseño del 2026-12-02, pedido del usuario):
 * - Los propietarios salen de la ficha de la propiedad y se muestran fijos;
 *   si hay que corregirlos, "Editar propietarios" abre la ventana ahí mismo
 *   (con la fecha de inicio del contrato como "desde" sugerido).
 * - Varios inquilinos (o compradores) y varios garantes.
 * - Comisión de la operación por parte y en cuotas, y honorarios mensuales aparte (2026-12-14).
 * - Se puede crear con las partes que haya y completarlo después.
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
  const [honorarios, setHonorarios] = useState<HonorarioFila[]>([]);
  const [custodia, setCustodia] = useState<Custodia | ''>('');
  const [custodiaNota, setCustodiaNota] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const esLocacion = tipoContrato === 'LOCACION';
  const rolDuenos = esLocacion ? 'propietario' : 'vendedor';
  const rolContraparte = esLocacion ? 'inquilino' : 'comprador';
  const duenosIds = titularesVigentes.map((t) => t.contacto.id);
  const contrapartesElegidas = contrapartes.filter(Boolean);
  const garantesElegidos = esLocacion ? garantes.filter(Boolean) : [];
  const duenosElegidos = titularesVigentes.map((t) => ({
    id: t.contacto.id,
    nombre: t.contacto.nombreCompleto,
  }));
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
  const hayDeposito = depositosValidos.length > 0;
  const personas: ParteElegida[] = [
    ...duenosElegidos.map((d) => ({ ...d, rol: rolDuenos })),
    ...contrapartesElegidas.map((id) => ({ id, nombre: nombres[id] ?? 'Contacto elegido', rol: rolContraparte })),
    ...garantesElegidos.map((id) => ({ id, nombre: nombres[id] ?? 'Contacto elegido', rol: 'garante' })),
  ];
  // Igual que el depósito: si se saca a la persona, su comisión sale con ella (salvo lo ya cobrado).
  const honorariosValidos = honorarios.filter(
    (h) => h.bloqueado || personas.some((p) => p.id === h.contactoId),
  );
  const comisionFinal: Comision = esLocacion ? comision : { ...comision, tipo: 'NINGUNA' };
  const hayHonorarios = honorariosValidos.length > 0;
  const falta = !personas.length
    ? 'Elegí al menos una persona.'
    : !fechaFirma
      ? 'Falta la fecha de firma.'
      : esLocacion && depositosIncompletos
        ? 'Completá el depósito: quién lo pone, el monto y el vencimiento.'
        : !honorariosValidos.every(honorarioCompleto)
          ? 'Completá la comisión de la operación: monto, cuotas (1 a 36) y vencimiento.'
          : !comisionCompleta(comisionFinal, hayHonorarios)
            ? 'Revisá los honorarios de administración y las partes de quienes se los quedan.'
            : null;
  const incompleto = !duenosIds.length || !contrapartesElegidas.length;
  const listo = !falta && !enviando;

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
        depositoCustodia: esLocacion && hayDeposito && custodia ? custodia : undefined,
        depositoCustodiaNota: esLocacion && hayDeposito && custodiaNota ? custodiaNota : undefined,
        honorarios: honorariosParaApi(honorariosValidos),
        ...comisionParaApi(comisionFinal, hayHonorarios),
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
                <p className={styles.ayudaSuave}>
                  La propiedad todavía no tiene propietarios. Cargalos con el botón de arriba, o
                  creá el contrato igual y sumalos después.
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
            {esLocacion && hayDeposito && (
              <CustodiaCampos
                custodia={custodia}
                nota={custodiaNota}
                onChange={(quien, nota) => {
                  setCustodia(quien);
                  setCustodiaNota(nota);
                }}
              />
            )}

            <HonorariosCampos
              value={honorariosValidos}
              onChange={setHonorarios}
              personas={personas}
              vencimientoSugerido={fechaFirma}
              monedaSugerida={esLocacion ? 'ARS' : 'USD'}
            />

            {esLocacion && <ComisionCampos value={comision} onChange={setComision} />}

            {((esLocacion && comision.tipo !== 'NINGUNA') || honorariosValidos.length > 0) && (
              <BeneficiariosCampos
                value={comision.beneficiarios}
                onChange={(beneficiarios) => setComision({ ...comision, beneficiarios })}
              />
            )}

            {falta ? (
              <p className={styles.ayudaSuave}>{falta}</p>
            ) : (
              incompleto && (
                <p className={styles.aviso}>
                  Se va a guardar incompleto: falta{' '}
                  {unirRoles([
                    ...(duenosIds.length ? [] : [rolDuenos]),
                    ...(contrapartesElegidas.length ? [] : [rolContraparte]),
                  ])}
                  . Lo podés sumar después con Editar.
                </p>
              )
            )}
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
