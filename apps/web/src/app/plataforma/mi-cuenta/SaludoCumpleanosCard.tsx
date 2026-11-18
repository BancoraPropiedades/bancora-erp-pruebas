'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { olvidarSaludo } from '@/features/cumpleanos/SaludarButton';
import { apiGet, apiPatch } from '@/shared/lib/api/client';
import { armarSaludo } from '@/shared/lib/cumpleanos';
import { Button, Card } from '@/shared/ui';
import styles from './mi-cuenta.module.css';

interface Saludo {
  texto: string | null;
  porDefecto: string;
}

/**
 * Texto del saludo de cumpleaños (2026-11-18): el que se arma al tocar
 * "Saludar" en la ficha de un contacto o en Inicio. {nombre} es el primer
 * nombre del contacto. Vacío = el de Bancora.
 */
export function SaludoCumpleanosCard() {
  const [saludo, setSaludo] = useState<Saludo | null>(null);
  const [texto, setTexto] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [listo, setListo] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiGet<Saludo>('/cumpleanos/saludo')
      .then((s) => {
        setSaludo(s);
        setTexto(s.texto ?? s.porDefecto);
      })
      .catch(() => setError('No se pudo leer tu saludo.'));
  }, []);

  async function guardar(e: FormEvent) {
    e.preventDefault();
    if (!saludo) return;
    setEnviando(true);
    setError(null);
    setListo(false);
    try {
      const propio = texto.trim() === saludo.porDefecto ? null : texto;
      const s = await apiPatch<Saludo>('/cumpleanos/saludo', { texto: propio });
      setSaludo(s);
      setTexto(s.texto ?? s.porDefecto);
      olvidarSaludo();
      setListo(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar.');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className={styles.seccion}>
      <Card title="Saludo de cumpleaños">
        <p className={styles.descripcion}>
          Se arma solo cuando tocás &quot;Saludar&quot; en un contacto que cumple años. Escribí{' '}
          <b>{'{nombre}'}</b> donde va su nombre. Se manda desde tu WhatsApp o tu correo.
        </p>
        {listo && <p className={styles.avisoOk}>Listo, ese va a ser tu saludo.</p>}
        <form className={styles.form} onSubmit={guardar}>
          <label>
            Texto
            <textarea
              rows={3}
              maxLength={1000}
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              disabled={!saludo}
            />
          </label>
          {texto.trim() && (
            <p className={styles.descripcion}>
              Así le llega a &quot;María Fernanda Suárez&quot;:{' '}
              {armarSaludo(texto, 'María Fernanda Suárez')}
            </p>
          )}
          {error && <p className={styles.error}>{error}</p>}
          <div className={styles.estadoAcciones}>
            <Button type="submit" variant="primary" disabled={!saludo || enviando}>
              {enviando ? 'Guardando…' : 'Guardar saludo'}
            </Button>
            {saludo && texto !== saludo.porDefecto && (
              <Button type="button" variant="ghost" onClick={() => setTexto(saludo.porDefecto)}>
                Volver al de Bancora
              </Button>
            )}
          </div>
        </form>
      </Card>
    </div>
  );
}
