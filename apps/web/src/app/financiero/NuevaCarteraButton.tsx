'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { apiGet, apiPost } from '@/shared/lib/api/client';
import type { AmbitoCartera, Cartera, CatalogoValor, Contacto } from '@/shared/lib/api/types';
import { Button, Dialog, DialogBody, DialogContent, DialogFooter, DialogTrigger } from '@/shared/ui';
import styles from './financiero.module.css';

/**
 * Alta de Cartera (docs/03_TECHNICAL_SPEC_FINANCIAL_SLICE_1.md sección
 * C/L). `onCreada` reemplaza a `router.refresh()` (feat/auth-mvp): la
 * página que lista Carteras es un Client Component que fetchea su propio
 * estado (Financiero exige `@Roles(...)` real, sin token disponible en
 * Server Components) — `router.refresh()` ya no dispara ese refetch.
 */
export function NuevaCarteraButton({ onCreada }: { onCreada?: () => void } = {}) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [tipos, setTipos] = useState<CatalogoValor[]>([]);
  const [monedas, setMonedas] = useState<CatalogoValor[]>([]);
  const [contactos, setContactos] = useState<Contacto[]>([]);
  const [ambito, setAmbito] = useState<AmbitoCartera>('EMPRESARIAL');
  const [contactoId, setContactoId] = useState('');
  const [tipoCodigo, setTipoCodigo] = useState('');
  const [monedaCodigo, setMonedaCodigo] = useState('');
  const [nombre, setNombre] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!abierto) return;
    apiGet<CatalogoValor[]>('/catalogos/tipo_cartera').then(setTipos).catch(() => setTipos([]));
    apiGet<CatalogoValor[]>('/catalogos/moneda').then(setMonedas).catch(() => setMonedas([]));
  }, [abierto]);

  useEffect(() => {
    if (!abierto || ambito !== 'PERSONAL' || contactos.length > 0) return;
    apiGet<Contacto[]>('/contactos').then(setContactos).catch(() => setContactos([]));
  }, [abierto, ambito, contactos.length]);

  const valido = tipoCodigo && monedaCodigo && nombre.trim() && (ambito === 'EMPRESARIAL' || contactoId);

  async function crear() {
    if (!valido) return;
    setEnviando(true);
    setError(null);
    try {
      const cartera = await apiPost<Cartera>(
        '/financiero/carteras',
        { ambito, contactoId: ambito === 'PERSONAL' ? contactoId : undefined, tipoCodigo, monedaCodigo, nombre: nombre.trim() },
      );
      setAbierto(false);
      onCreada?.();
      router.push(`/financiero/${cartera.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo crear la Cartera.');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Dialog open={abierto} onOpenChange={setAbierto}>
      <DialogTrigger asChild>
        <Button variant="primary">Nueva Cartera</Button>
      </DialogTrigger>
      <DialogContent title="Nueva Cartera">
        <DialogBody>
          <div className={styles.form}>
            <div className={styles.formGrid}>
              <label>
                Ámbito
                <select value={ambito} onChange={(e) => setAmbito(e.target.value as AmbitoCartera)}>
                  <option value="EMPRESARIAL">Empresarial (Bancora)</option>
                  <option value="PERSONAL">Personal (de un Contacto)</option>
                </select>
              </label>
              <label>
                Tipo
                <select value={tipoCodigo} onChange={(e) => setTipoCodigo(e.target.value)}>
                  <option value="">Elegir…</option>
                  {tipos.map((t) => (
                    <option key={t.id} value={t.codigo}>
                      {t.etiqueta}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            {ambito === 'PERSONAL' && (
              <label>
                Titular (Contacto)
                <select value={contactoId} onChange={(e) => setContactoId(e.target.value)}>
                  <option value="">Elegir…</option>
                  {contactos.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nombreCompleto}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <div className={styles.formGrid}>
              <label>
                Moneda
                <select value={monedaCodigo} onChange={(e) => setMonedaCodigo(e.target.value)}>
                  <option value="">Elegir…</option>
                  {monedas.map((m) => (
                    <option key={m.id} value={m.codigo}>
                      {m.etiqueta}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Nombre
                <input value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Ej. Cuenta Santander Empresarial" />
              </label>
            </div>
            {error && <p className={styles.error}>{error}</p>}
          </div>
        </DialogBody>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setAbierto(false)}>
            Cancelar
          </Button>
          <Button variant="primary" disabled={!valido || enviando} onClick={crear}>
            {enviando ? 'Creando…' : 'Crear Cartera'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
