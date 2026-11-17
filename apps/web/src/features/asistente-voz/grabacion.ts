/**
 * Grabación de audio para el asistente por voz (2026-11-17). El navegador
 * graba en WebM/Opus (Chrome) o MP4/AAC (Safari), formatos que Gemini no
 * garantiza; acá se decodifica y se pasa a WAV mono de 16 kHz, que sí acepta
 * y que alcanza de sobra para voz (2 minutos ≈ 3,8 MB).
 */
const FRECUENCIA = 16_000;
export const MAX_SEGUNDOS = 120;

export class Grabadora {
  private recorder: MediaRecorder | null = null;
  private trozos: Blob[] = [];
  private stream: MediaStream | null = null;

  /** Pide el micrófono y empieza a grabar. Falla si el usuario no da permiso. */
  async empezar(): Promise<void> {
    this.stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true } });
    this.trozos = [];
    this.recorder = new MediaRecorder(this.stream);
    this.recorder.ondataavailable = (e) => {
      if (e.data.size > 0) this.trozos.push(e.data);
    };
    this.recorder.start();
  }

  /** Corta la grabación y devuelve el audio en WAV. */
  async terminar(): Promise<Blob> {
    const recorder = this.recorder;
    if (!recorder) throw new Error('No se estaba grabando.');
    const listo = new Promise<void>((resolve) => {
      recorder.onstop = () => resolve();
    });
    recorder.stop();
    await listo;
    this.liberar();
    const original = new Blob(this.trozos, { type: recorder.mimeType || 'audio/webm' });
    return aWav(original);
  }

  cancelar(): void {
    if (this.recorder?.state === 'recording') this.recorder.stop();
    this.liberar();
  }

  private liberar() {
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    this.recorder = null;
  }
}

/** Decodifica cualquier audio que entienda el navegador y lo pasa a WAV PCM 16 bits, mono, 16 kHz. */
async function aWav(audio: Blob): Promise<Blob> {
  const contexto = new AudioContext();
  try {
    const decodificado = await contexto.decodeAudioData(await audio.arrayBuffer());
    const muestras = Math.ceil(decodificado.duration * FRECUENCIA);
    const offline = new OfflineAudioContext(1, Math.max(muestras, 1), FRECUENCIA);
    const fuente = offline.createBufferSource();
    fuente.buffer = decodificado;
    fuente.connect(offline.destination);
    fuente.start();
    const mono = (await offline.startRendering()).getChannelData(0);
    return codificarWav(mono, FRECUENCIA);
  } finally {
    void contexto.close();
  }
}

function codificarWav(muestras: Float32Array, frecuencia: number): Blob {
  const buffer = new ArrayBuffer(44 + muestras.length * 2);
  const v = new DataView(buffer);
  const texto = (offset: number, s: string) => [...s].forEach((c, i) => v.setUint8(offset + i, c.charCodeAt(0)));
  texto(0, 'RIFF');
  v.setUint32(4, 36 + muestras.length * 2, true);
  texto(8, 'WAVE');
  texto(12, 'fmt ');
  v.setUint32(16, 16, true); // tamaño del bloque fmt
  v.setUint16(20, 1, true); // PCM
  v.setUint16(22, 1, true); // mono
  v.setUint32(24, frecuencia, true);
  v.setUint32(28, frecuencia * 2, true); // bytes por segundo
  v.setUint16(32, 2, true); // bytes por muestra
  v.setUint16(34, 16, true); // bits por muestra
  texto(36, 'data');
  v.setUint32(40, muestras.length * 2, true);
  for (let i = 0; i < muestras.length; i++) {
    const s = Math.max(-1, Math.min(1, muestras[i]!));
    v.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  return new Blob([buffer], { type: 'audio/wav' });
}
