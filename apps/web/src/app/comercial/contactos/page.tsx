import Link from 'next/link';
import { apiGetServidor } from '@/shared/lib/api/server';
import type { CatalogoValor, Contacto } from '@/shared/lib/api/types';
import { EtiquetaChip } from '@/features/etiquetas/EtiquetaChip';
import { formatearCuit, formatearDni } from '@/shared/lib/documentos';
import { DataTable } from '@/shared/ui';
import { ContactosFiltros } from './ContactosFiltros';
import { ImportarContactosButton } from './ImportarContactosButton';
import { NuevoContactoButton } from './NuevoContactoButton';
import styles from './contactos.module.css';

const POR_PAGINA = 50;

/**
 * Listado de Contactos con búsqueda, filtro por rol vigente y paginación
 * (2026-10-01, módulo 1c). La página, el texto y el rol viven en la URL
 * (`?q=&rol=&pagina=`), así un listado filtrado se puede compartir o
 * recargar sin perder dónde estaba.
 */
export default async function ContactosPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; rol?: string; pagina?: string }>;
}) {
  const { q = '', rol = '', pagina: paginaTexto } = await searchParams;
  const pagina = Math.max(1, Number.parseInt(paginaTexto ?? '1', 10) || 1);

  const filtros = new URLSearchParams();
  if (q) filtros.set('q', q);
  if (rol) filtros.set('rol', rol);
  const listado = new URLSearchParams(filtros);
  listado.set('pagina', String(pagina));
  listado.set('porPagina', String(POR_PAGINA));

  const [contactos, { total }, roles] = await Promise.all([
    apiGetServidor<Contacto[]>(`/contactos?${listado.toString()}`),
    apiGetServidor<{ total: number }>(`/contactos/total?${filtros.toString()}`),
    apiGetServidor<CatalogoValor[]>('/catalogos/rol_contacto'),
  ]);

  const desde = total === 0 ? 0 : (pagina - 1) * POR_PAGINA + 1;
  const hasta = Math.min(pagina * POR_PAGINA, total);
  const ultimaPagina = Math.max(1, Math.ceil(total / POR_PAGINA));
  const hrefPagina = (n: number) => {
    const params = new URLSearchParams(filtros);
    if (n > 1) params.set('pagina', String(n));
    const query = params.toString();
    return query ? `/comercial/contactos?${query}` : '/comercial/contactos';
  };
  const rolEtiqueta = rol
    .split(',')
    .map((c) => roles.find((r) => r.codigo === c)?.etiqueta)
    .filter(Boolean)
    .join(' o ');

  return (
    <div>
      <div className={styles.header}>
        <div>
          <h1>Contactos</h1>
          <p className={styles.subtitle}>
            Identidad única de personas y empresas — base de Asignación de Rol, Titularidad y
            Contrato.
          </p>
        </div>
        <div className={styles.headerAcciones}>
          <ImportarContactosButton />
          <NuevoContactoButton />
        </div>
      </div>

      <ContactosFiltros key={`${q}|${rol}`} roles={roles} q={q} rol={rol} />

      <DataTable minWidth={760}>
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
            <th>Etiquetas</th>
          </tr>
        </thead>
        <tbody>
          {contactos.map((contacto) => (
            <tr key={contacto.id}>
              <td>
                <Link href={`/comercial/contactos/${contacto.id}`}>{contacto.nombreCompleto}</Link>
              </td>
              <td className={styles.tnum}>
                {[
                  contacto.dni && `DNI ${formatearDni(contacto.dni)}`,
                  contacto.cuit && `CUIT ${formatearCuit(contacto.cuit)}`,
                ]
                  .filter(Boolean)
                  .join(' · ') ||
                  (contacto.tipoDocumento?.codigo === 'SIN_DOC'
                    ? '—'
                    : `${contacto.tipoDocumento?.etiqueta ?? ''} ${contacto.numeroDocumento}`)}
              </td>
              <td className={styles.tnum}>{contacto.telefono ?? '—'}</td>
              <td>{contacto.email ?? '—'}</td>
              <td>
                <div className={styles.roles}>
                  {(contacto.asignacionesRol ?? []).length === 0 && '—'}
                  {(contacto.asignacionesRol ?? []).map((a) => (
                    <EtiquetaChip key={a.id} codigo={a.rol.codigo}>
                      {a.rol.etiqueta}
                    </EtiquetaChip>
                  ))}
                </div>
              </td>
            </tr>
          ))}
          {contactos.length === 0 && (
            <tr>
              <td colSpan={5} className={styles.empty}>
                {q || rol
                  ? `Sin resultados${q ? ` para "${q}"` : ''}${rolEtiqueta ? ` con la etiqueta ${rolEtiqueta}` : ''}.`
                  : 'Sin Contactos todavía.'}
              </td>
            </tr>
          )}
        </tbody>
      </DataTable>

      {total > 0 && (
        <div className={styles.paginacion}>
          <span>
            Mostrando {desde}–{hasta} de {total}
          </span>
          {ultimaPagina > 1 && (
            <nav aria-label="Paginación">
              {pagina > 1 ? (
                <Link href={hrefPagina(pagina - 1)}>← Anterior</Link>
              ) : (
                <span className={styles.paginacionInactiva}>← Anterior</span>
              )}
              <span>
                Página {pagina} de {ultimaPagina}
              </span>
              {pagina < ultimaPagina ? (
                <Link href={hrefPagina(pagina + 1)}>Siguiente →</Link>
              ) : (
                <span className={styles.paginacionInactiva}>Siguiente →</span>
              )}
            </nav>
          )}
        </div>
      )}
    </div>
  );
}

export const dynamic = 'force-dynamic';
