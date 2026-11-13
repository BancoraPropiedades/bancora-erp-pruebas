import { claveTelefono, detectarColumnas, leerContactos, parsearCsv } from './importacion-contactos';

describe('importación de contactos (CSV)', () => {
  it('parsea comillas, comas y saltos de línea dentro de campos, y detecta punto y coma', () => {
    expect(parsearCsv('\uFEFFa,b\n"x, y","línea\nnueva"\n')).toEqual([
      ['a', 'b'],
      ['x, y', 'línea\nnueva'],
    ]);
    expect(parsearCsv('nombre;telefono\r\nAna;2944\r\n')).toEqual([
      ['nombre', 'telefono'],
      ['Ana', '2944'],
    ]);
  });

  it('reconoce columnas con o sin acentos y mayúsculas', () => {
    expect(detectarColumnas(['Nombre', 'Teléfono', 'Correo'])).toEqual({ nombre: 0, telefono: 1, email: 2 });
  });

  it('el mismo celular escrito de formas distintas tiene la misma clave', () => {
    const clave = claveTelefono('+54 9 294 412-3456');
    expect(claveTelefono('0294 15 412-3456')).toBe(clave);
    expect(claveTelefono('2944123456')).toBe(clave);
  });

  it('export de WhatsApp: solo los que tienen nombre guardado; sin repetir teléfonos', () => {
    const csv = [
      'country_code,country_name,phone_number,formatted_phone,is_my_contact,saved_name,public_name,is_business,is_admin,labels',
      '54,Argentina,5492944123456,+54 9 294 412-3456,true,Ana Paz,Ana,false,false,',
      '54,Argentina,5492944000000,+54 9 294 400-0000,false,,Desconocido,false,false,',
      '54,Argentina,5492944123456,+54 9 294 412-3456,true,Ana P.,Ana,false,false,',
      '54,Argentina,12,12,true,Corto,,false,false,',
    ].join('\n');
    const r = leerContactos(csv);
    expect(r).toMatchObject({ formato: 'whatsapp', totalFilas: 4, sinNombre: 1, duplicadasEnArchivo: 1 });
    expect(r.filas).toEqual([
      { fila: 2, nombre: 'Ana Paz', telefono: '5492944123456', telefonoMostrar: '+54 9 294 412-3456', email: null },
    ]);
    expect(r.invalidas).toEqual([{ fila: 5, motivo: '"Corto": teléfono vacío o incompleto.' }]);
  });

  it('CSV genérico con email; un email mal escrito queda como inválido', () => {
    const r = leerContactos('nombre,telefono,email\nBeto,2944 55-6677,BETO@Mail.com\nCaro,2944556688,caro@\n');
    expect(r.formato).toBe('generico');
    expect(r.filas).toEqual([{ fila: 2, nombre: 'Beto', telefono: '2944556677', telefonoMostrar: '2944 55-6677', email: 'beto@mail.com' }]);
    expect(r.invalidas).toHaveLength(1);
  });

  it('sin columnas de nombre y teléfono, avisa qué falta', () => {
    expect(() => leerContactos('foo,bar\n1,2')).toThrow(/columnas de nombre y teléfono/);
  });
});
