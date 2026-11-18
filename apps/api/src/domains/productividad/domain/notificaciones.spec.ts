import {
  inicioDelDiaArgentina,
  marcarNuevas,
  ordenarNotificaciones,
  type Notificacion,
} from './notificaciones';

const n = (tipo: Notificacion['tipo'], fecha: string, nueva: boolean): Notificacion => ({
  id: `${tipo}:${fecha}`,
  tipo,
  titulo: tipo,
  detalle: '',
  fecha: new Date(fecha),
  href: '/',
  nueva,
});

describe('notificaciones', () => {
  it('el día argentino empieza a las 03:00 UTC', () => {
    expect(inicioDelDiaArgentina(new Date('2026-11-17T02:59:00Z')).toISOString()).toBe(
      '2026-11-16T03:00:00.000Z',
    );
    expect(inicioDelDiaArgentina(new Date('2026-11-17T03:00:00Z')).toISOString()).toBe(
      '2026-11-17T03:00:00.000Z',
    );
  });

  it('nuevas: posteriores a la última apertura; sin apertura previa, todas', () => {
    const lista = [
      { fecha: new Date('2026-11-17T10:00:00Z') },
      { fecha: new Date('2026-11-17T12:00:00Z') },
    ];
    expect(marcarNuevas(lista, new Date('2026-11-17T11:00:00Z')).map((x) => x.nueva)).toEqual([
      false,
      true,
    ]);
    expect(marcarNuevas(lista, null).every((x) => x.nueva)).toBe(true);
  });

  it('orden: nuevas primero, después por urgencia y lo más reciente', () => {
    const ordenadas = ordenarNotificaciones([
      n('CONSULTA_ASIGNADA', '2026-11-17T09:00:00Z', false),
      n('TAREA_VENCIDA', '2026-11-16T03:00:00Z', false),
      n('TAREA_ASIGNADA', '2026-11-17T10:00:00Z', true),
      n('RECORDATORIO', '2026-11-17T03:00:00Z', true),
    ]);
    expect(ordenadas.map((x) => x.tipo)).toEqual([
      'RECORDATORIO',
      'TAREA_ASIGNADA',
      'TAREA_VENCIDA',
      'CONSULTA_ASIGNADA',
    ]);
  });
});
