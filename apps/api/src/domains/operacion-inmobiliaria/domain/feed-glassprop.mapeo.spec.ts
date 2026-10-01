import type { FeedAtributo, FeedPropiedad } from '@infrastructure/feed-glassprop/glassprop-feed.client';
import { mapearPropiedadFeed } from './feed-glassprop.mapeo';

const ATRIBUTOS = new Map<number, FeedAtributo>(
  (
    [
      [1, 'room_amount', 'Ambientes', 'number', 'Información básica'],
      [2, 'suite_amount', 'Dormitorios', 'number', 'Información básica'],
      [6, 'floors_amount', 'Pisos', 'number', 'Información básica'],
      [7, 'property_condition', 'Condición de la propiedad', 'enum', 'Características principales'],
      [9, 'situation', 'Situación', 'enum', 'Características principales'],
      [12, 'age', 'Antigüedad', 'age', 'Antigüedad'],
      [15, 'roofed_surface', 'Superficie cubierta', 'unit', 'Superficies'],
      [18, 'total_surface', 'Superficie total', 'unit', 'Superficies'],
      [22, 'surface_measurement', 'Unidad de medida', 'enum', 'Superficies'],
      [23, 'expenses', 'Expensas', 'currency', 'Gastos'],
      [24, 'Agua Corriente', 'Agua Corriente', 'boolean', 'Servicios'],
      [28, 'Electricidad', 'Electricidad', 'boolean', 'Servicios'],
      [42, 'Jardín', 'Jardín', 'boolean', 'Ambientes'],
      [53, 'Amoblado', 'Amoblado', 'boolean', 'Otras'],
      [68, 'Apto mascotas', 'Apto mascotas', 'boolean', 'Otras'],
      [79, 'Calefacción central', 'Calefacción central', 'boolean', 'Climatización'],
    ] as const
  ).map(([id, codAttribute, nameAttribute, typeAttribute, grupo]) => [
    id,
    { id, codAttribute, nameAttribute, typeAttribute, attribute_group: { nameAttributeGroup: grupo } },
  ]),
);

function propiedad(extra: Partial<FeedPropiedad> = {}): FeedPropiedad {
  return {
    id: 3954,
    fake_address: 'Local comercial Bariloche Center',
    address: 'Local comercial Bariloche Center',
    street: null,
    number: null,
    floor: null,
    apartment: null,
    neighborhood: 'Centro',
    city: 'Bariloche',
    lat: -41.1336036,
    lng: -71.3081661,
    isFakeAddress: 1,
    showPriceOnWeb: 1,
    desProperty: 'Local en pleno centro.\n\nTodas las operaciones inmobiliarias son objeto de intermediación y conclusión por parte de la Martillera.',
    publication_title: 'Local - Centro',
    referenceCode: 'BLO8559263',
    created_at: '2026-07-29 15:28:02+00:00',
    property_type: { nameType: 'Local' },
    property_operation: [
      { codType: 'V', price: '50000.00', codCurrency: 'USD', from: '2026-10-01 08:06:41' },
      { codType: 'A', price: '1200000.00', codCurrency: 'ARS', from: null },
    ],
    property_attribute_value: [
      { idAttribute: 1, value: '1' },
      { idAttribute: 6, value: '2' },
      { idAttribute: 7, value: 'Bueno' },
      { idAttribute: 9, value: 'Inquilino' },
      { idAttribute: 12, value: '40' },
      { idAttribute: 15, value: '23.00' },
      { idAttribute: 22, value: 'M2' },
      { idAttribute: 23, value: '60000' },
      { idAttribute: 24, value: '1' },
      { idAttribute: 28, value: '1' },
      { idAttribute: 42, value: '1' },
      { idAttribute: 53, value: '1' },
      { idAttribute: 68, value: '1' },
      { idAttribute: 79, value: '1' },
    ],
    main_asset: [{ id: 10, path: '/a/portada.webp', order: 0 }],
    asset: [
      { id: 12, path: '/a/2.webp', order: 2 },
      { id: 11, path: '/a/1.webp', order: 1 },
    ],
    ...extra,
  };
}

describe('mapearPropiedadFeed', () => {
  const fecha = new Date('2026-10-01T12:00:00Z');

  it('traduce tipo, ubicación, composición, expensas y coordenadas', () => {
    const m = mapearPropiedadFeed(propiedad(), ATRIBUTOS, fecha);
    expect(m.referenciaExterna).toBe('glassprop:3954');
    expect(m.tipoPropiedadCodigo).toBe('local_comercial');
    expect(m.datos).toMatchObject({
      direccionCalle: 'Local comercial Bariloche Center',
      direccionAltura: 's/n',
      direccionBarrio: 'Centro',
      direccionZona: 'Bariloche',
      ambientes: 1,
      m2Cubiertos: 23,
      expensasMonto: 60000,
      latitud: -41.1336036,
    });
    expect(m.expensasMonedaCodigo).toBe('ARS');
  });

  it('servicios al campo de texto, características al catálogo y el resto a las notas', () => {
    const m = mapearPropiedadFeed(propiedad(), ATRIBUTOS, fecha);
    expect(m.datos.servicios).toBe('Agua Corriente, Electricidad');
    expect(m.caracteristicasCodigos.sort()).toEqual(['acepta_mascotas', 'amoblado', 'calefaccion']);
    expect(m.datos.notasInternas).toContain('Glassprop #3954, ref. BLO8559263');
    expect(m.datos.notasInternas).toContain('Dirección exacta pendiente');
    expect(m.datos.notasInternas).toContain('Situación: Inquilino');
    expect(m.datos.notasInternas).toContain('Antigüedad: 40 años');
    expect(m.datos.notasInternas).toContain('Pisos: 2');
    expect(m.datos.notasInternas).toContain('Otros: Jardín.');
  });

  it('quita la leyenda legal del final de la descripción', () => {
    expect(mapearPropiedadFeed(propiedad(), ATRIBUTOS, fecha).datos.descripcion).toBe('Local en pleno centro.');
  });

  it('una oferta por operación (venta USD y alquiler ARS) con link al feed', () => {
    const { ofertas } = mapearPropiedadFeed(propiedad(), ATRIBUTOS, fecha);
    expect(ofertas.map((o) => [o.operacionCodigo, o.precio, o.monedaCodigo])).toEqual([
      ['venta', 50000, 'USD'],
      ['alquiler', 1200000, 'ARS'],
    ]);
    expect(ofertas[0]!.linkPublicacion).toBe('https://feed.bancorapropiedades.com.ar/property/3954');
  });

  it('fotos: portada primero y después en el orden del feed', () => {
    expect(mapearPropiedadFeed(propiedad(), ATRIBUTOS, fecha).fotos.map((f) => f.id)).toEqual([10, 11, 12]);
  });

  it('una dirección aproximada "Calle al 1000" separa calle y altura', () => {
    const m = mapearPropiedadFeed(propiedad({ fake_address: 'Mitre al 1000' }), ATRIBUTOS, fecha);
    expect([m.datos.direccionCalle, m.datos.direccionAltura]).toEqual(['Mitre', 'al 1000']);
  });

  it('superficies en hectáreas se pasan a m²', () => {
    const m = mapearPropiedadFeed(
      propiedad({
        property_type: { nameType: 'Terreno' },
        property_attribute_value: [
          { idAttribute: 18, value: '1.5' },
          { idAttribute: 22, value: 'HA' },
        ],
      }),
      ATRIBUTOS,
      fecha,
    );
    expect(m.tipoPropiedadCodigo).toBe('terreno');
    expect(m.datos.m2Totales).toBe(15000);
  });

  it('un tipo desconocido es un error explícito (no se inventa)', () => {
    expect(() => mapearPropiedadFeed(propiedad({ property_type: { nameType: 'Galpón' } }), ATRIBUTOS, fecha)).toThrow(/Galpón/);
  });
});
