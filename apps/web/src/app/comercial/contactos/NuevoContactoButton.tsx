'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { apiGet, apiPost } from '@/shared/lib/api/client';
import type { CatalogoValor, Contacto } from '@/shared/lib/api/types';
import { Button, Dialog, DialogBody, DialogContent, DialogFooter, DialogTrigger } from '@/shared/ui';
import styles from './contactos.module.css';

/** Alta de Contacto (docs/02_DATABASE_DESIGN.md §5) — vertical slice Contacto → Asignación de Rol → Titularidad → Contrato → Alquiler (docs/02_DATABASE_DESIGN.md v1.3 §31). */
export function NuevoContactoButton() {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [tiposDocumento, setTiposDocumento] = useState<CatalogoValor[]>([]);
  const [tipoPersona, setTipoPersona] = useState<'FISICA' | 'JURIDICA'>('FISICA');
  const [tipoDocumentoCodigo, setTipoDocumentoCodigo] = useState('');
  const [numeroDocumento, setNumeroDocumento] = useState('');
  const [nombreCompleto, setNombreCompleto] = useState('');
  const [email, setEmail] = useState('');
  const [telefono, setTelefono] = useState('');
  const [direccionCalle, setDireccionCalle] = useState('');
  const [direccionAltura, setDireccionAltura] = useState('');
  const [direccionBarrio, setDireccionBarrio] = useState('');
  const [notas, setNotas] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!abierto) return;
    apiGet<CatalogoValor[]>('/catalogos/tipo_documento').then(setTiposDocumento).catch(() => setTiposDocumento([]));
  }, [abierto]);

  async function crear() {
    if (!tipoDocumentoCodigo || !numeroDocumento || !nombreCompleto) return;
    setEnviando(true);
    setError(null);
    try {
      const contacto = await apiPost<Contacto>('/contactos', {
        tipoPersona,
        tipoDocumentoCodigo,
        numeroDocumento,
        nombreCompleto,
        email: email || undefined,
        telefono: telefono || undefined,
        direccionCalle: direccionCalle || undefined,
        direccionAltura: direccionAltura || undefined,
        direccionBarrio: direccionBarrio || undefined,
        notas: notas || undefined,
      });
      setAbierto(false);
      router.push(`/comercial/contactos/${contacto.id}`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo crear el Contacto.');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Dialog open={abierto} onOpenChange={setAbierto}>
      <DialogTrigger asChild>
        <Button variant="primary">Nuevo Contacto</Button>
      </DialogTrigger>
      <DialogContent title="Nuevo Contacto">
        <DialogBody>
          <div className={styles.form}>
            <div className={styles.formGrid}>
              <label>
                Tipo
                <select value={tipoPersona} onChange={(e) => setTipoPersona(e.target.value as 'FISICA' | 'JURIDICA')}>
                  <option value="FISICA">Persona física</option>
                  <option value="JURIDICA">Persona jurídica</option>
                </select>
              </label>
              <label>
                Tipo de documento
                <select value={tipoDocumentoCodigo} onChange={(e) => setTipoDocumentoCodigo(e.target.value)}>
                  <option value="">Elegir…</option>
                  {tiposDocumento.map((t) => (
                    <option key={t.id} value={t.codigo}>
                      {t.etiqueta}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <label>
              Número de documento
              <input value={numeroDocumento} onChange={(e) => setNumeroDocumento(e.target.value)} placeholder="Ej. 30712345678" />
            </label>
            <label>
              Nombre completo / razón social
              <input value={nombreCompleto} onChange={(e) => setNombreCompleto(e.target.value)} />
            </label>
            <div className={styles.formGrid}>
              <label>
                Email (opcional)
                <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
              </label>
              <label>
                Teléfono (opcional)
                <input value={telefono} onChange={(e) => setTelefono(e.target.value)} />
              </label>
            </div>
            <div className={styles.formGrid}>
              <label>
                Calle (opcional)
                <input value={direccionCalle} onChange={(e) => setDireccionCalle(e.target.value)} />
              </label>
              <label>
                Altura (opcional)
                <input value={direccionAltura} onChange={(e) => setDireccionAltura(e.target.value)} />
              </label>
            </div>
            <label>
              Barrio (opcional)
              <input value={direccionBarrio} onChange={(e) => setDireccionBarrio(e.target.value)} />
            </label>
            <label>
              Notas (opcional)
              <textarea rows={2} value={notas} onChange={(e) => setNotas(e.target.value)} />
            </label>
            {error && <p className={styles.error}>{error}</p>}
          </div>
        </DialogBody>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setAbierto(false)}>
            Cancelar
          </Button>
          <Button
            variant="primary"
            disabled={!tipoDocumentoCodigo || !numeroDocumento || !nombreCompleto || enviando}
            onClick={crear}
          >
            {enviando ? 'Creando…' : 'Crear Contacto'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
