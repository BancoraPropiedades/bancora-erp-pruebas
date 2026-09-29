# Dominio Comercial

**Implementado**: Contactos (alta/edición/búsqueda/ficha, con Asignación de Rol), Leads, Consultas (incluye proveniencia por campo y vinculación a Lead/Oferta) y Conversaciones/Mensajes (solo lectura, importados — sin envío activo). Frontend en `apps/web/src/app/comercial/`.

Módulo maestro: **Contactos** — personas, empresas y organismos, y los roles de negocio que cada uno tiene (`docs/00_PROJECT_VISION.md` §5.2, `docs/01_5_DOMAIN_MODEL.md` §1-2).

Ningún otro dominio lo contiene; todos los demás pueden depender de él, él no depende de ninguno (`docs/01_SYSTEM_ARCHITECTURE.md` §5).

## Convención de capas

- `domain/` — entidades, invariantes y reglas de negocio del dominio (Contacto, Asignación de Rol). No conoce HTTP, Prisma ni ningún detalle técnico.
- `application/` — casos de uso que orquestan el dominio (ej. "crear un Contacto verificando que no exista ya", "asignar un rol a un Contacto").
- `infrastructure/` — implementación técnica de los contratos que el dominio/aplicación definen (persistencia con Prisma, controllers HTTP, mappers).

La lógica de negocio nunca vive en `infrastructure/` (docs/01_SYSTEM_ARCHITECTURE.md — decisión de arquitectura: "la lógica de negocio no podrá residir en Controllers, Guards ni adaptadores de persistencia").
