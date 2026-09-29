import { ArgumentsHost, Catch, HttpStatus } from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import { Prisma } from '@prisma/client';
import type { Response } from 'express';

/**
 * Traduce los errores de Prisma que son culpa del pedido (no del servidor)
 * a respuestas 4xx con un mensaje entendible (2026-09-24). Antes, asignar
 * una Tarea a un Usuario inexistente o referenciar un Contacto borrado
 * terminaba en un 500 genérico. Cualquier otro error sigue el camino
 * normal de Nest (500 + log).
 */
@Catch(Prisma.PrismaClientKnownRequestError)
export class PrismaExceptionFilter extends BaseExceptionFilter {
  override catch(error: Prisma.PrismaClientKnownRequestError, host: ArgumentsHost) {
    const respuesta = RESPUESTAS[error.code];
    if (!respuesta || host.getType() !== 'http') return super.catch(error, host);

    host
      .switchToHttp()
      .getResponse<Response>()
      .status(respuesta.statusCode)
      .json({
        statusCode: respuesta.statusCode,
        error: respuesta.error,
        message: respuesta.message,
      });
  }
}

const RESPUESTAS: Record<string, { statusCode: number; error: string; message: string }> = {
  // Violación de FK: el id referenciado (usuario, contacto, propiedad…) no existe.
  P2003: {
    statusCode: HttpStatus.BAD_REQUEST,
    error: 'Bad Request',
    message:
      'Alguno de los datos relacionados (usuario, contacto, propiedad o contrato) no existe.',
  },
  // update/delete sobre un registro inexistente.
  P2025: {
    statusCode: HttpStatus.NOT_FOUND,
    error: 'Not Found',
    message: 'El registro no existe.',
  },
  // Restricción de unicidad.
  P2002: {
    statusCode: HttpStatus.CONFLICT,
    error: 'Conflict',
    message: 'Ya existe un registro con esos datos.',
  },
};
