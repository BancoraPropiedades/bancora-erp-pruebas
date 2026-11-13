/**
 * Importación de Contactos desde un CSV (2026-11-12, punto 4.3 del plan de
 * mejoras). Funciones puras: leer el archivo, reconocer columnas y armar
 * las filas a importar. Mismas reglas que el script de la importación local
 * (scripts/import-whatsapp-contactos.ts): solo filas con nombre, el teléfono
 * identifica al contacto (documento "Sin documentar") y un mismo teléfono no
 * se carga dos veces.
 */

/** Encabezados aceptados para cada dato (en minúsculas, sin acentos). */
const ALIAS = {
  nombre: ['saved_name', 'nombre', 'nombre completo', 'name', 'full name', 'contacto'],
  telefono: ['phone_number', 'telefono', 'tel', 'celular', 'movil', 'phone', 'whatsapp', 'numero'],
  telefonoFormateado: ['formatted_phone'],
  email: ['email', 'e-mail', 'mail', 'correo', 'correo electronico'],
} as const;

export type Columna = keyof typeof ALIAS;

export interface FilaLeida {
  /** Número de fila en el archivo (1 = encabezado). */
  fila: number;
  nombre: string;
  /** Solo dígitos. */
  telefono: string;
  /** Como mostrarlo (el formateado del export, o el original). */
  telefonoMostrar: string;
  email: string | null;
}

export interface ResultadoLectura {
  formato: 'whatsapp' | 'generico';
  totalFilas: number;
  filas: FilaLeida[];
  sinNombre: number;
  invalidas: { fila: number; motivo: string }[];
  duplicadasEnArchivo: number;
}

const sinAcentos = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '');

/** Parser CSV (RFC 4180): comillas dobles, "" escapada, separador en campos citados y saltos de línea dentro de comillas. */
export function parsearCsv(texto: string): string[][] {
  const limpio = texto.replace(/^\uFEFF/, '');
  const primeraLinea = limpio.split(/\r?\n/, 1)[0] ?? '';
  // Excel en castellano exporta con punto y coma.
  const separador = (primeraLinea.match(/;/g)?.length ?? 0) > (primeraLinea.match(/,/g)?.length ?? 0) ? ';' : ',';
  const filas: string[][] = [];
  let fila: string[] = [];
  let campo = '';
  let comillas = false;
  for (let i = 0; i < limpio.length; i++) {
    const c = limpio[i]!;
    if (comillas) {
      if (c === '"' && limpio[i + 1] === '"') {
        campo += '"';
        i++;
      } else if (c === '"') {
        comillas = false;
      } else {
        campo += c;
      }
    } else if (c === '"') {
      comillas = true;
    } else if (c === separador) {
      fila.push(campo);
      campo = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && limpio[i + 1] === '\n') i++;
      fila.push(campo);
      filas.push(fila);
      fila = [];
      campo = '';
    } else {
      campo += c;
    }
  }
  if (campo !== '' || fila.length > 0) {
    fila.push(campo);
    filas.push(fila);
  }
  return filas.filter((f) => f.some((v) => v.trim() !== ''));
}

export function detectarColumnas(encabezado: string[]): Partial<Record<Columna, number>> {
  const normal = encabezado.map((h) => sinAcentos(h.trim().toLowerCase()));
  const columnas: Partial<Record<Columna, number>> = {};
  for (const [clave, alias] of Object.entries(ALIAS) as [Columna, readonly string[]][]) {
    const i = normal.findIndex((h) => alias.includes(h));
    if (i >= 0) columnas[clave] = i;
  }
  return columnas;
}

export function soloDigitos(telefono: string): string {
  return telefono.replace(/\D/g, '');
}

/**
 * Clave para comparar teléfonos cargados de distintas formas
 * (+54 9 294 412-3456, 0294 15 4123456, 2944123456): los últimos 10 dígitos
 * después de sacar el "15" que se agrega a los celulares en el formato local.
 */
export function claveTelefono(telefono: string): string {
  let d = soloDigitos(telefono);
  // 0294 15 4123456 → 0294 4123456: el "15" va después del código de área (2 a 4 dígitos sin el 0).
  const local = d.match(/^0?(\d{2,4})15(\d{6,8})$/);
  if (local && (local[1]!.length + local[2]!.length === 10)) d = `${local[1]}${local[2]}`;
  return d.slice(-10);
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function leerContactos(texto: string): ResultadoLectura {
  const [encabezado, ...resto] = parsearCsv(texto);
  if (!encabezado) throw new Error('El archivo está vacío.');
  const col = detectarColumnas(encabezado);
  if (col.nombre === undefined || col.telefono === undefined) {
    throw new Error('No encontré las columnas de nombre y teléfono. Usá encabezados como "nombre" y "telefono" (o el CSV de contactos de WhatsApp).');
  }
  const formato = encabezado.some((h) => h.trim() === 'saved_name') ? 'whatsapp' : 'generico';

  const resultado: ResultadoLectura = { formato, totalFilas: resto.length, filas: [], sinNombre: 0, invalidas: [], duplicadasEnArchivo: 0 };
  const vistos = new Set<string>();
  resto.forEach((valores, i) => {
    const fila = i + 2;
    const nombre = (valores[col.nombre!] ?? '').trim();
    const telefonoOriginal = (valores[col.telefono!] ?? '').trim();
    const emailCrudo = col.email !== undefined ? (valores[col.email] ?? '').trim() : '';
    // En el export de WhatsApp, sin nombre guardado es un número que nunca se agendó: no se importa.
    if (!nombre) {
      resultado.sinNombre++;
      return;
    }
    const telefono = soloDigitos(telefonoOriginal);
    if (telefono.length < 8) {
      resultado.invalidas.push({ fila, motivo: `"${nombre}": teléfono vacío o incompleto.` });
      return;
    }
    if (emailCrudo && !EMAIL.test(emailCrudo)) {
      resultado.invalidas.push({ fila, motivo: `"${nombre}": el email "${emailCrudo}" no es válido.` });
      return;
    }
    const clave = claveTelefono(telefono);
    if (vistos.has(clave)) {
      resultado.duplicadasEnArchivo++;
      return;
    }
    vistos.add(clave);
    const formateado = col.telefonoFormateado !== undefined ? (valores[col.telefonoFormateado] ?? '').trim() : '';
    resultado.filas.push({
      fila,
      nombre: nombre.slice(0, 200),
      telefono,
      telefonoMostrar: formateado || telefonoOriginal,
      email: emailCrudo ? emailCrudo.toLowerCase() : null,
    });
  });
  return resultado;
}
