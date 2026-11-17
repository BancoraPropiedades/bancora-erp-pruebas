import { Injectable } from '@nestjs/common';

const BASE = 'https://tasks.googleapis.com/tasks/v1';

/** Tarea de Google Tasks (solo los campos que usa la sincronización). */
export interface TareaGoogleRemota {
  id: string;
  titulo: string;
  notas: string | null;
  /** YYYY-MM-DD. Google Tasks guarda solo la fecha: la hora siempre llega en 00:00. */
  vence: string | null;
  completada: boolean;
  borrada: boolean;
  /** `updated` de Google (RFC 3339): cambia con cada modificación. */
  actualizado: string;
}

export interface TareaGoogleInput {
  titulo: string;
  notas: string | null;
  vence: string | null;
  completada: boolean;
}

/** Error de la API de Tasks con el código HTTP, para que quien llama decida (404 = lista o tarea borrada a mano). */
export class GoogleTasksError extends Error {
  constructor(
    readonly status: number,
    mensaje: string,
  ) {
    super(mensaje);
  }
}

/**
 * Cliente REST de Google Tasks API v1 sobre `fetch` (2026-11-17, punto 3.6
 * del plan de mejoras). Mismo criterio que `GoogleCalendarApiService`: no
 * conoce Prisma, solo habla HTTP con Google usando el access token de la
 * conexión que ya existe para Calendar.
 */
@Injectable()
export class GoogleTasksApiService {
  /** Busca la lista con ese nombre y, si no existe, la crea. Devuelve su id. */
  async obtenerOCrearLista(accessToken: string, titulo: string): Promise<string> {
    let pageToken: string | undefined;
    do {
      const params = new URLSearchParams({ maxResults: '100' });
      if (pageToken) params.set('pageToken', pageToken);
      const data = await this.llamar<{ items?: { id: string; title: string }[]; nextPageToken?: string }>(
        accessToken,
        'GET',
        `${BASE}/users/@me/lists?${params.toString()}`,
      );
      const existente = data.items?.find((l) => l.title === titulo);
      if (existente) return existente.id;
      pageToken = data.nextPageToken;
    } while (pageToken);
    const creada = await this.llamar<{ id: string }>(accessToken, 'POST', `${BASE}/users/@me/lists`, { title: titulo });
    return creada.id;
  }

  /** Tareas de la lista modificadas desde `actualizadasDesde` (o todas), incluidas completadas y borradas. */
  async listarCambios(accessToken: string, listaId: string, actualizadasDesde?: string): Promise<TareaGoogleRemota[]> {
    const tareas: TareaGoogleRemota[] = [];
    let pageToken: string | undefined;
    do {
      const params = new URLSearchParams({ maxResults: '100', showCompleted: 'true', showHidden: 'true', showDeleted: 'true' });
      if (actualizadasDesde) params.set('updatedMin', actualizadasDesde);
      if (pageToken) params.set('pageToken', pageToken);
      const data = await this.llamar<{ items?: TareaGoogleCruda[]; nextPageToken?: string }>(
        accessToken,
        'GET',
        `${BASE}/lists/${encodeURIComponent(listaId)}/tasks?${params.toString()}`,
      );
      for (const item of data.items ?? []) tareas.push(normalizar(item));
      pageToken = data.nextPageToken;
    } while (pageToken);
    return tareas;
  }

  async crear(accessToken: string, listaId: string, tarea: TareaGoogleInput): Promise<TareaGoogleRemota> {
    return normalizar(await this.llamar<TareaGoogleCruda>(accessToken, 'POST', `${BASE}/lists/${encodeURIComponent(listaId)}/tasks`, mapear(tarea)));
  }

  async actualizar(accessToken: string, listaId: string, googleTaskId: string, tarea: TareaGoogleInput): Promise<TareaGoogleRemota> {
    return normalizar(
      await this.llamar<TareaGoogleCruda>(
        accessToken,
        'PATCH',
        `${BASE}/lists/${encodeURIComponent(listaId)}/tasks/${encodeURIComponent(googleTaskId)}`,
        mapear(tarea),
      ),
    );
  }

  /** Borrar algo que ya no existe en Google (404/410) no es un error: el resultado buscado ya se cumple. */
  async eliminar(accessToken: string, listaId: string, googleTaskId: string): Promise<void> {
    try {
      await this.llamar(accessToken, 'DELETE', `${BASE}/lists/${encodeURIComponent(listaId)}/tasks/${encodeURIComponent(googleTaskId)}`);
    } catch (error) {
      if (error instanceof GoogleTasksError && (error.status === 404 || error.status === 410)) return;
      throw error;
    }
  }

  private async llamar<T>(accessToken: string, method: 'GET' | 'POST' | 'PATCH' | 'DELETE', url: string, body?: unknown): Promise<T> {
    const response = await fetch(url, {
      method,
      headers: { Authorization: `Bearer ${accessToken}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!response.ok) {
      const detalle = await response.text().catch(() => '');
      throw new GoogleTasksError(response.status, `Google Tasks respondió ${response.status} a ${method}: ${detalle.replace(/\s+/g, ' ').slice(0, 300)}`);
    }
    if (response.status === 204 || method === 'DELETE') return undefined as T;
    return (await response.json()) as T;
  }
}

interface TareaGoogleCruda {
  id: string;
  title?: string;
  notes?: string;
  due?: string;
  status?: 'needsAction' | 'completed';
  deleted?: boolean;
  updated: string;
}

function normalizar(item: TareaGoogleCruda): TareaGoogleRemota {
  return {
    id: item.id,
    titulo: (item.title ?? '').trim(),
    notas: item.notes?.trim() || null,
    vence: item.due ? item.due.slice(0, 10) : null,
    completada: item.status === 'completed',
    borrada: Boolean(item.deleted),
    actualizado: item.updated,
  };
}

function mapear(tarea: TareaGoogleInput): Record<string, unknown> {
  return {
    title: tarea.titulo,
    notes: tarea.notas ?? '',
    // Google pide un instante pero descarta la hora: medianoche UTC del día.
    due: tarea.vence ? `${tarea.vence}T00:00:00.000Z` : null,
    status: tarea.completada ? 'completed' : 'needsAction',
    // Al volver a "pendiente" hay que limpiar la fecha de completada.
    ...(tarea.completada ? {} : { completed: null }),
  };
}
