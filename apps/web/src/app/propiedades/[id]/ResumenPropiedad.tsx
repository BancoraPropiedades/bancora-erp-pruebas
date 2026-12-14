'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { CampoDirecto } from '@/features/edicion-directa/CampoDirecto';
import { apiGet, apiPatch } from '@/shared/lib/api/client';
import type { CatalogoValor, Propiedad } from '@/shared/lib/api/types';
import { varianteEstado } from '@/shared/lib/estado-variant';
import { formatMonto } from '@/shared/lib/format';
import { Badge, Card } from '@/shared/ui';
import { NuevaOfertaButton } from '../ofertas/OfertaFormButton';
import { CaracteristicasPropiedad } from './CaracteristicasPropiedad';
import { GaleriaPropiedad } from './GaleriaPropiedad';
import { ServiciosPropiedad } from './ServiciosPropiedad';
import styles from './propiedad-detail.module.css';

const CALEFACCION = [
  'Gas natural (tiro balanceado)',
  'Radiadores',
  'Losa radiante',
  'Central por aire',
  'Eléctrica',
  'Aire acondicionado frío/calor',
  'Gas envasado',
  'Leña / salamandra',
  'Sin calefacción',
];

/**
 * Resumen = toda la información de la Propiedad en una sola vista (2026-12-14,
 * pedido del usuario): fotos, datos, gastos, características, acceso y
 * ubicación. Cada dato se edita en el lugar y se guarda solo.
 */
export function ResumenPropiedad({
  propiedad: p,
  personas,
}: {
  propiedad: Propiedad;
  /** Propietarios e inquilinos actuales. */
  personas: string[];
}) {
  const router = useRouter();
  const [tipos, setTipos] = useState<CatalogoValor[]>([p.tipoPropiedad]);
  const esTerreno = p.tipoPropiedad.codigo === 'terreno';
  const direccion = `${p.direccionCalle} ${p.direccionAltura}`;
  const ofertas = p.ofertas ?? [];
  const moneda = p.expensasMoneda?.codigo ?? 'ARS';

  useEffect(() => {
    apiGet<CatalogoValor[]>('/catalogos/tipo_propiedad')
      .then(setTipos)
      .catch(() => undefined);
  }, []);

  async function guardar(cambios: Record<string, unknown>) {
    await apiPatch(`/propiedades/${p.id}`, cambios);
    router.refresh();
  }
  const campo = (nombre: keyof Propiedad | 'tipoPropiedadCodigo' | 'expensasMonedaCodigo') => ({
    onGuardar: (valor: string | number | null) => guardar({ [nombre]: valor }),
  });

  return (
    <div className={styles.grid}>
      <GaleriaPropiedad propiedadId={p.id} />

      <Card title="Datos generales" className={styles.full}>
        <div className={styles.campos}>
          <CampoDirecto
            etiqueta="Tipo"
            tipo="opciones"
            obligatorio
            valor={p.tipoPropiedad.codigo}
            opciones={tipos.map((t) => ({ valor: t.codigo, etiqueta: t.etiqueta }))}
            {...campo('tipoPropiedadCodigo')}
          />
          {!esTerreno && (
            <>
              <CampoDirecto
                etiqueta="Ambientes"
                tipo="entero"
                valor={p.ambientes}
                {...campo('ambientes')}
              />
              <CampoDirecto
                etiqueta="Dormitorios"
                tipo="entero"
                valor={p.dormitorios}
                {...campo('dormitorios')}
              />
              <CampoDirecto etiqueta="Baños" tipo="entero" valor={p.banos} {...campo('banos')} />
              <CampoDirecto
                etiqueta="Cocheras"
                tipo="entero"
                valor={p.cocheras}
                {...campo('cocheras')}
              />
              <CampoDirecto
                etiqueta="m² cubiertos"
                tipo="decimal"
                valor={p.m2Cubiertos}
                {...campo('m2Cubiertos')}
              />
            </>
          )}
          <CampoDirecto
            etiqueta="m² totales"
            tipo="decimal"
            valor={p.m2Totales}
            {...campo('m2Totales')}
          />
          {!esTerreno && (
            <CampoDirecto
              etiqueta="Calefacción"
              valor={p.calefaccion}
              sugerencias={CALEFACCION}
              maxLength={120}
              {...campo('calefaccion')}
            />
          )}
        </div>
      </Card>

      {!esTerreno && (
        <Card title="Expensas">
          <div className={styles.campos}>
            <CampoDirecto
              etiqueta="¿Paga expensas?"
              tipo="opciones"
              valor={p.pagaExpensas == null ? '' : p.pagaExpensas ? 'si' : 'no'}
              opciones={[
                { valor: '', etiqueta: 'Sin dato' },
                { valor: 'si', etiqueta: 'Sí' },
                { valor: 'no', etiqueta: 'No' },
              ]}
              onGuardar={(v) => guardar({ pagaExpensas: v === null ? null : v === 'si' })}
            />
            {p.pagaExpensas !== false && (
              <CampoDirecto
                etiqueta="Expensas por mes"
                tipo="decimal"
                valor={p.expensasMonto}
                mostrar={(t) => formatMonto(t.replace(',', '.'), moneda)}
                onGuardar={(v) =>
                  guardar({ expensasMonto: v, expensasMonedaCodigo: v === null ? null : moneda })
                }
              />
            )}
            {p.expensasMonto && (
              <CampoDirecto
                etiqueta="Moneda"
                tipo="opciones"
                obligatorio
                valor={moneda}
                opciones={[
                  { valor: 'ARS', etiqueta: 'Pesos' },
                  { valor: 'USD', etiqueta: 'Dólares' },
                ]}
                {...campo('expensasMonedaCodigo')}
              />
            )}
            <CampoDirecto
              etiqueta="Servicios disponibles"
              className={styles.campoAncho}
              valor={p.servicios}
              maxLength={1000}
              placeholder="Ej. agua, gas natural, luz, internet"
              {...campo('servicios')}
            />
          </div>
        </Card>
      )}

      <Card title={`Ofertas (${ofertas.length})`}>
        <div className={styles.sectionHeader}>
          <span />
          <NuevaOfertaButton propiedadId={p.id} esTerreno={esTerreno} />
        </div>
        <ul className={styles.list}>
          {ofertas.map((oferta) => (
            <li key={oferta.id} className={styles.row}>
              <span>
                <Link href={`/propiedades/ofertas/${oferta.id}`} className={styles.rowTitle}>
                  {oferta.operacion.etiqueta} — {formatMonto(oferta.precio, oferta.moneda.codigo)}
                </Link>
                {!oferta.vigenteHasta && !!oferta.caracteristicas?.length && (
                  <span className={styles.condiciones}>
                    {oferta.caracteristicas
                      .map(({ caracteristica: c }) =>
                        c.codigo === 'amoblado' ? 'Con muebles' : c.etiqueta,
                      )
                      .join(' · ')}
                  </span>
                )}
              </span>
              <Badge
                variant={
                  oferta.vigenteHasta ? 'neutral' : varianteEstado(oferta.estadoPublicacion.codigo)
                }
              >
                {oferta.vigenteHasta ? 'Finalizada' : oferta.estadoPublicacion.etiqueta}
              </Badge>
            </li>
          ))}
          {ofertas.length === 0 && (
            <li className={styles.empty}>Sin Ofertas registradas sobre esta Propiedad.</li>
          )}
        </ul>
      </Card>

      <ServiciosPropiedad propiedad={p} personas={personas} />

      <CaracteristicasPropiedad propiedad={p} />

      <Card title="Ubicación" className={styles.full}>
        <div className={styles.ubicacion}>
          <div className={styles.campos}>
            <CampoDirecto
              etiqueta="Calle"
              obligatorio
              maxLength={200}
              valor={p.direccionCalle}
              {...campo('direccionCalle')}
            />
            <CampoDirecto
              etiqueta="Altura"
              obligatorio
              maxLength={20}
              valor={p.direccionAltura}
              {...campo('direccionAltura')}
            />
            {!esTerreno && (
              <CampoDirecto
                etiqueta="Depto / piso"
                maxLength={40}
                valor={p.direccionUnidad}
                {...campo('direccionUnidad')}
              />
            )}
            <CampoDirecto
              etiqueta="Barrio"
              maxLength={120}
              valor={p.direccionBarrio}
              {...campo('direccionBarrio')}
            />
            <CampoDirecto
              etiqueta="Zona"
              maxLength={120}
              valor={p.direccionZona}
              {...campo('direccionZona')}
            />
          </div>
          <div className={styles.mapEmbed}>
            <iframe
              title={`Mapa de ${direccion}`}
              src={`https://www.google.com/maps?q=${encodeURIComponent(
                p.latitud && p.longitud
                  ? `${p.latitud},${p.longitud}`
                  : `${direccion}, ${p.direccionBarrio ?? p.direccionZona ?? ''}, San Carlos de Bariloche, Argentina`,
              )}&output=embed`}
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
            />
          </div>
        </div>
      </Card>

      {!esTerreno && (
        <Card title="Acceso">
          <div className={styles.camposColumna}>
            <CampoDirecto
              etiqueta="Dónde están las llaves"
              maxLength={1000}
              valor={p.ubicacionLlaves}
              {...campo('ubicacionLlaves')}
            />
            <CampoDirecto
              etiqueta="Cómo entrar"
              tipo="largo"
              maxLength={2000}
              valor={p.instruccionesAcceso}
              {...campo('instruccionesAcceso')}
            />
          </div>
        </Card>
      )}
      <Card title="Notas internas">
        <CampoDirecto
          etiqueta="Notas internas"
          sinEtiqueta
          tipo="largo"
          maxLength={4000}
          placeholder="Solo las ve el equipo"
          valor={p.notasInternas}
          {...campo('notasInternas')}
        />
      </Card>
      <Card title="Descripción" className={styles.full}>
        <CampoDirecto
          etiqueta="Descripción"
          sinEtiqueta
          tipo="largo"
          maxLength={4000}
          placeholder="Texto comercial, para publicar"
          valor={p.descripcion}
          {...campo('descripcion')}
        />
      </Card>
    </div>
  );
}
