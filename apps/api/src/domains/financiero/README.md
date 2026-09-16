# Dominio Financiero

Módulos: **Cartera, Movimiento Financiero, Cobranza, Gasto** (Slices 1-3, implementados), **Obligación Financiera, Liquidaciones** (slices futuros) — todo movimiento de dinero y su trazabilidad (`docs/00_6_DATA_PHILOSOPHY.md` §7-8).

Depende de los dominios Comercial (Contacto con rol Propietario/Proveedor) y Operación Inmobiliaria (Propiedad, Contrato, Alquiler) — pero solo vía `PrismaService` directo (global), no importando esos módulos, mismo criterio que ya usa `TitularidadesService`/`ContratosService`. Es el dominio con mayor exigencia de integridad y trazabilidad del sistema (`docs/00_6_DATA_PHILOSOPHY.md` §8.5).

## Convención de capas

- `domain/` — entidades, invariantes y reglas de negocio puras (ej. `saldo.ts`, `movimiento-financiero-tipo.ts`). No conoce HTTP, Prisma ni ningún detalle técnico.
- `application/` — casos de uso (`CarterasService`, `MovimientosFinancierosService`).
- `infrastructure/` — implementación técnica (controllers HTTP, DTOs). La lógica de negocio nunca vive acá.

## Estado

**Slices 1-3 implementados** — Cartera + Movimiento Financiero (`docs/03_TECHNICAL_SPEC_FINANCIAL_SLICE_1.md`), Cobranza (`..._SLICE_2.md`) y Gasto (`..._SLICE_3.md`), con tests de integración propios y frontend (`apps/web/src/app/financiero/{movimientos,cobranzas,gastos}/`) — pestañas del Workspace Financiero.

Obligación Financiera y Liquidación siguen sin implementar — diseñadas conceptualmente en `docs/01_5_DOMAIN_MODEL.md` v1.6 y `docs/02_DATABASE_DESIGN.md` v1.4, pendientes de su propia especificación técnica de slice (roadmap de deploy, Etapa 8).
