import { BadRequestException, Injectable, type PipeTransform } from '@nestjs/common';
import { isUUID } from 'class-validator';

/** `?param=a,b,c` → `['a','b','c']`, validando que cada uno sea un UUID. Ausente → `undefined`. */
@Injectable()
export class ParseUuidListPipe implements PipeTransform<string | undefined, string[] | undefined> {
  transform(valor: string | undefined): string[] | undefined {
    if (valor === undefined || valor.trim() === '') return undefined;
    const ids = valor.split(',').map((id) => id.trim()).filter(Boolean);
    if (ids.length > 20 || ids.some((id) => !isUUID(id))) {
      throw new BadRequestException('etiquetaIds debe ser una lista de hasta 20 UUID separados por comas.');
    }
    return ids;
  }
}
