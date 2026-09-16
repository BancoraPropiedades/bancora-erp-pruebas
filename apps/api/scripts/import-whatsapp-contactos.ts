/**
 * Importación única de Contactos reales desde el export de WhatsApp
 * (`MODULO WHATSAPP/whatsapp-saved-contacts-20260826.csv`, gitignorado —
 * nunca entra al repo).
 *
 * Decisión de esta importación (confirmada con el usuario): el export solo
 * trae nombre + teléfono, nunca DNI/CUIT — así que se usa el nuevo valor de
 * catálogo `tipo_documento.SIN_DOC` ("Sin documentar") con el teléfono como
 * `numeroDocumento`. No se inventa ningún dato: el teléfono es real, solo se
 * usa como clave de identidad interina hasta que exista un Contrato real que
 * exija DNI/CUIT (ver invariante 1 del Domain Model, sin romperlo).
 *
 * Solo importa filas con `saved_name` no vacío (286 de 1076) — son los
 * números que Bancora efectivamente guardó como contacto real, no cualquier
 * número que alguna vez escribió. Idempotente: upsert por
 * (tipoDocumentoId, numeroDocumento), se puede correr de nuevo sin duplicar.
 *
 * Uso: pnpm --filter @bancora/api exec tsx scripts/import-whatsapp-contactos.ts
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const CSV_PATH = resolve(__dirname, '../../../MODULO WHATSAPP/whatsapp-saved-contacts-20260826.csv');

/** Parser CSV mínimo (RFC4180: comillas dobles, "" escapada, comas dentro de campos citados) — suficiente para este export puntual, sin agregar una dependencia nueva para un script de una sola vez. */
function parseCsvLine(line: string): string[] {
  const campos: string[] = [];
  let actual = '';
  let dentroDeComillas = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (dentroDeComillas) {
      if (c === '"') {
        if (line[i + 1] === '"') {
          actual += '"';
          i++;
        } else {
          dentroDeComillas = false;
        }
      } else {
        actual += c;
      }
    } else if (c === '"') {
      dentroDeComillas = true;
    } else if (c === ',') {
      campos.push(actual);
      actual = '';
    } else {
      actual += c;
    }
  }
  campos.push(actual);
  return campos;
}

interface FilaContacto {
  phoneNumber: string;
  formattedPhone: string;
  savedName: string;
}

function leerContactosGuardados(): FilaContacto[] {
  const contenido = readFileSync(CSV_PATH, 'utf-8').replace(/^﻿/, '');
  const [encabezado, ...lineas] = contenido.split(/\r?\n/).filter((l) => l.length > 0);
  const columnas = parseCsvLine(encabezado);
  const idx = {
    phone_number: columnas.indexOf('phone_number'),
    formatted_phone: columnas.indexOf('formatted_phone'),
    saved_name: columnas.indexOf('saved_name'),
  };

  const filas: FilaContacto[] = [];
  for (const linea of lineas) {
    const campos = parseCsvLine(linea);
    const savedName = (campos[idx.saved_name] ?? '').trim();
    if (!savedName) continue; // solo contactos que Bancora efectivamente guardó con nombre
    filas.push({
      phoneNumber: campos[idx.phone_number].trim(),
      formattedPhone: campos[idx.formatted_phone].trim(),
      savedName,
    });
  }
  return filas;
}

async function main() {
  const filas = leerContactosGuardados();
  console.log(`[import-whatsapp] ${filas.length} filas con nombre guardado en el CSV.`);

  const tipoDocumento = await prisma.catalogoValor.findFirst({
    where: { codigo: 'SIN_DOC', catalogoTipo: { codigo: 'tipo_documento' } },
  });
  if (!tipoDocumento) {
    throw new Error('Catálogo tipo_documento.SIN_DOC no existe — corré `pnpm db:seed` primero.');
  }

  // Dedupe por teléfono: un mismo número puede haber sido guardado más de
  // una vez con nombres distintos a lo largo del tiempo — nos quedamos con
  // el primero y avisamos, en vez de fallar el `unique` o pisar en silencio.
  const vistos = new Set<string>();
  let creados = 0;
  let actualizados = 0;
  let saltadosPorDuplicado = 0;

  for (const fila of filas) {
    if (vistos.has(fila.phoneNumber)) {
      saltadosPorDuplicado++;
      console.log(`[import-whatsapp] duplicado, se omite: "${fila.savedName}" (${fila.phoneNumber})`);
      continue;
    }
    vistos.add(fila.phoneNumber);

    const existente = await prisma.contacto.findUnique({
      where: { tipoDocumentoId_numeroDocumento: { tipoDocumentoId: tipoDocumento.id, numeroDocumento: fila.phoneNumber } },
    });

    await prisma.contacto.upsert({
      where: { tipoDocumentoId_numeroDocumento: { tipoDocumentoId: tipoDocumento.id, numeroDocumento: fila.phoneNumber } },
      update: {
        nombreCompleto: fila.savedName,
        telefono: fila.formattedPhone || fila.phoneNumber,
      },
      create: {
        tipoPersona: 'FISICA',
        tipoDocumentoId: tipoDocumento.id,
        numeroDocumento: fila.phoneNumber,
        nombreCompleto: fila.savedName,
        telefono: fila.formattedPhone || fila.phoneNumber,
        notas: 'Importado de contactos guardados de WhatsApp (WASendly), export 26/08/2026.',
      },
    });

    if (existente) actualizados++;
    else creados++;
  }

  console.log(`[import-whatsapp] Contactos creados: ${creados}. Actualizados (ya existían): ${actualizados}. Duplicados omitidos: ${saltadosPorDuplicado}.`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
