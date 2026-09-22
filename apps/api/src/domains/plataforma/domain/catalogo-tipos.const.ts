/**
 * Códigos de `catalogo_tipos` que el módulo CRM y sus dominios relacionados
 * necesitan (docs/02_DATABASE_DESIGN.md §29.10 — "trece tipos nuevos, cero
 * tablas nuevas de catálogo"). Vive en Plataforma (dueño de Catálogo,
 * docs/01_SYSTEM_ARCHITECTURE.md §5) — cualquier otro dominio los importa
 * desde acá, nunca repite el código como texto suelto.
 */
export const CATALOGO_TIPOS = {
  TIPO_DOCUMENTO: 'tipo_documento',
  TIPO_PROPIEDAD: 'tipo_propiedad',
  MONEDA: 'moneda',
  ORIGEN_LEAD: 'origen_lead',
  ESTADO_LEAD: 'estado_lead',
  PRIORIDAD_LEAD: 'prioridad_lead',
  MOTIVO_PERDIDA_LEAD: 'motivo_perdida_lead',
  ESTADO_CONSULTA: 'estado_consulta',
  OPERACION_BUSCADA: 'operacion_buscada',
  CANAL_COMUNICACION: 'canal_comunicacion',
  TIPO_ADJUNTO_MENSAJE: 'tipo_adjunto_mensaje',
  OPERACION_OFERTA: 'operacion_oferta',
  ESTADO_PUBLICACION_OFERTA: 'estado_publicacion_oferta',
  CARACTERISTICA_PROPIEDAD: 'caracteristica_propiedad',
  TIPO_FUENTE_IMPORTACION: 'tipo_fuente_importacion',
  CLASIFICACION_IMPORTACION: 'clasificacion_importacion',
  /** Rol de Contacto (docs/01_5_DOMAIN_MODEL.md §1) — distinto de `ROL_EN_CONTRATO` y del Rol de acceso de Usuario. */
  ROL_CONTACTO: 'rol_contacto',
  /** Rol que un Contacto cumple dentro de un Contrato puntual (docs/02_DATABASE_DESIGN.md §6 "contrato_partes") — catálogo distinto de `ROL_CONTACTO`. */
  ROL_EN_CONTRATO: 'rol_en_contrato',
  /** Tipo de evento contractual (docs/02_DATABASE_DESIGN.md §6 "contrato_eventos"). */
  TIPO_EVENTO_CONTRACTUAL: 'tipo_evento_contractual',
  /** Índice de actualización de una condición económica de Alquiler (docs/02_DATABASE_DESIGN.md §6 "alquiler_condiciones_economicas"). */
  INDICE_ACTUALIZACION: 'indice_actualizacion',
  /** Tipo de Cartera (docs/02_DATABASE_DESIGN.md §7 "carteras"; docs/03_TECHNICAL_SPEC_FINANCIAL_SLICE_1.md sección C). */
  TIPO_CARTERA: 'tipo_cartera',
  /** Categoría de un Movimiento Financiero — mismo catálogo que usará Gasto/Obligación Financiera en slices futuros (docs/02_DATABASE_DESIGN.md §7, §23.5). */
  CATEGORIA_MOVIMIENTO_FINANCIERO: 'categoria_movimiento_financiero',
  /** Centro de Gasto de un Movimiento Financiero (docs/02_DATABASE_DESIGN.md §7, §23.5). */
  CENTRO_GASTO: 'centro_gasto',
  /** Concepto de Cobranza (docs/02_DATABASE_DESIGN.md §7 "cobranzas"; docs/03_TECHNICAL_SPEC_FINANCIAL_SLICE_2.md). */
  CONCEPTO_COBRANZA: 'concepto_cobranza',
  /** Método de pago de una Cobranza (docs/02_DATABASE_DESIGN.md §7 "cobranzas"). */
  METODO_PAGO: 'metodo_pago',
  /** Tipo de Evento de Agenda (docs/01_5_DOMAIN_MODEL.md §3; docs/02_DATABASE_DESIGN.md §"eventos_agenda") — abierto a curación de negocio, a diferencia del `estado` de EventoAgenda (estructural, fijo, no es Catálogo). */
  TIPO_EVENTO_AGENDA: 'tipo_evento_agenda',
} as const;

/** Códigos de `rol_contacto` que este vertical slice necesita (docs/02_DATABASE_DESIGN.md v1.3 §31). */
export const ROL_CONTACTO = {
  PROPIETARIO: 'propietario',
  INQUILINO: 'inquilino',
  GARANTE: 'garante',
} as const;

/** Códigos de `rol_en_contrato` (docs/02_DATABASE_DESIGN.md §6). */
export const ROL_EN_CONTRATO = {
  PROPIETARIO: 'propietario',
  VENDEDOR: 'vendedor',
  INQUILINO: 'inquilino',
  COMPRADOR: 'comprador',
  GARANTE: 'garante',
} as const;

/**
 * Valores semilla de `estado_lead` (docs/01_5_DOMAIN_MODEL.md v1.4) — el
 * conjunto es una propuesta de negocio, no una regla arquitectónica; vive
 * acá porque `LeadsService` necesita conocer los códigos para validar
 * transiciones (docs/02_DATABASE_DESIGN.md §29.13, punto 21: la transición
 * válida es una regla de Aplicación, no de la base de datos).
 */
export const ESTADO_LEAD = {
  NUEVO: 'nuevo',
  CONTACTADO: 'contactado',
  CALIFICANDO: 'calificando',
  ACTIVO: 'activo',
  PROPUESTA: 'propuesta',
  NEGOCIACION: 'negociacion',
  CONVERTIDO: 'convertido',
  PERDIDO: 'perdido',
  PAUSADO: 'pausado',
} as const;

export type EstadoLeadCodigo = (typeof ESTADO_LEAD)[keyof typeof ESTADO_LEAD];

export const ESTADO_CONSULTA = {
  NUEVA: 'nueva',
  EN_ANALISIS: 'en_analisis',
  ACTIVA: 'activa',
  SATISFECHA: 'satisfecha',
  CANCELADA: 'cancelada',
  ARCHIVADA: 'archivada',
} as const;

/** Valores semilla de `tipo_evento_agenda` (docs/01_5_DOMAIN_MODEL.md §3). */
export const TIPO_EVENTO_AGENDA = {
  VISITA: 'visita',
  FIRMA: 'firma',
  LLAMADO: 'llamado',
  VENCIMIENTO: 'vencimiento',
  REUNION: 'reunion',
} as const;

export type TipoEventoAgendaCodigo = (typeof TIPO_EVENTO_AGENDA)[keyof typeof TIPO_EVENTO_AGENDA];
