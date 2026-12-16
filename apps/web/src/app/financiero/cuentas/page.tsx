'use client';

import clsx from 'clsx';
import Link from 'next/link';
import type { Cartera } from '@/shared/lib/api/types';
import { formatMonto } from '@/shared/lib/format';
import { DollarSignIcon } from '@/shared/lib/icons';
import { EmptyState } from '@/shared/ui';
import { NuevaCarteraButton } from '../NuevaCarteraButton';
import { ResumenTesoreria, useDatosTesoreria } from '../ResumenTesoreria';
import styles from '../tesoreria.module.css';

/**
 * Tesorería → Cuentas (rediseño 2026-12, maqueta pantalla 2). Antes era la
 * portada de Tesorería ("Carteras", en tabla): ahora una tarjeta por cuenta
 * con su saldo, que lleva a sus movimientos. El saldo siempre lo calcula la
 * API, nunca se guarda.
 */
export default function CuentasPage() {
  const { datos, error, recargar } = useDatosTesoreria();
  const carteras = datos?.carteras ?? [];
  const empresariales = carteras.filter((c) => c.ambito === 'EMPRESARIAL');
  const personales = carteras.filter((c) => c.ambito === 'PERSONAL');

  return (
    <div>
      <ResumenTesoreria activa="cuentas" datos={datos} />
      {error && <p className={styles.error}>No se pudo cargar Tesorería. Probá recargar la página.</p>}

      <div className={styles.barra}>
        <h2>Cuentas de Bancora</h2>
        <NuevaCarteraButton onCreada={recargar} />
      </div>

      {datos && carteras.length === 0 && (
        <EmptyState
          icon={DollarSignIcon}
          title="Todavía no hay ninguna cuenta"
          description="Creá la primera (una caja, una cuenta bancaria) para empezar a registrar cobros y pagos."
        />
      )}

      <section className={styles.seccion}>
        <div className={styles.cuentas}>
          {empresariales.map((c) => (
            <TarjetaCuenta key={c.id} cartera={c} />
          ))}
        </div>
      </section>

      {personales.length > 0 && (
        <section className={styles.seccion}>
          <h2>Cuentas de clientes y propietarios</h2>
          <div className={styles.cuentas}>
            {personales.map((c) => (
              <TarjetaCuenta key={c.id} cartera={c} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function TarjetaCuenta({ cartera }: { cartera: Cartera }) {
  return (
    <Link
      href={`/financiero/${cartera.id}`}
      className={clsx(styles.cuenta, cartera.estado !== 'ACTIVA' && styles.inactiva)}
    >
      <span className={styles.cuentaTipo}>
        {cartera.tipo.etiqueta} · {cartera.moneda.codigo}
        {cartera.estado !== 'ACTIVA' ? ' · inactiva' : ''}
      </span>
      <span className={styles.cuentaNombre}>
        {cartera.nombre}
        {cartera.contacto ? ` — ${cartera.contacto.nombreCompleto}` : ''}
      </span>
      <span className={styles.cuentaSaldo}>{formatMonto(cartera.saldo, cartera.moneda.codigo)}</span>
      <span className={styles.cuentaVer}>Ver movimientos →</span>
    </Link>
  );
}
