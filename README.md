# Bancora ERP/CRM Inmobiliario

Monorepo del sistema de gestión inmobiliaria de Bancora Propiedades. Toda decisión de producto, filosofía de diseño, filosofía de datos y arquitectura vive documentada en [`docs/`](./docs) y es de lectura obligatoria antes de tocar código:

1. [`docs/00_PROJECT_VISION.md`](./docs/00_PROJECT_VISION.md)
2. [`docs/00_5_PRODUCT_PHILOSOPHY.md`](./docs/00_5_PRODUCT_PHILOSOPHY.md)
3. [`docs/00_6_DATA_PHILOSOPHY.md`](./docs/00_6_DATA_PHILOSOPHY.md)
4. [`docs/01_SYSTEM_ARCHITECTURE.md`](./docs/01_SYSTEM_ARCHITECTURE.md)
5. [`docs/01_5_DOMAIN_MODEL.md`](./docs/01_5_DOMAIN_MODEL.md)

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

# 4. Generar el cliente de Prisma (esquema aún sin modelos de negocio)
pnpm db:generate

# 5. Levantar API y Web en modo desarrollo
pnpm dev
```

- API: http://localhost:3001
- Web: http://localhost:3000
- MinIO Console: http://localhost:9001
- Prisma Studio: `pnpm db:studio`

## Estado del proyecto

Esta es la **infraestructura base**: monorepo, conexión a servicios, autenticación y auditoría preparadas (sin persistencia de negocio todavía), Navigation Shell del frontend. No contiene módulos funcionales ni modelo de datos de negocio — eso llega después del diseño del dominio Plataforma (ver `docs/01_5_DOMAIN_MODEL.md`).
