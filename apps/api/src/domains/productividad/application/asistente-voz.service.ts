import { BadRequestException, Injectable } from '@nestjs/common';
import { AuditService } from '@infrastructure/audit/audit.service';
import { GeminiService } from '@infrastructure/gemini/gemini.service';
import { normalizarInterpretacion, promptAsistente, type Interpretacion } from '../domain/asistente-voz';

/** Formatos de audio que acepta Gemini (la web manda WAV). */
const FORMATOS_AUDIO = ['audio/wav', 'audio/x-wav', 'audio/wave', 'audio/mp3', 'audio/mpeg', 'audio/ogg', 'audio/flac', 'audio/aac'];

/**
 * Caso de uso: asistente por voz de Mis notas (2026-11-17, pedido del
 * usuario). Gemini escucha (o lee) la instrucción y devuelve qué
 * registrar; este servicio solo INTERPRETA. Lo que el usuario confirma en
 * la pantalla se crea con los endpoints de siempre (notas y tareas), con sus
 * mismas reglas y permisos.
 */
@Injectable()
export class AsistenteVozService {
  constructor(
    private readonly gemini: GeminiService,
    private readonly audit: AuditService,
  ) {}

  async interpretar(entrada: { audio?: { mimeType: string; datos: Buffer }; texto?: string }, usuarioId: string): Promise<Interpretacion> {
    const ahora = new Date();
    let crudo: unknown;
    if (entrada.audio) {
      const mimeType = entrada.audio.mimeType.split(';')[0]!.trim().toLowerCase();
      if (!FORMATOS_AUDIO.includes(mimeType)) throw new BadRequestException('Formato de audio no soportado.');
      crudo = await this.gemini.generarJSON(promptAsistente(ahora, true), { mimeType: mimeType.startsWith('audio/w') || mimeType === 'audio/x-wav' ? 'audio/wav' : mimeType, datos: entrada.audio.datos });
    } else {
      const texto = entrada.texto?.trim();
      if (!texto) throw new BadRequestException('Grabá un audio o escribí la instrucción.');
      crudo = await this.gemini.generarJSON(`${promptAsistente(ahora, false)}${texto.slice(0, 4000)}`);
    }
    const interpretacion = normalizarInterpretacion(crudo, ahora);
    this.audit.record({
      actorId: usuarioId,
      actorType: 'user',
      action: 'asistente_voz.interpretado',
      entityType: 'AsistenteVoz',
      entityId: usuarioId,
      // Solo qué se propuso, no el contenido (son notas privadas).
      after: { porAudio: Boolean(entrada.audio), acciones: interpretacion.acciones.map((a) => a.tipo) },
      occurredAt: ahora,
    });
    return interpretacion;
  }
}
