import clsx from 'clsx';
import type { ReactNode, TableHTMLAttributes } from 'react';
import styles from './DataTable.module.css';

export interface DataTableProps extends TableHTMLAttributes<HTMLTableElement> {
  /**
   * Ancho mínimo de la tabla en px: por debajo, el contenedor se desplaza en
   * horizontal en vez de aplastar las columnas (celulares, panel angosto).
   */
  minWidth?: number;
}

/**
 * Tabla de listados (2026-10-07, pedido del usuario): tarjeta con borde
 * redondeado y sombra suave, encabezado con fondo sutil, celdas con aire y
 * hover por fila. Reemplaza al "libro de registro" (`.ledger`) que cada
 * módulo copiaba en su CSS. Se usa con `<thead>`/`<tbody>` nativos y, si
 * hace falta, `<colgroup>` para fijar anchos.
 */
export function DataTable({ minWidth = 640, className, style, children, ...props }: DataTableProps) {
  return (
    <div className={styles.marco}>
      <div className={styles.desplazable}>
        <table className={clsx(styles.tabla, className)} style={{ minWidth, ...style }} {...props}>
          {children}
        </table>
      </div>
    </div>
  );
}

/** Acciones de una fila, alineadas a la derecha (va dentro de un `<td>`). */
export function DataTableActions({ children }: { children: ReactNode }) {
  return <div className={styles.acciones}>{children}</div>;
}

/**
 * Clases para celdas y filas: `numerico` (cifras alineadas a la derecha),
 * `secundario` (texto de apoyo bajo el principal), `atenuada` (fila cerrada o
 * inactiva), `columnaAcciones` (encabezado/celda de acciones).
 */
export const dataTable = {
  numerico: styles.numerico,
  secundario: styles.secundario,
  atenuada: styles.atenuada,
  columnaAcciones: styles.columnaAcciones,
  vacio: styles.vacio,
};
