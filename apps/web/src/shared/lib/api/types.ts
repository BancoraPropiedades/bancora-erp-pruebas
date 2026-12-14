/**
 * Formas de respuesta de la API del CRM (docs/02_DATABASE_DESIGN.md v1.2).
 * Reflejan lo que cada service de `apps/api` incluye — no son un contrato
 * generado, así que si un `include` cambia en el backend hay que
 * actualizarlos acá a mano.
 */

export interface CatalogoValor {
  id: string;
  codigo: string;
  etiqueta: string;
  orden: number | null;
  activo: boolean;
}

export interface Usuario {
  id: string;
  nombreCompleto: string;
  email: string;
  rolAcceso: string;
}

export type EstadoLiquidacion = 'BORRADOR' | 'CERRADA' | 'PAGADA';

/** Liquidación al propietario (2026-10-10). Importes como string (Decimal de la API). */
export interface Liquidacion {
  id: string;
  propiedadId: string;
  propiedad: {
    id: string;
    direccionCalle: string;
    direccionAltura: string;
    direccionUnidad: string | null;
  };
  contactoId: string;
  contacto: { id: string; nombreCompleto: string; email: string | null; telefono: string | null };
  porcentajeTitularidad: string;
  periodoDesde: string;
  periodoHasta: string;
  estado: EstadoLiquidacion;
  moneda: CatalogoValor;
  /** Pesos por 1 dólar. */
  tipoCambio: string | null;
  comisionPorcentajeAplicada: string | null;
  totalBruto: string;
  totalGastos: string;
  comision: string;
  totalNeto: string;
  faltaTipoCambio: boolean;
  calculadaAt: string;
  cerradaAt: string | null;
  pagadaAt: string | null;
  movimientoId: string | null;
}

export interface LiquidacionCobranzaLinea {
  id: string;
  cobranzaId: string;
  fechaCobro: string;
  concepto: string;
  importe: string;
  monedaCodigo: string;
  importeConvertido: string | null;
  importeImputado: string | null;
  comisionPorcentaje: string;
  comision: string | null;
}

export interface LiquidacionGastoLinea {
  id: string;
  gastoId: string;
  fecha: string;
  concepto: string;
  importe: string;
  monedaCodigo: string;
  importeConvertido: string | null;
  porcentajeResponsablePropietario: string;
  pagador: PagadorGasto;
  seDescuenta: boolean;
  importeImputado: string | null;
}

export interface LiquidacionDetalle extends Liquidacion {
  cobranzas: LiquidacionCobranzaLinea[];
  gastos: LiquidacionGastoLinea[];
  /** Egreso de Tesorería con el que se pagó (nulo si no está pagada o si el neto no era positivo). */
  movimiento: {
    id: string;
    fecha: string;
    importe: string;
    carteraOrigen: { id: string; nombre: string } | null;
  } | null;
}

export interface ResultadoGeneracionLiquidaciones {
  periodo: string;
  creadas: number;
  actualizadas: number;
  yaCerradas: number;
  omitidas: { propiedadId: string; direccion: string; motivo: string }[];
}

export type CategoriaDocumentoPropiedad =
  'ESCRITURA' | 'PLANO' | 'CONTRATO' | 'IMPUESTOS_SERVICIOS' | 'REGLAMENTO' | 'TASACION' | 'OTRO';

/** Documento de una Propiedad (2026-10-10); el archivo se pide a `/propiedades/:id/documentos/:docId/archivo`. */
export interface DocumentoPropiedad {
  id: string;
  categoria: CategoriaDocumentoPropiedad;
  descripcion: string | null;
  nombreOriginal: string;
  mimeType: string;
  tamanoBytes: number;
  createdAt: string;
  subidoPor: { id: string; nombreCompleto: string };
}

/** Entrada de la bitácora de una Propiedad (2026-10-10). Inmutable. */
export interface NotaPropiedad {
  id: string;
  tipo: 'NOTA' | 'CAMBIO_ESTADO';
  texto: string;
  estadoAnterior: EstadoPropiedad | null;
  estadoNuevo: EstadoPropiedad | null;
  createdAt: string;
  /** Su autor la corrigió (2026-11-12); la versión anterior está en el historial. */
  editadaAt: string | null;
  autor: { id: string; nombreCompleto: string };
}

export type TipoInteraccion = 'LLAMADA' | 'WHATSAPP' | 'CORREO' | 'VISITA' | 'REUNION' | 'OTRO';

/** Interacción con un Contacto (2026-11-12). */
export interface Interaccion {
  id: string;
  contactoId: string;
  tipo: TipoInteraccion;
  fecha: string;
  resumen: string;
  createdAt: string;
  editadaAt: string | null;
  autor: { id: string; nombreCompleto: string };
  consulta: {
    id: string;
    observaciones: string | null;
    estado: { etiqueta: string };
    operacionBuscada: { etiqueta: string } | null;
  } | null;
  propiedad: {
    id: string;
    direccionCalle: string;
    direccionAltura: string;
    direccionUnidad: string | null;
  } | null;
}

/** Propiedad vinculada a un Contacto (`GET /propiedades/vinculadas`, 2026-11-12). */
export interface PropiedadVinculada {
  id: string;
  direccionCalle: string;
  direccionAltura: string;
  direccionUnidad: string | null;
  direccionBarrio: string | null;
  estado: EstadoPropiedad;
  portadaId: string | null;
  cantidadDocumentos: number;
  vinculos: { tipo: 'TITULAR' | 'CONTRATO' | 'CONSULTA'; detalle: string }[];
}

/** Usuario tal como lo ve el panel de Usuarios del administrador (`GET /usuarios/gestion`). */
export interface UsuarioGestion extends Usuario {
  debeCambiarPassword: boolean;
  deletedAt: string | null;
  createdAt: string;
  googleCalendarConexion: { googleEmail: string | null } | null;
}

export type RolAcceso = 'administrador' | 'agente' | 'administracion_contable';

export interface AsignacionRol {
  id: string;
  contactoId: string;
  contacto?: Contacto;
  rol: CatalogoValor;
  vigenteDesde: string;
  vigenteHasta: string | null;
}

export interface Contacto {
  id: string;
  tipoPersona: 'FISICA' | 'JURIDICA';
  tipoDocumento?: CatalogoValor;
  numeroDocumento: string;
  /** DNI y CUIT (2026-12-02): independientes, solo dígitos. */
  dni?: string | null;
  cuit?: string | null;
  nombreCompleto: string;
  email: string | null;
  telefono: string | null;
  direccionCalle: string | null;
  direccionAltura: string | null;
  direccionBarrio: string | null;
  direccionZona: string | null;
  notas: string | null;
  /** Cumpleaños (2026-11-18): el año es opcional. */
  nacimientoDia: number | null;
  nacimientoMes: number | null;
  nacimientoAnio: number | null;
  resumenIa: string | null;
  resumenIaGeneradoEn: string | null;
  createdAt: string;
  asignacionesRol?: AsignacionRol[];
  _count?: { consultas: number; conversaciones: number };
}

export type OrigenDato =
  'HUMAN_CONFIRMED' | 'IMPORTED' | 'AI_EXTRACTED' | 'AI_INFERRED' | 'PENDING';

/** Sugerencia de Gemini a partir del texto libre de una Consulta (POST /consultas/extraer) — nunca se persiste tal cual, el agente la revisa antes de crear. */
export interface ConsultaExtraida {
  canalOrigenCodigo: string | null;
  operacionBuscadaCodigo: string | null;
  ubicacionBuscada: string | null;
  presupuestoMonto: number | null;
  presupuestoMonedaCodigo: string | null;
  ambientes: number | null;
  dormitorios: number | null;
  banos: number | null;
  superficieM2: number | null;
  cochera: boolean | null;
  caracteristicasCodigos: string[];
}

export interface ProvenienciaCampo {
  origen: OrigenDato;
  confirmadoPor: string | null;
  confirmadoEn: string | null;
}

export type ProvenienciaCampos = Record<string, ProvenienciaCampo>;

export interface ConsultaCaracteristica {
  caracteristica: CatalogoValor;
}

/**
 * Consulta: qué busca un contacto y su seguimiento comercial (desde
 * 2026-11-18 absorbió al Lead: estado del embudo, agente, prioridad,
 * origen y motivo de pérdida).
 */
export interface Consulta {
  id: string;
  contactoId: string;
  contacto?: Contacto;
  ofertaId: string | null;
  oferta?:
    | (Oferta & {
        propiedad?: {
          id: string;
          direccionCalle: string;
          direccionAltura: string;
          direccionUnidad: string | null;
          direccionBarrio: string | null;
        };
      })
    | null;
  origen: CatalogoValor | null;
  prioridad: CatalogoValor | null;
  agenteAsignadoId: string | null;
  motivoPerdida: CatalogoValor | null;
  cerradoAt: string | null;
  _count?: { interacciones: number };
  fecha: string;
  canalOrigen: CatalogoValor | null;
  operacionBuscada: CatalogoValor | null;
  presupuestoMonto: string | null;
  presupuestoMoneda: CatalogoValor | null;
  ubicacionBuscada: string | null;
  ambientes: number | null;
  dormitorios: number | null;
  banos: number | null;
  superficieM2: string | null;
  cochera: boolean | null;
  observaciones: string | null;
  estado: CatalogoValor;
  proximaAccion: string | null;
  proximaAccionFecha: string | null;
  provenienciaCampos: ProvenienciaCampos | null;
  caracteristicas: ConsultaCaracteristica[];
  createdAt: string;
}

export interface Conversacion {
  id: string;
  contactoId: string;
  contacto?: Contacto;
  canal: CatalogoValor;
  referenciaExterna: string | null;
  updatedAt: string;
  _count?: { mensajes: number };
}

export interface Mensaje {
  id: string;
  conversacionId: string;
  fechaHora: string;
  direccion: 'ENTRANTE' | 'SALIENTE';
  contenido: string | null;
  remitenteUsuarioId: string | null;
  tipoAdjunto: CatalogoValor | null;
  identificadorExterno: string | null;
}

export type EstadoPropiedad = 'DISPONIBLE' | 'RESERVADA' | 'ALQUILADA' | 'VENDIDA' | 'RETIRADA';

export interface Propiedad {
  id: string;
  tipoPropiedad: CatalogoValor;
  /** Cómo la llama el equipo (2026-12-14), ej. "Nuba". */
  tituloInterno?: string | null;
  /** Etiquetas libres para buscarla (2026-12-14). */
  etiquetas?: string[];
  calefaccion?: string | null;
  /** Nulo: sin dato. */
  pagaExpensas?: boolean | null;
  direccionCalle: string;
  direccionAltura: string;
  direccionBarrio: string | null;
  direccionZona: string | null;
  m2Cubiertos: string | null;
  m2Totales: string | null;
  dormitorios: number | null;
  banos: number | null;
  ambientes: number | null;
  cocheras: number | null;
  descripcion: string | null;
  direccionUnidad: string | null;
  expensasMonto: string | null;
  expensasMoneda?: CatalogoValor | null;
  servicios: string | null;
  serviciosCuentas?: PropiedadServicio[];
  ubicacionLlaves: string | null;
  instruccionesAcceso: string | null;
  notasInternas: string | null;
  estado: EstadoPropiedad;
  /** Ej. "glassprop:3954" si vino del feed web. */
  referenciaExterna?: string | null;
  latitud?: string | null;
  longitud?: string | null;
  estadoActualizadoEn: string | null;
  /** Archivada (2026-11-12): fuera del listado y de los selectores. */
  archivadaAt?: string | null;
  createdAt: string;
  ofertas?: Oferta[];
  /** Características físicas del inmueble (2026-10-10); las comerciales están en cada Oferta. */
  caracteristicas?: { caracteristica: CatalogoValor; valor?: string | null }[];
  /** Solo la portada (primera foto); la galería completa se pide con `GET /propiedades/:id/imagenes`. */
  imagenes?: { id: string }[];
  _count?: { ofertas: number; imagenes?: number };
}

/** Servicio con su cuenta (2026-12-14). */
export interface PropiedadServicio {
  id: string;
  servicio: string;
  empresa: string | null;
  numeroCuenta: string | null;
  titular: string | null;
  observaciones: string | null;
}

export interface PropiedadImagen {
  id: string;
  nombreOriginal: string;
  mimeType: string;
  tamanoBytes: number;
  ancho: number | null;
  alto: number | null;
  orden: number;
  createdAt: string;
  /** Relativa a la base de la API — usar `urlFotoPropiedad` para mostrarla. */
  archivoPath: string;
}

export interface Titularidad {
  id: string;
  propiedadId: string;
  contacto: Contacto;
  porcentaje: string;
  vigenteDesde: string;
  vigenteHasta: string | null;
}

export interface ContratoParte {
  id: string;
  contactoId: string;
  contacto: Contacto;
  rolEnContrato: CatalogoValor;
}

export interface ContratoEvento {
  id: string;
  tipoEvento: CatalogoValor;
  fecha: string;
}

export type EstadoContrato = 'vigente' | 'por_vencer' | 'finalizado' | 'rescindido';

export interface AlquilerCondicionEconomica {
  id: string;
  monto: string;
  moneda: CatalogoValor;
  indiceActualizacion: CatalogoValor | null;
  diaVencimiento: number;
  vigenteDesde: string;
  vigenteHasta: string | null;
  /** Aumentos programados (2026-12-02): cada cuántos meses; null = sin aumentos. */
  frecuenciaAjusteMeses?: number | null;
  /** Con porcentaje fijo: el porcentaje de cada aumento. */
  porcentajeAjuste?: string | null;
  /** Si el monto salió de un aumento: cómo se calculó. */
  ajusteDetalle?: string | null;
}

/** Resultado del cálculo de un aumento (lo calcula la API). */
export type PropuestaAumento =
  | { ok: true; factor: number; montoNuevo: number; variacionPct: number; detalle: string }
  | { ok: false; motivo: string };

/** Un aumento que toca (2026-12-02). */
export interface AumentoProximo {
  contratoId: string;
  alquilerId: string;
  propiedad: { id: string; direccionCalle: string; direccionAltura: string; direccionUnidad: string | null };
  inquilinos: string[];
  condicion: {
    id: string;
    monto: string;
    moneda: { codigo: string; etiqueta: string };
    indice: { codigo: string; etiqueta: string } | null;
    frecuenciaMeses: number | null;
    porcentaje: string | null;
    vigenteDesde: string;
  };
  fechaAjuste: string;
  vencido: boolean;
  propuesta: PropuestaAumento;
}

export interface IndiceValor {
  id: string;
  indice: 'ipc' | 'icl';
  fecha: string;
  valor: string;
  fuente: 'datos_gob_ar' | 'bcra' | 'manual';
}

export interface ResumenIndices {
  ipc: { ultimo: IndiceValor | null; valores: IndiceValor[] };
  icl: { ultimo: IndiceValor | null; valores: IndiceValor[] };
  actualizacion: { en: string; ipc: { nuevos: number; error?: string }; icl: { nuevos: number; error?: string } } | null;
}

export interface Alquiler {
  id: string;
  contratoId: string;
  condicionesEconomicas: AlquilerCondicionEconomica[];
}

/** Comisión de la operación a cargo de una parte (2026-12-14). */
export interface ContratoHonorario {
  id: string;
  contactoId: string;
  contacto: { id: string; nombreCompleto: string };
  detalle: string | null;
  porcentaje: string | null;
  base: string | null;
  importe: string;
  moneda: CatalogoValor;
  cuotas: number;
  primerVencimiento: string;
}

export interface Contrato {
  id: string;
  tipoContrato: 'VENTA' | 'LOCACION';
  propiedadId: string;
  propiedad?: Propiedad;
  fechaFirma: string;
  fechaInicio: string | null;
  fechaFin: string | null;
  depositoImporte: string | null;
  depositoMoneda: CatalogoValor | null;
  comisionPorcentaje: string | null;
  /** Comisión (2026-12-02): % del canon, suma fija por mes de alquiler cobrado o sin comisión. */
  comisionTipo?: 'PORCENTAJE' | 'FIJA' | 'UNICA' | 'NINGUNA';
  comisionMonto?: string | null;
  comisionMoneda?: CatalogoValor | null;
  honorarios?: ContratoHonorario[];
  depositoCustodia?: 'PROPIETARIO' | 'INMOBILIARIA' | 'OTRO' | null;
  depositoCustodiaNota?: string | null;
  /** Quiénes se quedan con la comisión y en qué parte (2026-12-10). */
  comisionBeneficiarios?: {
    id: string;
    porcentaje: string;
    contacto: { id: string; nombreCompleto: string };
  }[];
  /** Agenda de cobros del contrato: depósito por persona y comisión de la operación, en cuotas. */
  cobrosProgramados?: CobroProgramado[];
  partes: ContratoParte[];
  eventos: ContratoEvento[];
  alquiler: Alquiler | null;
  estado: EstadoContrato;
}

export interface OfertaCaracteristica {
  caracteristica: CatalogoValor;
}

export interface Oferta {
  id: string;
  propiedadId: string;
  propiedad?: Propiedad;
  operacion: CatalogoValor;
  precio: string;
  moneda: CatalogoValor;
  estadoPublicacion: CatalogoValor;
  codigoReferencia: string | null;
  condicionesComerciales: string | null;
  noNegociables: string | null;
  linkPublicacion: string | null;
  vigenteDesde: string;
  vigenteHasta: string | null;
  caracteristicas: OfertaCaracteristica[];
  createdAt: string;
}

// ---------------------------------------------------------------------------
// Financiero — Slice 1 (docs/03_TECHNICAL_SPEC_FINANCIAL_SLICE_1.md)
// ---------------------------------------------------------------------------

export type AmbitoCartera = 'EMPRESARIAL' | 'PERSONAL';
export type EstadoCartera = 'ACTIVA' | 'INACTIVA';
export type TipoMovimientoFinanciero = 'INGRESO' | 'EGRESO' | 'TRANSFERENCIA' | 'AJUSTE';

/** Cuota de la agenda de cobros (depósito en garantía o comisión única, 2026-12-02). */
export interface CobroProgramado {
  id: string;
  contratoId: string;
  contrato: {
    id: string;
    tipoContrato: 'VENTA' | 'LOCACION';
    propiedad: { id: string; direccionCalle: string; direccionAltura: string; direccionUnidad: string | null } | null;
  };
  contacto: { id: string; nombreCompleto: string; telefono?: string | null };
  concepto: CatalogoValor;
  cuota: number;
  cuotas: number;
  importe: string;
  moneda: CatalogoValor;
  metodoPago: CatalogoValor | null;
  vencimiento: string;
  estado: 'PENDIENTE' | 'COBRADO' | 'ANULADO';
  cobranza: { id: string; fechaCobro: string } | null;
  honorarioId?: string | null;
}

export type EstadoRecibo = 'BORRADOR' | 'EMITIDO' | 'COBRADO' | 'ANULADO';

export interface ReciboItem {
  id: string;
  concepto: CatalogoValor;
  descripcion: string | null;
  periodo: string;
  importe: string;
  cobroProgramado: { id: string; cuota: number; cuotas: number; estado: string } | null;
}

interface ReciboBase {
  id: string;
  /** Nulo mientras es borrador. */
  numero: number | null;
  estado: EstadoRecibo;
  fecha: string;
  propiedad: { id: string; direccionCalle: string; direccionAltura: string; direccionUnidad: string | null } | null;
  pagadorNombre: string;
  moneda: CatalogoValor;
  total: string;
}

/** Recibo en el listado (2026-12-14). */
export interface ReciboResumen extends ReciboBase {
  items: { concepto: { etiqueta: string } }[];
}

export interface Recibo extends ReciboBase {
  contacto: { id: string; nombreCompleto: string; dni: string | null; cuit: string | null; telefono: string | null } | null;
  contrato: { id: string; tipoContrato: 'VENTA' | 'LOCACION' } | null;
  metodoPago: CatalogoValor | null;
  cartera: { id: string; nombre: string } | null;
  observaciones: string | null;
  fechaCobro: string | null;
  anuladoAt: string | null;
  motivoAnulacion: string | null;
  items: ReciboItem[];
}

/** Algo que se puede cobrar: alquiler del mes, expensas o una cuota pendiente. */
export interface SugerenciaRecibo {
  conceptoCodigo: string;
  descripcion: string | null;
  periodo: string;
  importe: number;
  monedaCodigo: string;
  contactoId: string | null;
  cobroProgramadoId: string | null;
  vencimiento: string | null;
  /** Número del recibo emitido y sin cobrar que ya lo incluye. */
  enRecibo: number | null;
}

export interface SugerenciasRecibo {
  mes: string;
  contratos: {
    id: string;
    tipoContrato: 'VENTA' | 'LOCACION';
    fechaFirma: string;
    enCurso: boolean;
    conAlquiler: boolean;
    pagadores: { id: string; nombre: string; rol: string }[];
    items: SugerenciaRecibo[];
  }[];
}

export interface Cartera {
  id: string;
  ambito: AmbitoCartera;
  contactoId: string | null;
  contacto?: Contacto | null;
  tipo: CatalogoValor;
  moneda: CatalogoValor;
  nombre: string;
  estado: EstadoCartera;
  createdAt: string;
  /** Siempre calculado por la API — nunca un dato almacenado (invariante 17 del Domain Model). */
  saldo: string;
}

export interface MovimientoFinanciero {
  id: string;
  tipo: TipoMovimientoFinanciero;
  importe: string;
  moneda: CatalogoValor;
  fecha: string;
  carteraOrigenId: string | null;
  carteraOrigen: Cartera | null;
  carteraDestinoId: string | null;
  carteraDestino: Cartera | null;
  categoria: CatalogoValor | null;
  centroGasto: CatalogoValor | null;
  contacto: Contacto | null;
  propiedad: Propiedad | null;
  contrato: Contrato | null;
  concepto: string | null;
  referenciaExterna: string | null;
  ajustaMovimientoId: string | null;
  ajustaMovimiento: MovimientoFinanciero | null;
  correcciones: MovimientoFinanciero[];
  responsableId: string;
  createdAt: string;
}

// ---------------------------------------------------------------------------
// Financiero — Slice 2 (Cobranza) y Slice 3 (Gasto)
// (docs/03_TECHNICAL_SPEC_FINANCIAL_SLICE_{2,3}.md)
// ---------------------------------------------------------------------------

/**
 * `alquiler`/`contrato` viajan con include plano (ver INCLUDE_COBRANZA en
 * cobranzas.service.ts) — solo escalares propios, sin `propiedad` anidada.
 * No asumir más que `.id` de cualquiera de los dos acá.
 */
export interface Cobranza {
  id: string;
  alquilerId: string | null;
  alquiler: { id: string } | null;
  contratoId: string | null;
  contrato: { id: string } | null;
  importe: string;
  moneda: CatalogoValor;
  fechaCobro: string;
  periodoDevengado: string;
  concepto: CatalogoValor;
  metodoPago: CatalogoValor;
  ajustaCobranzaId: string | null;
  ajustaCobranza: Cobranza | null;
  correcciones: Cobranza[];
  /** Se anuló con su recibo. */
  anuladaAt?: string | null;
  responsableId: string;
  createdAt: string;
}

export type PagadorGasto = 'BANCORA' | 'INQUILINO' | 'PROPIETARIO';

export interface Gasto {
  id: string;
  propiedadId: string;
  propiedad: Propiedad;
  contratoId: string | null;
  contrato: { id: string } | null;
  fecha: string;
  categoria: CatalogoValor | null;
  importe: string;
  moneda: CatalogoValor;
  porcentajeResponsablePropietario: string;
  pagador: PagadorGasto;
  ajustaGastoId: string | null;
  ajustaGasto: Gasto | null;
  correcciones: Gasto[];
  responsableId: string;
  createdAt: string;
}

export type TipoSlidePresentacion = 'portada' | 'contenido' | 'imagen_texto' | 'cierre';

export interface SlideBlueprint {
  tipo: TipoSlidePresentacion;
  etiqueta: string;
}

export interface PlantillaPresentacion {
  id: string;
  nombre: string;
  descripcion: string | null;
  colorPrimario: string;
  colorSecundario: string;
  colorAcento: string;
  fuenteTitulo: string;
  fuenteTexto: string;
  slides: SlideBlueprint[];
  activa: boolean;
  createdAt: string;
}

export type EstadoPresentacion = 'BORRADOR' | 'GENERANDO' | 'LISTA' | 'ERROR';

export interface SlideContenido {
  titulo: string;
  bullets?: string[];
  cuerpo?: string;
}

export interface ContenidoIaPresentacion {
  titulo: string;
  slides: SlideContenido[];
}

export interface Presentacion {
  id: string;
  plantillaId: string;
  plantilla: PlantillaPresentacion;
  titulo: string;
  idea: string;
  estado: EstadoPresentacion;
  contenidoIa: ContenidoIaPresentacion | null;
  archivoKey: string | null;
  errorMensaje: string | null;
  createdAt: string;
}

// ---------------------------------------------------------------------------
// Productividad — Tareas y Agenda (2026-09-22)
// ---------------------------------------------------------------------------

export type EstadoTarea = 'PENDIENTE' | 'EN_PROGRESO' | 'COMPLETADA' | 'CANCELADA';
export type PrioridadTarea = 'BAJA' | 'MEDIA' | 'ALTA';

export interface Tarea {
  id: string;
  titulo: string;
  descripcion: string | null;
  estado: EstadoTarea;
  prioridad: PrioridadTarea;
  asignadoAId: string;
  asignadoA: Usuario;
  fechaVencimiento: string | null;
  /** "Recordarme" con fecha y hora (2026-11-12). */
  recordatorioAt: string | null;
  completadaAt: string | null;
  /** Quién la creó: si es el mismo asignado, es "propia" y la puede editar y cancelar. */
  createdBy: string | null;
  /** Archivada: fuera de la lista, sigue en el resumen (2026-11-12). */
  archivadaAt: string | null;
  contactoId: string | null;
  contacto: Contacto | null;
  propiedadId: string | null;
  propiedad: Propiedad | null;
  contratoId: string | null;
  contrato: { id: string } | null;
  /** Solo las etiquetas activas, ordenadas por nombre. */
  etiquetas: { etiqueta: EtiquetaTareaResumen }[];
  createdAt: string;
}

/** Etiqueta del catálogo compartido de Tareas (2026-10-07). */
export interface EtiquetaTareaResumen {
  id: string;
  nombre: string;
  /** Hex `#rrggbb`. */
  color: string;
  descripcion: string | null;
}

export interface EtiquetaTarea extends EtiquetaTareaResumen {
  archivadaAt: string | null;
  _count: { tareas: number };
}

export type EstadoEventoAgenda =
  'CONFIRMADO' | 'TENTATIVO' | 'CANCELADO' | 'REALIZADO' | 'NO_REALIZADO' | 'REPROGRAMADO';
/** Estados a los que se puede pasar con `PATCH /eventos-agenda/:id/estado` (Reprogramado tiene su propio endpoint). */
export type EstadoEventoAgendaCambiable = Exclude<EstadoEventoAgenda, 'REPROGRAMADO'>;

export interface EstadoGoogleCalendar {
  conectado: boolean;
  googleEmail: string | null;
  /** La conexión incluye el permiso de Google Tasks (las anteriores al 2026-11-17 necesitan reconectar). */
  googleTasks?: boolean;
}

export interface EventoAgenda {
  id: string;
  tipoEvento: CatalogoValor;
  titulo: string;
  descripcion: string | null;
  fechaHora: string;
  duracionMinutos: number | null;
  estado: EstadoEventoAgenda;
  agenteAsignadoId: string;
  agenteAsignado: Usuario;
  resultadoNotas: string | null;
  contactoId: string | null;
  contacto: Contacto | null;
  propiedadId: string | null;
  propiedad: Propiedad | null;
  contratoId: string | null;
  contrato: { id: string } | null;
  createdAt: string;
  /** El evento nació en Google Calendar y se importó a Bancora. */
  origenGoogle?: boolean;
}

export interface ResultadoSincronizacionGoogle {
  conectado: boolean;
  creados: number;
  actualizados: number;
  cancelados: number;
  ultimaSincronizacion: string | null;
}
