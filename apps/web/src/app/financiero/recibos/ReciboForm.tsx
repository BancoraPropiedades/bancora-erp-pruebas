'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { ContactoSelector } from '@/features/contacto-selector/ContactoSelector';
import { PropiedadSelector } from '@/features/propiedad-selector/PropiedadSelector';
import { apiGet, apiPost, apiPut } from '@/shared/lib/api/client';
import type { Cartera, CatalogoValor, Recibo, SugerenciaRecibo, SugerenciasRecibo } from '@/shared/lib/api/types';
import { formatDia, formatMontoExacto, hoyISOArgentina } from '@/shared/lib/format';
import { seRindeAlPropietario } from '@/shared/lib/recibos';
import { Button, Card } from '@/shared/ui';
import financiero from '../financiero.module.css';
import styles from './recibos.module.css';

interface Fila {
  clave: string;
  conceptoCodigo: string;
  descripcion: string;
  /** YYYY-MM */
  mes: string;
  importe: string;
  /** Con cuota, el concepto y el importe no se tocan: se cobra entera. */
  cobroProgramadoId: string | null;
}

let contador = 0;
const nuevaClave = () => `fila-${++contador}`;

const centavos = (filas: Fila[]) => filas.reduce((s, f) => s + Math.round((Number(f.importe) || 0) * 100), 0);

/**
 * Alta y edición de un recibo en una sola pantalla (2026-12-14): al elegir la
 * propiedad aparecen el contrato, quién paga, el alquiler del mes y las
 * cuotas pendientes; cada cosa se suma con un toque y el total se calcula solo.
 */
export function ReciboForm({
  recibo,
  propiedadInicial = '',
  cobroInicial,
}: {
  recibo?: Recibo;
  propiedadInicial?: string;
  cobroInicial?: string;
}) {
  const router = useRouter();
  const [propiedadId, setPropiedadId] = useState(recibo?.propiedad?.id ?? propiedadInicial);
  const [contratoId, setContratoId] = useState(recibo?.contrato?.id ?? '');
  const [contactoId, setContactoId] = useState(recibo?.contacto?.id ?? '');
  const [esTercero, setEsTercero] = useState(!!recibo && !recibo.contacto);
  const [pagadorNombre, setPagadorNombre] = useState(recibo && !recibo.contacto ? recibo.pagadorNombre : '');
  const [fecha, setFecha] = useState(recibo?.fecha.slice(0, 10) ?? hoyISOArgentina());
  const [mes, setMes] = useState((recibo?.items[0]?.periodo ?? hoyISOArgentina()).slice(0, 7));
  const [moneda, setMoneda] = useState(recibo?.moneda.codigo ?? 'ARS');
  const [observaciones, setObservaciones] = useState(recibo?.observaciones ?? '');
  const [filas, setFilas] = useState<Fila[]>(
    () =>
      recibo?.items.map((i) => ({
        clave: nuevaClave(),
        conceptoCodigo: i.concepto.codigo,
        descripcion: i.descripcion ?? '',
        mes: i.periodo.slice(0, 7),
        importe: String(Number(i.importe)),
        cobroProgramadoId: i.cobroProgramado?.id ?? null,
      })) ?? [],
  );
  const [sugerencias, setSugerencias] = useState<SugerenciasRecibo | null>(null);
  const [cargando, setCargando] = useState(false);
  const [conceptos, setConceptos] = useState<CatalogoValor[]>([]);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorSugerencias, setErrorSugerencias] = useState<string | null>(null);
  // Cobrar en el mismo paso (rediseño 2026-12, maqueta pantalla 3): a qué cuenta entra y cómo pagó.
  const [carteras, setCarteras] = useState<Cartera[]>([]);
  const [metodos, setMetodos] = useState<CatalogoValor[]>([]);
  const [carteraId, setCarteraId] = useState('');
  const [metodo, setMetodo] = useState(recibo?.metodoPago?.codigo ?? '');
  /** Lo que todavía hay que precargar cuando lleguen las primeras sugerencias. */
  const porPrecargar = useRef({ cobro: cobroInicial, contrato: !recibo });

  useEffect(() => {
    apiGet<Cartera[]>('/financiero/carteras')
      .then((todas) => setCarteras(todas.filter((c) => c.estado === 'ACTIVA' && c.ambito === 'EMPRESARIAL')))
      .catch(() => setCarteras([]));
    apiGet<CatalogoValor[]>('/catalogos/metodo_pago')
      .then(setMetodos)
      .catch(() => setMetodos([]));
  }, []);

  const carterasDeLaMoneda = carteras.filter((c) => c.moneda.codigo === moneda);
  // Con una sola cuenta en la moneda, queda elegida; si se cambia la moneda, se vuelve a elegir.
  useEffect(() => {
    setCarteraId((actual) =>
      carterasDeLaMoneda.some((c) => c.id === actual)
        ? actual
        : carterasDeLaMoneda.length === 1
          ? carterasDeLaMoneda[0]!.id
          : '',
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps -- depende de la lista filtrada, que se rearma en cada render
  }, [carteras, moneda]);

  useEffect(() => {
    apiGet<CatalogoValor[]>('/catalogos/concepto_cobranza')
      .then(setConceptos)
      .catch(() => setConceptos([]));
  }, []);

  useEffect(() => {
    if (!propiedadId || !/^\d{4}-\d{2}$/.test(mes)) return;
    let vigente = true;
    setCargando(true);
    setErrorSugerencias(null);
    apiGet<SugerenciasRecibo>(`/financiero/recibos/sugerencias?propiedadId=${propiedadId}&mes=${mes}`)
      .then((s) => {
        if (!vigente) return;
        setSugerencias(s);
        const pendiente = porPrecargar.current;
        if (!pendiente.contrato) return;
        porPrecargar.current = { cobro: undefined, contrato: false };
        const conCobro = s.contratos.find((c) => c.items.some((i) => i.cobroProgramadoId === pendiente.cobro));
        const contrato = (pendiente.cobro && conCobro) || s.contratos[0];
        setContratoId(contrato?.id ?? '');
        setContactoId(contrato?.pagadores[0]?.id ?? '');
        const cuota = pendiente.cobro && contrato?.items.find((i) => i.cobroProgramadoId === pendiente.cobro);
        if (cuota) sumar(cuota);
      })
      .catch((err) => {
        if (!vigente) return;
        setSugerencias(null);
        setErrorSugerencias(err instanceof Error ? err.message : 'No se pudo ver qué hay para cobrar.');
      })
      .finally(() => vigente && setCargando(false));
    return () => {
      vigente = false;
    };
    // `sumar` solo se usa al precargar, con el recibo todavía vacío.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [propiedadId, mes]);

  function elegirPropiedad(id: string) {
    // Otra propiedad: lo que estaba cargado era de otro contrato.
    setPropiedadId(id);
    setSugerencias(null);
    setContratoId('');
    setContactoId('');
    setFilas([]);
    porPrecargar.current = { cobro: undefined, contrato: true };
  }

  function elegirContrato(id: string) {
    setContratoId(id);
    setFilas([]);
    setContactoId(sugerencias?.contratos.find((c) => c.id === id)?.pagadores[0]?.id ?? '');
  }

  function sumar(s: SugerenciaRecibo) {
    setMoneda(s.monedaCodigo);
    // El primer concepto define quién paga (la comisión puede ser del propietario).
    if (s.contactoId && !filas.length) {
      setContactoId(s.contactoId);
      setEsTercero(false);
    }
    setFilas((previas) => [
      ...previas,
      {
        clave: nuevaClave(),
        conceptoCodigo: s.conceptoCodigo,
        descripcion: s.descripcion ?? '',
        mes: s.periodo.slice(0, 7),
        importe: String(s.importe),
        cobroProgramadoId: s.cobroProgramadoId,
      },
    ]);
  }

  const cambiar = (clave: string, cambio: Partial<Fila>) =>
    setFilas((previas) => previas.map((f) => (f.clave === clave ? { ...f, ...cambio } : f)));

  const contrato = sugerencias?.contratos.find((c) => c.id === contratoId);
  const etiquetaConcepto = (codigo: string) => conceptos.find((c) => c.codigo === codigo)?.etiqueta ?? codigo;
  const yaEsta = (s: SugerenciaRecibo) =>
    filas.some((f) =>
      s.cobroProgramadoId
        ? f.cobroProgramadoId === s.cobroProgramadoId
        : f.conceptoCodigo === s.conceptoCodigo && f.mes === s.periodo.slice(0, 7),
    );
  const falta = !(esTercero ? pagadorNombre.trim() : contactoId)
    ? 'Indicá quién paga.'
    : !filas.length
      ? 'Agregá al menos un concepto.'
      : filas.some((f) => !f.conceptoCodigo || !f.mes || !(Number(f.importe) > 0))
        ? 'Completá el concepto, el mes y el importe de cada línea.'
        : !fecha
          ? 'Falta la fecha.'
          : null;

  const faltaParaCobrar = falta ?? (!carteraId ? 'Elegí a qué cuenta entra la plata.' : !metodo ? 'Elegí cómo pagó.' : null);

  async function guardar(emitir: boolean, cobrar = false) {
    setEnviando(true);
    setError(null);
    try {
      const cuerpo = {
        fecha,
        propiedadId: propiedadId || undefined,
        contratoId: contratoId || undefined,
        contactoId: esTercero ? undefined : contactoId,
        pagadorNombre: esTercero ? pagadorNombre.trim() : undefined,
        monedaCodigo: moneda,
        metodoPagoCodigo: recibo?.metodoPago?.codigo,
        observaciones: observaciones.trim() || undefined,
        items: filas.map((f) => ({
          conceptoCodigo: f.conceptoCodigo,
          descripcion: f.descripcion.trim() || undefined,
          periodo: `${f.mes}-01`,
          importe: Number(f.importe),
          cobroProgramadoId: f.cobroProgramadoId ?? undefined,
        })),
      };
      const guardado = recibo
        ? await apiPut<Recibo>(`/financiero/recibos/${recibo.id}`, cuerpo)
        : await apiPost<Recibo>('/financiero/recibos', cuerpo);
      if (cobrar) {
        // Si algo falla a mitad de camino, el recibo ya quedó guardado y se sigue desde su página.
        try {
          if (guardado.estado === 'BORRADOR') await apiPost(`/financiero/recibos/${guardado.id}/emitir`, {});
          await apiPost(`/financiero/recibos/${guardado.id}/cobrar`, {
            fechaCobro: fecha,
            carteraId,
            metodoPagoCodigo: metodo,
          });
        } catch (err) {
          router.push(`/financiero/recibos/${guardado.id}`);
          throw err;
        }
        router.push(`/financiero/recibos/${guardado.id}?cobrado=1`);
        return;
      }
      // Si emitir fallara, el borrador ya está guardado y se emite desde su página.
      if (emitir) await apiPost(`/financiero/recibos/${guardado.id}/emitir`, {}).catch(() => undefined);
      router.push(`/financiero/recibos/${guardado.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar el recibo.');
      setEnviando(false);
    }
  }

  return (
    <div className={styles.formulario}>
      <div className={financiero.header}>
        <div>
          <h1>{recibo ? 'Editar borrador' : 'Registrar cobro'}</h1>
          <p className={financiero.subtitle}>
            <Link href="/financiero">← Tesorería</Link>
          </p>
        </div>
      </div>

      <Card title="De qué y de quién">
        <div className={financiero.form}>
          <div>
            <span className={financiero.ayuda}>Propiedad (opcional)</span>
            <PropiedadSelector value={propiedadId} onChange={elegirPropiedad} permitirAlta={false} />
          </div>
          {!!sugerencias?.contratos.length && (
            <label>
              Contrato
              <select value={contratoId} onChange={(e) => elegirContrato(e.target.value)}>
                {sugerencias.contratos.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.tipoContrato === 'LOCACION' ? 'Alquiler' : 'Venta'} del {formatDia(c.fechaFirma)}
                    {c.pagadores[0] ? ` · ${c.pagadores[0].nombre}` : ''}
                    {c.enCurso ? '' : ' (terminado)'}
                  </option>
                ))}
                <option value="">Sin contrato</option>
              </select>
            </label>
          )}
          <div className={styles.grupo}>
            {contrato?.pagadores.map((p) => (
              <Button
                key={`${p.rol}-${p.id}`}
                size="sm"
                variant={!esTercero && contactoId === p.id ? 'primary' : 'ghost'}
                aria-pressed={!esTercero && contactoId === p.id}
                onClick={() => {
                  setEsTercero(false);
                  setContactoId(p.id);
                }}
              >
                {p.nombre} ({p.rol.toLowerCase()})
              </Button>
            ))}
            <Button size="sm" variant="ghost" onClick={() => setEsTercero(!esTercero)}>
              {esTercero ? 'Elegir un contacto' : 'Paga alguien que no es contacto'}
            </Button>
          </div>
          {esTercero ? (
            <label>
              Nombre de quien paga
              <input value={pagadorNombre} maxLength={200} onChange={(e) => setPagadorNombre(e.target.value)} />
            </label>
          ) : (
            <div>
              <span className={financiero.ayuda}>Quién paga</span>
              <ContactoSelector value={contactoId} onChange={(id) => setContactoId(id)} />
            </div>
          )}
          <div className={financiero.formGrid}>
            <label>
              Fecha del recibo
              <input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} />
            </label>
            <label>
              Mes que se cobra
              <input type="month" value={mes} onChange={(e) => e.target.value && setMes(e.target.value)} />
            </label>
          </div>
        </div>
      </Card>

      {propiedadId && (
        <Card title="Para cobrar">
          {cargando && !sugerencias && <p className={financiero.ayuda}>Buscando…</p>}
          {errorSugerencias && (
            <p className={financiero.error} role="alert">
              {errorSugerencias}
            </p>
          )}
          {sugerencias && !contrato?.items.length && (
            <p className={financiero.ayuda}>
              {contrato
                ? 'No hay nada pendiente para ese mes. Podés agregar conceptos a mano.'
                : 'Sin contrato en esta propiedad: agregá los conceptos a mano.'}
            </p>
          )}
          {contrato?.enCurso && contrato.tipoContrato === 'LOCACION' && !contrato.conAlquiler && (
            <p className={financiero.ayuda}>
              El alquiler del mes no aparece porque falta activarlo con su monto.{' '}
              <Link href={`/propiedades/${propiedadId}`}>Activalo en la ficha, pestaña Alquiler</Link>.
            </p>
          )}
          <ul className={styles.sugerencias}>
            {contrato?.items.map((s) => {
              const agregado = yaEsta(s);
              const otraMoneda = filas.length > 0 && s.monedaCodigo !== moneda;
              return (
                <li key={s.cobroProgramadoId ?? s.conceptoCodigo} className={styles.sugerencia}>
                  <span>
                    {s.descripcion ?? etiquetaConcepto(s.conceptoCodigo)}
                    <small>
                      {[
                        s.vencimiento && `vence ${formatDia(s.vencimiento)}`,
                        contrato.pagadores.find((p) => p.id === s.contactoId)?.nombre,
                        s.enRecibo && `ya está en el recibo N.º ${s.enRecibo}, sin cobrar`,
                        otraMoneda && `en ${s.monedaCodigo}: va en otro recibo`,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </small>
                  </span>
                  <span className={styles.grupo}>
                    <b>{formatMontoExacto(s.importe, s.monedaCodigo)}</b>
                    <Button size="sm" disabled={agregado || otraMoneda} onClick={() => sumar(s)}>
                      {agregado ? 'Agregado ✓' : '+ Agregar'}
                    </Button>
                  </span>
                </li>
              );
            })}
          </ul>
        </Card>
      )}

      <Card title="Conceptos del recibo">
        <div className={financiero.form}>
          {filas.map((f) => (
            <div key={f.clave} className={styles.item}>
              <label>
                Concepto
                <select
                  value={f.conceptoCodigo}
                  disabled={!!f.cobroProgramadoId}
                  onChange={(e) => cambiar(f.clave, { conceptoCodigo: e.target.value })}
                >
                  <option value="">Elegir…</option>
                  {conceptos.map((c) => (
                    <option key={c.id} value={c.codigo}>
                      {c.etiqueta}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Detalle (opcional)
                <input
                  value={f.descripcion}
                  maxLength={200}
                  onChange={(e) => cambiar(f.clave, { descripcion: e.target.value })}
                />
              </label>
              <label>
                Mes
                <input type="month" value={f.mes} onChange={(e) => cambiar(f.clave, { mes: e.target.value })} />
              </label>
              <label>
                Importe
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  inputMode="decimal"
                  value={f.importe}
                  disabled={!!f.cobroProgramadoId}
                  onChange={(e) => cambiar(f.clave, { importe: e.target.value })}
                />
              </label>
              {contratoId && f.conceptoCodigo && (
                <small>
                  {seRindeAlPropietario(f.conceptoCodigo)
                    ? 'Va a la liquidación del propietario.'
                    : 'No va a la liquidación del propietario.'}
                </small>
              )}
              <button
                type="button"
                className={styles.quitar}
                aria-label="Sacar concepto"
                onClick={() => setFilas((previas) => previas.filter((x) => x.clave !== f.clave))}
              >
                ×
              </button>
            </div>
          ))}
          <div className={styles.grupo}>
            <Button
              size="sm"
              variant="ghost"
              disabled={filas.length >= 30}
              onClick={() =>
                setFilas((previas) => [
                  ...previas,
                  { clave: nuevaClave(), conceptoCodigo: '', descripcion: '', mes, importe: '', cobroProgramadoId: null },
                ])
              }
            >
              + Agregar a mano
            </Button>
            <label>
              Moneda
              <select
                value={moneda}
                disabled={filas.some((f) => f.cobroProgramadoId)}
                onChange={(e) => setMoneda(e.target.value)}
              >
                <option value="ARS">Pesos</option>
                <option value="USD">Dólares</option>
              </select>
            </label>
          </div>
          <div className={styles.total}>
            <span>Total</span>
            <strong>{formatMontoExacto(centavos(filas) / 100, moneda)}</strong>
          </div>
          <label>
            Observaciones (salen en el recibo)
            <textarea
              rows={2}
              value={observaciones}
              maxLength={1000}
              onChange={(e) => setObservaciones(e.target.value)}
            />
          </label>
        </div>
      </Card>

      <Card title="Cómo paga">
        <div className={financiero.form}>
          <div className={styles.grupo}>
            <label>
              Entra a
              <select value={carteraId} onChange={(e) => setCarteraId(e.target.value)}>
                <option value="">Elegir cuenta…</option>
                {carterasDeLaMoneda.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nombre}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {carteras.length > 0 && carterasDeLaMoneda.length === 0 && (
            <p className={financiero.error}>No hay cuentas en {moneda}: creala en Tesorería → Cuentas.</p>
          )}
          <div className={styles.metodos} role="radiogroup" aria-label="Cómo paga">
            {metodos.map((m) => (
              <button
                key={m.id}
                type="button"
                role="radio"
                aria-checked={metodo === m.codigo}
                className={metodo === m.codigo ? styles.metodoActivo : styles.metodo}
                onClick={() => setMetodo(m.codigo)}
              >
                {m.etiqueta}
              </button>
            ))}
          </div>
          <div className={styles.total}>
            <span>Total a cobrar</span>
            <strong>{formatMontoExacto(centavos(filas) / 100, moneda)}</strong>
          </div>
        </div>
      </Card>

      {error && (
        <p className={financiero.error} role="alert">
          {error}
        </p>
      )}
      <div className={styles.acciones}>
        {faltaParaCobrar && <span className={financiero.ayuda}>{faltaParaCobrar}</span>}
        <Button variant="ghost" disabled={!!falta || enviando} onClick={() => void guardar(false)}>
          Guardar borrador
        </Button>
        <Button disabled={!!falta || enviando} onClick={() => void guardar(true)}>
          Emitir sin cobrar
        </Button>
        <Button variant="primary" disabled={!!faltaParaCobrar || enviando} onClick={() => void guardar(true, true)}>
          {enviando ? 'Guardando…' : 'Cobrar y emitir recibo'}
        </Button>
      </div>
    </div>
  );
}
