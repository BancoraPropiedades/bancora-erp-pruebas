import { cambioTextoDeItems, descripcionDeTarea, itemsComoTexto, leerItems, normalizarItems, tituloDeTarea } from './nota-personal';

describe('nota personal', () => {
  it('normaliza ítems: recorta y descarta vacíos', () => {
    expect(normalizarItems([{ texto: '  pan ' }, { texto: '   ' }, { texto: 'leche', hecho: true }])).toEqual([
      { texto: 'pan', hecho: false },
      { texto: 'leche', hecho: true },
    ]);
  });

  it('tildar no es cambio de texto; agregar, quitar o reescribir sí', () => {
    const base = [{ texto: 'pan', hecho: false }];
    expect(cambioTextoDeItems(base, [{ texto: 'pan', hecho: true }])).toBe(false);
    expect(cambioTextoDeItems(base, [{ texto: 'pan integral', hecho: false }])).toBe(true);
    expect(cambioTextoDeItems(base, [...base, { texto: 'leche', hecho: false }])).toBe(true);
    expect(cambioTextoDeItems(null, [])).toBe(false);
  });

  it('la lista como texto para el historial', () => {
    expect(itemsComoTexto([{ texto: 'pan', hecho: false }, { texto: 'leche', hecho: true }])).toBe('☐ pan\n☑ leche');
    expect(itemsComoTexto([])).toBeNull();
  });

  it('lee el JSON guardado sin romperse con datos raros', () => {
    expect(leerItems([{ texto: 'a', hecho: 1 }, 'x', null])).toEqual([{ texto: 'a', hecho: true }]);
    expect(leerItems(null)).toBeNull();
  });

  it('título y descripción de la Tarea que sale de una nota', () => {
    expect(tituloDeTarea({ titulo: 'Visita Melipal', contenido: 'x', items: null })).toBe('Visita Melipal');
    expect(tituloDeTarea({ titulo: null, contenido: 'Llamar al escribano\nmañana', items: null })).toBe('Llamar al escribano');
    expect(tituloDeTarea({ titulo: null, contenido: null, items: [{ texto: 'hecho', hecho: true }, { texto: 'pendiente', hecho: false }] })).toBe('pendiente');
    expect(tituloDeTarea({ titulo: 'x'.repeat(200), contenido: null, items: null })).toHaveLength(118);
    expect(descripcionDeTarea({ contenido: null, items: [{ texto: 'pan', hecho: false }] })).toBe('☐ pan');
  });
});
