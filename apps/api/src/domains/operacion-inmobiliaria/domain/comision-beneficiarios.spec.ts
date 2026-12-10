import { errorBeneficiarios } from './contrato-comision';

describe('quién se queda con la comisión', () => {
  it('sin nadie: no hay error', () => expect(errorBeneficiarios([])).toBeNull());
  it('las partes suman 100', () => {
    expect(errorBeneficiarios([{ contactoId: 'a', porcentaje: 100 }])).toBeNull();
    expect(errorBeneficiarios([{ contactoId: 'a', porcentaje: 33.33 }, { contactoId: 'b', porcentaje: 33.33 }, { contactoId: 'c', porcentaje: 33.34 }])).toBeNull();
    expect(errorBeneficiarios([{ contactoId: 'a', porcentaje: 60 }, { contactoId: 'b', porcentaje: 30 }])).toContain('suman 90');
  });
  it('sin repetidos ni partes en cero', () => {
    expect(errorBeneficiarios([{ contactoId: 'a', porcentaje: 50 }, { contactoId: 'a', porcentaje: 50 }])).toContain('dos veces');
    expect(errorBeneficiarios([{ contactoId: 'a', porcentaje: 100 }, { contactoId: 'b', porcentaje: 0 }])).toContain('entre 0,01');
  });
});
