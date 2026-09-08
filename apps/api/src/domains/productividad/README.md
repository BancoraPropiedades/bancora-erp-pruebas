# Dominio Productividad

Módulos: **Agenda, Documentos** — coordinación operativa (visitas, firmas, llamados, vencimientos, reuniones) y respaldo documental que atraviesan a los demás dominios (`docs/01_5_DOMAIN_MODEL.md` §1-2).

El módulo Documentos es el único punto de acceso a Archivos, a través de `infrastructure/storage` (`docs/01_SYSTEM_ARCHITECTURE.md` §12.1).

## Convención de capas

- `domain/` — entidades, invariantes y reglas de negocio (Evento de Agenda, Documento, Versión de Documento). No conoce HTTP, Prisma ni ningún detalle técnico.
- `application/` — casos de uso (ej. "planificar una visita", "cargar una nueva versión de un documento").
- `infrastructure/` — implementación técnica (persistencia con Prisma, controllers HTTP, integración con el módulo de almacenamiento).

La lógica de negocio nunca vive en `infrastructure/`.

Vacío hasta que se diseñe el modelo de datos de este dominio.
