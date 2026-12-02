import { Injectable } from '@nestjs/common';
import { EstadoEventoAgenda, EstadoTarea } from '@prisma/client';
import { PrismaService } from '@infrastructure/persistence/prisma.service';
import { proximoCumpleanos } from '@domains/comercial/domain/cumpleanos';
import { proximoAjuste } from '@domains/operacion-inmobiliaria/domain/ajuste-alquiler';
import {
  inicioDelDiaArgentina,
  marcarNuevas,
  ordenarNotificaciones,
  type Notificacion,
  type TipoNotificacion,
} from '../domain/notificaciones';

const DIAS_ASIGNACIONES = 7;
/** Un aviso de diferencias con la web deja de mostrarse a los 3 días (la próxima noche lo reemplaza). */
const DIAS_AVISO_WEB = 3;
const ABIERTAS = [EstadoTarea.PENDIENTE, EstadoTarea.EN_PROGRESO];

type Borrador = Omit<Notificacion, 'nueva'>;

const hora = (d: Date) =>
  d.toLocaleTimeString('es-AR', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'America/Argentina/Buenos_Aires',
  });
const diaCorto = (d: Date) =>
  d.toLocaleDateString('es-AR', { day: 'numeric', month: 'short', timeZone: 'UTC' });

/**
 * Caso de uso: la campana del encabezado (2026-11-17, punto 2.4 del plan de
 * mejoras). Para el usuario de la sesión: tareas vencidas y que vencen hoy,
 * recordatorios y eventos de hoy, y tareas o consultas que otra persona le
 * asignó en la última semana. Se calcula en cada pedido.
 */
@Injectable()
export class NotificacionesService {
  constructor(private readonly prisma: PrismaService) {}

  async listar(usuarioId: string) {
    const ahora = new Date();
    const hoy = inicioDelDiaArgentina(ahora);
    const manana = new Date(hoy.getTime() + 24 * 3600_000);
    // `fechaVencimiento` es @db.Date (medianoche UTC): "hoy" es la fecha argentina en UTC.
    const hoyFecha = new Date(
      `${new Date(hoy.getTime() + 3 * 3600_000).toISOString().slice(0, 10)}T00:00:00Z`,
    );
    const desdeAsignaciones = new Date(ahora.getTime() - DIAS_ASIGNACIONES * 24 * 3600_000);

    const [
      usuario,
      tareasConFecha,
      recordatorios,
      eventos,
      tareasAsignadas,
      reasignacionesTarea,
      consultasNuevas,
      reasignacionesConsulta,
    ] = await Promise.all([
      this.prisma.usuario.findUnique({
        where: { id: usuarioId },
        select: { notificacionesVistasAt: true, rolAcceso: true },
      }),
      this.prisma.tarea.findMany({
        where: {
          asignadoAId: usuarioId,
          estado: { in: ABIERTAS },
          archivadaAt: null,
          fechaVencimiento: { lte: hoyFecha },
        },
        select: { id: true, titulo: true, fechaVencimiento: true },
      }),
      this.prisma.tarea.findMany({
        where: {
          asignadoAId: usuarioId,
          estado: { in: ABIERTAS },
          archivadaAt: null,
          recordatorioAt: { gte: hoy, lt: manana },
        },
        select: { id: true, titulo: true, recordatorioAt: true },
      }),
      this.prisma.eventoAgenda.findMany({
        where: {
          agenteAsignadoId: usuarioId,
          estado: { in: [EstadoEventoAgenda.CONFIRMADO, EstadoEventoAgenda.TENTATIVO] },
          fechaHora: { gte: hoy, lt: manana },
        },
        select: {
          id: true,
          titulo: true,
          fechaHora: true,
          tipoEvento: { select: { etiqueta: true } },
        },
        orderBy: { fechaHora: 'asc' },
      }),
      // Tareas que otro le creó (las propias no son una novedad).
      this.prisma.tarea.findMany({
        where: {
          asignadoAId: usuarioId,
          estado: { in: ABIERTAS },
          archivadaAt: null,
          createdAt: { gte: desdeAsignaciones },
          NOT: { createdBy: usuarioId },
        },
        select: { id: true, titulo: true, createdAt: true, createdBy: true },
      }),
      // ...o que otro le pasó después (reasignación, queda en la auditoría).
      this.prisma.auditoria.findMany({
        where: {
          entidadTipo: 'Tarea',
          ocurridoEn: { gte: desdeAsignaciones },
          NOT: { usuarioId },
          valorNuevo: { path: ['asignadoAId'], equals: usuarioId },
        },
        select: { entidadId: true, ocurridoEn: true, usuarioId: true },
      }),
      this.prisma.consulta.findMany({
        where: {
          agenteAsignadoId: usuarioId,
          createdAt: { gte: desdeAsignaciones },
          NOT: { createdBy: usuarioId },
        },
        select: {
          id: true,
          createdAt: true,
          createdBy: true,
          contacto: { select: { nombreCompleto: true } },
        },
      }),
      this.prisma.auditoria.findMany({
        where: {
          entidadTipo: 'Consulta',
          ocurridoEn: { gte: desdeAsignaciones },
          NOT: { usuarioId },
          valorNuevo: { path: ['agenteAsignadoId'], equals: usuarioId },
        },
        select: { entidadId: true, ocurridoEn: true, usuarioId: true },
      }),
    ]);

    const nombres = await this.nombresDeUsuarios([
      ...tareasAsignadas.map((t) => t.createdBy),
      ...reasignacionesTarea.map((r) => r.usuarioId),
      ...consultasNuevas.map((l) => l.createdBy),
      ...reasignacionesConsulta.map((r) => r.usuarioId),
    ]);
    const quien = (id: string | null) =>
      id ? (nombres.get(id) ?? 'Otra persona') : 'Otra persona';

    const items: Borrador[] = [];
    const agregar = (
      tipo: TipoNotificacion,
      entidadId: string,
      resto: Omit<Borrador, 'id' | 'tipo'>,
    ) => {
      // Una misma tarea puede aparecer por dos motivos (p. ej. asignada y vencida): cada tipo una vez.
      const id = `${tipo}:${entidadId}`;
      if (!items.some((i) => i.id === id)) items.push({ id, tipo, ...resto });
    };

    for (const t of tareasConFecha) {
      const vencida = t.fechaVencimiento! < hoyFecha;
      agregar(vencida ? 'TAREA_VENCIDA' : 'TAREA_HOY', t.id, {
        titulo: t.titulo,
        detalle: vencida ? `Venció el ${diaCorto(t.fechaVencimiento!)}` : 'Vence hoy',
        // Es novedad desde que empezó el día en que quedó vencida (o el día de hoy).
        fecha: vencida ? new Date(t.fechaVencimiento!.getTime() + 27 * 3600_000) : hoy,
        href: '/productividad/tareas',
      });
    }
    for (const t of recordatorios) {
      agregar('RECORDATORIO', t.id, {
        titulo: t.titulo,
        detalle: `Recordatorio a las ${hora(t.recordatorioAt!)}`,
        fecha: hoy,
        href: '/productividad/tareas',
      });
    }
    for (const e of eventos) {
      agregar('EVENTO_HOY', e.id, {
        titulo: e.titulo,
        detalle: `${e.tipoEvento.etiqueta} hoy a las ${hora(e.fechaHora)}${e.fechaHora < ahora ? ' (ya empezó)' : ''}`,
        fecha: hoy,
        href: '/productividad/agenda',
      });
    }
    const tituloTarea = new Map(tareasAsignadas.map((t) => [t.id, t.titulo]));
    const reasignadasAbiertas = reasignacionesTarea.length
      ? await this.prisma.tarea.findMany({
          where: {
            id: { in: reasignacionesTarea.map((r) => r.entidadId) },
            asignadoAId: usuarioId,
            estado: { in: ABIERTAS },
            archivadaAt: null,
          },
          select: { id: true, titulo: true },
        })
      : [];
    for (const t of reasignadasAbiertas) tituloTarea.set(t.id, t.titulo);
    for (const t of tareasAsignadas) {
      agregar('TAREA_ASIGNADA', t.id, {
        titulo: t.titulo,
        detalle: `${quien(t.createdBy)} te asignó esta tarea`,
        fecha: t.createdAt,
        href: '/productividad/tareas',
      });
    }
    for (const r of reasignacionesTarea) {
      const titulo = tituloTarea.get(r.entidadId);
      if (titulo)
        agregar('TAREA_ASIGNADA', r.entidadId, {
          titulo,
          detalle: `${quien(r.usuarioId)} te pasó esta tarea`,
          fecha: r.ocurridoEn,
          href: '/productividad/tareas',
        });
    }
    const contactoDeConsulta = new Map(
      consultasNuevas.map((l) => [l.id, l.contacto.nombreCompleto]),
    );
    const reasignados = reasignacionesConsulta.length
      ? await this.prisma.consulta.findMany({
          where: {
            id: { in: reasignacionesConsulta.map((r) => r.entidadId) },
            agenteAsignadoId: usuarioId,
          },
          select: { id: true, contacto: { select: { nombreCompleto: true } } },
        })
      : [];
    for (const l of reasignados) contactoDeConsulta.set(l.id, l.contacto.nombreCompleto);
    for (const l of consultasNuevas) {
      agregar('CONSULTA_ASIGNADA', l.id, {
        titulo: `Consulta: ${l.contacto.nombreCompleto}`,
        detalle: `${quien(l.createdBy)} te asignó esta consulta`,
        fecha: l.createdAt,
        href: `/comercial/consultas/${l.id}`,
      });
    }
    for (const r of reasignacionesConsulta) {
      const contacto = contactoDeConsulta.get(r.entidadId);
      if (contacto) {
        agregar('CONSULTA_ASIGNADA', r.entidadId, {
          titulo: `Consulta: ${contacto}`,
          detalle: `${quien(r.usuarioId)} te pasó esta consulta`,
          fecha: r.ocurridoEn,
          href: `/comercial/consultas/${r.entidadId}`,
        });
      }
    }

    // Cumpleaños de hoy (2026-11-18): para todos; el saludo se manda desde la ficha o desde Inicio.
    const cumpleaneros = await this.prisma.contacto.findMany({
      // El 29/2 se festeja el 28 en los años no bisiestos: por eso se trae febrero entero.
      where: {
        deletedAt: null,
        nacimientoMes: hoyFecha.getUTCMonth() + 1,
        nacimientoDia: { not: null },
      },
      select: {
        id: true,
        nombreCompleto: true,
        nacimientoDia: true,
        nacimientoMes: true,
        nacimientoAnio: true,
      },
    });
    for (const c of cumpleaneros) {
      const p = proximoCumpleanos(
        { dia: c.nacimientoDia!, mes: c.nacimientoMes!, anio: c.nacimientoAnio },
        hoyFecha,
      );
      if (p.enDias !== 0) continue;
      agregar('CUMPLEANOS', c.id, {
        titulo: `Hoy cumple años ${c.nombreCompleto}`,
        detalle: p.cumple ? `Cumple ${p.cumple}. Mandale un saludo.` : 'Mandale un saludo.',
        fecha: hoy,
        href: `/comercial/contactos/${c.id}`,
      });
    }

    // Administradores: la última revisión de la web, si fue la nocturna y quedaron diferencias sin resolver.
    // Tesorería (2026-12-02): cuotas de depósito o comisiones vencidas o que vencen hoy.
    if (usuario?.rolAcceso === 'administrador' || usuario?.rolAcceso === 'administracion_contable') {
      const [vencidos, hoyVencen] = await Promise.all([
        this.prisma.cobroProgramado.count({ where: { estado: 'PENDIENTE', vencimiento: { lt: hoyFecha } } }),
        this.prisma.cobroProgramado.count({ where: { estado: 'PENDIENTE', vencimiento: hoyFecha } }),
      ]);
      if (vencidos + hoyVencen > 0) {
        agregar('COBROS_VENCIDOS', hoyFecha.toISOString().slice(0, 10), {
          titulo: vencidos
            ? `${vencidos} ${vencidos === 1 ? 'cobro vencido' : 'cobros vencidos'} sin registrar`
            : 'Hay cobros que vencen hoy',
          detalle: [hoyVencen ? `${hoyVencen} ${hoyVencen === 1 ? 'vence' : 'vencen'} hoy` : null, 'Depósitos en garantía y comisiones']
            .filter(Boolean)
            .join(' · '),
          fecha: hoy,
          href: '/financiero/por-cobrar',
        });
      }

      // Aumentos de alquiler (2026-12-02): los que tocan en los próximos 7 días o ya pasaron sin confirmar.
      const hoyISO = hoyFecha.toISOString().slice(0, 10);
      const enUnaSemana = new Date(hoyFecha.getTime() + 7 * 86_400_000).toISOString().slice(0, 10);
      const condiciones = await this.prisma.alquilerCondicionEconomica.findMany({
        where: {
          vigenteHasta: null,
          frecuenciaAjusteMeses: { not: null },
          alquiler: { contrato: { eventos: { none: { tipoEvento: { codigo: 'rescision' } } } } },
        },
        select: {
          monto: true,
          vigenteDesde: true,
          frecuenciaAjusteMeses: true,
          porcentajeAjuste: true,
          indiceActualizacion: { select: { codigo: true } },
          alquiler: { select: { contrato: { select: { fechaFin: true } } } },
        },
      });
      const fechas = condiciones
        .map((c) =>
          proximoAjuste(
            {
              monto: Number(c.monto),
              vigenteDesde: c.vigenteDesde.toISOString().slice(0, 10),
              indice: c.indiceActualizacion?.codigo ?? null,
              frecuenciaMeses: c.frecuenciaAjusteMeses,
              porcentaje: c.porcentajeAjuste ? Number(c.porcentajeAjuste) : null,
            },
            c.alquiler.contrato.fechaFin?.toISOString().slice(0, 10),
          ),
        )
        .filter((f): f is string => !!f && f <= enUnaSemana);
      const aumentosVencidos = fechas.filter((f) => f <= hoyISO).length;
      if (fechas.length) {
        agregar('AUMENTOS_ALQUILER', hoyISO, {
          titulo: aumentosVencidos
            ? `${aumentosVencidos} ${aumentosVencidos === 1 ? 'aumento de alquiler para confirmar' : 'aumentos de alquiler para confirmar'}`
            : `${fechas.length} ${fechas.length === 1 ? 'aumento de alquiler' : 'aumentos de alquiler'} esta semana`,
          detalle: 'Monto nuevo calculado con el índice pactado: revisalo y confirmalo',
          fecha: hoy,
          href: '/propiedades/aumentos',
        });
      }
    }

    if (usuario?.rolAcceso === 'administrador') {
      const revision = await this.prisma.revisionWeb.findFirst({ orderBy: { revisadaEn: 'desc' } });
      if (
        revision?.automatica &&
        revision.diferencias > 0 &&
        revision.revisadaEn > new Date(ahora.getTime() - DIAS_AVISO_WEB * 24 * 3600_000)
      ) {
        agregar('WEB_DIFERENCIAS', revision.id, {
          titulo: `La web tiene ${revision.diferencias} ${revision.diferencias === 1 ? 'diferencia' : 'diferencias'} con Bancora`,
          detalle:
            'Revisión automática de la noche: precios, propiedades nuevas o que ya no se publican',
          fecha: revision.revisadaEn,
          href: '/propiedades?revisarWeb=1',
        });
      }
    }

    const lista = ordenarNotificaciones(
      marcarNuevas(items, usuario?.notificacionesVistasAt ?? null),
    );
    return { noVistas: lista.filter((n) => n.nueva).length, items: lista };
  }

  /** Al abrir la campana: lo que hay hasta ahora deja de contar como nuevo. */
  async marcarVistas(usuarioId: string) {
    await this.prisma.usuario.update({
      where: { id: usuarioId },
      data: { notificacionesVistasAt: new Date() },
    });
    return { noVistas: 0 };
  }

  private async nombresDeUsuarios(ids: (string | null)[]) {
    const unicos = [...new Set(ids.filter((id): id is string => Boolean(id)))];
    if (unicos.length === 0) return new Map<string, string>();
    const usuarios = await this.prisma.usuario.findMany({
      where: { id: { in: unicos } },
      select: { id: true, nombreCompleto: true },
    });
    return new Map(usuarios.map((u) => [u.id, u.nombreCompleto]));
  }
}
