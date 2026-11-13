import { createHash } from 'node:crypto';
import { BadRequestException, Injectable } from '@nestjs/common';
import { EstadoImportacion, ResultadoImportacionItem, TipoItemImportacion, TipoPersona } from '@prisma/client';
import { AuditService } from '@infrastructure/audit/audit.service';
import { PrismaService } from '@infrastructure/persistence/prisma.service';
import { CatalogosService } from '@domains/plataforma/application/catalogos.service';
import { CATALOGO_TIPOS } from '@domains/plataforma/domain/catalogo-tipos.const';
import { claveTelefono, leerContactos, type FilaLeida, type ResultadoLectura } from '../domain/importacion-contactos';

export interface Previsualizacion {
  formato: ResultadoLectura['formato'];
  totalFilas: number;
  sinNombre: number;
  duplicadasEnArchivo: number;
  invalidas: ResultadoLectura['invalidas'];
  nuevas: { fila: number; nombre: string; telefono: string; email: string | null }[];
  yaExisten: { fila: number; nombre: string; telefono: string; contacto: { id: string; nombreCompleto: string } }[];
}

/**
 * Caso de uso: importar Contactos desde un CSV (2026-11-12, punto 4.3 del
 * plan de mejoras; solo administrador). Dos pasos sobre el mismo archivo:
 * previsualizar (qué se crearía, qué ya existe, qué está mal) y confirmar
 * (crea solo los nuevos). Nunca modifica un Contacto existente. Cada
 * confirmación queda registrada como una Importación con su resultado.
 */
@Injectable()
export class ImportacionContactosService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly catalogos: CatalogosService,
  ) {}

  async previsualizar(contenido: string): Promise<Previsualizacion> {
    const lectura = this.leer(contenido);
    const existentes = await this.contactosPorTelefono();
    const previa: Previsualizacion = {
      formato: lectura.formato,
      totalFilas: lectura.totalFilas,
      sinNombre: lectura.sinNombre,
      duplicadasEnArchivo: lectura.duplicadasEnArchivo,
      invalidas: lectura.invalidas,
      nuevas: [],
      yaExisten: [],
    };
    for (const f of lectura.filas) {
      const existente = existentes.get(claveTelefono(f.telefono));
      if (existente) previa.yaExisten.push({ fila: f.fila, nombre: f.nombre, telefono: f.telefonoMostrar, contacto: existente });
      else previa.nuevas.push({ fila: f.fila, nombre: f.nombre, telefono: f.telefonoMostrar, email: f.email });
    }
    return previa;
  }

  async confirmar(contenido: string, nombreArchivo: string, actorId: string) {
    const lectura = this.leer(contenido);
    const existentes = await this.contactosPorTelefono();
    const nuevas = lectura.filas.filter((f) => !existentes.has(claveTelefono(f.telefono)));

    const [tipoFuenteId, sinDocumentoId] = await Promise.all([
      this.catalogos.obtenerId(CATALOGO_TIPOS.TIPO_FUENTE_IMPORTACION, lectura.formato === 'whatsapp' ? 'wasendly_whatsapp' : 'csv_generico'),
      this.catalogos.obtenerId(CATALOGO_TIPOS.TIPO_DOCUMENTO, 'SIN_DOC'),
    ]);
    const importacion = await this.prisma.importacion.create({
      data: {
        tipoFuenteId,
        estado: EstadoImportacion.PROCESANDO,
        iniciadoPor: actorId,
        metadataFuente: { archivo: nombreArchivo, filas: lectura.totalFilas },
      },
    });

    const fecha = new Date().toLocaleDateString('es-AR', { timeZone: 'America/Argentina/Buenos_Aires' });
    let creados = 0;
    const errores: { fila: number; motivo: string }[] = [];
    for (const f of nuevas) {
      try {
        const contacto = await this.crearContacto(f, sinDocumentoId, `Importado del archivo "${nombreArchivo}" el ${fecha}.`);
        await this.registrarItem(importacion.id, f, ResultadoImportacionItem.CREADO, actorId, contacto.id);
        creados++;
      } catch (error) {
        const motivo = error instanceof Error ? error.message : String(error);
        errores.push({ fila: f.fila, motivo: `"${f.nombre}": ${motivo}` });
        await this.registrarItem(importacion.id, f, ResultadoImportacionItem.ERROR, actorId, undefined, motivo);
      }
    }

    const resumen = {
      creados,
      yaExistian: lectura.filas.length - nuevas.length,
      sinNombre: lectura.sinNombre,
      duplicadasEnArchivo: lectura.duplicadasEnArchivo,
      invalidas: lectura.invalidas.length,
      errores: errores.length,
    };
    await this.prisma.importacion.update({
      where: { id: importacion.id },
      data: {
        estado: errores.length ? EstadoImportacion.COMPLETADA_CON_ERRORES : EstadoImportacion.COMPLETADA,
        finalizadoAt: new Date(),
        resumen,
      },
    });
    this.audit.record({
      actorId,
      actorType: 'user',
      action: 'contactos.importados',
      entityType: 'Importacion',
      entityId: importacion.id,
      after: { archivo: nombreArchivo, ...resumen },
      occurredAt: new Date(),
    });
    return { importacionId: importacion.id, ...resumen, detalleErrores: errores };
  }

  private leer(contenido: string): ResultadoLectura {
    try {
      return leerContactos(contenido);
    } catch (error) {
      throw new BadRequestException(error instanceof Error ? error.message : 'No se pudo leer el archivo.');
    }
  }

  /** Contactos vigentes indexados por la clave de su teléfono (o del documento "Sin documentar", que es el teléfono). */
  private async contactosPorTelefono() {
    const contactos = await this.prisma.contacto.findMany({
      where: { deletedAt: null },
      select: { id: true, nombreCompleto: true, telefono: true, numeroDocumento: true, tipoDocumento: { select: { codigo: true } } },
    });
    const mapa = new Map<string, { id: string; nombreCompleto: string }>();
    for (const c of contactos) {
      const claves = [c.telefono, c.tipoDocumento?.codigo === 'SIN_DOC' ? c.numeroDocumento : null]
        .filter((t): t is string => Boolean(t) && t!.replace(/\D/g, '').length >= 8)
        .map(claveTelefono);
      for (const clave of claves) if (!mapa.has(clave)) mapa.set(clave, { id: c.id, nombreCompleto: c.nombreCompleto });
    }
    return mapa;
  }

  private crearContacto(f: FilaLeida, tipoDocumentoId: string, notas: string) {
    return this.prisma.contacto.create({
      data: {
        tipoPersona: TipoPersona.FISICA,
        tipoDocumentoId,
        numeroDocumento: f.telefono,
        nombreCompleto: f.nombre,
        telefono: f.telefonoMostrar,
        email: f.email,
        notas,
      },
      select: { id: true },
    });
  }

  private registrarItem(
    importacionId: string,
    f: FilaLeida,
    resultado: ResultadoImportacionItem,
    actorId: string,
    contactoId?: string,
    errorDetalle?: string,
  ) {
    return this.prisma.importacionItem.create({
      data: {
        importacionId,
        tipoItem: TipoItemImportacion.CONTACTO,
        origenHash: createHash('sha256').update(`${f.fila}:${f.telefono}`).digest('hex'),
        resultado,
        contactoId,
        errorDetalle,
        datosOrigen: { fila: f.fila, nombre: f.nombre, telefono: f.telefonoMostrar, email: f.email },
        createdBy: actorId,
      },
    });
  }
}
