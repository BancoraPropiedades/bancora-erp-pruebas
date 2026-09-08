# Dominio Plataforma

Módulos: **Usuarios y Roles, Configuración** — soporte transversal (identidades de acceso, catálogos y parámetros) para que el resto de los dominios operen con seguridad y consistencia.

Deliberadamente distinto del dominio Comercial: un Usuario (acceso al sistema) y un Contacto son siempre entidades separadas (`docs/00_PROJECT_VISION.md` §5, `docs/01_5_DOMAIN_MODEL.md` invariante 13).

## Relación con `src/infrastructure/`

Las capacidades técnicas transversales — `auth/`, `permissions/`, `audit/`, `storage/`, `logging/`, `config/` — ya están implementadas en `src/infrastructure/` y **no** viven en este dominio: son mecanismos genéricos que cualquier dominio puede usar. Este dominio (`domains/plataforma`) es donde eventualmente vivirán las **entidades de negocio** que esos mecanismos necesitan (el modelo de datos de Usuario, de Rol de acceso, de Catálogo) — hoy no existen (decisión de arquitectura: "persistencia mínima").

## Convención de capas

- `domain/` — entidades, invariantes y reglas de negocio (Usuario, Catálogo, Registro de Auditoría como concepto de negocio).
- `application/` — casos de uso (ej. "autenticar un usuario", "crear un valor de catálogo").
- `infrastructure/` — implementación técnica específica de este dominio (persistencia con Prisma, controllers HTTP).

La lógica de negocio nunca vive en `infrastructure/`.

Vacío hasta que se diseñe el modelo de datos de este dominio.
