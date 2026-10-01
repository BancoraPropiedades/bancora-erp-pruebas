import { PartialType } from '@nestjs/swagger';
import { CrearPropiedadDto } from './crear-propiedad.dto';

/**
 * Edición de Propiedad — mismos campos y validaciones que el alta, todos
 * opcionales. Un campo ausente no se toca; un campo en `null` se vacía.
 */
export class ActualizarPropiedadDto extends PartialType(CrearPropiedadDto) {}
