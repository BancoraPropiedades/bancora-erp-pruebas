import { diaArgentina, resumirTareas, type TareaParaResumen } from './resumen-tareas';

const periodo = { desde: new Date('2026-11-01T03:00:00Z'), hasta: new Date('2026-12-01T03:00:00Z') };
const hoy = '2026-11-12';
const tarea = (extra: Partial<TareaParaResumen>): TareaParaResumen => ({
  asignadoAId: 'ana',
  estado: 'PENDIENTE',
  createdAt: new Date('2026-11-02T15:00:00Z'),
  fechaVencimiento: null,
  completadaAt: null,
  ...extra,
});

describe('resumirTareas', () => {
  it('cuenta abiertas y vencidas al día de hoy', () => {
    const [r] = resumirTareas(
      [
        tarea({ fechaVencimiento: new Date('2026-11-10T00:00:00Z') }),
        tarea({ estado: 'EN_PROGRESO', fechaVencimiento: new Date('2026-11-12T00:00:00Z') }),
        tarea({}),
      ],
      periodo,
      hoy,
    );
    expect(r).toMatchObject({ abiertas: 3, vencidas: 1, creadas: 3 });
  });

  it('separa completadas a tiempo y con atraso según el día argentino del cierre', () => {
    const [r] = resumirTareas(
      [
        // Cerrada el 10 a las 23:30 en Argentina (02:30 UTC del 11): a tiempo para un vencimiento del 10.
        tarea({ estado: 'COMPLETADA', fechaVencimiento: new Date('2026-11-10T00:00:00Z'), completadaAt: new Date('2026-11-11T02:30:00Z') }),
        tarea({ estado: 'COMPLETADA', fechaVencimiento: new Date('2026-11-05T00:00:00Z'), completadaAt: new Date('2026-11-07T15:00:00Z') }),
        // Sin vencimiento: cuenta como completada pero no como a tiempo ni atrasada.
        tarea({ estado: 'COMPLETADA', completadaAt: new Date('2026-11-08T15:00:00Z') }),
        // Completada fuera del período: no cuenta.
        tarea({ estado: 'COMPLETADA', createdAt: new Date('2026-10-01T15:00:00Z'), completadaAt: new Date('2026-10-20T15:00:00Z') }),
      ],
      periodo,
      hoy,
    );
    expect(r).toMatchObject({ completadas: 3, aTiempo: 1, conAtraso: 1, abiertas: 0, creadas: 3 });
  });

  it('una fila por responsable, incluidas las canceladas del período', () => {
    const filas = resumirTareas([tarea({}), tarea({ asignadoAId: 'beto' })], periodo, hoy, new Map([['caro', 2]]));
    expect(filas.map((f) => f.usuarioId).sort()).toEqual(['ana', 'beto', 'caro']);
    expect(filas.find((f) => f.usuarioId === 'caro')?.canceladasEnPeriodo).toBe(2);
  });

  it('diaArgentina corre la fecha tres horas', () => {
    expect(diaArgentina(new Date('2026-11-13T02:59:00Z'))).toBe('2026-11-12');
    expect(diaArgentina(new Date('2026-11-13T03:00:00Z'))).toBe('2026-11-13');
  });
});
