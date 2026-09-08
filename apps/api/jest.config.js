/**
 * Configuración de Jest — introducida junto con Slice 1 de Financiero
 * (docs/03_TECHNICAL_SPEC_FINANCIAL_SLICE_1.md sección M): primer módulo
 * de este repositorio que exige tests de verdad (concurrencia real,
 * inmutabilidad), no había ninguna infraestructura de testing hasta acá.
 *
 * Dos proyectos separados:
 * - `unit`: `*.spec.ts` junto al código — rápidos, sin Postgres real.
 * - `integration`: `*.integration-spec.ts` bajo `test/` — requieren
 *   Postgres real (`docker/docker-compose.yml` ya levantado), porque
 *   validan comportamiento que un mock no puede reproducir (el trigger de
 *   saldo-nunca-negativo, el `FOR UPDATE` bajo concurrencia real).
 */
module.exports = {
  projects: [
    {
      displayName: 'unit',
      rootDir: 'src',
      testEnvironment: 'node',
      transform: { '^.+\\.ts$': ['ts-jest', { isolatedModules: true }] },
      testRegex: '.*\\.spec\\.ts$',
      moduleFileExtensions: ['js', 'json', 'ts'],
      moduleNameMapper: {
        '^@domains/(.*)$': '<rootDir>/domains/$1',
        '^@infrastructure/(.*)$': '<rootDir>/infrastructure/$1',
      },
    },
    {
      displayName: 'integration',
      rootDir: '.',
      testEnvironment: 'node',
      transform: { '^.+\\.ts$': ['ts-jest', { isolatedModules: true }] },
      testRegex: 'test/.*\\.integration-spec\\.ts$',
      moduleFileExtensions: ['js', 'json', 'ts'],
      moduleNameMapper: {
        '^@domains/(.*)$': '<rootDir>/src/domains/$1',
        '^@infrastructure/(.*)$': '<rootDir>/src/infrastructure/$1',
      },
    },
  ],
};
