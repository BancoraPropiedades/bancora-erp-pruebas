import { EstadoTarea } from '@prisma/client';
import { cambiosDesdeGoogle, tareaAGoogle, tareaNuevaDesdeGoogle, type TareaParaGoogle } from './google-tasks';

const base: TareaParaGoogle = {
  titulo: 'Llamar a Lucía',
  descripcion: 'por la visita',
  estado: EstadoTarea.PENDIENTE,
  fechaVencimiento: new Date('2026-12-01T00:00:00Z'),
  recordatorioAt: null,
};

describe('Google Tasks', () => {
  it('una Tarea viaja con título, notas, vencimiento y tildado', () => {
    expect(tareaAGoogle(base)).toEqual({ titulo: 'Llamar a Lucía', notas: 'por la visita', vence: '2026-12-01', completada: false });
    expect(tareaAGoogle({ ...base, estado: EstadoTarea.COMPLETADA }).completada).toBe(true);
  });

  it('con "Recordarme" va el día del recordatorio (hora argentina) y la hora en las notas', () => {
    // 01:30 UTC del 2 = 22:30 del 1 en Argentina.
    const g = tareaAGoogle({ ...base, recordatorioAt: new Date('2026-12-02T01:30:00Z') });
    expect(g.vence).toBe('2026-12-01');
    expect(g.notas).toBe('⏰ Recordatorio: 22:30 h\npor la visita');
  });

  it('sin cambios no hay nada que aplicar', () => {
    expect(cambiosDesdeGoogle(base, { ...tareaAGoogle(base), borrada: false })).toBeNull();
  });

  it('título, notas, fecha y tildado vuelven de Google', () => {
    expect(
      cambiosDesdeGoogle(base, { titulo: 'Llamar a Lucía hoy', notas: null, vence: '2026-12-03', completada: true, borrada: false }),
    ).toEqual({
      titulo: 'Llamar a Lucía hoy',
      descripcion: null,
      fechaVencimiento: new Date('2026-12-03T00:00:00Z'),
      estado: EstadoTarea.COMPLETADA,
      corregirEnGoogle: false,
    });
  });

  it('la línea del recordatorio no se toma como descripción, y la fecha de un recordatorio no se mueve desde Google', () => {
    const conRecordatorio = { ...base, recordatorioAt: new Date('2026-12-02T13:00:00Z') };
    const enGoogle = tareaAGoogle(conRecordatorio);
    expect(cambiosDesdeGoogle(conRecordatorio, { ...enGoogle, borrada: false })).toBeNull();
    expect(cambiosDesdeGoogle(conRecordatorio, { ...enGoogle, vence: '2026-12-09', borrada: false })).toEqual({ corregirEnGoogle: true });
  });

  it('destildar algo completado no lo reabre: se corrige en Google', () => {
    const completada = { ...base, estado: EstadoTarea.COMPLETADA };
    expect(cambiosDesdeGoogle(completada, { ...tareaAGoogle(completada), completada: false, borrada: false })).toEqual({ corregirEnGoogle: true });
  });

  it('una cancelada o algo borrado en Google no cambia nada', () => {
    expect(cambiosDesdeGoogle({ ...base, estado: EstadoTarea.CANCELADA }, { ...tareaAGoogle(base), titulo: 'x', borrada: false })).toBeNull();
    expect(cambiosDesdeGoogle(base, { ...tareaAGoogle(base), titulo: 'x', borrada: true })).toBeNull();
  });

  it('solo se traen tareas nuevas con título, sin tildar y sin borrar', () => {
    const nueva = { titulo: 'Comprar cartel', notas: 'grande', vence: null, completada: false, borrada: false };
    expect(tareaNuevaDesdeGoogle(nueva)).toEqual({ titulo: 'Comprar cartel', descripcion: 'grande', fechaVencimiento: null });
    expect(tareaNuevaDesdeGoogle({ ...nueva, titulo: '' })).toBeNull();
    expect(tareaNuevaDesdeGoogle({ ...nueva, completada: true })).toBeNull();
    expect(tareaNuevaDesdeGoogle({ ...nueva, borrada: true })).toBeNull();
  });
});
