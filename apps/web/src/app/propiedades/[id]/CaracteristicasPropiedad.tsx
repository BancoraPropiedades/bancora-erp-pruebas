'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { apiDelete, apiGet, apiPatch, apiPost } from '@/shared/lib/api/client';
import type { CatalogoValor, Propiedad } from '@/shared/lib/api/types';
import { esCaracteristicaComercial } from '@/shared/lib/caracteristicas';
import { Button, Card } from '@/shared/ui';
import styles from './propiedad-detail.module.css';

const MAX_RAPIDAS = 12;
type Cargada = NonNullable<Propiedad['caracteristicas']>[number];

/**
 * Características del inmueble, libres (2026-12-14, pedido del usuario): se
 * agregan con un toque las que ya existen en el sistema, o se escribe una
 * nueva con un detalle opcional ("Pileta" / "climatizada"). Las de cada
 * operación (amoblado, mascotas, apto crédito) siguen en la Oferta.
 */
export function CaracteristicasPropiedad({ propiedad }: { propiedad: Propiedad }) {
  const router = useRouter();
  const ruta = `/propiedades/${propiedad.id}/caracteristicas`;
  const [catalogo, setCatalogo] = useState<CatalogoValor[]>([]);
  const [lista, setLista] = useState<Cargada[]>(propiedad.caracteristicas ?? []);
  const [editando, setEditando] = useState<string | null>(null);
  const [nombre, setNombre] = useState('');
  const [valor, setValor] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const nombreRef = useRef<HTMLInputElement>(null);

  const cargarCatalogo = useCallback(() => {
    apiGet<CatalogoValor[]>('/catalogos/caracteristica_propiedad')
      .then((todas) => setCatalogo(todas.filter((c) => !esCaracteristicaComercial(c.codigo))))
      .catch(() => undefined);
  }, []);
  useEffect(cargarCatalogo, [cargarCatalogo]);
  useEffect(() => setLista(propiedad.caracteristicas ?? []), [propiedad.caracteristicas]);

  function limpiar() {
    setEditando(null);
    setNombre('');
    setValor('');
    setError(null);
  }

  async function hacer(accion: () => Promise<Propiedad>): Promise<boolean> {
    if (ocupado) return false;
    setOcupado(true);
    setError(null);
    try {
      const p = await accion();
      setLista(p.caracteristicas ?? []);
      cargarCatalogo();
      router.refresh();
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar.');
      return false;
    } finally {
      setOcupado(false);
    }
  }

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    if (!nombre.trim()) return setError('Escribí el nombre de la característica.');
    const cuerpo = { nombre: nombre.trim(), valor: valor.trim() || null };
    const ok = await hacer(() =>
      editando
        ? apiPatch<Propiedad>(`${ruta}/${editando}`, cuerpo)
        : apiPost<Propiedad>(ruta, cuerpo),
    );
    if (!ok) return;
    limpiar();
    nombreRef.current?.focus();
  }

  function editar(c: Cargada) {
    setEditando(c.caracteristica.id);
    setNombre(c.caracteristica.etiqueta);
    setValor(c.valor ?? '');
    setError(null);
    nombreRef.current?.focus();
  }

  const usadas = new Set(lista.map((c) => c.caracteristica.codigo));
  const disponibles = catalogo.filter((c) => !usadas.has(c.codigo));

  return (
    <Card title="Características" className={styles.full}>
      <div className={styles.etiquetas}>
        {lista.map((c) => (
          <span
            key={c.caracteristica.id}
            className={styles.chip}
            data-editando={editando === c.caracteristica.id ? 'true' : undefined}
          >
            <button
              type="button"
              className={styles.chipTexto}
              title="Editar"
              onClick={() => editar(c)}
            >
              {c.caracteristica.etiqueta}
              {c.valor && <b>: {c.valor}</b>}
            </button>
            <button
              type="button"
              className={styles.chipQuitar}
              aria-label={`Sacar ${c.caracteristica.etiqueta}`}
              disabled={ocupado}
              onClick={() => {
                if (editando === c.caracteristica.id) limpiar();
                void hacer(() => apiDelete<Propiedad>(`${ruta}/${c.caracteristica.id}`));
              }}
            >
              ×
            </button>
          </span>
        ))}
        {lista.length === 0 && (
          <span className={styles.empty}>Todavía no hay características.</span>
        )}
      </div>

      <form
        className={styles.caracteristicaForm}
        onSubmit={(e) => void guardar(e)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') limpiar();
        }}
      >
        <input
          ref={nombreRef}
          value={nombre}
          maxLength={60}
          onChange={(e) => setNombre(e.target.value)}
          placeholder="Característica, ej. Jardín"
          aria-label="Característica"
          autoComplete="off"
          list="caracteristicas-propiedad"
        />
        <input
          value={valor}
          maxLength={200}
          onChange={(e) => setValor(e.target.value)}
          placeholder="Detalle (opcional), ej. 40 m²"
          aria-label="Detalle"
          autoComplete="off"
        />
        <datalist id="caracteristicas-propiedad">
          {disponibles.map((c) => (
            <option key={c.id} value={c.etiqueta} />
          ))}
        </datalist>
        <Button type="submit" size="sm" variant="primary" disabled={ocupado}>
          {editando ? 'Guardar' : 'Agregar'}
        </Button>
        {editando && (
          <Button type="button" size="sm" variant="ghost" onClick={limpiar}>
            Cancelar
          </Button>
        )}
      </form>
      {error && (
        <p className={styles.errorNota} role="alert">
          {error}
        </p>
      )}

      {!editando && disponibles.length > 0 && (
        <div className={styles.caracteristicas}>
          {disponibles.slice(0, MAX_RAPIDAS).map((c) => (
            <button
              key={c.id}
              type="button"
              className={styles.caracteristica}
              disabled={ocupado}
              onClick={() =>
                void hacer(() => apiPost<Propiedad>(ruta, { nombre: c.etiqueta, valor: null }))
              }
            >
              <span aria-hidden>+</span>
              {c.etiqueta}
            </button>
          ))}
        </div>
      )}
    </Card>
  );
}
