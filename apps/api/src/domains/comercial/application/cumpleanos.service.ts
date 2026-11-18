import { Injectable } from '@nestjs/common';
import { PrismaService } from '@infrastructure/persistence/prisma.service';
import { armarSaludo, proximoCumpleanos, SALUDO_POR_DEFECTO } from '../domain/cumpleanos';

/** "Hoy" en Argentina como fecha UTC a medianoche. */
export const hoyArgentina = (ahora = new Date()) =>
  new Date(`${new Date(ahora.getTime() - 3 * 3600_000).toISOString().slice(0, 10)}T00:00:00Z`);

export interface CumpleanosDto {
  contactoId: string;
  nombreCompleto: string;
  telefono: string | null;
  email: string | null;
  dia: number;
  mes: number;
  /** 0 = hoy. */
  enDias: number;
  fecha: string;
  cumple: number | null;
  /** El saludo de quien pregunta, ya con el nombre del contacto. */
  saludo: string;
}

/**
 * Cumpleaños de los contactos (2026-11-18, pedido del usuario): quién
 * cumple hoy y en los próximos días, con el saludo de cada usuario listo
 * para mandar por WhatsApp o correo con un toque (no se envía nada solo).
 */
@Injectable()
export class CumpleanosService {
  constructor(private readonly prisma: PrismaService) {}

  async proximos(usuarioId: string, dias: number, ahora = new Date()): Promise<CumpleanosDto[]> {
    const hoy = hoyArgentina(ahora);
    const [contactos, plantilla] = await Promise.all([
      this.prisma.contacto.findMany({
        where: { deletedAt: null, nacimientoDia: { not: null }, nacimientoMes: { not: null } },
        select: {
          id: true,
          nombreCompleto: true,
          telefono: true,
          email: true,
          nacimientoDia: true,
          nacimientoMes: true,
          nacimientoAnio: true,
        },
      }),
      this.plantilla(usuarioId),
    ]);
    return contactos
      .map((c) => {
        const p = proximoCumpleanos(
          { dia: c.nacimientoDia!, mes: c.nacimientoMes!, anio: c.nacimientoAnio },
          hoy,
        );
        return {
          contactoId: c.id,
          nombreCompleto: c.nombreCompleto,
          telefono: c.telefono,
          email: c.email,
          dia: c.nacimientoDia!,
          mes: c.nacimientoMes!,
          enDias: p.enDias,
          fecha: p.fecha.toISOString().slice(0, 10),
          cumple: p.cumple,
          saludo: armarSaludo(plantilla, c.nombreCompleto),
        };
      })
      .filter((c) => c.enDias <= dias)
      .sort(
        (a, b) => a.enDias - b.enDias || a.nombreCompleto.localeCompare(b.nombreCompleto, 'es'),
      );
  }

  /** El saludo propio del usuario, o el de Bancora. */
  async plantilla(usuarioId: string): Promise<string> {
    const u = await this.prisma.usuario.findUnique({
      where: { id: usuarioId },
      select: { saludoCumpleanos: true },
    });
    return u?.saludoCumpleanos?.trim() || SALUDO_POR_DEFECTO;
  }

  async verSaludo(usuarioId: string) {
    const u = await this.prisma.usuario.findUnique({
      where: { id: usuarioId },
      select: { saludoCumpleanos: true },
    });
    return { texto: u?.saludoCumpleanos ?? null, porDefecto: SALUDO_POR_DEFECTO };
  }

  async guardarSaludo(usuarioId: string, texto: string | null) {
    const limpio = texto?.trim() || null;
    await this.prisma.usuario.update({
      where: { id: usuarioId },
      data: { saludoCumpleanos: limpio },
    });
    return { texto: limpio, porDefecto: SALUDO_POR_DEFECTO };
  }
}
