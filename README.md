# Bancora ERP/CRM Inmobiliario

Monorepo del sistema de gestión inmobiliaria de Bancora Propiedades. Toda decisión de producto, filosofía de diseño, filosofía de datos y arquitectura vive documentada en [`docs/`](./docs) y es de lectura obligatoria antes de tocar código:

1. [`docs/00_PROJECT_VISION.md`](./docs/00_PROJECT_VISION.md)
2. [`docs/00_5_PRODUCT_PHILOSOPHY.md`](./docs/00_5_PRODUCT_PHILOSOPHY.md)
3. [`docs/00_6_DATA_PHILOSOPHY.md`](./docs/00_6_DATA_PHILOSOPHY.md)
4. [`docs/01_SYSTEM_ARCHITECTURE.md`](./docs/01_SYSTEM_ARCHITECTURE.md)
5. [`docs/01_5_DOMAIN_MODEL.md`](./docs/01_5_DOMAIN_MODEL.md)
6. [`docs/01_6_FINANCIERO_DOMAIN_VALIDATION.md`](./docs/01_6_FINANCIERO_DOMAIN_VALIDATION.md)
7. [`docs/02_DATABASE_DESIGN.md`](./docs/02_DATABASE_DESIGN.md)
8. [`docs/03_TECHNICAL_SPEC_FINANCIAL_SLICE_1.md`](./docs/03_TECHNICAL_SPEC_FINANCIAL_SLICE_1.md)

## Estructura del monorepo

```
apps/
  api/            Backend NestJS — dominios en capas Dominio/Aplicación/Infraestructura
  web/             Frontend Next.js — arquitectura Feature-Sliced Design
packages/
  config/          tsconfig y prettier compartidos
  types/           tipos TypeScript compartidos API↔Web
docker/
  docker-compose.yml   PostgreSQL, Redis, MinIO
docs/                  documentación de producto y arquitectura (fuente de verdad)
```

## Requisitos

- Node.js ≥ 20
- pnpm ≥ 9
- Docker + Docker Compose

## Primeros pasos

```bash
# 1. Instalar dependencias
pnpm install

# 2. Levantar infraestructura (PostgreSQL, Redis, MinIO)
pnpm docker:up

# 3. Copiar variables de entorno de ejemplo
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env

# 4. Generar el cliente de Prisma y aplicar migraciones
pnpm db:generate
pnpm db:migrate

# 5. Sembrar datos de desarrollo (catálogos + usuarios de prueba + datos ficticios)
#    Solo corre contra una base local: se niega con NODE_ENV=production.
pnpm db:seed

# 6. Levantar API y Web en modo desarrollo
pnpm dev
```

- API: http://localhost:3001 (docs de la API: http://localhost:3001/api/docs)
- Web: http://localhost:3000
- MinIO Console: http://localhost:9001
- Prisma Studio: `pnpm db:studio`

## Tests y CI

- `pnpm test` — tests unitarios (`*.spec.ts`, sin dependencias externas).
- `pnpm --filter @bancora/api test:integration` — tests de integración (necesitan Postgres real, `pnpm docker:up` primero).
- `pnpm typecheck` / `pnpm lint` / `pnpm build` — mismo chequeo que corre en CI (`.github/workflows/ci.yml`) en cada push/PR.

## Producción: seeds y usuarios

- `pnpm --filter @bancora/api db:seed:catalogos` — **único seed apto para producción**: solo catálogos, idempotente (lo corre el build de Render).
- `pnpm --filter @bancora/api usuario:crear` — alta de un Usuario real (o restablecer su contraseña): pide email, nombre, rol y contraseña oculta; guarda solo el hash.
- `pnpm --filter @bancora/api usuario:desactivar` — baja lógica de un Usuario.
- Cada Usuario cambia su propia contraseña desde **Plataforma → Mi cuenta**.
- `pnpm db:seed` (datos de demo) **nunca** contra producción.

## Estado del proyecto

Línea de base: auditoría integral del 2026-09-29. Funcionan con datos reales: Auth (cookies HttpOnly + JWT, límite de intentos, cambio de contraseña), Inicio, Comercial (Contactos, Leads, Consultas), Productividad (Tareas, Agenda, Google Calendar) y Tesorería (Carteras, Movimientos, Cobranzas, Gastos). Operación Inmobiliaria tiene listados y fichas de Propiedades/Ofertas, alta de Titularidad/Contrato/Alquiler, pero **todavía no alta/edición de Propiedad ni alta de Oferta desde la UI**. No existen aún Obligaciones, Liquidaciones, Reservas, Documentos ni Reportes. Despliegue: Vercel (web, con proxy `/api`) + Render (API) + Supabase (PostgreSQL) — ver `docs/DEPLOYMENT.md`.
