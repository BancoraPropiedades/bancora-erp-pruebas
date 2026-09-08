/**
 * Estado de Contrato — Patrón H, calculado, nunca persistido
 * (docs/02_DATABASE_DESIGN.md §6 "contratos"; invariante 8 del Domain
 * Model: "el estado de un Contrato es siempre una consecuencia calculable
 * de su historia y sus fechas, nunca un valor arbitrario"). Se calcula acá,
 * en Aplicación, a partir de `fechaInicio`/`fechaFin` y de la existencia
 * de un evento de rescisión en `ContratoEvento` — nunca se agrega una
 * columna `estado` editable para simplificar la UI.
 */
export type EstadoContrato = 'vigente' | 'por_vencer' | 'finalizado' | 'rescindido';

/** Ventana, en días antes de `fechaFin`, en la que un Contrato se considera "por vencer". Umbral de negocio razonable para locación, no una regla ya aprobada en los documentos — ajustable sin migración porque no se persiste. */
const DIAS_POR_VENCER = 60;

export interface ContratoParaEstado {
  fechaInicio: Date | null;
  fechaFin: Date | null;
  eventos: { tipoEvento: { codigo: string } }[];
}

export function calcularEstadoContrato(contrato: ContratoParaEstado, ahora: Date = new Date()): EstadoContrato {
  const fueRescindido = contrato.eventos.some((evento) => evento.tipoEvento.codigo === 'rescision');
  if (fueRescindido) return 'rescindido';

  if (contrato.fechaFin && ahora > contrato.fechaFin) return 'finalizado';

  if (contrato.fechaFin) {
    const diasParaVencer = Math.ceil((contrato.fechaFin.getTime() - ahora.getTime()) / (1000 * 60 * 60 * 24));
    if (diasParaVencer <= DIAS_POR_VENCER) return 'por_vencer';
  }

  return 'vigente';
}

/** Invariante 2 del Domain Model: un Contrato de locación no existe sin un Contacto Propietario/Vendedor y un Contacto Inquilino/Comprador asociados. */
export function validarPartesMinimas(
  tipoContrato: 'VENTA' | 'LOCACION',
  rolesPresentes: string[],
): { valido: true } | { valido: false; motivo: string } {
  const [rolParteA, rolParteB] = tipoContrato === 'LOCACION' ? ['propietario', 'inquilino'] : ['vendedor', 'comprador'];
  if (!rolesPresentes.includes(rolParteA)) {
    return { valido: false, motivo: `Falta al menos un Contacto con rol "${rolParteA}" en las partes del Contrato.` };
  }
  if (!rolesPresentes.includes(rolParteB)) {
    return { valido: false, motivo: `Falta al menos un Contacto con rol "${rolParteB}" en las partes del Contrato.` };
  }
  return { valido: true };
}
