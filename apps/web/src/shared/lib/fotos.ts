import { API_URL } from './api/config';

/**
 * URL para mostrar una foto de Propiedad en un `<img>` (la API exige sesión; la cookie viaja sola).
 * `miniatura`: versión de 480 px de ancho, para listados (2026-10-28).
 */
export function urlFotoPropiedad(propiedadId: string, imagenId: string, tamano?: 'miniatura'): string {
  return `${API_URL}/propiedades/${propiedadId}/imagenes/${imagenId}/archivo${tamano ? `?tamano=${tamano}` : ''}`;
}

/** Lado mayor máximo de una foto subida: alcanza para pantalla completa y mantiene el archivo liviano. */
const LADO_MAXIMO = 2000;
const CALIDAD_JPEG = 0.85;

export class FotoNoSoportadaError extends Error {}

/**
 * Achica una foto en el navegador antes de subirla (2026-10-01): lado mayor
 * 2000 px, JPEG al 85%. Una foto de celular de ~5 MB queda en ~300–800 KB.
 * De paso respeta la orientación EXIF y descarta los metadatos (incluida la
 * ubicación GPS que guardan los celulares).
 */
export async function achicarFoto(archivo: File): Promise<{ blob: Blob; ancho: number; alto: number; nombre: string }> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(archivo, { imageOrientation: 'from-image' });
  } catch {
    throw new FotoNoSoportadaError(
      `"${archivo.name}" no se puede leer — si es HEIC (iPhone), exportala como JPG.`,
    );
  }
  const escala = Math.min(1, LADO_MAXIMO / Math.max(bitmap.width, bitmap.height));
  const ancho = Math.round(bitmap.width * escala);
  const alto = Math.round(bitmap.height * escala);

  const canvas = document.createElement('canvas');
  canvas.width = ancho;
  canvas.height = alto;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new FotoNoSoportadaError('El navegador no pudo procesar la foto.');
  // Fondo blanco: un PNG con transparencia pasado a JPEG quedaría con fondo negro.
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, ancho, alto);
  ctx.drawImage(bitmap, 0, 0, ancho, alto);
  bitmap.close();

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', CALIDAD_JPEG));
  if (!blob) throw new FotoNoSoportadaError('El navegador no pudo procesar la foto.');
  const nombre = archivo.name.replace(/\.[^.]+$/, '') + '.jpg';
  return { blob, ancho, alto, nombre };
}
