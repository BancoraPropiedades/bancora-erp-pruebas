'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { apiGet, apiPatch, apiPost } from '@/shared/lib/api/client';
import type { AlquilerCondicionEconomica, AumentoProximo } from '@/shared/lib/api/types';
import { formatDia, formatMonto } from '@/shared/lib/format';
import {
  Badge,
  Button,
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogTrigger,
} from '@/shared/ui';
import styles from './propiedad-detail.module.css';

export type IndiceCodigo = 'icl' | 'ipc' | 'porcentaje_fijo' | 'ninguno';

export interface ConfigAumentos {
  indice: IndiceCodigo;
  frecuencia: string;
  porcentaje: string;
}

export const configAumentosInicial: ConfigAumentos = {
  indice: 'icl',
  frecuencia: '6',
  porcentaje: '',
};

const INDICES: { codigo: IndiceCodigo; etiqueta: string }[] = [
  { codigo: 'icl', etiqueta: 'ICL (BCRA)' },
  { codigo: 'ipc', etiqueta: 'IPC (INDEC)' },
  { codigo: 'porcentaje_fijo', etiqueta: 'Porcentaje fijo' },
  { codigo: 'ninguno', etiqueta: 'Sin aumentos' },
];
const FRECUENCIAS = [1, 2, 3, 4, 6, 12];

export const configAumentosCompleta = (c: ConfigAumentos) =>
  c.indice === 'ninguno' ||
  (Number(c.frecuencia) > 0 && (c.indice !== 'porcentaje_fijo' || Number(c.porcentaje) > 0));

export const textoFrecuencia = (meses: number | null | undefined) =>
  !meses
    ? ''
    : meses === 1
      ? 'todos los meses'
      : meses === 12
        ? 'una vez por año'
        : `cada ${meses} meses`;

/** Índice, cada cuántos meses y (si es fijo) el porcentaje (2026-12-02). */
export function AumentosCampos({
  value,
  onChange,
}: {
  value: ConfigAumentos;
  onChange: (c: ConfigAumentos) => void;
}) {
  return (
    <div className={styles.formGrid}>
      <label>
        Aumenta por
        <select
          value={value.indice}
          onChange={(e) => onChange({ ...value, indice: e.target.value as IndiceCodigo })}
        >
          {INDICES.map((i) => (
            <option key={i.codigo} value={i.codigo}>
              {i.etiqueta}
            </option>
          ))}
        </select>
      </label>
      {value.indice !== 'ninguno' && (
        <label>
          Cada cuánto
          <select
            value={value.frecuencia}
            onChange={(e) => onChange({ ...value, frecuencia: e.target.value })}
          >
            {FRECUENCIAS.map((n) => (
              <option key={n} value={n}>
                {n === 1 ? 'Todos los meses' : `Cada ${n} meses`}
              </option>
            ))}
          </select>
        </label>
      )}
      {value.indice === 'porcentaje_fijo' && (
        <label>
          Porcentaje de cada aumento
          <input
            type="number"
            min="0.01"
            step="0.01"
            inputMode="decimal"
            value={value.porcentaje}
            onChange={(e) => onChange({ ...value, porcentaje: e.target.value })}
          />
        </label>
      )}
    </div>
  );
}

export const aumentosParaApi = (c: ConfigAumentos) =>
  c.indice === 'ninguno'
    ? { indiceCodigo: 'ninguno' }
    : {
        indiceCodigo: c.indice,
        frecuenciaMeses: Number(c.frecuencia),
        porcentaje: c.indice === 'porcentaje_fijo' ? Number(c.porcentaje) : undefined,
      };

/** Cambiar cómo aumenta un alquiler ya activo. */
export function ConfigurarAumentosButton({
  contratoId,
  condicion,
}: {
  contratoId: string;
  condicion: AlquilerCondicionEconomica;
}) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [config, setConfig] = useState<ConfigAumentos>(configAumentosInicial);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!abierto) return;
    const codigo = condicion.indiceActualizacion?.codigo as IndiceCodigo | undefined;
    setConfig({
      indice: condicion.frecuenciaAjusteMeses && codigo ? codigo : 'ninguno',
      frecuencia: String(condicion.frecuenciaAjusteMeses ?? 6),
      porcentaje: condicion.porcentajeAjuste ? String(Number(condicion.porcentajeAjuste)) : '',
    });
    setError(null);
  }, [abierto, condicion]);

  async function guardar() {
    setEnviando(true);
    setError(null);
    try {
      await apiPatch(`/contratos/${contratoId}/alquiler/aumentos`, aumentosParaApi(config));
      setAbierto(false);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar.');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Dialog open={abierto} onOpenChange={setAbierto}>
      <DialogTrigger asChild>
        <Button size="sm" variant="ghost">
          {condicion.frecuenciaAjusteMeses ? 'Cambiar aumentos' : 'Programar aumentos'}
        </Button>
      </DialogTrigger>
      <DialogContent title="Aumentos del alquiler" size="sm">
        <DialogBody>
          <div className={styles.form}>
            <AumentosCampos value={config} onChange={setConfig} />
            <p className={styles.ayudaSuave}>
              Se cuentan desde que empezó el monto vigente ({formatDia(condicion.vigenteDesde)}).
            </p>
            {error && <p className={styles.error}>{error}</p>}
          </div>
        </DialogBody>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setAbierto(false)}>
            Cancelar
          </Button>
          <Button
            variant="primary"
            disabled={!configAumentosCompleta(config) || enviando}
            onClick={guardar}
          >
            {enviando ? 'Guardando…' : 'Guardar'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Confirmar un aumento: monto propuesto (editable), desde la fecha que toca. */
export function ConfirmarAumentoDialog({
  aumento,
  onCerrar,
  onConfirmado,
}: {
  aumento: AumentoProximo;
  onCerrar: () => void;
  onConfirmado: () => void;
}) {
  const p = aumento.propuesta;
  const [monto, setMonto] = useState(p.ok ? String(p.montoNuevo) : '');
  const [fecha, setFecha] = useState(aumento.fechaAjuste);
  const [nota, setNota] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const moneda = aumento.condicion.moneda.codigo;

  async function confirmar() {
    setEnviando(true);
    setError(null);
    try {
      await apiPost(`/contratos/${aumento.contratoId}/alquiler/aumentos`, {
        fecha,
        monto: Number(monto),
        nota: nota || undefined,
      });
      onConfirmado();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo confirmar el aumento.');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Dialog open onOpenChange={(abierto) => !abierto && onCerrar()}>
      <DialogContent title="Confirmar aumento" size="sm">
        <DialogBody>
          <div className={styles.form}>
            <p className={styles.ayudaSuave}>
              Monto actual: <b>{formatMonto(aumento.condicion.monto, moneda)}</b> desde{' '}
              {formatDia(aumento.condicion.vigenteDesde)}.
            </p>
            {p.ok ? (
              <p className={styles.ayudaSuave}>{p.detalle}</p>
            ) : (
              <p className={styles.error}>{p.motivo} Podés cargar el monto a mano.</p>
            )}
            <div className={styles.formGrid}>
              <label>
                Monto nuevo
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  inputMode="decimal"
                  value={monto}
                  onChange={(e) => setMonto(e.target.value)}
                />
              </label>
              <label>
                Desde
                <input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} />
              </label>
            </div>
            <label>
              Nota (opcional)
              <input
                type="text"
                maxLength={300}
                value={nota}
                onChange={(e) => setNota(e.target.value)}
              />
            </label>
            {error && <p className={styles.error}>{error}</p>}
          </div>
        </DialogBody>
        <DialogFooter>
          <Button variant="ghost" onClick={onCerrar}>
            Cancelar
          </Button>
          <Button
            variant="primary"
            disabled={!(Number(monto) > 0) || !fecha || enviando}
            onClick={confirmar}
          >
            {enviando ? 'Confirmando…' : 'Confirmar aumento'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** En la pestaña Alquiler: el próximo aumento con su propuesta y el botón para confirmarlo. */
export function ProximoAumento({ contratoId }: { contratoId: string }) {
  const router = useRouter();
  const [aumento, setAumento] = useState<AumentoProximo | null | undefined>(undefined);
  const [confirmando, setConfirmando] = useState(false);

  useEffect(() => {
    apiGet<AumentoProximo | null>(`/contratos/${contratoId}/alquiler/aumento`)
      .then(setAumento)
      .catch(() => setAumento(null));
  }, [contratoId]);

  if (!aumento) return null;
  const p = aumento.propuesta;
  return (
    <div className={styles.formSection}>
      <span className={styles.formSectionTitle}>Próximo aumento</span>
      <p className={styles.rowMeta}>
        {formatDia(aumento.fechaAjuste)}{' '}
        {aumento.vencido && <Badge variant="warning">para confirmar</Badge>}
        {' · '}
        {p.ok ? (
          <>
            {formatMonto(aumento.condicion.monto, aumento.condicion.moneda.codigo)} →{' '}
            <b>{formatMonto(p.montoNuevo, aumento.condicion.moneda.codigo)}</b> (
            {p.variacionPct >= 0 ? '+' : ''}
            {p.variacionPct.toLocaleString('es-AR')} %)
          </>
        ) : (
          p.motivo
        )}
      </p>
      {p.ok && <p className={styles.ayudaSuave}>{p.detalle}</p>}
      <div>
        <Button
          size="sm"
          variant={aumento.vencido ? 'primary' : 'ghost'}
          onClick={() => setConfirmando(true)}
        >
          Confirmar aumento
        </Button>
      </div>
      {confirmando && (
        <ConfirmarAumentoDialog
          aumento={aumento}
          onCerrar={() => setConfirmando(false)}
          onConfirmado={() => {
            setConfirmando(false);
            router.refresh();
          }}
        />
      )}
    </div>
  );
}
