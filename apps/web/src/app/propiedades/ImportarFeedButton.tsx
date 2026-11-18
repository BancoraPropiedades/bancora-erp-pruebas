'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { apiGet, apiPost } from '@/shared/lib/api/client';
import { useSession } from '@/shared/lib/api/session';
import { Button, Dialog, DialogBody, DialogContent, DialogFooter, DialogTrigger } from '@/shared/ui';
import styles from './[id]/propiedad-detail.module.css';

interface EstadoImportacion {
  estado: 'inactiva' | 'en_curso' | 'terminada' | 'fallida';
  total: number;
  procesadas: number;
  actual: string | null;
  creadas: number;
  vinculadas: number;
  existentes: number;
  fotosSubidas: number;
  errores: { feedId: number | null; titulo: string; mensaje: string }[];
}

const RUTA = '/importaciones/feed-propiedades';

/**
 * Importación de las propiedades publicadas en el feed web (solo
 * administradores). Corre en el servidor; acá se lanza y se sigue el
 * progreso. Repetirla no duplica: trae lo nuevo y completa lo que faltó.
 */
export function ImportarFeedButton() {
  const router = useRouter();
  const { usuario } = useSession();
  const [abierto, setAbierto] = useState(false);
  const [estado, setEstado] = useState<EstadoImportacion | null>(null);
  const [error, setError] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const consultar = useCallback(async () => {
    try {
      const actual = await apiGet<EstadoImportacion>(RUTA);
      setEstado(actual);
      if (actual.estado === 'en_curso') {
        timer.current = setTimeout(() => void consultar(), 2000);
      } else if (actual.estado === 'terminada') {
        router.refresh();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo consultar la importación.');
    }
  }, [router]);

  useEffect(() => {
    if (abierto) void consultar();
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [abierto, consultar]);

  async function iniciar() {
    setError(null);
    try {
      setEstado(await apiPost<EstadoImportacion>(RUTA, {}));
      timer.current = setTimeout(() => void consultar(), 1500);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo iniciar la importación.');
    }
  }

  if (usuario?.rolAcceso !== 'administrador') return null;
  const enCurso = estado?.estado === 'en_curso';

  return (
    <Dialog open={abierto} onOpenChange={setAbierto}>
      <DialogTrigger asChild>
        <Button variant="ghost">Importar del feed</Button>
      </DialogTrigger>
      <DialogContent title="Importar propiedades del feed web">
        <DialogBody>
          <div className={styles.form}>
            <p className={styles.descripcion}>
              Trae las propiedades publicadas en feed.bancorapropiedades.com.ar con su oferta, características, descripción,
              ubicación y fotos. Se puede repetir sin duplicar: agrega las nuevas y completa lo que haya faltado. Las
              propiedades ya cargadas no se modifican.
            </p>

            {estado && estado.estado !== 'inactiva' && (
              <div className={styles.aviso}>
                {enCurso ? (
                  <>
                    Importando {estado.procesadas} de {estado.total || '…'}
                    {estado.actual ? ` — ${estado.actual}` : ''}
                  </>
                ) : estado.estado === 'terminada' ? (
                  'Importación terminada.'
                ) : (
                  'La importación falló.'
                )}
                <br />
                {estado.creadas} nuevas · {estado.vinculadas} vinculadas · {estado.existentes} ya estaban · {estado.fotosSubidas} fotos subidas
              </div>
            )}

            {estado && estado.errores.length > 0 && (
              <div className={styles.error}>
                {estado.errores.length} con problemas:
                <ul>
                  {estado.errores.slice(0, 10).map((e, i) => (
                    <li key={i}>
                      {e.titulo}: {e.mensaje}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {error && <p className={styles.error}>{error}</p>}
          </div>
        </DialogBody>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setAbierto(false)}>
            {enCurso ? 'Seguir en segundo plano' : 'Cerrar'}
          </Button>
          <Button variant="primary" disabled={enCurso || estado === null} onClick={() => void iniciar()}>
            {enCurso ? 'Importando…' : estado?.estado === 'terminada' ? 'Volver a importar' : 'Iniciar importación'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
