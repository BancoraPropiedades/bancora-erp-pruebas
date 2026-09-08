/* =========================================================
   Bancora Propiedades — Datos ficticios (in-memory)
   Todo el "backend" de este prototipo vive acá. Sin persistencia,
   sin red: se reinicia al recargar la página.

   Las direcciones de Propiedades usan calles y barrios reales de
   San Carlos de Bariloche (incluye 4 direcciones puntuales provistas
   por Bancora: Beschtedt al 100, Palacios al 400, Don Bosco al 1300
   y De los Carpinteros al 5200). El resto de los datos (propietarios,
   inquilinos, importes, fechas) son ficticios, coherentes entre sí,
   armados para representar el flujo real de negocio de principio a fin.
   ========================================================= */
(function (global) {
  "use strict";

  /* ---------------- Fotografía (Unsplash, licencia libre — identidad Bariloche/Patagonia) ---------------- */
  const FOTO_ID = {
    montana:     "1589836106091-4d33bb027708", // Nahuel Huapi / cordillera — San Carlos de Bariloche (Jeffrey Eisen)
    bosque:      "1554488311-f069a542e3dc",    // bosque nevado, vista aérea — Bariloche (Geronimo Giqueaux)
    cabania:     "1588170891795-113877f741ff", // cabaña de troncos en el bosque (Alex Lian)
    casaModerna: "1758448756207-54505680d130", // casa moderna, piedra y vidrio (Aalo Lens)
    living:      "1761319914911-71b059a655d8", // living con hogar a leña (Clay Banks)
    cocina:      "1759239572496-4ec13e7643d6", // cocina moderna en madera (Clay Banks)
    dormitorio:  "1692386550366-ab5e50ba3b51", // dormitorio con vista a la montaña (Brittani Burns)
  };
  function foto(key, w, h) {
    return `https://images.unsplash.com/photo-${FOTO_ID[key] || FOTO_ID.montana}?w=${w || 1200}&h=${h || 860}&fit=crop&auto=format&q=75`;
  }

  const propietarios = [
    { id: "PR-01", nombre: "Marcelo Fassi",        dni: "24.881.203", telefono: "+54 9 294 415-2201", email: "marcelo.fassi@gmail.com",  cbu: "0720045888000012345678", fechaAlta: "2022-03-11" },
    { id: "PR-02", nombre: "Lucía Beroiz",          dni: "27.114.552", telefono: "+54 9 294 456-3390", email: "lucia.beroiz@hotmail.com", cbu: "0110599520000034129087", fechaAlta: "2021-11-02" },
    { id: "PR-03", nombre: "Andrés Kowalski",       dni: "22.309.871", telefono: "+54 9 294 462-7715", email: "a.kowalski@outlook.com",   cbu: "0170357220000056781234", fechaAlta: "2023-01-19" },
    { id: "PR-04", nombre: "Familia Iturralde",     dni: "30.219.004", telefono: "+54 9 294 440-8821", email: "iturralde.prop@gmail.com", cbu: "0290134510000078234561", fechaAlta: "2020-07-08" },
    { id: "PR-05", nombre: "Carla Zambrano",        dni: "31.887.410", telefono: "+54 9 294 471-9002", email: "carlazambrano@gmail.com",  cbu: "0720045888000098761234", fechaAlta: "2023-06-27" },
    { id: "PR-06", nombre: "Gustavo Peña Aguirre",  dni: "18.902.334", telefono: "+54 9 294 452-1187", email: "gustavopa@gmail.com",      cbu: "0110599520000011223344", fechaAlta: "2019-09-14" },
    { id: "PR-07", nombre: "Bettina Hoffmann",      dni: "26.774.109", telefono: "+54 9 294 460-5543", email: "b.hoffmann@yahoo.com.ar",  cbu: "0170357220000099887766", fechaAlta: "2022-12-05" },
    { id: "PR-08", nombre: "Rodrigo Millán",        dni: "33.401.229", telefono: "+54 9 294 481-3320", email: "rodrigomillan@gmail.com",  cbu: "0290134510000055667788", fechaAlta: "2024-02-14" },
  ];

  const inquilinos = [
    { id: "IN-01", nombre: "Julieta Ferreyra",   dni: "35.221.098", telefono: "+54 9 294 490-1123", email: "julieta.ferreyra@gmail.com", estadoPago: "Al día",     fechaIngreso: "2023-03-01" },
    { id: "IN-02", nombre: "Nicolás Sepúlveda",  dni: "34.887.221", telefono: "+54 9 294 477-2290", email: "nico.sepulveda@gmail.com",   estadoPago: "Al día",     fechaIngreso: "2022-11-15" },
    { id: "IN-03", nombre: "Familia Roldán",     dni: "29.114.665", telefono: "+54 9 294 455-8871", email: "roldan.familia@hotmail.com", estadoPago: "Atrasado",   fechaIngreso: "2021-06-01" },
    { id: "IN-04", nombre: "Estudio Contable Vega & Asoc.", dni: "30-71234567-9", telefono: "+54 9 294 466-0021", email: "administracion@vegayasoc.com.ar", estadoPago: "Al día", fechaIngreso: "2024-03-01" },
    { id: "IN-05", nombre: "Micaela Suárez",     dni: "37.902.114", telefono: "+54 9 294 412-9987", email: "mica.suarez@gmail.com",      estadoPago: "Pendiente",  fechaIngreso: "2024-01-05" },
    { id: "IN-06", nombre: "Tomás Bianchi",      dni: "36.550.887", telefono: "+54 9 294 445-3312", email: "tomas.bianchi@outlook.com",  estadoPago: "Al día",     fechaIngreso: "2023-08-20" },
    { id: "IN-07", nombre: "Café del Bosque S.R.L.", dni: "30-70998812-3", telefono: "+54 9 294 433-7765", email: "info@cafedelbosque.com.ar", estadoPago: "Al día", fechaIngreso: "2019-10-01" },
    { id: "IN-08", nombre: "Pedro Almonacid",    dni: "32.114.008", telefono: "+54 9 294 488-1256", email: "p.almonacid@gmail.com",      estadoPago: "Atrasado",   fechaIngreso: "2022-05-18" },
  ];

  const proveedores = [
    { id: "PV-01", nombre: "Gasistas Patagonia S.R.L.",        rubro: "Gas y calefacción", telefono: "+54 9 294 420-1010", email: "administracion@gasistaspatagonia.com.ar" },
    { id: "PV-02", nombre: "Plomería Andina",                   rubro: "Plomería",          telefono: "+54 9 294 420-2020", email: "contacto@plomeriaandina.com.ar" },
    { id: "PV-03", nombre: "ElectroSur Bariloche",              rubro: "Electricidad",      telefono: "+54 9 294 420-3030", email: "electrosur@gmail.com" },
    { id: "PV-04", nombre: "Vidrios y Aberturas del Sur",       rubro: "Aberturas",         telefono: "+54 9 294 420-4040", email: "ventas@aberturasdelsur.com.ar" },
    { id: "PV-05", nombre: "Fumigaciones Nahuel Huapi",         rubro: "Mantenimiento general", telefono: "+54 9 294 420-5050", email: "info@fumigacionesnh.com.ar" },
    { id: "PV-06", nombre: "Pinturería y Terminaciones Cordillera", rubro: "Pintura y terminaciones", telefono: "+54 9 294 420-6060", email: "cordillera.pinturas@gmail.com" },
  ];

  // Calles y barrios reales de San Carlos de Bariloche.
  const barrios = ["Melipal", "Belgrano", "Villa Los Coihues", "Katterfeld", "Centro Cívico", "Playa Bonita", "Lago Gutiérrez", "Cerro Otto", "Las Victorias", "Villa Turismo", "Circuito Chico", "Rincón Bonito", "Centro", "La Cascada"];
  const calles = ["Av. Bustillo", "Av. Pioneros", "Elflein", "Onelli", "Mitre", "Moreno", "Palacios", "Beschtedt", "Rolando", "Quaglia", "Juramento", "Los Notros", "Los Radales", "Neumeyer", "Don Bosco", "De los Carpinteros"];

  const CARAC_TIPO = {
    "Casa": ["Calefacción central", "Estufa a leña", "Cochera cubierta", "Parrilla", "Jardín parquizado", "Vista a la montaña"],
    "Departamento": ["Calefacción individual", "Balcón", "Cochera", "Baulera", "Amenities del edificio"],
    "Cabaña": ["Estufa a leña", "Deck de madera", "Vista al bosque", "Hidromasaje", "Parrilla exterior"],
    "Terreno": ["Bosque nativo", "Apto para construcción", "Acceso vehicular todo el año", "Vista panorámica"],
    "Local Comercial": ["Vidriera a la calle", "Baño instalado", "Depósito", "Alta afluencia peatonal"],
  };
  const SERVICIOS_TIPO = {
    "Casa": ["Gas natural", "Agua corriente", "Luz trifásica", "Internet de fibra óptica"],
    "Departamento": ["Gas natural", "Agua corriente", "Internet de fibra óptica", "Portero eléctrico"],
    "Cabaña": ["Gas envasado", "Agua de pozo", "Generador de respaldo", "Internet satelital"],
    "Terreno": ["Acceso a red eléctrica", "Agua de red a metros"],
    "Local Comercial": ["Gas natural", "Trifásica", "Internet de fibra óptica"],
  };
  const POOL_TIPO = {
    "Casa": ["casaModerna", "living", "cocina", "dormitorio", "cabania"],
    "Departamento": ["casaModerna", "cocina", "living", "dormitorio"],
    "Cabaña": ["cabania", "living", "dormitorio", "cocina"],
    "Terreno": ["bosque", "montana"],
    "Local Comercial": ["casaModerna", "cocina", "living"],
  };

  function enrichPropiedad(p, overrides) {
    const pool = POOL_TIPO[p.tipo] || POOL_TIPO.Casa;
    const galeria = (overrides && overrides.galeria) || pool.map((k) => foto(k));
    const base = {
      codigo: "BAN-" + p.id.split("-")[1],
      ambientes: p.tipo === "Terreno" ? 0 : (p.dormitorios || 0) + 1,
      fotoPortada: foto(pool[0]),
      galeria,
      caracteristicas: CARAC_TIPO[p.tipo] || [],
      servicios: SERVICIOS_TIPO[p.tipo] || [],
      descripcion: `${p.tipo} en ${p.operacion === "Venta" ? "venta" : "alquiler"} ubicad${/^(Casa|Cabaña)$/.test(p.tipo) ? "a" : "o"} en ${p.barrio}, San Carlos de Bariloche. Una propiedad administrada por Bancora Propiedades, con la cercanía y transparencia que caracteriza a la inmobiliaria en toda la gestión.`,
    };
    return Object.assign(base, p, overrides || {});
  }

  const propiedadesRaw = [
    { id: "PP-101", titulo: "Casa de Montaña con Vista al Lago", tipo: "Casa",      operacion: "Venta",    direccion: `${calles[0]} km 11.5`, barrio: barrios[6],  estado: "Disponible", precio: 285000, moneda: "USD", dormitorios: 4, banos: 3, m2Cubiertos: 210, m2Total: 1200, propietarioId: "PR-01", destacada: true,  publicadoEn: "2024-11-02" },
    { id: "PP-102", titulo: "Departamento Céntrico a Estrenar",   tipo: "Departamento", operacion: "Venta", direccion: `${calles[4]} 450`,       barrio: barrios[4],  estado: "Reservada",  precio: 98000,  moneda: "USD", dormitorios: 2, banos: 1, m2Cubiertos: 62,  m2Total: 62,   propietarioId: "PR-02", destacada: false, publicadoEn: "2024-09-18" },
    { id: "PP-103", titulo: "Cabaña Villa Los Coihues",           tipo: "Cabaña",    operacion: "Alquiler", direccion: `${calles[11]} 88`,      barrio: barrios[2],  estado: "Alquilada",  precio: 480000, moneda: "ARS", dormitorios: 3, banos: 2, m2Cubiertos: 95,  m2Total: 400,  propietarioId: "PR-03", destacada: true,  publicadoEn: "2023-05-10" },
    { id: "PP-104", titulo: "Terreno con Bosque Nativo",          tipo: "Terreno",   operacion: "Venta",    direccion: `${calles[1]} km 18`,     barrio: barrios[10], estado: "Disponible", precio: 145000, moneda: "USD", dormitorios: 0, banos: 0, m2Cubiertos: 0,   m2Total: 4200, propietarioId: "PR-04", destacada: true,  publicadoEn: "2024-06-30" },
    { id: "PP-105", titulo: "Local Comercial Zona Centro",        tipo: "Local Comercial", operacion: "Alquiler", direccion: `${calles[5]} 623`, barrio: barrios[4], estado: "Alquilada", precio: 620000, moneda: "ARS", dormitorios: 0, banos: 1, m2Cubiertos: 80, m2Total: 80, propietarioId: "PR-06", destacada: false, publicadoEn: "2022-08-14" },
    { id: "PP-106", titulo: "Departamento con Balcón y Cochera",  tipo: "Departamento", operacion: "Alquiler", direccion: `${calles[6]} 210`,   barrio: barrios[1],  estado: "Alquilada",  precio: 390000, moneda: "ARS", dormitorios: 2, banos: 1, m2Cubiertos: 58,  m2Total: 58,   propietarioId: "PR-01", destacada: false, publicadoEn: "2023-11-22" },
    { id: "PP-107", titulo: "Casa Familiar Barrio Belgrano",      tipo: "Casa",      operacion: "Venta",    direccion: `${calles[2]} 155`,       barrio: barrios[1],  estado: "Disponible", precio: 165000, moneda: "USD", dormitorios: 3, banos: 2, m2Cubiertos: 140, m2Total: 300,  propietarioId: "PR-05", destacada: false, publicadoEn: "2025-01-15" },
    { id: "PP-108", titulo: "Cabaña con Hidromasaje Circuito Chico", tipo: "Cabaña", operacion: "Alquiler", direccion: `${calles[0]} km 21`,    barrio: barrios[10], estado: "Disponible", precio: 95000,  moneda: "ARS", dormitorios: 2, banos: 2, m2Cubiertos: 75,  m2Total: 500,  propietarioId: "PR-07", destacada: true,  publicadoEn: "2025-02-01" },
    { id: "PP-109", titulo: "Departamento Monoambiente Vista Lago", tipo: "Departamento", operacion: "Venta", direccion: `${calles[7]} 340`,   barrio: barrios[6],  estado: "Vendida",    precio: 72000,  moneda: "USD", dormitorios: 1, banos: 1, m2Cubiertos: 38,  m2Total: 38,   propietarioId: "PR-02", destacada: false, publicadoEn: "2024-03-19" },
    { id: "PP-110", titulo: "Terreno en Altos del Rincón Bonito", tipo: "Terreno",   operacion: "Venta",    direccion: `${calles[8]} s/n`,       barrio: barrios[11], estado: "Disponible", precio: 88000,  moneda: "USD", dormitorios: 0, banos: 0, m2Cubiertos: 0,   m2Total: 2500, propietarioId: "PR-08", destacada: false, publicadoEn: "2024-12-09" },
    { id: "PP-111", titulo: "Casa con Quincho Villa Turismo",     tipo: "Casa",      operacion: "Alquiler", direccion: `${calles[9]} 512`,       barrio: barrios[9],  estado: "Alquilada",  precio: 550000, moneda: "ARS", dormitorios: 3, banos: 2, m2Cubiertos: 130, m2Total: 350,  propietarioId: "PR-04", destacada: false, publicadoEn: "2023-04-06" },
    { id: "PP-112", titulo: "Local sobre Av. Bustillo",           tipo: "Local Comercial", operacion: "Venta", direccion: `${calles[0]} km 5.2`, barrio: barrios[8],  estado: "Disponible", precio: 210000, moneda: "USD", dormitorios: 0, banos: 1, m2Cubiertos: 110, m2Total: 110, propietarioId: "PR-06", destacada: true, publicadoEn: "2025-03-01" },
    { id: "PP-113", titulo: "Departamento a Nuevo Katterfeld",    tipo: "Departamento", operacion: "Venta", direccion: `${calles[3]} 77`,        barrio: barrios[3],  estado: "Reservada",  precio: 118000, moneda: "USD", dormitorios: 2, banos: 2, m2Cubiertos: 70,  m2Total: 70,   propietarioId: "PR-03", destacada: false, publicadoEn: "2024-10-11" },
    { id: "PP-114", titulo: "Casa de Troncos Lago Gutiérrez",     tipo: "Casa",      operacion: "Venta",    direccion: `${calles[1]} km 24`,     barrio: barrios[6],  estado: "Disponible", precio: 320000, moneda: "USD", dormitorios: 4, banos: 3, m2Cubiertos: 220, m2Total: 1500, propietarioId: "PR-05", destacada: true,  publicadoEn: "2025-01-28" },
    // Direcciones reales puntuales provistas por Bancora Propiedades:
    { id: "PP-115", titulo: "Departamento a Nuevo sobre Beschtedt", tipo: "Departamento", operacion: "Venta", direccion: `${calles[7]} 100`,   barrio: barrios[0],  estado: "Disponible", precio: 180000, moneda: "USD", dormitorios: 2, banos: 1, m2Cubiertos: 68,  m2Total: 68,   propietarioId: "PR-07", destacada: true,  publicadoEn: "2025-11-04" },
    { id: "PP-116", titulo: "Departamento en Planta Baja sobre Palacios", tipo: "Departamento", operacion: "Venta", direccion: `${calles[6]} 400`, barrio: barrios[12], estado: "Reservada", precio: 135000, moneda: "USD", dormitorios: 1, banos: 1, m2Cubiertos: 43,  m2Total: 43,   propietarioId: "PR-08", destacada: false, publicadoEn: "2025-09-22" },
    { id: "PP-117", titulo: "Casa Reciclada sobre Don Bosco",     tipo: "Casa",      operacion: "Venta",    direccion: `${calles[14]} 1300`,     barrio: barrios[12], estado: "Disponible", precio: 210000, moneda: "USD", dormitorios: 3, banos: 2, m2Cubiertos: 145, m2Total: 280,  propietarioId: "PR-02", destacada: true,  publicadoEn: "2025-12-10" },
    { id: "PP-118", titulo: "Casa de Bosque sobre De los Carpinteros", tipo: "Cabaña", operacion: "Alquiler", direccion: `${calles[15]} 5200`, barrio: barrios[13], estado: "Alquilada", precio: 1200000, moneda: "ARS", dormitorios: 3, banos: 2, m2Cubiertos: 110, m2Total: 900, propietarioId: "PR-05", destacada: true, publicadoEn: "2024-02-20" },
  ];

  const CUSTOM_OVERRIDES = {
    "PP-101": { descripcion: "Casa de montaña con vista abierta al lago, a metros del Circuito Chico. Living comedor con hogar a leña de doble altura, cocina integrada y galería con parrilla. Terreno arbolado de 1200 m² con acceso vehicular todo el año." },
    "PP-118": { descripcion: "Casa de bosque sobre De los Carpinteros, zona La Cascada. Living con estufa a leña, cocina integrada y galería techada; parcela boscosa con acceso vehicular. Administrada íntegramente por Bancora Propiedades: cobranza, gastos y liquidación mensual al propietario." },
    "PP-115": { descripcion: "Departamento a nuevo sobre Beschtedt al 100, barrio Melipal, a pocas cuadras del Centro Cívico. Living comedor con balcón, cocina integrada y dos dormitorios con placard. Edificio con cochera y amenities." },
    "PP-116": { descripcion: "Departamento en planta baja sobre Palacios al 400, pleno centro. Monoambiente funcional con cocina separada, ideal primera inversión o renta a estudiantes/turismo." },
    "PP-117": { descripcion: "Casa reciclada sobre Don Bosco al 1300, a metros del centro. Combina estructura de piedra original con ampliación en madera y grandes ventanales; jardín con parrilla y cochera doble." },
  };

  const propiedades = propiedadesRaw.map((p) => enrichPropiedad(p, CUSTOM_OVERRIDES[p.id]));

  const clientes = [
    { id: "CL-01", nombre: "Federico Otamendi",  telefono: "+54 9 294 500-1102", email: "f.otamendi@gmail.com",   tipo: "Comprador",        interes: "Casa 3-4 amb en zona Belgrano, hasta USD 200.000", estado: "En negociación", origen: "Instagram", asignadoA: "Valentina Ruiz", fechaAlta: "2025-05-02" },
    { id: "CL-02", nombre: "Sabrina Lozano",     telefono: "+54 9 294 511-8843", email: "sabrina.lozano@gmail.com", tipo: "Inquilino Potencial", interes: "Depto 2 amb centro, hasta $450.000", estado: "Contactado",  origen: "Web",       asignadoA: "Martín Duarte",  fechaAlta: "2025-06-11" },
    { id: "CL-03", nombre: "Grupo Inversor Andes S.A.", telefono: "+54 9 294 522-0091", email: "contacto@grupoandes.com.ar", tipo: "Inversor", interes: "Terrenos zona Circuito Chico, portfolio", estado: "Nuevo", origen: "Referido", asignadoA: "Valentina Ruiz", fechaAlta: "2025-07-20" },
    { id: "CL-04", nombre: "Diego Marimón",      telefono: "+54 9 294 533-4471", email: "diego.marimon@hotmail.com", tipo: "Comprador",       interes: "Cabaña para renta turística", estado: "Cerrado",     origen: "Cartel",    asignadoA: "Martín Duarte",  fechaAlta: "2025-02-14" },
    { id: "CL-05", nombre: "Ana Paula Ríos",     telefono: "+54 9 294 544-9902", email: "anapaula.rios@gmail.com",  tipo: "Inquilino Potencial", interes: "Local comercial centro, hasta $700.000", estado: "En negociación", origen: "Instagram", asignadoA: "Valentina Ruiz", fechaAlta: "2025-06-29" },
    { id: "CL-06", nombre: "Ramiro Etchegoyen",  telefono: "+54 9 294 555-2210", email: "retchegoyen@gmail.com",    tipo: "Comprador",        interes: "Depto monoambiente, inversión", estado: "Perdido",   origen: "Web",       asignadoA: "Martín Duarte",  fechaAlta: "2025-04-03" },
    { id: "CL-07", nombre: "Familia Correa Beltrán", telefono: "+54 9 294 566-7734", email: "correabeltran@gmail.com", tipo: "Comprador",     interes: "Casa familiar, 3+ dormitorios, jardín", estado: "Nuevo",   origen: "Referido",  asignadoA: "Valentina Ruiz", fechaAlta: "2025-07-30" },
    { id: "CL-08", nombre: "Lucas Peralta",      telefono: "+54 9 294 577-1123", email: "lucasperalta@outlook.com", tipo: "Inquilino Potencial", interes: "Casa con quincho para alquiler anual", estado: "Contactado", origen: "Instagram", asignadoA: "Martín Duarte", fechaAlta: "2025-07-15" },
    { id: "CL-09", nombre: "Estudio Jurídico Balma", telefono: "+54 9 294 588-9012", email: "info@balmaabogados.com.ar", tipo: "Inquilino Potencial", interes: "Oficina / local para estudio", estado: "Nuevo", origen: "Web", asignadoA: "Valentina Ruiz", fechaAlta: "2025-08-01" },
    { id: "CL-10", nombre: "Melina Cardozo",     telefono: "+54 9 294 599-3345", email: "melina.cardozo@gmail.com", tipo: "Comprador",        interes: "Terreno para autoconstrucción", estado: "En negociación", origen: "Cartel", asignadoA: "Martín Duarte", fechaAlta: "2025-06-05" },
  ];

  const usuarios = [
    { id: "US-01", nombre: "Valentina Ruiz",  email: "valentina.ruiz@bancorapropiedades.com.ar", rol: "Admin",    estado: "Activo",   ultimoAcceso: "2026-08-26 09:12" },
    { id: "US-02", nombre: "Martín Duarte",   email: "martin.duarte@bancorapropiedades.com.ar",  rol: "Agente",   estado: "Activo",   ultimoAcceso: "2026-08-26 08:47" },
    { id: "US-03", nombre: "Sofía Elgueta",   email: "sofia.elgueta@bancorapropiedades.com.ar",  rol: "Contable", estado: "Activo",   ultimoAcceso: "2026-08-25 17:30" },
    { id: "US-04", nombre: "Ignacio Torres",  email: "ignacio.torres@bancorapropiedades.com.ar", rol: "Agente",   estado: "Activo",   ultimoAcceso: "2026-08-24 11:05" },
    { id: "US-05", nombre: "Rocío Fernández", email: "rocio.fernandez@bancorapropiedades.com.ar", rol: "Agente",  estado: "Inactivo", ultimoAcceso: "2026-06-18 14:20" },
    { id: "US-06", nombre: "Bruno Sartori",   email: "bruno.sartori@bancorapropiedades.com.ar",  rol: "Contable", estado: "Activo",   ultimoAcceso: "2026-08-23 10:00" },
  ];

  const contratos = [
    { id: "CT-2201", tipo: "Alquiler", propiedadId: "PP-103", propietarioId: "PR-03", inquilinoId: "IN-01", fechaInicio: "2023-03-01", fechaFin: "2026-02-28", monto: 480000, moneda: "ARS", estado: "Vigente" },
    { id: "CT-2202", tipo: "Alquiler", propiedadId: "PP-105", propietarioId: "PR-06", inquilinoId: "IN-07", fechaInicio: "2022-08-14", fechaFin: "2027-08-13", monto: 620000, moneda: "ARS", estado: "Vigente" },
    { id: "CT-2203", tipo: "Alquiler", propiedadId: "PP-106", propietarioId: "PR-01", inquilinoId: "IN-02", fechaInicio: "2022-11-15", fechaFin: "2025-11-14", monto: 390000, moneda: "ARS", estado: "Por vencer" },
    { id: "CT-2204", tipo: "Alquiler", propiedadId: "PP-111", propietarioId: "PR-04", inquilinoId: "IN-03", fechaInicio: "2021-06-01", fechaFin: "2026-05-31", monto: 550000, moneda: "ARS", estado: "Vigente" },
    { id: "CT-2205", tipo: "Venta",    propiedadId: "PP-109", propietarioId: "PR-02", clienteId: "CL-04", fechaFirma: "2024-04-02", monto: 72000, moneda: "USD", estado: "Finalizado" },
    { id: "CT-2206", tipo: "Alquiler", propiedadId: "PP-108", propietarioId: "PR-07", inquilinoId: "IN-05", fechaInicio: "2024-01-05", fechaFin: "2025-01-04", monto: 95000, moneda: "ARS", estado: "Finalizado" },
    { id: "CT-2207", tipo: "Alquiler", propiedadId: "PP-103", propietarioId: "PR-03", inquilinoId: "IN-06", fechaInicio: "2023-08-20", fechaFin: "2024-08-19", monto: 340000, moneda: "ARS", estado: "Rescindido" },
    { id: "CT-2208", tipo: "Venta",    propiedadId: "PP-102", propietarioId: "PR-02", clienteId: "CL-01", fechaFirma: "2025-07-28", monto: 98000, moneda: "USD", estado: "Vigente" },
    { id: "CT-2209", tipo: "Alquiler", propiedadId: "PP-105", propietarioId: "PR-06", inquilinoId: "IN-08", fechaInicio: "2022-05-18", fechaFin: "2025-05-17", monto: 410000, moneda: "ARS", estado: "Por vencer" },
    { id: "CT-2210", tipo: "Venta",    propiedadId: "PP-113", propietarioId: "PR-03", clienteId: "CL-10", fechaFirma: "2025-08-01", monto: 118000, moneda: "USD", estado: "Vigente" },
    { id: "CT-2211", tipo: "Alquiler", propiedadId: "PP-118", propietarioId: "PR-05", inquilinoId: "IN-04", fechaInicio: "2024-03-01", fechaFin: "2027-02-28", monto: 1200000, moneda: "ARS", estado: "Vigente" },
  ];

  const alquileres = [
    { id: "AL-501", contratoId: "CT-2201", propiedadId: "PP-103", inquilinoId: "IN-01", propietarioId: "PR-03", montoMensual: 480000, moneda: "ARS", diaVencimiento: 10, indexacion: "ICL", proximoVencimiento: "2026-09-10", estado: "Al día" },
    { id: "AL-502", contratoId: "CT-2202", propiedadId: "PP-105", inquilinoId: "IN-07", propietarioId: "PR-06", montoMensual: 620000, moneda: "ARS", diaVencimiento: 5,  indexacion: "IPC", proximoVencimiento: "2026-09-05", estado: "Al día" },
    { id: "AL-503", contratoId: "CT-2203", propiedadId: "PP-106", inquilinoId: "IN-02", propietarioId: "PR-01", montoMensual: 390000, moneda: "ARS", diaVencimiento: 15, indexacion: "Fijo", proximoVencimiento: "2026-09-15", estado: "Al día" },
    { id: "AL-504", contratoId: "CT-2204", propiedadId: "PP-111", inquilinoId: "IN-03", propietarioId: "PR-04", montoMensual: 550000, moneda: "ARS", diaVencimiento: 1,  indexacion: "ICL", proximoVencimiento: "2026-09-01", estado: "Atrasado" },
    { id: "AL-505", contratoId: "CT-2209", propiedadId: "PP-105", inquilinoId: "IN-08", propietarioId: "PR-06", montoMensual: 410000, moneda: "ARS", diaVencimiento: 20, indexacion: "IPC", proximoVencimiento: "2026-09-20", estado: "Vence pronto" },
    { id: "AL-506", contratoId: "CT-2211", propiedadId: "PP-118", inquilinoId: "IN-04", propietarioId: "PR-05", montoMensual: 1200000, moneda: "ARS", diaVencimiento: 10, indexacion: "ICL", proximoVencimiento: "2026-09-10", estado: "Al día" },
  ];

  const cobranzas = [
    { id: "CB-9001", alquilerId: "AL-501", quien: "Julieta Ferreyra",  concepto: "Alquiler Ago. 2026", periodo: "2026-08", monto: 480000, moneda: "ARS", metodo: "Transferencia",     fecha: "2026-08-09", estado: "Pagado" },
    { id: "CB-9002", alquilerId: "AL-502", quien: "Café del Bosque S.R.L.", concepto: "Alquiler Ago. 2026", periodo: "2026-08", monto: 620000, moneda: "ARS", metodo: "Débito Automático", fecha: "2026-08-05", estado: "Pagado" },
    { id: "CB-9003", alquilerId: "AL-503", quien: "Nicolás Sepúlveda", concepto: "Alquiler Ago. 2026", periodo: "2026-08", monto: 390000, moneda: "ARS", metodo: "MercadoPago",       fecha: "2026-08-15", estado: "Pendiente" },
    { id: "CB-9004", alquilerId: "AL-504", quien: "Familia Roldán",    concepto: "Alquiler Ago. 2026", periodo: "2026-08", monto: 550000, moneda: "ARS", metodo: "Transferencia",     fecha: "2026-08-01", estado: "Vencido" },
    { id: "CB-9005", alquilerId: "AL-505", quien: "Pedro Almonacid",   concepto: "Alquiler Ago. 2026", periodo: "2026-08", monto: 410000, moneda: "ARS", metodo: "Efectivo",          fecha: "2026-08-20", estado: "Pendiente" },
    { id: "CB-9006", alquilerId: "AL-501", quien: "Julieta Ferreyra",  concepto: "Alquiler Jul. 2026", periodo: "2026-07", monto: 465000, moneda: "ARS", metodo: "Transferencia",     fecha: "2026-07-10", estado: "Pagado" },
    { id: "CB-9007", alquilerId: "AL-502", quien: "Café del Bosque S.R.L.", concepto: "Alquiler Jul. 2026", periodo: "2026-07", monto: 620000, moneda: "ARS", metodo: "Débito Automático", fecha: "2026-07-05", estado: "Pagado" },
    { id: "CB-9008", alquilerId: "AL-503", quien: "Nicolás Sepúlveda", concepto: "Alquiler Jun. 2026", periodo: "2026-06", monto: 390000, moneda: "ARS", metodo: "MercadoPago",       fecha: "2026-06-15", estado: "Pagado" },
    { id: "CB-9009", alquilerId: "AL-504", quien: "Familia Roldán",    concepto: "Alquiler Jun. 2026", periodo: "2026-06", monto: 550000, moneda: "ARS", metodo: "Transferencia",     fecha: "2026-06-01", estado: "Pagado" },
    { id: "CB-9010", alquilerId: "AL-505", quien: "Pedro Almonacid",   concepto: "Alquiler Jul. 2026", periodo: "2026-07", monto: 405000, moneda: "ARS", metodo: "Efectivo",          fecha: "2026-07-20", estado: "Vencido" },
    { id: "CB-9011", alquilerId: "AL-501", quien: "Julieta Ferreyra",  concepto: "Expensas Ago. 2026", periodo: "2026-08", monto: 42000,  moneda: "ARS", metodo: "Transferencia",     fecha: "2026-08-09", estado: "Pagado" },
    { id: "CB-9012", alquilerId: "AL-503", quien: "Nicolás Sepúlveda", concepto: "Seña reserva PP-113", periodo: "2026-07", monto: 5000,  moneda: "USD", metodo: "Transferencia",     fecha: "2026-07-28", estado: "Pagado" },
    { id: "CB-9013", alquilerId: "AL-506", quien: "Estudio Contable Vega & Asoc.", concepto: "Alquiler Ago. 2026", periodo: "2026-08", monto: 1200000, moneda: "ARS", metodo: "Transferencia", fecha: "2026-08-10", estado: "Pagado" },
    { id: "CB-9014", alquilerId: "AL-506", quien: "Estudio Contable Vega & Asoc.", concepto: "Alquiler Jul. 2026", periodo: "2026-07", monto: 1150000, moneda: "ARS", metodo: "Transferencia", fecha: "2026-07-10", estado: "Pagado" },
  ];

  /* ---------------- Gastos del período ----------------
     Cada gasto puede impactar (o no) la liquidación de un propietario.
     `responsable` define quién debe asumir el costo (INQUILINO / PROPIETARIO / A determinar);
     `pagadoPor` define quién efectivamente lo abonó — son dos cosas distintas a propósito. */
  const gastos = [
    { id: "GS-001", propiedadId: "PP-118", contratoId: "CT-2211", concepto: "Reparación de calefacción (caldera)", importe: 120000, moneda: "ARS", fecha: "2026-08-12", proveedorId: "PV-01", pagadoPor: "Inquilino", responsable: "Propietario", comprobanteTipo: "Factura", comprobanteNombre: "Factura_GasistasPatagonia_0812.pdf", observaciones: "Falla detectada en visita de rutina; se autorizó la reparación de urgencia con el inquilino presente.", estado: "Aprobado", liquidacionId: "LQ-401" },
    { id: "GS-002", propiedadId: "PP-118", contratoId: "CT-2211", concepto: "Reparación de plomería (pérdida en baño principal)", importe: 80000, moneda: "ARS", fecha: "2026-08-14", proveedorId: "PV-02", pagadoPor: "Inquilino", responsable: "Propietario", comprobanteTipo: "Recibo", comprobanteNombre: "Recibo_PlomeriaAndina_0814.jpg", observaciones: "", estado: "Aprobado", liquidacionId: "LQ-401" },
    { id: "GS-003", propiedadId: "PP-103", contratoId: "CT-2201", concepto: "Poda y mantenimiento de jardín", importe: 18000, moneda: "ARS", fecha: "2026-08-15", proveedorId: "PV-05", pagadoPor: "Inmobiliaria", responsable: "Propietario", comprobanteTipo: "Factura", comprobanteNombre: "Factura_FumigacionesNH_0815.pdf", observaciones: "Mantenimiento periódico acordado con el propietario.", estado: "Pendiente", liquidacionId: null },
    { id: "GS-004", propiedadId: "PP-105", contratoId: "CT-2202", concepto: "Cambio de cerradura — acceso principal", importe: 22000, moneda: "ARS", fecha: "2026-08-05", proveedorId: null, pagadoPor: "Inmobiliaria", responsable: "A determinar", comprobanteTipo: "Presupuesto", comprobanteNombre: "Presupuesto_Cerrajeria_0805.pdf", observaciones: "A definir con el propietario si corresponde a desgaste normal o mal uso del inquilino.", estado: "En revisión", liquidacionId: null },
    { id: "GS-005", propiedadId: "PP-106", contratoId: "CT-2203", concepto: "Arreglo de persiana dormitorio principal", importe: 15000, moneda: "ARS", fecha: "2026-08-02", proveedorId: "PV-04", pagadoPor: "Inquilino", responsable: "Inquilino", comprobanteTipo: "Recibo", comprobanteNombre: "Recibo_AberturasSur_0802.jpg", observaciones: "Rotura por mal uso; el inquilino lo abonó directamente al proveedor.", estado: "Aprobado", liquidacionId: null },
    { id: "GS-006", propiedadId: "PP-111", contratoId: "CT-2204", concepto: "Desratización preventiva", importe: 26000, moneda: "ARS", fecha: "2026-07-30", proveedorId: "PV-05", pagadoPor: "Propietario", responsable: "Propietario", comprobanteTipo: "Factura", comprobanteNombre: "Factura_FumigacionesNH_0730.pdf", observaciones: "", estado: "Aprobado", liquidacionId: "LQ-304" },
    { id: "GS-007", propiedadId: "PP-105", contratoId: "CT-2202", concepto: "Reparación de instalación eléctrica en vidriera", importe: 34000, moneda: "ARS", fecha: "2026-08-08", proveedorId: "PV-03", pagadoPor: "Inquilino", responsable: "Propietario", comprobanteTipo: "Comprobante de transferencia", comprobanteNombre: "Transferencia_ElectroSur_0808.pdf", observaciones: "", estado: "Aprobado", liquidacionId: null },
    { id: "GS-008", propiedadId: "PP-103", contratoId: "CT-2201", concepto: "Presupuesto: cambio de membrana de techo", importe: 95000, moneda: "ARS", fecha: "2026-08-18", proveedorId: "PV-06", pagadoPor: null, responsable: "A determinar", comprobanteTipo: "Presupuesto", comprobanteNombre: "Presupuesto_Cordillera_Membrana.pdf", observaciones: "Presupuesto recibido, a la espera de aprobación del propietario antes de ejecutar el trabajo.", estado: "Pendiente", liquidacionId: null },
    { id: "GS-009", propiedadId: "PP-106", contratoId: "CT-2203", concepto: "Service de calefacción anual", importe: 28000, moneda: "ARS", fecha: "2026-08-01", proveedorId: "PV-01", pagadoPor: "Inmobiliaria", responsable: "Propietario", comprobanteTipo: "Comprobante de transferencia", comprobanteNombre: "Transferencia_GasistasPatagonia_0801.pdf", observaciones: "El propietario indica que el service ya se había realizado en marzo; en revisión con el proveedor.", estado: "Rechazado", liquidacionId: null },
    { id: "GS-010", propiedadId: "PP-111", contratoId: "CT-2204", concepto: "Recambio de artefacto de cocina", importe: 60000, moneda: "ARS", fecha: "2026-08-03", proveedorId: "PV-03", pagadoPor: "Inquilino", responsable: "Inquilino", comprobanteTipo: "Recibo", comprobanteNombre: "Recibo_ElectroSur_0803.jpg", observaciones: "Artefacto dañado por mal uso; a cargo del inquilino.", estado: "Aprobado", liquidacionId: null },
    { id: "GS-011", propiedadId: "PP-103", contratoId: "CT-2201", concepto: "Corte y limpieza de canaletas", importe: 12000, moneda: "ARS", fecha: "2026-08-19", proveedorId: "PV-05", pagadoPor: "Propietario", responsable: "Propietario", comprobanteTipo: "Comprobante de transferencia", comprobanteNombre: "Transferencia_FumigacionesNH_0819.pdf", observaciones: "", estado: "Aprobado", liquidacionId: null },
    { id: "GS-012", propiedadId: "PP-111", contratoId: "CT-2204", concepto: "Reposición de tejido en cerco perimetral", importe: 40000, moneda: "ARS", fecha: "2026-08-19", proveedorId: null, pagadoPor: null, responsable: "A determinar", comprobanteTipo: "Foto", comprobanteNombre: "Foto_DañoCerco_PP111_0819.jpg", observaciones: "Se registró el daño con fotos; falta cotizar la reposición.", estado: "Pendiente", liquidacionId: null },
    { id: "GS-013", propiedadId: "PP-105", contratoId: "CT-2202", concepto: "Certificado de desinfección", importe: 9000, moneda: "ARS", fecha: "2026-08-09", proveedorId: "PV-05", pagadoPor: "Inmobiliaria", responsable: "Propietario", comprobanteTipo: "PDF", comprobanteNombre: "Certificado_Desinfeccion_PP105.pdf", observaciones: "", estado: "Aprobado", liquidacionId: null },
  ];

  /* ---------------- Liquidaciones ----------------
     Flujo: Contrato → Alquiler del período → Cobranza → Gastos del período →
     Asignación de responsabilidad → Liquidación → Propietario.
     Estados: Pendiente → En revisión → Lista para enviar → Enviada → Pagada.
     `gastosIds` referencia gastos con responsable = Propietario que efectivamente
     descuentan del neto (snapshot vivo mientras no esté "Pagada"; ver 01_5_DOMAIN_MODEL §5, invariante 15). */
  const liquidaciones = [
    { id: "LQ-301", propietarioId: "PR-03", propiedadId: "PP-103", contratoId: "CT-2201", periodo: "2026-07", montoBruto: 480000, comisionPct: 8,  comisionMonto: 38400, gastosIds: [], gastosTotal: 6000,  montoNeto: 435600, estado: "Pagada",  fecha: "2026-08-01" },
    { id: "LQ-302", propietarioId: "PR-06", propiedadId: "PP-105", contratoId: "CT-2202", periodo: "2026-07", montoBruto: 620000, comisionPct: 8,  comisionMonto: 49600, gastosIds: [], gastosTotal: 0,     montoNeto: 570400, estado: "Pagada",  fecha: "2026-08-01" },
    { id: "LQ-303", propietarioId: "PR-01", propiedadId: "PP-106", contratoId: "CT-2203", periodo: "2026-07", montoBruto: 390000, comisionPct: 10, comisionMonto: 39000, gastosIds: [], gastosTotal: 12000, montoNeto: 339000, estado: "Enviada", fecha: "2026-08-01" },
    { id: "LQ-304", propietarioId: "PR-04", propiedadId: "PP-111", contratoId: "CT-2204", periodo: "2026-07", montoBruto: 550000, comisionPct: 8,  comisionMonto: 44000, gastosIds: ["GS-006"], gastosTotal: 26000, montoNeto: 480000, estado: "En revisión", fecha: "2026-08-04" },
    { id: "LQ-305", propietarioId: "PR-06", propiedadId: "PP-105", contratoId: "CT-2202", periodo: "2026-06", montoBruto: 620000, comisionPct: 8,  comisionMonto: 49600, gastosIds: [], gastosTotal: 8500,  montoNeto: 561900, estado: "Pagada",  fecha: "2026-07-02" },
    { id: "LQ-306", propietarioId: "PR-03", propiedadId: "PP-103", contratoId: "CT-2201", periodo: "2026-06", montoBruto: 480000, comisionPct: 8,  comisionMonto: 38400, gastosIds: [], gastosTotal: 0,     montoNeto: 441600, estado: "Pagada",  fecha: "2026-07-02" },
    { id: "LQ-402", propietarioId: "PR-01", propiedadId: "PP-106", contratoId: "CT-2203", periodo: "2026-08", montoBruto: 390000, comisionPct: 10, comisionMonto: 39000, gastosIds: [], gastosTotal: 0,     montoNeto: 351000, estado: "Pendiente", fecha: "2026-08-25" },
    { id: "LQ-401", propietarioId: "PR-05", propiedadId: "PP-118", contratoId: "CT-2211", periodo: "2026-08", montoBruto: 1200000, comisionPct: 8, comisionMonto: 96000, gastosIds: ["GS-001", "GS-002"], gastosTotal: 200000, montoNeto: 904000, estado: "Lista para enviar", fecha: "2026-08-20" },
  ];

  const agenda = [
    { id: "AG-01", titulo: "Visita a PP-107 con Federico Otamendi", tipo: "Visita",     fecha: "2026-08-27", hora: "10:30", con: "Federico Otamendi", responsable: "Valentina Ruiz", estado: "Confirmado" },
    { id: "AG-02", titulo: "Firma de boleto — CT-2210",             tipo: "Firma",      fecha: "2026-08-27", hora: "16:00", con: "Melina Cardozo",   responsable: "Martín Duarte",  estado: "Confirmado" },
    { id: "AG-03", titulo: "Vencimiento contrato CT-2203",          tipo: "Vencimiento", fecha: "2026-08-29", hora: "—",     con: "Nicolás Sepúlveda", responsable: "Sofía Elgueta",  estado: "Pendiente" },
    { id: "AG-04", titulo: "Llamado de seguimiento a Sabrina Lozano", tipo: "Llamada",  fecha: "2026-08-28", hora: "11:00", con: "Sabrina Lozano",   responsable: "Martín Duarte",  estado: "Pendiente" },
    { id: "AG-05", titulo: "Reunión con Grupo Inversor Andes",      tipo: "Reunión",    fecha: "2026-08-30", hora: "09:00", con: "Grupo Inversor Andes S.A.", responsable: "Valentina Ruiz", estado: "Confirmado" },
    { id: "AG-06", titulo: "Visita a PP-108 con Lucas Peralta",     tipo: "Visita",     fecha: "2026-08-28", hora: "17:30", con: "Lucas Peralta",    responsable: "Martín Duarte",  estado: "Pendiente" },
    { id: "AG-07", titulo: "Vencimiento alquiler AL-504",           tipo: "Vencimiento", fecha: "2026-08-01", hora: "—",    con: "Familia Roldán",   responsable: "Sofía Elgueta",  estado: "Realizado" },
    { id: "AG-08", titulo: "Visita a PP-114 con Familia Correa Beltrán", tipo: "Visita", fecha: "2026-09-02", hora: "10:00", con: "Familia Correa Beltrán", responsable: "Valentina Ruiz", estado: "Pendiente" },
    { id: "AG-09", titulo: "Firma renovación CT-2201",              tipo: "Firma",      fecha: "2026-09-03", hora: "12:30", con: "Julieta Ferreyra", responsable: "Martín Duarte",  estado: "Pendiente" },
    { id: "AG-10", titulo: "Enviar liquidación LQ-401 a Carla Zambrano", tipo: "Vencimiento", fecha: "2026-08-26", hora: "—", con: "Carla Zambrano", responsable: "Sofía Elgueta", estado: "Pendiente" },
    { id: "AG-11", titulo: "Llamado de seguimiento a Ana Paula Ríos", tipo: "Llamada", fecha: "2026-08-26", hora: "15:00", con: "Ana Paula Ríos", responsable: "Valentina Ruiz", estado: "Pendiente" },
  ];

  const documentos = [
    { id: "DC-01", nombre: "Contrato_Alquiler_CT-2201.pdf",      tipo: "Contrato", ext: "pdf",  kb: 412, relacionadoA: "CT-2201 · Julieta Ferreyra", subidoPor: "Sofía Elgueta",  fecha: "2023-03-01" },
    { id: "DC-02", nombre: "DNI_Marcelo_Fassi.jpg",               tipo: "DNI",      ext: "jpg",  kb: 980, relacionadoA: "Marcelo Fassi",              subidoPor: "Valentina Ruiz", fecha: "2022-03-11" },
    { id: "DC-03", nombre: "Recibo_Alquiler_Ago2026_AL-501.pdf",  tipo: "Recibo",   ext: "pdf",  kb: 88,  relacionadoA: "AL-501",                     subidoPor: "Sofía Elgueta",  fecha: "2026-08-09" },
    { id: "DC-04", nombre: "Plano_PP-101.pdf",                    tipo: "Plano",    ext: "pdf",  kb: 2140,relacionadoA: "PP-101",                     subidoPor: "Martín Duarte",  fecha: "2024-11-02" },
    { id: "DC-05", nombre: "Fotos_PP-114_exterior.jpg",           tipo: "Foto",     ext: "jpg",  kb: 3320,relacionadoA: "PP-114",                     subidoPor: "Valentina Ruiz", fecha: "2025-01-28" },
    { id: "DC-06", nombre: "Boleto_Compraventa_CT-2205.pdf",      tipo: "Contrato", ext: "pdf",  kb: 550, relacionadoA: "CT-2205",                     subidoPor: "Sofía Elgueta",  fecha: "2024-04-02" },
    { id: "DC-07", nombre: "Tasacion_PP-107.docx",                tipo: "Otro",     ext: "docx", kb: 210, relacionadoA: "PP-107",                     subidoPor: "Martín Duarte",  fecha: "2025-01-15" },
    { id: "DC-08", nombre: "DNI_Julieta_Ferreyra.jpg",            tipo: "DNI",      ext: "jpg",  kb: 875, relacionadoA: "Julieta Ferreyra",           subidoPor: "Sofía Elgueta",  fecha: "2023-02-25" },
    { id: "DC-09", nombre: "Liquidacion_Jul2026_PR-03.xlsx",      tipo: "Otro",     ext: "xlsx", kb: 64,  relacionadoA: "LQ-301",                      subidoPor: "Bruno Sartori",  fecha: "2026-08-01" },
    { id: "DC-10", nombre: "Contrato_Alquiler_CT-2204.pdf",       tipo: "Contrato", ext: "pdf",  kb: 398, relacionadoA: "CT-2204 · Familia Roldán",   subidoPor: "Sofía Elgueta",  fecha: "2021-06-01" },
    { id: "DC-11", nombre: "Fotos_PP-108_interior.jpg",           tipo: "Foto",     ext: "jpg",  kb: 2870,relacionadoA: "PP-108",                     subidoPor: "Martín Duarte",  fecha: "2025-02-01" },
    { id: "DC-12", nombre: "Certificado_Libre_Deuda_PP-105.pdf",  tipo: "Otro",     ext: "pdf",  kb: 145, relacionadoA: "PP-105",                     subidoPor: "Sofía Elgueta",  fecha: "2022-08-10" },
    { id: "DC-13", nombre: "Factura_GasistasPatagonia_0812.pdf",  tipo: "Factura",  ext: "pdf",  kb: 210, relacionadoA: "GS-001 · PP-118",            subidoPor: "Sofía Elgueta",  fecha: "2026-08-12" },
    { id: "DC-14", nombre: "Recibo_PlomeriaAndina_0814.jpg",      tipo: "Recibo",   ext: "jpg",  kb: 640, relacionadoA: "GS-002 · PP-118",            subidoPor: "Sofía Elgueta",  fecha: "2026-08-14" },
    { id: "DC-15", nombre: "Presupuesto_MembranaTecho_PP-103.pdf",tipo: "Presupuesto", ext: "pdf", kb: 180, relacionadoA: "GS-008 · PP-103",         subidoPor: "Bruno Sartori",  fecha: "2026-08-18" },
    { id: "DC-16", nombre: "Liquidacion_Ago2026_PR-05_LQ-401.xlsx", tipo: "Otro",  ext: "xlsx", kb: 58,  relacionadoA: "LQ-401",                      subidoPor: "Bruno Sartori",  fecha: "2026-08-20" },
  ];

  /* ---------------- Tesorería ----------------
     Motor financiero único: Carteras (ámbito empresarial o personal) acumulan
     Movimientos Financieros; ninguna Cartera guarda saldo propio (se calcula sumando). */
  const carteras = [
    { id: "CA-01", nombre: "Cuenta Corriente Bancora", ambito: "Empresarial", tipo: "Cuenta bancaria", banco: "Banco Patagonia", moneda: "ARS" },
    { id: "CA-02", nombre: "Caja Chica Oficina",        ambito: "Empresarial", tipo: "Caja",            banco: "—",               moneda: "ARS" },
    { id: "CA-03", nombre: "Cuenta USD Bancora",        ambito: "Empresarial", tipo: "Cuenta bancaria", banco: "Banco Patagonia", moneda: "USD" },
    { id: "CA-04", nombre: "Cuenta Personal — Marcelo Fassi", ambito: "Personal", contactoId: "PR-01", tipo: "Cuenta bancaria", banco: "Banco Nación",    moneda: "ARS" },
    { id: "CA-05", nombre: "Cuenta Personal — Carla Zambrano", ambito: "Personal", contactoId: "PR-05", tipo: "Cuenta bancaria", banco: "Banco Galicia",  moneda: "ARS" },
  ];

  const movimientos = [
    { id: "MV-001", carteraId: "CA-01", tipo: "Ingreso",      concepto: "Comisión — Liquidación LQ-301", categoria: "Comisiones",     monto: 38400,  moneda: "ARS", fecha: "2026-08-01", relacionadoA: "LQ-301" },
    { id: "MV-002", carteraId: "CA-01", tipo: "Egreso",       concepto: "Pago a proveedor — Plomería Andina", categoria: "Mantenimiento", monto: 80000, moneda: "ARS", fecha: "2026-08-14", contactoId: "PV-02", relacionadoA: "GS-002" },
    { id: "MV-003", carteraId: "CA-04", tipo: "Ingreso",      concepto: "Liquidación recibida — LQ-306", categoria: "Alquileres",     monto: 441600, moneda: "ARS", fecha: "2026-07-02", relacionadoA: "LQ-306" },
    { id: "MV-004", carteraId: "CA-01", tipo: "Transferencia", concepto: "Traspaso a caja chica", categoria: "Interno", monto: 50000, moneda: "ARS", fecha: "2026-08-03", carteraDestinoId: "CA-02" },
    { id: "MV-005", carteraId: "CA-02", tipo: "Egreso",       concepto: "Insumos de oficina", categoria: "Administración", monto: 14500, moneda: "ARS", fecha: "2026-08-06" },
    { id: "MV-006", carteraId: "CA-03", tipo: "Ingreso",      concepto: "Seña reserva PP-113", categoria: "Señas", monto: 5000, moneda: "USD", fecha: "2026-07-28", relacionadoA: "CT-2210" },
    { id: "MV-007", carteraId: "CA-05", tipo: "Ingreso",      concepto: "Liquidación recibida — LQ-401 (proyectada)", categoria: "Alquileres", monto: 904000, moneda: "ARS", fecha: "2026-08-20", relacionadoA: "LQ-401" },
    { id: "MV-008", carteraId: "CA-01", tipo: "Egreso",       concepto: "Pago a proveedor — Gasistas Patagonia", categoria: "Mantenimiento", monto: 120000, moneda: "ARS", fecha: "2026-08-12", contactoId: "PV-01", relacionadoA: "GS-001" },
  ];

  const obligaciones = [
    { id: "OB-01", concepto: "Monotributo — agosto",             monto: 45000,  moneda: "ARS", vencimiento: "2026-08-20", estado: "Pendiente", carteraId: "CA-01" },
    { id: "OB-02", concepto: "Alquiler de la oficina Bancora",    monto: 280000, moneda: "ARS", vencimiento: "2026-09-10", estado: "Pendiente", carteraId: "CA-01" },
    { id: "OB-03", concepto: "Seguro contra incendio — PP-107",   monto: 32000,  moneda: "ARS", vencimiento: "2026-09-01", estado: "Pendiente", propiedadId: "PP-107", carteraId: "CA-01" },
    { id: "OB-04", concepto: "Expensas — PP-102",                 monto: 61000,  moneda: "ARS", vencimiento: "2026-08-28", estado: "Pendiente", propiedadId: "PP-102", carteraId: "CA-01" },
  ];

  const notificaciones = [
    { id: "NT-1", tipo: "pago",    titulo: "Pago recibido", texto: "Nicolás Sepúlveda inició un pago de $390.000 (pendiente de acreditar).", tiempo: "hace 20 min", leida: false },
    { id: "NT-2", tipo: "alerta",  titulo: "Alquiler atrasado", texto: "Familia Roldán acumula 34 días de atraso en AL-504.", tiempo: "hace 2 h", leida: false },
    { id: "NT-3", tipo: "agenda",  titulo: "Visita hoy 10:30", texto: "Visita a PP-107 con Federico Otamendi.", tiempo: "hace 3 h", leida: false },
    { id: "NT-4", tipo: "pago",    titulo: "Liquidación lista para enviar", texto: "LQ-401 (Carla Zambrano — De los Carpinteros 5200) está lista para enviar: $904.000 netos.", tiempo: "hace 4 h", leida: false },
    { id: "NT-5", tipo: "alerta",  titulo: "Gasto a definir", texto: "GS-004 en PP-105 espera definir si el gasto es responsabilidad del propietario o del inquilino.", tiempo: "hace 5 h", leida: false },
    { id: "NT-6", tipo: "contrato",titulo: "Contrato por vencer", texto: "CT-2203 vence el 14/11/2025 — contactar a Nicolás Sepúlveda.", tiempo: "hace 1 día", leida: true },
    { id: "NT-7", tipo: "cliente", titulo: "Nuevo cliente vía Instagram", texto: "Estudio Jurídico Balma dejó sus datos desde el formulario web.", tiempo: "hace 1 día", leida: true },
    { id: "NT-8", tipo: "pago",    titulo: "Liquidación generada", texto: "Se generó la liquidación LQ-402 para Marcelo Fassi.", tiempo: "hace 2 días", leida: true },
  ];

  const usuarioActual = { nombre: "Valentina Ruiz", rol: "Admin", iniciales: "VR", email: "valentina.ruiz@bancorapropiedades.com.ar" };

  global.Data = {
    propietarios, inquilinos, proveedores, propiedades, clientes, usuarios,
    contratos, alquileres, cobranzas, gastos, liquidaciones,
    carteras, movimientos, obligaciones,
    agenda, documentos, notificaciones, usuarioActual,
    foto,
  };
})(window);
