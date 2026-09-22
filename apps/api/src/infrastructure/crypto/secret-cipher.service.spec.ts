import { ConfigService } from '@nestjs/config';
import { SecretCipherService } from './secret-cipher.service';

function crearService(): SecretCipherService {
  const config = { get: () => 'clave-de-prueba-para-tests-32chars' } as unknown as ConfigService;
  return new SecretCipherService(config as never);
}

describe('SecretCipherService', () => {
  it('descifra exactamente lo que cifró', () => {
    const service = crearService();
    const original = 'un-refresh-token-secreto-de-google';
    expect(service.descifrar(service.cifrar(original))).toBe(original);
  });

  it('produce un ciphertext distinto en cada llamada (IV aleatorio)', () => {
    const service = crearService();
    const a = service.cifrar('mismo-texto');
    const b = service.cifrar('mismo-texto');
    expect(a).not.toBe(b);
  });

  it('rechaza un valor cifrado con formato inválido', () => {
    const service = crearService();
    expect(() => service.descifrar('no-tiene-el-formato-esperado')).toThrow();
  });

  it('rechaza un valor manipulado (falla la verificación de authTag)', () => {
    const service = crearService();
    const cifrado = service.cifrar('texto-original');
    const [iv, authTag, contenido] = cifrado.split('.');
    const manipulado = [iv, authTag, `${(contenido ?? '').slice(0, -2)}zz`].join('.');
    expect(() => service.descifrar(manipulado)).toThrow();
  });
});
