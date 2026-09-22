/**
 * Seed de datos — Bancora ERP/CRM Inmobiliario.
 *
 * Etapa 3 (CRM): datos de desarrollo realistas para poder abrir el
 * prototipo y ver el módulo funcionando (autorización Etapa 3, punto 5).
 * NO son datos reales de clientes — nombres, direcciones y números de
 * documento son ficticios (Bariloche como referencia de zona, igual que el
 * resto del prototipo).
 *
 * Catálogos y Usuarios se siembran con `upsert` (se puede correr de
 * nuevo sin duplicar). El resto de los datos de demo (Contactos, Leads,
 * Consultas, Conversaciones, Propiedades, Ofertas) se siembra una sola vez,
 * guardado detrás de un chequeo: si ya existe algún Lead, se asume que el
 * seed ya corrió y no se vuelve a insertar.
 */
import * as argon2 from 'argon2';
import { DireccionMensaje, PrismaClient, TipoPersona } from '@prisma/client';

const prisma = new PrismaClient();

/**
 * Contraseña de desarrollo compartida por los 3 Usuarios sembrados
 * (feat/auth-mvp). Exclusiva del entorno local — nunca se usa fuera de
 * `pnpm db:seed`; se documenta en el informe de la tarea, no en ningún
 * archivo versionado más allá de este comentario.
 */
const PASSWORD_DEV = 'bancora-dev-2026';

const CATALOGOS: Record<string, { codigo: string; etiqueta: string }[]> = {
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
  // Códigos alineados 1:1 con ESTADO_LEAD (src/domains/plataforma/domain/catalogo-tipos.const.ts).
  estado_lead: [
    { codigo: 'nuevo', etiqueta: 'Nuevo' },
    { codigo: 'contactado', etiqueta: 'Contactado' },
    { codigo: 'calificando', etiqueta: 'Calificando' },
    { codigo: 'activo', etiqueta: 'Activo' },
    { codigo: 'propuesta', etiqueta: 'Propuesta' },
    { codigo: 'negociacion', etiqueta: 'Negociación' },
    { codigo: 'convertido', etiqueta: 'Convertido' },
    { codigo: 'perdido', etiqueta: 'Perdido' },
    { codigo: 'pausado', etiqueta: 'Pausado' },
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
  // Códigos alineados 1:1 con ESTADO_CONSULTA.
  estado_consulta: [
    { codigo: 'nueva', etiqueta: 'Nueva' },
    { codigo: 'en_analisis', etiqueta: 'En análisis' },
    { codigo: 'activa', etiqueta: 'Activa' },
    { codigo: 'satisfecha', etiqueta: 'Satisfecha' },
    { codigo: 'cancelada', etiqueta: 'Cancelada' },
    { codigo: 'archivada', etiqueta: 'Archivada' },
  ],
  operacion_buscada: [
    { codigo: 'venta', etiqueta: 'Venta' },
    { codigo: 'alquiler', etiqueta: 'Alquiler' },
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

async function sembrarCatalogos(): Promise<Map<string, Map<string, string>>> {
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

async function sembrarUsuarios() {
  const datos = [
    { nombreCompleto: 'Sofía Martínez', email: 'sofia.martinez@bancorapropiedades.com.ar', rolAcceso: 'agente' },
    { nombreCompleto: 'Diego Fernández', email: 'diego.fernandez@bancorapropiedades.com.ar', rolAcceso: 'agente' },
    { nombreCompleto: 'Valentina Rossi', email: 'valentina.rossi@bancorapropiedades.com.ar', rolAcceso: 'administrador' },
  ];
  const passwordHash = await argon2.hash(PASSWORD_DEV);
  const usuarios = new Map<string, string>();
  for (const dato of datos) {
    const usuario = await prisma.usuario.upsert({
      where: { email: dato.email },
      update: { nombreCompleto: dato.nombreCompleto, rolAcceso: dato.rolAcceso, passwordHash },
      create: { ...dato, passwordHash },
    });
    usuarios.set(dato.email, usuario.id);
  }
  console.log(`[seed] Usuarios: ${usuarios.size} (contraseña de desarrollo: "${PASSWORD_DEV}").`);
  return usuarios;
}

async function main(): Promise<void> {
  const catalogos = await sembrarCatalogos();
  const usuarios = await sembrarUsuarios();
  const val = (tipo: string, codigo: string): string => {
    const id = catalogos.get(tipo)?.get(codigo);
    if (!id) throw new Error(`[seed] Catálogo "${tipo}.${codigo}" no fue sembrado.`);
    return id;
  };

  const yaSembrado = await prisma.lead.findFirst();
  if (yaSembrado) {
    console.log('[seed] Ya existen Leads — se omite la siembra de datos de demo del CRM (catálogos/usuarios sí se actualizaron).');
    return;
  }

  const sofia = usuarios.get('sofia.martinez@bancorapropiedades.com.ar')!;
  const diego = usuarios.get('diego.fernandez@bancorapropiedades.com.ar')!;

  // ---------------------------------------------------------------------
  // Contactos
  // ---------------------------------------------------------------------
  const mariaFernanda = await prisma.contacto.create({
    data: {
      tipoPersona: TipoPersona.FISICA,
      tipoDocumentoId: val('tipo_documento', 'DNI'),
      numeroDocumento: '28456123',
      nombreCompleto: 'María Fernanda Suárez',
      email: 'mariafer.suarez@gmail.com',
      telefono: '+5492944556677',
      direccionBarrio: 'Melipal',
      direccionZona: 'Bariloche',
    },
  });
  const jorgeAndres = await prisma.contacto.create({
    data: {
      tipoPersona: TipoPersona.FISICA,
      tipoDocumentoId: val('tipo_documento', 'DNI'),
      numeroDocumento: '31789456',
      nombreCompleto: 'Jorge Andrés Bianchi',
      email: 'jorge.bianchi@hotmail.com',
      telefono: '+5492944112233',
      direccionZona: 'Bariloche',
    },
  });
  const luciaPaz = await prisma.contacto.create({
    data: {
      tipoPersona: TipoPersona.FISICA,
      tipoDocumentoId: val('tipo_documento', 'DNI'),
      numeroDocumento: '35102847',
      nombreCompleto: 'Lucía Paz Herrera',
      telefono: '+5492944998877',
      direccionZona: 'Bariloche',
    },
  });
  const inversoraDelSur = await prisma.contacto.create({
    data: {
      tipoPersona: TipoPersona.JURIDICA,
      tipoDocumentoId: val('tipo_documento', 'CUIT'),
      numeroDocumento: '30712345678',
      nombreCompleto: 'Inversora del Sur SRL',
      email: 'contacto@inversoradelsur.com.ar',
      telefono: '+5492944334455',
      direccionZona: 'Bariloche',
    },
  });
  const anaBelen = await prisma.contacto.create({
    data: {
      tipoPersona: TipoPersona.FISICA,
      tipoDocumentoId: val('tipo_documento', 'DNI'),
      numeroDocumento: '40233114',
      nombreCompleto: 'Ana Belén Ríos',
      telefono: '+5492944667788',
      direccionZona: 'Bariloche',
    },
  });
  console.log('[seed] Contactos: 5.');

  // ---------------------------------------------------------------------
  // Leads — María Fernanda tiene DOS Leads simultáneos activos (docs/01_5_DOMAIN_MODEL.md
  // v1.4: un Contacto puede tener varios Leads activos a la vez, sin unicidad).
  // ---------------------------------------------------------------------
  const leadMariaFernandaDepto = await prisma.lead.create({
    data: {
      contactoId: mariaFernanda.id,
      origenId: val('origen_lead', 'whatsapp'),
      estadoId: val('estado_lead', 'activo'),
      prioridadId: val('prioridad_lead', 'alta'),
      agenteAsignadoId: sofia,
      createdBy: sofia,
      updatedBy: sofia,
    },
  });
  const leadMariaFernandaTerreno = await prisma.lead.create({
    data: {
      contactoId: mariaFernanda.id,
      origenId: val('origen_lead', 'visita_espontanea'),
      estadoId: val('estado_lead', 'calificando'),
      prioridadId: val('prioridad_lead', 'media'),
      agenteAsignadoId: sofia,
      createdBy: sofia,
      updatedBy: sofia,
    },
  });
  const leadJorgeAndres = await prisma.lead.create({
    data: {
      contactoId: jorgeAndres.id,
      origenId: val('origen_lead', 'referido'),
      estadoId: val('estado_lead', 'convertido'),
      prioridadId: val('prioridad_lead', 'alta'),
      agenteAsignadoId: diego,
      cerradoAt: new Date('2026-08-10'),
      createdBy: diego,
      updatedBy: diego,
    },
  });
  await prisma.lead.create({
    data: {
      contactoId: luciaPaz.id,
      origenId: val('origen_lead', 'portal_inmobiliario'),
      estadoId: val('estado_lead', 'perdido'),
      motivoPerdidaId: val('motivo_perdida_lead', 'dejo_de_responder'),
      agenteAsignadoId: diego,
      cerradoAt: new Date('2026-08-15'),
      createdBy: diego,
      updatedBy: diego,
    },
  });
  const leadInversora = await prisma.lead.create({
    data: {
      contactoId: inversoraDelSur.id,
      origenId: val('origen_lead', 'redes_sociales'),
      estadoId: val('estado_lead', 'pausado'),
      prioridadId: val('prioridad_lead', 'media'),
      agenteAsignadoId: sofia,
      createdBy: sofia,
      updatedBy: sofia,
    },
  });
  console.log('[seed] Leads: 5 (María Fernanda Suárez tiene 2 simultáneos).');

  // ---------------------------------------------------------------------
  // Propiedades + Ofertas — una misma Propiedad con venta y alquiler
  // coexistiendo (docs/02_DATABASE_DESIGN.md §29.6).
  // ---------------------------------------------------------------------
  const casaMelipal = await prisma.propiedad.create({
    data: {
      tipoPropiedadId: val('tipo_propiedad', 'casa'),
      direccionCalle: 'Melipal',
      direccionAltura: '1450',
      direccionBarrio: 'Melipal',
      direccionZona: 'Bariloche',
      m2Cubiertos: 145,
      m2Totales: 320,
      dormitorios: 3,
      banos: 2,
      ambientes: 5,
      cocheras: 2,
      descripcion: 'Casa de dos plantas con vista parcial al lago, a 5 cuadras del centro cívico de Melipal.',
    },
  });
  const deptoCentro = await prisma.propiedad.create({
    data: {
      tipoPropiedadId: val('tipo_propiedad', 'departamento'),
      direccionCalle: 'Av. Bustillo',
      direccionAltura: '3200',
      direccionBarrio: 'Km 3',
      direccionZona: 'Bariloche',
      m2Cubiertos: 62,
      dormitorios: 2,
      banos: 1,
      ambientes: 3,
      cocheras: 1,
      descripcion: 'Departamento con balcón y vista al lago, a metros de la costanera.',
    },
  });
  const terrenoLimay = await prisma.propiedad.create({
    data: {
      tipoPropiedadId: val('tipo_propiedad', 'terreno'),
      direccionCalle: 'Ruta 82',
      direccionAltura: 's/n',
      direccionBarrio: 'Villa Los Coihues',
      direccionZona: 'Bariloche',
      m2Totales: 1200,
      descripcion: 'Terreno con bosque nativo, apto para construcción, cercano al río Limay.',
    },
  });

  const ofertaVentaCasaMelipal = await prisma.oferta.create({
    data: {
      propiedadId: casaMelipal.id,
      operacionId: val('operacion_oferta', 'venta'),
      precio: 185000,
      monedaId: val('moneda', 'USD'),
      estadoPublicacionId: val('estado_publicacion_oferta', 'publicada'),
      codigoReferencia: 'CASA-MEL-01',
      vigenteDesde: new Date('2026-06-01'),
      createdBy: sofia,
      updatedBy: sofia,
      caracteristicas: {
        create: [
          { caracteristicaId: val('caracteristica_propiedad', 'cochera_cubierta'), createdBy: sofia },
          { caracteristicaId: val('caracteristica_propiedad', 'parrilla'), createdBy: sofia },
          { caracteristicaId: val('caracteristica_propiedad', 'vista_al_lago'), createdBy: sofia },
        ],
      },
    },
  });
  const ofertaAlquilerDeptoCentro = await prisma.oferta.create({
    data: {
      propiedadId: deptoCentro.id,
      operacionId: val('operacion_oferta', 'alquiler'),
      precio: 420000,
      monedaId: val('moneda', 'ARS'),
      estadoPublicacionId: val('estado_publicacion_oferta', 'publicada'),
      codigoReferencia: 'DEPTO-KM3-02',
      condicionesComerciales: 'Alquiler temporario, mínimo 3 meses.',
      vigenteDesde: new Date('2026-07-01'),
      createdBy: diego,
      updatedBy: diego,
      caracteristicas: {
        create: [
          { caracteristicaId: val('caracteristica_propiedad', 'balcon'), createdBy: diego },
          { caracteristicaId: val('caracteristica_propiedad', 'amoblado'), createdBy: diego },
          { caracteristicaId: val('caracteristica_propiedad', 'vista_al_lago'), createdBy: diego },
        ],
      },
    },
  });
  // Misma Propiedad (deptoCentro) también en venta: coexistencia venta+alquiler.
  await prisma.oferta.create({
    data: {
      propiedadId: deptoCentro.id,
      operacionId: val('operacion_oferta', 'venta'),
      precio: 98000,
      monedaId: val('moneda', 'USD'),
      estadoPublicacionId: val('estado_publicacion_oferta', 'borrador'),
      codigoReferencia: 'DEPTO-KM3-02-V',
      vigenteDesde: new Date('2026-08-01'),
      createdBy: diego,
      updatedBy: diego,
    },
  });
  await prisma.oferta.create({
    data: {
      propiedadId: terrenoLimay.id,
      operacionId: val('operacion_oferta', 'venta'),
      precio: 65000,
      monedaId: val('moneda', 'USD'),
      estadoPublicacionId: val('estado_publicacion_oferta', 'publicada'),
      codigoReferencia: 'TERR-LIM-03',
      vigenteDesde: new Date('2026-05-15'),
      createdBy: sofia,
      updatedBy: sofia,
    },
  });
  console.log('[seed] Propiedades: 3. Ofertas: 4 (venta+alquiler coexistiendo sobre la misma Propiedad).');

  // ---------------------------------------------------------------------
  // Consultas — con y sin Lead, proveniencia variada, una con interés
  // explícito en una Oferta (docs/01_SYSTEM_ARCHITECTURE.md §7.5).
  // ---------------------------------------------------------------------
  await prisma.consulta.create({
    data: {
      contactoId: mariaFernanda.id,
      leadId: leadMariaFernandaDepto.id,
      fecha: new Date('2026-08-05'),
      canalOrigenId: val('canal_comunicacion', 'whatsapp'),
      operacionBuscadaId: val('operacion_buscada', 'venta'),
      presupuestoMonto: 190000,
      presupuestoMonedaId: val('moneda', 'USD'),
      ubicacionBuscada: 'Melipal o Km 3',
      dormitorios: 3,
      banos: 2,
      cochera: true,
      estadoId: val('estado_consulta', 'activa'),
      ofertaId: ofertaVentaCasaMelipal.id,
      proximaAccion: 'Coordinar visita a la propiedad',
      proximaAccionFecha: new Date('2026-08-28'),
      // Proveniencia: datos extraídos de un mensaje de WhatsApp por una
      // automatización (docs/00_6_DATA_PHILOSOPHY.md §18.6) — todavía sin
      // confirmar por una persona, salvo el presupuesto que sí fue
      // confirmado en la llamada de seguimiento.
      provenienciaCampos: {
        operacionBuscadaId: { origen: 'AI_EXTRACTED', confirmadoPor: null, confirmadoEn: null },
        ubicacionBuscada: { origen: 'AI_INFERRED', confirmadoPor: null, confirmadoEn: null },
        dormitorios: { origen: 'AI_EXTRACTED', confirmadoPor: null, confirmadoEn: null },
        presupuestoMonto: { origen: 'HUMAN_CONFIRMED', confirmadoPor: sofia, confirmadoEn: '2026-08-06T14:00:00.000Z' },
      },
      createdBy: sofia,
      updatedBy: sofia,
      caracteristicas: {
        create: [
          { caracteristicaId: val('caracteristica_propiedad', 'vista_al_lago'), createdBy: sofia },
          { caracteristicaId: val('caracteristica_propiedad', 'parrilla'), createdBy: sofia },
        ],
      },
    },
  });
  await prisma.consulta.create({
    data: {
      contactoId: mariaFernanda.id,
      leadId: leadMariaFernandaTerreno.id,
      fecha: new Date('2026-08-12'),
      canalOrigenId: val('canal_comunicacion', 'presencial'),
      operacionBuscadaId: val('operacion_buscada', 'venta'),
      ubicacionBuscada: 'Zona río Limay',
      estadoId: val('estado_consulta', 'en_analisis'),
      observaciones: 'Quiere terreno con bosque para construir en 2-3 años, sin apuro.',
      provenienciaCampos: {
        operacionBuscadaId: { origen: 'HUMAN_CONFIRMED', confirmadoPor: sofia, confirmadoEn: '2026-08-12T11:00:00.000Z' },
        ubicacionBuscada: { origen: 'HUMAN_CONFIRMED', confirmadoPor: sofia, confirmadoEn: '2026-08-12T11:00:00.000Z' },
      },
      createdBy: sofia,
      updatedBy: sofia,
    },
  });
  await prisma.consulta.create({
    data: {
      contactoId: jorgeAndres.id,
      leadId: leadJorgeAndres.id,
      fecha: new Date('2026-07-20'),
      canalOrigenId: val('canal_comunicacion', 'telefono'),
      operacionBuscadaId: val('operacion_buscada', 'alquiler'),
      presupuestoMonto: 450000,
      presupuestoMonedaId: val('moneda', 'ARS'),
      estadoId: val('estado_consulta', 'satisfecha'),
      ofertaId: ofertaAlquilerDeptoCentro.id,
      createdBy: diego,
      updatedBy: diego,
    },
  });
  await prisma.consulta.create({
    data: {
      contactoId: inversoraDelSur.id,
      leadId: leadInversora.id,
      fecha: new Date('2026-08-01'),
      canalOrigenId: val('canal_comunicacion', 'email'),
      operacionBuscadaId: val('operacion_buscada', 'venta'),
      presupuestoMonto: 200000,
      presupuestoMonedaId: val('moneda', 'USD'),
      ubicacionBuscada: 'Terrenos con more de 1000m2',
      estadoId: val('estado_consulta', 'activa'),
      provenienciaCampos: {
        ubicacionBuscada: { origen: 'IMPORTED', confirmadoPor: null, confirmadoEn: null },
      },
      createdBy: sofia,
      updatedBy: sofia,
    },
  });
  // Consulta SIN Lead (docs/01_5_DOMAIN_MODEL.md v1.4): una necesidad
  // suelta, todavía no calificada como oportunidad.
  await prisma.consulta.create({
    data: {
      contactoId: anaBelen.id,
      leadId: null,
      fecha: new Date('2026-08-24'),
      canalOrigenId: val('canal_comunicacion', 'whatsapp'),
      operacionBuscadaId: val('operacion_buscada', 'alquiler'),
      ubicacionBuscada: 'Centro',
      estadoId: val('estado_consulta', 'nueva'),
      provenienciaCampos: {
        operacionBuscadaId: { origen: 'AI_EXTRACTED', confirmadoPor: null, confirmadoEn: null },
        ubicacionBuscada: { origen: 'AI_INFERRED', confirmadoPor: null, confirmadoEn: null },
      },
      createdBy: sofia,
      updatedBy: sofia,
    },
  });
  console.log('[seed] Consultas: 5 (una sin Lead, una con interés explícito por Oferta, proveniencia variada).');

  // ---------------------------------------------------------------------
  // Conversaciones + Mensajes — un mensaje saliente histórico sin agente
  // conocido (remitente nunca inferido — docs/02_DATABASE_DESIGN.md §29.4).
  // ---------------------------------------------------------------------
  const conversacionMariaFernanda = await prisma.conversacion.create({
    data: {
      contactoId: mariaFernanda.id,
      canalId: val('canal_comunicacion', 'whatsapp'),
      referenciaExterna: 'wasendly-chat-0142',
      createdBy: sofia,
      updatedBy: sofia,
    },
  });
  await prisma.mensaje.createMany({
    data: [
      {
        conversacionId: conversacionMariaFernanda.id,
        fechaHora: new Date('2026-08-05T10:03:00.000Z'),
        direccion: DireccionMensaje.ENTRANTE,
        contenido: 'Hola, vi la casa de Melipal publicada, ¿todavía está disponible?',
      },
      {
        conversacionId: conversacionMariaFernanda.id,
        fechaHora: new Date('2026-08-05T10:15:00.000Z'),
        direccion: DireccionMensaje.SALIENTE,
        contenido: 'Hola María Fernanda, sí, está disponible. ¿Coordinamos una visita esta semana?',
        remitenteUsuarioId: sofia,
      },
      {
        // Histórico importado del export de WhatsApp: se sabe que fue un
        // mensaje saliente de la inmobiliaria, pero no de qué persona —
        // remitente NULL, nunca inferido (invariante 23).
        conversacionId: conversacionMariaFernanda.id,
        fechaHora: new Date('2026-03-02T16:40:00.000Z'),
        direccion: DireccionMensaje.SALIENTE,
        contenido: 'Gracias por contactarnos, en breve te responde uno de nuestros agentes.',
        remitenteUsuarioId: null,
        identificadorExterno: 'wasendly-msg-histórico-9931',
      },
    ],
  });

  const conversacionJorgeAndres = await prisma.conversacion.create({
    data: { contactoId: jorgeAndres.id, canalId: val('canal_comunicacion', 'telefono'), createdBy: diego, updatedBy: diego },
  });
  await prisma.mensaje.create({
    data: {
      conversacionId: conversacionJorgeAndres.id,
      fechaHora: new Date('2026-07-20T09:00:00.000Z'),
      direccion: DireccionMensaje.SALIENTE,
      contenido: 'Llamada de seguimiento: confirmó la firma del contrato de alquiler.',
      remitenteUsuarioId: diego,
    },
  });
  console.log('[seed] Conversaciones: 2. Mensajes: 4 (uno saliente sin agente conocido).');
}

main()
  .catch((error: unknown) => {
    console.error('[seed] Error al ejecutar el seed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
