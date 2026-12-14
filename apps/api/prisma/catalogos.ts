/**
 * Catálogos gobernados del sistema (docs/02_DATABASE_DESIGN.md §20) —
 * compartidos por el seed de producción (`seed-catalogos.ts`) y el de
 * desarrollo (`seed.ts`). Idempotente: upsert por (tipo, código); nunca
 * borra ni desactiva valores existentes.
 */
import type { PrismaClient } from '@prisma/client';

export const CATALOGOS: Record<string, { codigo: string; etiqueta: string }[]> = {
  tipo_documento: [
    { codigo: 'DNI', etiqueta: 'DNI' },
    { codigo: 'CUIT', etiqueta: 'CUIT' },
    { codigo: 'PASAPORTE', etiqueta: 'Pasaporte' },
    // Contactos captados por WhatsApp u otro canal informal, identificados
    // solo por teléfono hasta que haya un Contrato real que exija DNI/CUIT
    // (docs/01_5_DOMAIN_MODEL.md invariante 1 — sigue exigiendo unicidad,
    // solo que la clave es el teléfono en vez de un documento formal).
    { codigo: 'SIN_DOC', etiqueta: 'Sin documentar' },
  ],
  tipo_propiedad: [
    { codigo: 'casa', etiqueta: 'Casa' },
    { codigo: 'departamento', etiqueta: 'Departamento' },
    { codigo: 'terreno', etiqueta: 'Terreno' },
    { codigo: 'local_comercial', etiqueta: 'Local comercial' },
    { codigo: 'oficina', etiqueta: 'Oficina' },
    { codigo: 'ph', etiqueta: 'PH' },
  ],
  moneda: [
    { codigo: 'USD', etiqueta: 'Dólares' },
    { codigo: 'ARS', etiqueta: 'Pesos argentinos' },
  ],
  origen_lead: [
    { codigo: 'whatsapp', etiqueta: 'WhatsApp' },
    { codigo: 'referido', etiqueta: 'Referido' },
    { codigo: 'portal_inmobiliario', etiqueta: 'Portal inmobiliario' },
    { codigo: 'visita_espontanea', etiqueta: 'Visita espontánea' },
    { codigo: 'redes_sociales', etiqueta: 'Redes sociales' },
  ],
  prioridad_lead: [
    { codigo: 'baja', etiqueta: 'Baja' },
    { codigo: 'media', etiqueta: 'Media' },
    { codigo: 'alta', etiqueta: 'Alta' },
  ],
  motivo_perdida_lead: [
    { codigo: 'presupuesto_insuficiente', etiqueta: 'Presupuesto insuficiente' },
    { codigo: 'eligio_otra_propiedad', etiqueta: 'Eligió otra propiedad' },
    { codigo: 'dejo_de_responder', etiqueta: 'Dejó de responder' },
    { codigo: 'no_calificaba', etiqueta: 'No calificaba' },
    { codigo: 'se_arrepintio', etiqueta: 'Se arrepintió' },
  ],
  // Embudo de la Consulta (2026-11-18: absorbió al Lead). Códigos alineados
  // 1:1 con ESTADO_CONSULTA (src/domains/plataforma/domain/catalogo-tipos.const.ts).
  // Los viejos (estado_lead y en_analisis/satisfecha/cancelada/archivada) quedan
  // inactivos — los desactivó la migración consulta_unificada.
  estado_consulta: [
    { codigo: 'nueva', etiqueta: 'Nueva' },
    { codigo: 'contactada', etiqueta: 'Contactada' },
    { codigo: 'activa', etiqueta: 'Buscando opciones' },
    { codigo: 'propuesta', etiqueta: 'Propuesta' },
    { codigo: 'negociacion', etiqueta: 'Negociación' },
    { codigo: 'ganada', etiqueta: 'Concretada' },
    { codigo: 'perdida', etiqueta: 'Perdida' },
    { codigo: 'pausada', etiqueta: 'Pausada' },
  ],
  // Qué quiere hacer quien consulta (2026-11-24). Alineado con TIPO_OPERACION_CONSULTA.
  operacion_buscada: [
    { codigo: 'compra', etiqueta: 'Compra' },
    { codigo: 'alquiler_permanente', etiqueta: 'Alquiler permanente' },
    { codigo: 'alquiler_temporario', etiqueta: 'Alquiler temporario' },
    { codigo: 'venta', etiqueta: 'Venta' },
    { codigo: 'poner_alquiler', etiqueta: 'Poner en alquiler' },
  ],
  canal_comunicacion: [
    { codigo: 'whatsapp', etiqueta: 'WhatsApp' },
    { codigo: 'telefono', etiqueta: 'Teléfono' },
    { codigo: 'email', etiqueta: 'Email' },
    { codigo: 'presencial', etiqueta: 'Presencial' },
  ],
  tipo_adjunto_mensaje: [
    { codigo: 'imagen', etiqueta: 'Imagen' },
    { codigo: 'documento', etiqueta: 'Documento' },
    { codigo: 'audio', etiqueta: 'Audio' },
    { codigo: 'ubicacion', etiqueta: 'Ubicación' },
  ],
  operacion_oferta: [
    { codigo: 'venta', etiqueta: 'Venta' },
    { codigo: 'alquiler', etiqueta: 'Alquiler' },
  ],
  estado_publicacion_oferta: [
    { codigo: 'borrador', etiqueta: 'Borrador' },
    { codigo: 'publicada', etiqueta: 'Publicada' },
    { codigo: 'pausada', etiqueta: 'Pausada' },
    { codigo: 'retirada', etiqueta: 'Retirada' },
  ],
  caracteristica_propiedad: [
    { codigo: 'pileta', etiqueta: 'Pileta' },
    { codigo: 'parrilla', etiqueta: 'Parrilla' },
    { codigo: 'cochera_cubierta', etiqueta: 'Cochera cubierta' },
    { codigo: 'balcon', etiqueta: 'Balcón' },
    { codigo: 'patio', etiqueta: 'Patio' },
    { codigo: 'calefaccion', etiqueta: 'Calefacción' },
    { codigo: 'vista_al_lago', etiqueta: 'Vista al lago' },
    { codigo: 'amoblado', etiqueta: 'Amoblado' },
    { codigo: 'acepta_mascotas', etiqueta: 'Acepta mascotas' },
    { codigo: 'apto_credito', etiqueta: 'Apto crédito' },
    { codigo: 'seguridad_24hs', etiqueta: 'Seguridad 24hs' },
  ],
  tipo_fuente_importacion: [
    { codigo: 'wasendly_whatsapp', etiqueta: 'WhatsApp (WASendly)' },
    { codigo: 'csv_generico', etiqueta: 'CSV genérico' },
    { codigo: 'manual', etiqueta: 'Carga manual' },
  ],
  clasificacion_importacion: [
    { codigo: 'comercial', etiqueta: 'Comercial' },
    { codigo: 'no_comercial', etiqueta: 'No comercial' },
    { codigo: 'pendiente_revision', etiqueta: 'Pendiente de revisión' },
  ],
  // Vertical slice (docs/02_DATABASE_DESIGN.md v1.3 §31) — Contacto → Asignación de Rol → Titularidad → Contrato → Alquiler.
  rol_contacto: [
    { codigo: 'propietario', etiqueta: 'Propietario' },
    { codigo: 'inquilino', etiqueta: 'Inquilino' },
    { codigo: 'garante', etiqueta: 'Garante' },
    // Roles de referencia de docs/00_PROJECT_VISION.md §5.2 (2026-10-01, módulo 1c).
    { codigo: 'cliente', etiqueta: 'Cliente / Prospecto' },
    { codigo: 'comprador', etiqueta: 'Comprador' },
    { codigo: 'vendedor', etiqueta: 'Vendedor' },
    { codigo: 'proveedor', etiqueta: 'Proveedor' },
    { codigo: 'colega', etiqueta: 'Colega' },
    { codigo: 'escribano', etiqueta: 'Escribano' },
    { codigo: 'arquitecto', etiqueta: 'Arquitecto' },
  ],
  rol_en_contrato: [
    { codigo: 'propietario', etiqueta: 'Propietario' },
    { codigo: 'vendedor', etiqueta: 'Vendedor' },
    { codigo: 'inquilino', etiqueta: 'Inquilino' },
    { codigo: 'comprador', etiqueta: 'Comprador' },
    { codigo: 'garante', etiqueta: 'Garante' },
  ],
  tipo_evento_contractual: [
    { codigo: 'renovacion', etiqueta: 'Renovación' },
    { codigo: 'modificacion', etiqueta: 'Modificación' },
    { codigo: 'rescision', etiqueta: 'Rescisión' },
  ],
  indice_actualizacion: [
    { codigo: 'icl', etiqueta: 'ICL (BCRA)' },
    { codigo: 'ipc', etiqueta: 'IPC (INDEC)' },
    { codigo: 'porcentaje_fijo', etiqueta: 'Porcentaje fijo' },
    { codigo: 'ninguno', etiqueta: 'Sin actualización' },
  ],
  // Financiero — Slice 1 (docs/03_TECHNICAL_SPEC_FINANCIAL_SLICE_1.md).
  tipo_cartera: [
    { codigo: 'cuenta_bancaria', etiqueta: 'Cuenta bancaria' },
    { codigo: 'caja', etiqueta: 'Caja' },
    { codigo: 'otro', etiqueta: 'Otro' },
  ],
  // Mismo catálogo que usarán Gasto y Obligación Financiera en slices futuros (docs/02_DATABASE_DESIGN.md §23.5).
  categoria_movimiento_financiero: [
    { codigo: 'alquiler', etiqueta: 'Alquiler' },
    { codigo: 'comision', etiqueta: 'Comisión' },
    { codigo: 'deposito_garantia', etiqueta: 'Depósito en garantía' },
    { codigo: 'servicios', etiqueta: 'Servicios' },
    { codigo: 'impuestos', etiqueta: 'Impuestos' },
    { codigo: 'mantenimiento', etiqueta: 'Mantenimiento' },
    { codigo: 'gastos_operativos', etiqueta: 'Gastos operativos de Bancora' },
    { codigo: 'liquidacion_propietario', etiqueta: 'Liquidación al propietario' },
    { codigo: 'otro', etiqueta: 'Otro' },
  ],
  centro_gasto: [
    { codigo: 'administracion', etiqueta: 'Administración' },
    { codigo: 'comercial', etiqueta: 'Comercial' },
    { codigo: 'mantenimiento_propiedades', etiqueta: 'Mantenimiento de propiedades' },
    { codigo: 'oficina', etiqueta: 'Oficina' },
  ],
  // Financiero — Slice 2 (docs/03_TECHNICAL_SPEC_FINANCIAL_SLICE_2.md).
  concepto_cobranza: [
    { codigo: 'canon', etiqueta: 'Canon de alquiler' },
    { codigo: 'expensas', etiqueta: 'Expensas' },
    { codigo: 'otro', etiqueta: 'Otro' },
    // 2026-12-02: no van a la liquidación del propietario (no son alquiler).
    { codigo: 'deposito_garantia', etiqueta: 'Depósito en garantía' },
    { codigo: 'comision', etiqueta: 'Comisión / honorarios' },
    // 2026-12-14 (Recibos): como las expensas, se rinde al propietario en la liquidación.
    { codigo: 'servicios', etiqueta: 'Servicios' },
  ],
  metodo_pago: [
    { codigo: 'efectivo', etiqueta: 'Efectivo' },
    { codigo: 'transferencia', etiqueta: 'Transferencia bancaria' },
    { codigo: 'deposito', etiqueta: 'Depósito bancario' },
    { codigo: 'otro', etiqueta: 'Otro' },
  ],
  // Productividad — Tareas y Agenda (2026-09-22). Códigos alineados 1:1 con
  // TIPO_EVENTO_AGENDA (src/domains/plataforma/domain/catalogo-tipos.const.ts).
  tipo_evento_agenda: [
    { codigo: 'visita', etiqueta: 'Visita' },
    { codigo: 'firma', etiqueta: 'Firma' },
    { codigo: 'llamado', etiqueta: 'Llamado' },
    { codigo: 'vencimiento', etiqueta: 'Vencimiento' },
    { codigo: 'reunion', etiqueta: 'Reunión' },
  ],
};

export async function sembrarCatalogos(
  prisma: PrismaClient,
): Promise<Map<string, Map<string, string>>> {
  const idsPorTipo = new Map<string, Map<string, string>>();
  for (const [tipoCodigo, valores] of Object.entries(CATALOGOS)) {
    const tipo = await prisma.catalogoTipo.upsert({
      where: { codigo: tipoCodigo },
      update: {},
      create: { codigo: tipoCodigo },
    });
    const idsPorCodigo = new Map<string, string>();
    for (const [orden, valor] of valores.entries()) {
      const creado = await prisma.catalogoValor.upsert({
        where: { catalogoTipoId_codigo: { catalogoTipoId: tipo.id, codigo: valor.codigo } },
        update: { etiqueta: valor.etiqueta, orden },
        create: { catalogoTipoId: tipo.id, codigo: valor.codigo, etiqueta: valor.etiqueta, orden },
      });
      idsPorCodigo.set(valor.codigo, creado.id);
    }
    idsPorTipo.set(tipoCodigo, idsPorCodigo);
  }
  console.log(`[seed] Catálogos: ${idsPorTipo.size} tipos.`);
  return idsPorTipo;
}
