'use client';

import { useEffect, useState } from 'react';
import { apiGet, apiPost } from '@/shared/lib/api/client';
import {
  CampoCumpleanos,
  cumpleanosParaApi,
  cumpleanosVacio,
} from '@/features/cumpleanos/CampoCumpleanos';
import type { CatalogoValor, Contacto } from '@/shared/lib/api/types';
import { Button, DialogBody, DialogFooter } from '@/shared/ui';
import styles from './ContactoForm.module.css';

/**
 * Formulario de alta de Contacto (docs/02_DATABASE_DESIGN.md §5). Lo usan el
 * botón "Nuevo Contacto" y la creación en línea de `ContactoSelector`
 * (2026-10-07). Renderiza el cuerpo y el pie de un diálogo; quien lo usa
 * decide qué hacer con el Contacto creado.
 */
export function ContactoForm({
  textoInicial = '',
  onCreado,
  onCancelar,
}: {
  /** Lo que el usuario venía escribiendo en el buscador: si son solo dígitos es el documento; si no, el nombre. */
  textoInicial?: string;
  onCreado: (contacto: Contacto) => void;
  onCancelar: () => void;
}) {
  const esNumero = /^[\d.\s-]+$/.test(textoInicial);
  const [tiposDocumento, setTiposDocumento] = useState<CatalogoValor[]>([]);
  const [tipoPersona, setTipoPersona] = useState<'FISICA' | 'JURIDICA'>('FISICA');
  const [tipoDocumentoCodigo, setTipoDocumentoCodigo] = useState('');
  const [numeroDocumento, setNumeroDocumento] = useState(
    esNumero ? textoInicial.replace(/\D/g, '') : '',
  );
  const [nombreCompleto, setNombreCompleto] = useState(esNumero ? '' : textoInicial);
  const [email, setEmail] = useState('');
  const [telefono, setTelefono] = useState('');
  const [direccionCalle, setDireccionCalle] = useState('');
  const [direccionAltura, setDireccionAltura] = useState('');
  const [direccionBarrio, setDireccionBarrio] = useState('');
  const [notas, setNotas] = useState('');
  const [cumpleanos, setCumpleanos] = useState(cumpleanosVacio);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiGet<CatalogoValor[]>('/catalogos/tipo_documento')
      .then(setTiposDocumento)
      .catch(() => setTiposDocumento([]));
  }, []);

  const valido =
    tipoDocumentoCodigo !== '' && numeroDocumento.trim() !== '' && nombreCompleto.trim() !== '';

  async function crear() {
    if (!valido) return;
    setEnviando(true);
    setError(null);
    try {
      const contacto = await apiPost<Contacto>('/contactos', {
        tipoPersona,
        tipoDocumentoCodigo,
        numeroDocumento: numeroDocumento.trim(),
        nombreCompleto: nombreCompleto.trim(),
        email: email || undefined,
        telefono: telefono || undefined,
        direccionCalle: direccionCalle || undefined,
        direccionAltura: direccionAltura || undefined,
        direccionBarrio: direccionBarrio || undefined,
        notas: notas || undefined,
        ...(cumpleanos.dia || cumpleanos.mes ? cumpleanosParaApi(cumpleanos) : {}),
      });
      onCreado(contacto);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo crear el Contacto.');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <>
      <DialogBody>
        <div className={styles.form}>
          <div className={styles.formGrid}>
            <label>
              Tipo
              <select
                value={tipoPersona}
                onChange={(e) => setTipoPersona(e.target.value as 'FISICA' | 'JURIDICA')}
              >
                <option value="FISICA">Persona física</option>
                <option value="JURIDICA">Persona jurídica</option>
              </select>
            </label>
            <label>
              Tipo de documento
              <select
                value={tipoDocumentoCodigo}
                onChange={(e) => setTipoDocumentoCodigo(e.target.value)}
              >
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
            <input
              value={numeroDocumento}
              onChange={(e) => setNumeroDocumento(e.target.value)}
              placeholder="Ej. 30712345678"
            />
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
          <CampoCumpleanos value={cumpleanos} onChange={setCumpleanos} />
          <label>
            Notas (opcional)
            <textarea rows={2} value={notas} onChange={(e) => setNotas(e.target.value)} />
          </label>
          {error && <p className={styles.error}>{error}</p>}
        </div>
      </DialogBody>
      <DialogFooter>
        <Button variant="ghost" onClick={onCancelar}>
          Cancelar
        </Button>
        <Button variant="primary" disabled={!valido || enviando} onClick={crear}>
          {enviando ? 'Creando…' : 'Crear Contacto'}
        </Button>
      </DialogFooter>
    </>
  );
}
