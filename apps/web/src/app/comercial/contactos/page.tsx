import Link from 'next/link';
import { apiGetServidor } from '@/shared/lib/api/server';
import type { Contacto } from '@/shared/lib/api/types';
import { Badge } from '@/shared/ui';
import { NuevoContactoButton } from './NuevoContactoButton';
import styles from './contactos.module.css';

/**
 * Listado + búsqueda de Contactos — mínimo necesario para ejecutar el
 * vertical slice Contacto → Asignación de Rol → Titularidad → Contrato →
 * Alquiler (docs/02_DATABASE_DESIGN.md v1.3 §31). Deliberadamente NO es el
 * Hub completo de Contactos del prototipo (roles unificados
 * propietario/inquilino/cliente/proveedor con esa profundidad) — ver
 * informe del slice.
 */
export default async function ContactosPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  const contactos = await apiGetServidor<Contacto[]>(`/contactos${q ? `?q=${encodeURIComponent(q)}` : ''}`);

  return (
    <div>
      <div className={styles.header}>
        <div>
          <h1>Contactos</h1>
          <p className={styles.subtitle}>Identidad única de personas y empresas — base de Asignación de Rol, Titularidad y Contrato.</p>
        </div>
        <NuevoContactoButton />
      </div>

      <form className={styles.searchRow}>
        <input type="search" name="q" defaultValue={q ?? ''} placeholder="Buscar por nombre, documento, teléfono o email…" />
      </form>

      <div className={styles.ledger}>
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <colgroup>
              <col style={{ width: '24%' }} />
              <col style={{ width: '14%' }} />
              <col style={{ width: '15%' }} />
              <col style={{ width: '22%' }} />
              <col />
            </colgroup>
            <thead>
              <tr>
                <th>Nombre</th>
                <th>Documento</th>
                <th>Teléfono</th>
                <th>Email</th>
                <th>Roles vigentes</th>
              </tr>
            </thead>
            <tbody>
              {contactos.map((contacto) => (
                <tr key={contacto.id}>
                  <td>
                    <Link href={`/comercial/contactos/${contacto.id}`}>{contacto.nombreCompleto}</Link>
                  </td>
                  <td className={styles.tnum}>
                    {contacto.tipoDocumento?.etiqueta ?? '—'} {contacto.numeroDocumento}
                  </td>
                  <td className={styles.tnum}>{contacto.telefono ?? '—'}</td>
                  <td>{contacto.email ?? '—'}</td>
                  <td>
                    <div className={styles.roles}>
                      {(contacto.asignacionesRol ?? []).length === 0 && '—'}
                      {(contacto.asignacionesRol ?? []).map((a) => (
                        <Badge key={a.id} variant="neutral">
                          {a.rol.etiqueta}
                        </Badge>
                      ))}
                    </div>
                  </td>
                </tr>
              ))}
              {contactos.length === 0 && (
                <tr>
                  <td colSpan={5} className={styles.empty}>
                    {q ? `Sin resultados para "${q}".` : 'Sin Contactos todavía.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {contactos.length === 50 && (
        <p className={styles.limiteAviso}>
          Mostrando los primeros 50 resultados{q ? '' : ' — puede haber más'}. Afiná la búsqueda para encontrar a alguien puntual.
        </p>
      )}
    </div>
  );
}

export const dynamic = 'force-dynamic';
