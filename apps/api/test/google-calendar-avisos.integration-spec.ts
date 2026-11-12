import type { INestApplication } from '@nestjs/common';
import { GoogleCalendarConexionesService } from '@domains/plataforma/application/google-calendar-conexiones.service';
import {
  AVISO_EVENTO_MINUTOS,
  AVISO_TAREA_MINUTOS,
  GoogleCalendarSyncService,
} from '@domains/productividad/application/google-calendar-sync.service';
import { ProductividadModule } from '@domains/productividad/productividad.module';
import {
  type EventoGoogleCalendarInput,
  GoogleCalendarApiService,
} from '@infrastructure/google-calendar/google-calendar-api.service';
import type { PrismaService } from '@infrastructure/persistence/prisma.service';
import { crearAppHttp, usuariosSeed } from './helpers/app-http';

/**
 * Avisos al celular vía Google Calendar (2026-11-12, fase 2 del plan de
 * mejoras): exportación inicial de lo pendiente al conectar y avisos para
 * los eventos que Bancora creó antes. Base real; Google es un doble que
 * anota cada llamada.
 */
describe('Productividad — avisos de Google Calendar (integración)', () => {
  const RUN = `TEST-AVISOS-${Date.now()}`;
  const creados: EventoGoogleCalendarInput[] = [];
  const avisosActualizados: { googleEventId: string; recordatorios: number[] }[] = [];

  let app: INestApplication;
  let prisma: PrismaService;
  let sync: GoogleCalendarSyncService;
  let usuarioId: string;
  let conexionPrevia: boolean;
  const ids = { tareaFutura: '', tareaConRecordatorio: '', tareaVencida: '', eventoFuturo: '', eventoViejoSinAvisos: '', eventoImportado: '' };

  beforeAll(async () => {
    ({ app, prisma } = await crearAppHttp(
      [ProductividadModule],
      [
        { provide: GoogleCalendarConexionesService, useValue: { obtenerAccessTokenValido: async () => 'token-de-prueba' } },
        {
          provide: GoogleCalendarApiService,
          useValue: {
            estaConfigurado: () => false,
            crearEvento: async (_token: string, evento: EventoGoogleCalendarInput) => {
              creados.push(evento);
              return `${RUN}-google-${creados.length}`;
            },
            actualizarAvisos: async (_token: string, googleEventId: string, recordatorios: number[]) => {
              avisosActualizados.push({ googleEventId, recordatorios });
            },
          },
        },
      ],
    ));
    sync = app.get(GoogleCalendarSyncService);
    usuarioId = (await usuariosSeed(prisma)).agente.id;

    conexionPrevia = Boolean(await prisma.googleCalendarConexion.findUnique({ where: { usuarioId } }));
    await prisma.googleCalendarConexion.upsert({
      where: { usuarioId },
      create: { usuarioId, googleEmail: `${RUN}@example.com`, refreshTokenCifrado: 'x', scope: 'calendar.events' },
      update: { exportacionInicialAt: null },
    });

    const manana = new Date(Date.now() + 24 * 3600_000);
    const tipoEventoId = (await prisma.catalogoValor.findFirstOrThrow({ where: { codigo: 'visita', catalogoTipo: { codigo: 'tipo_evento_agenda' } } })).id;
    const tarea = (titulo: string, fechaVencimiento: Date) =>
      prisma.tarea.create({ data: { titulo: `${RUN} ${titulo}`, asignadoAId: usuarioId, fechaVencimiento } });
    const evento = (titulo: string, fechaHora: Date) =>
      prisma.eventoAgenda.create({ data: { titulo: `${RUN} ${titulo}`, tipoEventoId, fechaHora, agenteAsignadoId: usuarioId } });

    ids.tareaFutura = (await tarea('tarea futura', new Date(`${manana.toISOString().slice(0, 10)}T00:00:00Z`))).id;
    ids.tareaVencida = (await tarea('tarea vencida', new Date('2026-01-05T00:00:00Z'))).id;
    // Recordatorio con hora y sin vencimiento.
    ids.tareaConRecordatorio = (
      await prisma.tarea.create({ data: { titulo: `${RUN} tarea con recordatorio`, asignadoAId: usuarioId, recordatorioAt: manana } })
    ).id;
    ids.eventoFuturo = (await evento('evento futuro', manana)).id;
    // Ya estaba en Google desde antes de los avisos.
    ids.eventoViejoSinAvisos = (await evento('evento ya sincronizado', manana)).id;
    await prisma.googleCalendarEvento.create({
      data: { usuarioId, origenTipo: 'EVENTO_AGENDA', origenId: ids.eventoViejoSinAvisos, googleEventId: `${RUN}-viejo` },
    });
    // Nació en el Google del usuario: sus avisos son de él.
    ids.eventoImportado = (await evento('evento importado', manana)).id;
    await prisma.googleCalendarEvento.create({
      data: { usuarioId, origenTipo: 'EVENTO_AGENDA', origenId: ids.eventoImportado, googleEventId: `${RUN}-importado`, importadoDeGoogle: true },
    });
  }, 30_000);

  afterAll(async () => {
    await prisma.googleCalendarEvento.deleteMany({ where: { OR: [{ googleEventId: { startsWith: RUN } }, { origenId: { in: Object.values(ids) } }] } });
    await prisma.tarea.deleteMany({ where: { titulo: { startsWith: RUN } } });
    await prisma.eventoAgenda.deleteMany({ where: { titulo: { startsWith: RUN } } });
    if (conexionPrevia) await prisma.googleCalendarConexion.update({ where: { usuarioId }, data: { exportacionInicialAt: null } });
    else await prisma.googleCalendarConexion.deleteMany({ where: { usuarioId } });
    await prisma.$disconnect();
    await app.close();
  });

  it('al conectar manda lo pendiente con avisos, y no lo vencido', async () => {
    await sync.procesarPendientes(usuarioId);

    const delRun = creados.filter((c) => c.titulo.startsWith(RUN));
    expect(delRun.map((c) => c.titulo).sort()).toEqual([`${RUN} evento futuro`, `${RUN} tarea con recordatorio`, `${RUN} tarea futura`]);
    // Con "Recordarme": evento a esa hora que avisa en el momento.
    expect(delRun.find((c) => c.titulo.endsWith('tarea con recordatorio'))).toMatchObject({ recordatorios: [0] });
    expect(delRun.find((c) => c.titulo.endsWith('tarea con recordatorio'))).toHaveProperty('inicio');
    expect(delRun.find((c) => c.titulo.endsWith('tarea con recordatorio'))).not.toHaveProperty('fechaSolo');
    expect(delRun.find((c) => c.titulo.endsWith('tarea futura'))?.recordatorios).toEqual([AVISO_TAREA_MINUTOS]);
    expect(delRun.find((c) => c.titulo.endsWith('evento futuro'))?.recordatorios).toEqual([AVISO_EVENTO_MINUTOS]);

    const conexion = await prisma.googleCalendarConexion.findUniqueOrThrow({ where: { usuarioId } });
    expect(conexion.exportacionInicialAt).not.toBeNull();
  });

  it('pone avisos a lo que Bancora creó antes, pero no a lo importado de Google', async () => {
    expect(avisosActualizados).toContainEqual({ googleEventId: `${RUN}-viejo`, recordatorios: [AVISO_EVENTO_MINUTOS] });
    expect(avisosActualizados.some((a) => a.googleEventId === `${RUN}-importado`)).toBe(false);
    const viejo = await prisma.googleCalendarEvento.findFirstOrThrow({ where: { googleEventId: `${RUN}-viejo` } });
    expect(viejo.avisosAplicados).toBe(true);
  });

  it('la segunda vuelta no repite nada', async () => {
    const antes = { creados: creados.length, avisos: avisosActualizados.length };
    await sync.procesarPendientes(usuarioId);
    expect(creados.length).toBe(antes.creados);
    expect(avisosActualizados.length).toBe(antes.avisos);
  });
});
