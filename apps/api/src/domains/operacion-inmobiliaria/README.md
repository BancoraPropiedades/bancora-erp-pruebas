# Dominio Operación Inmobiliaria

**Implementado**: Propiedades, Ofertas (comercialización vigente de una Propiedad), Titularidades y Contratos (con Alquiler embebido). Frontend con fichas de Propiedad/Oferta (`apps/web/src/app/operacion-inmobiliaria/`) — **todavía sin páginas de listado** (se llega a cada ficha por link desde otra pantalla, no navegando directo).

Módulos: **Propiedades, Contratos, Alquileres** — ciclo de vida comercial, jurídico y operativo de los inmuebles administrados y de las relaciones contractuales sobre ellos (`docs/01_5_DOMAIN_MODEL.md` §1-2).

Depende del dominio Comercial (referencia Contactos por identidad, nunca los duplica — `docs/00_6_DATA_PHILOSOPHY.md` §20).

## Convención de capas

- `domain/` — entidades, invariantes y reglas de negocio (Propiedad, Contrato, Alquiler). No conoce HTTP, Prisma ni ningún detalle técnico.
- `application/` — casos de uso que orquestan el dominio (ej. "firmar un contrato", "activar un alquiler a partir de un contrato").
- `infrastructure/` — implementación técnica (persistencia con Prisma, controllers HTTP, mappers).

La lógica de negocio nunca vive en `infrastructure/`.
