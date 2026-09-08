# Dominio Financiero

Módulos: **Cartera, Movimiento Financiero** (Slice 1, implementado), **Cobranzas, Gasto, Obligación Financiera, Liquidaciones** (slices futuros) — todo movimiento de dinero y su trazabilidad (`docs/00_6_DATA_PHILOSOPHY.md` §7-8).

Depende de los dominios Comercial (Contacto con rol Propietario/Proveedor) y Operación Inmobiliaria (Propiedad, Contrato, Alquiler) — pero solo vía `PrismaService` directo (global), no importando esos módulos, mismo criterio que ya usa `TitularidadesService`/`ContratosService`. Es el dominio con mayor exigencia de integridad y trazabilidad del sistema (`docs/00_6_DATA_PHILOSOPHY.md` §8.5).

## Convención de capas

- `domain/` — entidades, invariantes y reglas de negocio puras (ej. `saldo.ts`, `movimiento-financiero-tipo.ts`). No conoce HTTP, Prisma ni ningún detalle técnico.
- `application/` — casos de uso (`CarterasService`, `MovimientosFinancierosService`).
- `infrastructure/` — implementación técnica (controllers HTTP, DTOs). La lógica de negocio nunca vive acá.

## Estado

**Slice 1 (Cartera + Movimiento Financiero) implementado** — ver `docs/03_TECHNICAL_SPEC_FINANCIAL_SLICE_1.md` para la especificación completa (modelo de datos, mecanismo de concurrencia, idempotencia, permisos, testing).

Cobranza, Gasto, Obligación Financiera y Liquidación siguen sin implementar — diseñadas conceptualmente en `docs/01_5_DOMAIN_MODEL.md` v1.6 y `docs/02_DATABASE_DESIGN.md` v1.4, pendientes de su propia especificación técnica de slice.
