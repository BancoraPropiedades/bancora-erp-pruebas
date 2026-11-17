import { ahoraArgentina, normalizarInterpretacion, promptAsistente } from './asistente-voz';

const AHORA = new Date('2026-11-17T18:20:00Z'); // martes 17, 15:20 en Argentina

describe('asistente por voz', () => {
  it('el prompt lleva la fecha y la hora de Argentina', () => {
    expect(ahoraArgentina(AHORA)).toEqual({ fecha: '2026-11-17', hora: '15:20', diaSemana: 'martes' });
    expect(promptAsistente(AHORA, true)).toContain('martes 2026-11-17, 15:20');
  });

  it('acepta nota, recordatorio y tarea; la hora del recordatorio es de Argentina', () => {
    const r = normalizarInterpretacion(
      {
        transcripcion: ' Recordame mañana a las 10 llamar a Lucía ',
        acciones: [
          { tipo: 'recordatorio', titulo: 'Llamar a Lucía', fechaHora: '2026-11-18T10:00' },
          { tipo: 'nota', titulo: 'Para llevar', items: ['llaves', ' ', 'fotos'] },
          { tipo: 'tarea', titulo: 'Preparar cartel', fechaVencimiento: '2026-11-20', prioridad: 'URGENTE' },
        ],
        aclaracion: null,
      },
      AHORA,
    );
    expect(r.transcripcion).toBe('Recordame mañana a las 10 llamar a Lucía');
    expect(r.acciones).toEqual([
      { tipo: 'recordatorio', titulo: 'Llamar a Lucía', recordatorioAt: '2026-11-18T13:00:00.000Z' },
      { tipo: 'nota', titulo: 'Para llevar', contenido: null, items: ['llaves', 'fotos'] },
      { tipo: 'tarea', titulo: 'Preparar cartel', descripcion: null, fechaVencimiento: '2026-11-20', prioridad: 'MEDIA' },
    ]);
    expect(r.aclaracion).toBeNull();
  });

  it('descarta lo incompleto y avisa si falta o pasó la hora de un recordatorio', () => {
    const r = normalizarInterpretacion(
      {
        acciones: [
          { tipo: 'recordatorio', titulo: 'Sin hora' },
          { tipo: 'recordatorio', titulo: 'Ayer', fechaHora: '2026-11-16T10:00' },
          { tipo: 'tarea', titulo: '  ' },
          { tipo: 'otra cosa' },
          'basura',
        ],
      },
      AHORA,
    );
    expect(r.acciones.map((a) => a.titulo)).toEqual(['Ayer']);
    expect(r.aclaracion).toContain('No entendí cuándo avisarte "Sin hora"');
    expect(r.aclaracion).toContain('quedó en el pasado');
  });

  it('una respuesta rota no rompe nada', () => {
    expect(normalizarInterpretacion(null, AHORA)).toEqual({ transcripcion: '', acciones: [], aclaracion: null });
  });
});
