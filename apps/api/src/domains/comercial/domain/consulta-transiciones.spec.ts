import {
  esEstadoCerrado,
  MotivoPerdidaRequeridoError,
  TransicionConsultaInvalidaError,
  validarMotivoPerdida,
  validarTransicionConsulta,
} from './consulta-transiciones';

describe('embudo de la consulta', () => {
  it('avanza por etapas y desde Nueva puede ir directo a Buscando opciones', () => {
    expect(() => validarTransicionConsulta('nueva', 'contactada')).not.toThrow();
    expect(() => validarTransicionConsulta('nueva', 'activa')).not.toThrow();
    expect(() => validarTransicionConsulta('activa', 'propuesta')).not.toThrow();
    expect(() => validarTransicionConsulta('negociacion', 'ganada')).not.toThrow();
  });

  it('no se saltea etapas ni reabre una cerrada', () => {
    expect(() => validarTransicionConsulta('nueva', 'ganada')).toThrow(
      TransicionConsultaInvalidaError,
    );
    expect(() => validarTransicionConsulta('ganada', 'activa')).toThrow(
      TransicionConsultaInvalidaError,
    );
    expect(() => validarTransicionConsulta('perdida', 'nueva')).toThrow(
      TransicionConsultaInvalidaError,
    );
    expect(() => validarTransicionConsulta('activa', 'inventado')).toThrow(
      TransicionConsultaInvalidaError,
    );
  });

  it('pausada se retoma en cualquier etapa abierta', () => {
    for (const hacia of ['contactada', 'activa', 'propuesta', 'negociacion', 'perdida']) {
      expect(() => validarTransicionConsulta('pausada', hacia)).not.toThrow();
    }
  });

  it('un estado viejo (de antes de la unificación) se lleva a cualquier etapa', () => {
    expect(() => validarTransicionConsulta('en_analisis', 'propuesta')).not.toThrow();
  });

  it('perderla exige motivo; ganada y perdida son cerradas', () => {
    expect(() => validarMotivoPerdida('perdida', null)).toThrow(MotivoPerdidaRequeridoError);
    expect(() => validarMotivoPerdida('perdida', 'x')).not.toThrow();
    expect(() => validarMotivoPerdida('pausada', null)).not.toThrow();
    expect(esEstadoCerrado('ganada')).toBe(true);
    expect(esEstadoCerrado('perdida')).toBe(true);
    expect(esEstadoCerrado('pausada')).toBe(false);
  });
});
