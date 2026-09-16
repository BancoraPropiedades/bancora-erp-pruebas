# 02 · Diseño de Base de Datos Relacional

| | |
|---|---|
| **Documento** | 02_DATABASE_DESIGN.md |
| **Tipo** | Diseño conceptual de base de datos relacional (sin SQL ni Prisma) |
| **Estado** | Draft — Ready for Final Review |
| **Producto** | ERP/CRM Inmobiliario — Bancora Propiedades |
| **Depende de** | `00_PROJECT_VISION.md` v1.3, `00_5_PRODUCT_PHILOSOPHY.md`, `00_6_DATA_PHILOSOPHY.md`, `01_SYSTEM_ARCHITECTURE.md` v1.4, `01_5_DOMAIN_MODEL.md` v1.6 |
| **Audiencia** | Equipo de arquitectura y desarrollo (backend / base de datos) |
| **Revisión** | v1.5 — ver historial de versiones |

### Historial de versiones

| Versión | Motivo del cambio |
|---|---|
| v1.5 | Corrige un defecto de diseño real detectado al implementar el vertical slice de Gasto (docs/03_TECHNICAL_SPEC_FINANCIAL_SLICE_3.md): la sección 7 (`gastos`) tenía, desde v1.3, tanto `gastos.movimiento_id` (Gasto→Movimiento) como `movimientos_financieros.gasto_id` (Movimiento→Gasto) — dos columnas para el mismo vínculo, violando `00_6_DATA_PHILOSOPHY.md` §20.1 (fuente única de verdad). Se elimina `gastos.movimiento_id`; el vínculo vive únicamente en `movimientos_financieros.gasto_id`, mismo criterio ya usado (sin este problema) para `cobranza_id`. No cambia ningún caso de negocio de la sección 17-ter ni ninguna otra tabla. |
| v1.4 | Traduce a diseño relacional el cierre de las cuatro decisiones de negocio de `01_6_FINANCIERO_DOMAIN_VALIDATION.md`, sobre `01_5_DOMAIN_MODEL.md` v1.6. Cambios: (1) `cobranzas` gana `periodo_devengado`, distinto de `fecha_cobro`; (2) `gastos.responsable` (binario) se reemplaza por `porcentaje_responsable_propietario` (numérico 0-100), acotado por un `CHECK` adicional a `{0, 100}` en este primer slice — ampliable a valores intermedios sin romper filas existentes; (3) `liquidaciones` gana el estado `pagada` y la columna `movimiento_id`; (4) tabla nueva **`liquidacion_detalle_titularidad`**, hermana de `liquidacion_detalle_gastos`; (5) `movimientos_financieros.cobranza_id` pasa de anotación opcional a vínculo obligatorio cuando el ingreso corresponde a una Cobranza (sección 17-bis); (6) nuevo trigger de no-negatividad de saldo de Cartera (sección 24); (7) se cierran los puntos 6 (comisión), 10 (vínculo Cobranza-Movimiento) y el pendiente de saldo negativo de la sección 27 de v1.3, que quedan resueltos en vez de diferidos. Ver sección 32 (cierre) para el detalle completo. Ninguna tabla de v1.0-v1.3 se elimina ni se reinterpreta — todos los cambios son aditivos o acotan un `CHECK` ya existente. |
| v1.0 | Versión inicial. Traduce `01_5_DOMAIN_MODEL.md` v1.2 (aprobado) a un diseño relacional concreto para PostgreSQL, sin SQL ni Prisma ejecutable. |
| v1.1 | Incorpora al dominio Financiero las tres entidades aprobadas en `01_5_DOMAIN_MODEL.md` v1.3 (Tesorería): **`carteras`**, **`movimientos_financieros`** y **`obligaciones_financieras`**. Actualiza el mapa maestro de tablas, el diseño detallado del dominio Financiero, la sección de relaciones entre dominios/integridad referencial, la sección 23 (Finanzas — que en v1.0 explícitamente **no** creaba estas tablas por falta de alcance aprobado; ahora sí existe ese alcance y esta versión lo traduce), el cumplimiento de reglas y los riesgos pendientes. No se modifica ninguna tabla de v1.0 ya aprobada (Cobranza, Liquidación, Titularidad, Reserva, etc.) — los cambios son estrictamente aditivos. |
| v1.2 | Incorpora el módulo de **CRM** aprobado en `01_5_DOMAIN_MODEL.md` v1.4: nueve tablas nuevas — `leads`, `consultas`, `consulta_caracteristicas`, `conversaciones`, `mensajes` (dominio Comercial); `ofertas`, `oferta_caracteristicas` (dominio Operación Inmobiliaria); `importaciones`, `importacion_items` (dominio Plataforma) — más columnas nuevas y nullable en `propiedades` (composición física), `reservas` y `contratos` (`lead_id`, trazabilidad de conversión), y una ampliación aditiva del `CHECK` de `accion` en `auditoria` (agrega `'read'`, acotado a Conversación/Mensaje). Nota preliminar importante: el pedido de esta revisión asumía "28 tablas OLTP, 4 tablas BI, 2 materialized views y particionamiento existente" — la revisión completa de este documento (sección 1 de esta nota) confirmó que la versión v1.1 tiene **31 tablas**, ninguna capa BI, ninguna materialized view implementada (solo mencionadas dos veces como decisión de performance diferida, sección 27) y ningún particionamiento implementado. Esta versión diseña sobre lo que realmente existe, no sobre lo asumido — ver sección 29 para el detalle completo. No se modifica ninguna tabla de v1.0-v1.1 más allá de las adiciones aditivas explícitas arriba. |
| v1.3 | Cierra la microfase de definición de negocio del primer vertical slice (Contacto → Asignación de Rol → Titularidad → Contrato → Alquiler) y traduce sus decisiones a diseño relacional, sobre `01_5_DOMAIN_MODEL.md` v1.5. Cambios: (1) `contratos` gana `deposito_importe`/`deposito_moneda` (nulos) y `comision_porcentaje` (obligatorio solo si `tipo_contrato = 'locacion'`) — ver sección 6; (2) tabla nueva **`gastos`** (dominio Financiero, entidad Gasto v1.5) y su snapshot hermano **`liquidacion_detalle_gastos`**, que resuelven el hallazgo de que `liquidaciones.total_gastos` no tenía ninguna fuente que lo alimentara — ver secciones 7 y 17-ter; (3) `movimientos_financieros` gana la columna opcional `gasto_id`, mismo patrón ya usado por `cobranza_id`/`liquidacion_id`/`obligacion_id`; (4) se aclara (sin cambio de esquema) que `obligaciones_financieras.contacto_id` puede representar tanto un acreedor de Bancora como un deudor, disambiguado por el `tipo` del Movimiento que la salda — ver sección 17-bis. Ninguna tabla de v1.0-v1.2 se modifica más allá de estas adiciones aditivas; `titularidades`, `contratos` (base), `contrato_partes`, `contrato_eventos`, `alquileres` y `alquiler_condiciones_economicas` ya estaban diseñadas desde v1.0 y se confirman sin reapertura — lo que cambia con este slice es que pasan de diseñadas a **implementadas**. |

> Este documento traduce el modelo conceptual de dominio ya aprobado a un diseño relacional: tablas, campos, tipos de dato recomendados, claves, constraints e índices — descriptos en prosa y tablas Markdown, **no como SQL ni como `schema.prisma` ejecutable**. Esa traducción a código es la fase siguiente y explícitamente no forma parte de este documento. Toda decisión de este documento debe ser trazable a `01_5_DOMAIN_MODEL.md` v1.2; donde este documento introduce una tabla, un campo o una regla que el Domain Model no explicita literalmente, lo hace como **síntesis técnica de una decisión ya aprobada**, nunca como una decisión de negocio nueva. Si al implementar esto surgiera una contradicción estructural real con `00_PROJECT_VISION.md`, `00_5_PRODUCT_PHILOSOPHY.md`, `00_6_DATA_PHILOSOPHY.md`, `01_SYSTEM_ARCHITECTURE.md` o `01_5_DOMAIN_MODEL.md`, se documenta y se resuelve en el documento correspondiente antes de continuar — no se resuelve en silencio acá.

---

## 1. Estrategia general de persistencia

1. **Un único esquema PostgreSQL, un único monolito modular**, coherente con `01_SYSTEM_ARCHITECTURE.md` §3: no hay bases de datos separadas por dominio. Los límites entre dominios (`01_5_DOMAIN_MODEL.md` §11) se expresan como límites de *ownership* de tabla, no como aislamiento físico.
2. **Cada tabla tiene un único dominio propietario y un único módulo propietario**, reflejo directo de `01_SYSTEM_ARCHITECTURE.md` §7.1. Ninguna tabla es escrita por más de un módulo.
3. **El modelo relacional no introduce entidades que el Domain Model no aprobó.** No hay tabla `workspace`, no hay tablas creadas "para que una pantalla tenga de dónde leer" (`00_6_DATA_PHILOSOPHY.md` §1.1, §20.4). Dashboard y Reportes (`01_5_DOMAIN_MODEL.md` §11) se resuelven como consultas de agregación sobre las tablas de dominio — nunca como tablas propias.
4. **Postgres es el motor de registro (source of truth) de todo dato de negocio.** Redis (`00_PROJECT_VISION.md` §12) es infraestructura de soporte (caché, colas) y nunca almacena de forma autoritativa un dato que este documento define — coherente con `01_SYSTEM_ARCHITECTURE.md` §4 (Infraestructura implementa contratos, no al revés).
5. **Toda entidad de dominio con identidad propia (`01_5_DOMAIN_MODEL.md` §1-2) se persiste en al menos una tabla propia.** Los objetos de valor (`01_5_DOMAIN_MODEL.md` §9) **no** se persisten como tablas independientes — se embeben como columnas en la tabla de la entidad que los usa (ver sección 2, patrón de Objeto de Valor).
6. **La eliminación física (hard delete) es la excepción, no la regla** (`00_6_DATA_PHILOSOPHY.md` §12), y se define explícitamente tabla por tabla (secciones 5-9), nunca por defecto.
7. **El diseño se hace para PostgreSQL concreto** (no para un motor genérico) porque `00_PROJECT_VISION.md` §12 ya fija esa restricción técnica — este documento aprovecha deliberadamente capacidades específicas de Postgres (rangos, `EXCLUDE`, `JSONB`, índices parciales) en vez de diseñar al mínimo común denominador SQL.

---

## 2. Principios y patrones de mapeo Dominio → Persistencia

Para no repetir la misma justificación 25 veces, se definen acá los patrones reutilizables. Cada tabla de las secciones 5-9 indica qué patrón aplica en lugar de reexplicarlo.

**Patrón A — Entidad maestra.** Una tabla, PK propia, sin dependencia existencial de otra entidad de negocio. Ejemplos: `contactos`, `propiedades`, `usuarios`.

**Patrón B — Entidad derivada con historia propia (vigencia).** Tabla propia con `vigente_desde` / `vigente_hasta` (nullable = vigente actualmente). Nunca se hace `UPDATE` sobre el valor histórico; un cambio cierra el registro anterior (`vigente_hasta`) y abre uno nuevo. Ejemplos: `asignaciones_rol`, `titularidades`, `alquiler_condiciones_economicas`, `propiedad_estado_historial`, `parametro_valores`.

**Patrón C — Objeto de Valor embebido.** Un VO (`01_5_DOMAIN_MODEL.md` §9 — Monto, Vigencia/Período, Dirección, Porcentaje) nunca es tabla propia; es un grupo de columnas en la tabla dueña (ej. `importe` + `moneda` para Monto). Cuando el VO cambia, Patrón B decide si eso genera una fila histórica nueva o un simple `UPDATE` (según si ese cambio tiene valor de negocio/auditoría — `00_6_DATA_PHILOSOPHY.md` §11.4).

**Patrón D — Tabla de asociación explícita (N:M).** Para relaciones muchos-a-muchos entre entidades de dominios distintos (ej. Documento ↔ Contacto/Propiedad/Contrato), se usa una tabla de join **por par de entidades**, nunca una asociación polimórfica genérica (`entidad_tipo` + `entidad_id` sin FK) — para no perder integridad referencial real de Postgres (`00_6_DATA_PHILOSOPHY.md` §19). Ver detalle en sección 10.

**Patrón E — Catálogo gobernado.** Dos tablas genéricas (`catalogo_tipos`, `catalogo_valores`) en vez de un `ENUM` nativo de Postgres o una tabla por catálogo. Ver sección 20.

**Patrón F — Snapshot inmutable.** Una tabla de detalle que copia (no referencia en vivo) los valores de cálculo en el momento del cierre, conservando además la referencia a la entidad de origen para trazabilidad. Único patrón autorizado a "duplicar" datos (`01_5_DOMAIN_MODEL.md` §12, principio 2, excepción explícita). Ver sección 15.

**Patrón G — Auditoría transversal.** Una única tabla `auditoria` para todo el sistema, poblada automáticamente por la capa de Aplicación (`01_SYSTEM_ARCHITECTURE.md` §14.1), nunca reimplementada módulo por módulo. Ver sección 19.

**Patrón H — Estado calculado, no declarado.** Para entidades donde el Domain Model exige que el estado sea "consecuencia calculable" (Contrato — invariante 8; cumplimiento de Alquiler — invariante 9), **no existe una columna de estado libremente editable**. El estado se deriva en el momento de la consulta (capa de Aplicación o vista) a partir de fechas y eventos reales. Distinto del Patrón B (que sí registra estados que un evento de negocio declara explícitamente, como el estado comercial de una Propiedad o el estado de una Reserva). Ver sección 12.

---

## 3. Convenciones generales

### 3.1 Claves primarias

Todas las tablas usan **UUID** como PK (Patrón A/B/D/E/F/G), generado antes de llegar a la base (capa de Aplicación) para soportar creación en cliente/offline (`01_SYSTEM_ARCHITECTURE.md` §9 — PWA con conectividad intermitente) sin colisión al sincronizar, y para no exponer volumen de negocio (cantidad de contratos, cobranzas) a través de IDs secuenciales. La elección concreta entre UUID v4 (aleatorio) y UUID v7 (ordenable en el tiempo, mejor para índices B-tree) queda como decisión técnica pendiente (sección 27) — no afecta el modelo conceptual.

### 3.2 Columnas estándar de trazabilidad

Toda tabla de negocio (no las de catálogo/auditoría, que tienen variantes propias) incluye:

| Campo | Tipo | Nulo | Descripción |
|---|---|---|---|
| `id` | UUID | No | Clave primaria |
| `created_at` | TIMESTAMPTZ | No | Momento de creación del registro |
| `created_by` | UUID (FK `usuarios.id`) | Sí* | Usuario o proceso que lo creó. *Nulo únicamente en cargas iniciales/migración; en operación normal es obligatorio (ver sección 19 sobre el usuario "sistema" sintético para procesos automáticos). |
| `updated_at` | TIMESTAMPTZ | No | Última modificación |
| `updated_by` | UUID (FK `usuarios.id`) | Sí* | Igual criterio que `created_by` |

`updated_at`/`updated_by` son una **conveniencia operativa de lectura rápida** ("¿cuándo se tocó por última vez este registro?"), no reemplazan ni son la fuente de verdad de auditoría — esa es siempre la tabla `auditoria` (sección 19), que conserva el detalle de qué cambió y el valor anterior.

### 3.3 Eliminación lógica (cuando aplica)

Las tablas con soft delete agregan `deleted_at TIMESTAMPTZ NULL` (`NULL` = activo). No se usa un booleano `activo` separado de `deleted_at` para no tener dos fuentes de verdad del mismo hecho.

### 3.4 Tipos de datos recomendados (por categoría)

| Categoría de dato | Tipo recomendado | Nota |
|---|---|---|
| Identificador | `UUID` | Sección 3.1 |
| Texto corto/código | `TEXT` con `CHECK` de formato si corresponde | Postgres no penaliza `TEXT` vs `VARCHAR(n)`; se evita `VARCHAR(n)` salvo que el límite sea una regla de negocio real |
| Texto libre largo | `TEXT` | Notas, descripciones |
| Dinero (importe) | `NUMERIC(14,2)` | Nunca `FLOAT`/`DOUBLE` — ver sección 14 |
| Porcentaje / coeficiente / índice | `NUMERIC(7,4)` | Mayor precisión decimal que el dinero — ver sección 14 |
| Fecha de calendario (vigencias, vencimientos) | `DATE` | Sin componente horario — ver sección 13 |
| Instante (creado, ocurrido, cobrado) | `TIMESTAMPTZ` | Con zona horaria siempre — ver sección 13 |
| Booleano | `BOOLEAN` | — |
| Valor gobernado (rol, estado, tipo, moneda, método de pago) | `UUID` (FK a `catalogo_valores`) | Patrón E — nunca texto libre repetido (`00_6_DATA_PHILOSOPHY.md` §16.1) |
| Valor estructural fijo, no gobernado por negocio (ej. tipo de contrato venta/locación, acción de auditoría) | `TEXT` + `CHECK (valor IN (...))` | Ver sección 12 — distinción entre lo verdaderamente estructural y lo gobernable |
| Datos semiestructurados (diff de auditoría, condiciones libres de Reserva) | `JSONB` | Ver sección 19 |
| Contenido de archivo | *No se persiste en Postgres* | Ver sección 18 — Postgres guarda solo metadata y referencia al storage |

---

## 4. Mapa maestro de tablas propuestas

| Tabla | Dominio | Entidad de dominio (`01_5_DOMAIN_MODEL.md`) | Patrón | Histórico | Eliminación | Auditoría |
|---|---|---|---|---|---|---|
| `contactos` | Comercial | Contacto (maestra) | A | No (el historial vive en `asignaciones_rol`/`titularidades`) | Soft | Sí |
| `asignaciones_rol` | Comercial | Asignación de Rol | B | Sí (propia) | No se elimina, se cierra vigencia | Sí |
| `leads` *(v1.2)* | Comercial | Lead (derivada) | A (máquina de estados, mismo criterio que Reserva) | No versiona valores | No se elimina | Sí |
| `consultas` *(v1.2)* | Comercial | Consulta (derivada) | A (máquina de estados) + proveniencia JSONB por campo | No versiona filas propias — el historial de cambios vive en `auditoria` (ver sección 29) | No se elimina | Sí |
| `consulta_caracteristicas` *(v1.2)* | Comercial | (relación Consulta↔Catálogo de características) | D | No | Sí, si se desasocia | No |
| `conversaciones` *(v1.2)* | Comercial | Conversación (derivada) | A | No | No se elimina | Sí |
| `mensajes` *(v1.2)* | Comercial | Mensaje (derivada) | Append-only (mismo criterio que `contrato_eventos`) | Sí (es el histórico) — inmutable | No se elimina, no se edita | Sí (creación) + lectura de Conversación asociada (sección 29.5) |
| `propiedades` | Operación Inmobiliaria | Propiedad (maestra) | A | No (vive en `propiedad_estado_historial`) | Soft | Sí |
| `propiedad_estado_historial` | Operación Inmobiliaria | Estado comercial de Propiedad (agregado de Propiedad) | B | Sí (propia) | No se elimina | Sí |
| `titularidades` | Operación Inmobiliaria | Titularidad | B | Sí (propia) | No se elimina, se cierra vigencia | Sí |
| `reservas` | Operación Inmobiliaria | Reserva | A (con estado Patrón B-lite, ver §17) | Parcial (estado transiciona, no versiona valores) | No se elimina | Sí |
| `contratos` | Operación Inmobiliaria | Contrato (maestra) | A | No (vive en `contrato_eventos`) | No se elimina | Sí |
| `contrato_partes` | Operación Inmobiliaria | (relación Contrato↔Contacto) | D | No | No se elimina tras firma | Sí |
| `contrato_eventos` | Operación Inmobiliaria | Eventos contractuales (agregado de Contrato) | Append-only | Sí (es el histórico) | No se elimina | Sí |
| `alquileres` | Operación Inmobiliaria | Alquiler | A | No (vive en `alquiler_condiciones_economicas`) | No se elimina | Sí |
| `alquiler_condiciones_economicas` | Operación Inmobiliaria | Condición económica (VO versionado del Alquiler) | B | Sí (propia) | No se elimina | Sí |
| `ofertas` *(v1.2)* | Operación Inmobiliaria | Oferta (derivada) | B (vigencia — igual mecanismo que `alquiler_condiciones_economicas`) | Sí (propia) | No se elimina | Sí |
| `oferta_caracteristicas` *(v1.2)* | Operación Inmobiliaria | (relación Oferta↔Catálogo de características) | D | No | Sí, si se desasocia | No |
| `carteras` | Financiero | Cartera (maestra) | A | No (nunca almacena saldo — sección 17-bis) | No se elimina si tiene Movimientos; se desactiva | Sí |
| `movimientos_financieros` | Financiero | Movimiento Financiero | A (hecho cerrado, corrección por contramovimiento) | No se edita; se corrige | No se elimina | Sí |
| `obligaciones_financieras` | Financiero | Obligación Financiera (maestra) | A (máquina de estados, Patrón H para "vencida") | No versiona valores | No se elimina | Sí |
| `cobranzas` | Financiero | Cobranza | A (hecho cerrado, corrección por contramovimiento) | No se edita; se corrige | No se elimina | Sí |
| `reserva_movimientos_financieros` | Financiero | Movimiento económico de una Reserva (invariante 16) | A | No se edita | No se elimina | Sí |
| `gastos` *(v1.3)* | Financiero | Gasto (derivada, `01_5_DOMAIN_MODEL.md` v1.5) | A (hecho cerrado, corrección por contramovimiento — mismo patrón que Cobranza) | No se edita; se corrige (`ajusta_gasto_id`) | No se elimina | Sí |
| `liquidaciones` | Financiero | Liquidación | A + Patrón F al cerrar | N/A (es en sí misma el cierre de un período) | No se elimina | Sí |
| `liquidacion_detalle` | Financiero | Detalle de cálculo cerrado de Liquidación (cobranzas) | F (snapshot) | Es el snapshot histórico | Append-only, nunca se borra | Sí (creación únicamente) |
| `liquidacion_detalle_gastos` *(v1.3)* | Financiero | Detalle de cálculo cerrado de Liquidación (gastos) | F (snapshot) | Es el snapshot histórico | Append-only, nunca se borra | Sí (creación únicamente) |
| `liquidacion_detalle_titularidad` *(v1.4)* | Financiero | Detalle de cálculo cerrado de Liquidación (% titularidad aplicado) | F (snapshot) | Es el snapshot histórico | Append-only, nunca se borra | Sí (creación únicamente) |
| `eventos_agenda` | Productividad | Evento de Agenda | A | No | No se elimina, transiciona estado | Sí |
| `documentos` | Productividad | Documento | A | No (vive en `documento_version`) | Soft | Sí |
| `documento_version` | Productividad | Versión de Documento | B (append-only) | Sí (es el histórico) | No se elimina | Sí |
| `archivos` | Infraestructura (invocada solo por Documentos) | Archivo | A | No | No se elimina si referenciado | Sí |
| `documento_contactos` | Productividad | (relación Documento↔Contacto) | D | No | Sí, si se desasocia | No |
| `documento_propiedades` | Productividad | (relación Documento↔Propiedad) | D | No | Sí, si se desasocia | No |
| `documento_contratos` | Productividad | (relación Documento↔Contrato) | D | No | Sí, si se desasocia | No |
| `usuarios` | Plataforma | Usuario (maestra) | A | No | Soft (desactivación) | Sí |
| `catalogo_tipos` | Plataforma | (agrupador de Catálogo) | E | No | No se elimina si tiene valores | Sí |
| `catalogo_valores` | Plataforma | Catálogo | E | No (se desactiva, no versiona) | No se elimina, se desactiva | Sí |
| `parametros` | Plataforma | (definición de Parámetro) | A | No | No se elimina si tiene valores | Sí |
| `parametro_valores` | Plataforma | Parámetro | B | Sí (propia) | No se elimina | Sí |
| `importaciones` *(v1.2)* | Plataforma | (ejecución técnica de una importación masiva — no es una entidad de `01_5_DOMAIN_MODEL.md`, es infraestructura de Plataforma, sección 29.4) | A (máquina de estados técnica) | No | No se elimina | Sí |
| `importacion_items` *(v1.2)* | Plataforma | (registro por ítem de origen procesado en una importación) | A + `datos_origen` JSONB | Es en sí mismo un registro histórico del procesamiento | No se elimina | Sí (creación; `clasificacion`/`resultado` pueden actualizarse al resolver un `pendiente_revision`) |
| `auditoria` | Plataforma | Registro de Auditoría | G | Es en sí misma histórica | Nunca — ni soft ni hard | N/A (es la auditoría) |

**43 tablas** *(v1.4: 42 de v1.3 + `liquidacion_detalle_titularidad`; v1.3: 40 de v1.2 + `gastos` + `liquidacion_detalle_gastos`; v1.2: 31 de v1.1 + 9 nuevas)* para las 24 entidades de dominio (19 de v1.0-v1.3 + Lead, Consulta, Conversación, Mensaje y Oferta de `01_5_DOMAIN_MODEL.md` v1.4) + 2 conceptos de catálogo + 1 relación financiera derivada de una regla explícita (invariante 16) + 2 relaciones N:M de características (Consulta y Oferta comparten el mismo catálogo — sección 29.2) + 2 tablas de infraestructura técnica de importación (`importaciones`/`importacion_items`, que no son entidades del Domain Model sino la persistencia del módulo Importaciones ya aprobado en `01_SYSTEM_ARCHITECTURE.md` v1.4 §6, dominio Plataforma). Ninguna existe para servir una pantalla puntual (regla explícita del pedido) — cada una traza a una entidad, un objeto de valor versionado, una relación N:M ya prevista, o una capacidad de infraestructura ya aprobada explícitamente. Categoría y Centro de Gasto (Tesorería) **no** suman tablas nuevas — se resuelven como valores nuevos de `catalogo_valores` (sección 20); lo mismo aplica ahora a Origen/Estado/Prioridad de Lead, Estado de Consulta, Canal de comunicación, Operación/Estado de Oferta y Características de Propiedad (sección 29.6).

---

## 5. Diseño detallado — Dominio Comercial

### `contactos`

- **Por qué existe:** es el cimiento de identidad del sistema (`01_5_DOMAIN_MODEL.md` §1; `00_6_DATA_PHILOSOPHY.md` §2-3). Toda persona física, empresa u organismo es una fila acá, sin excepción — **no existen tablas `propietarios`, `inquilinos`, `clientes` ni `compradores`.**
- **Propietaria de:** identidad única de la persona/organización y sus datos de contacto (VO "Datos de contacto").
- **Relaciones:** referenciada por `asignaciones_rol`, `titularidades`, `contrato_partes`, `reservas`, `cobranzas` (indirecta vía Alquiler/Contrato), `liquidaciones`, `eventos_agenda`, `documento_contactos`. Nunca referencia a otra tabla de negocio (Comercial es el dominio del que todos dependen, `01_SYSTEM_ARCHITECTURE.md` §7.2).
- **Histórico:** no propio — el historial de sus roles y titularidades vive en las tablas derivadas.
- **Eliminación:** soft (`deleted_at`). Nunca hard delete si tiene cualquier historial asociado (invariante 11 del Domain Model).
- **Auditoría:** sí, sin excepción (dato de identidad).

| Campo | Tipo | Nulo | Descripción |
|---|---|---|---|
| `id` | UUID | No | PK |
| `tipo_persona` | TEXT + CHECK (`fisica`/`juridica`) | No | Estructural, no gobernado por catálogo (ver §3.4) |
| `tipo_documento` | UUID (FK `catalogo_valores`, tipo `tipo_documento`) | No | DNI, CUIT, CUIL, Pasaporte, etc. |
| `numero_documento` | TEXT | No | Ver regla de unicidad |
| `nombre_completo` | TEXT | No | Nombre de persona física o razón social |
| `email` | TEXT | Sí | VO Datos de contacto (simplificación v1: un único email — ver riesgos, §27) |
| `telefono` | TEXT | Sí | Ídem |
| `direccion_calle`, `direccion_altura`, `direccion_barrio`, `direccion_zona` | TEXT | Sí | VO Dirección |
| `notas` | TEXT | Sí | — |
| `deleted_at` | TIMESTAMPTZ | Sí | Soft delete |
| *(+ columnas estándar §3.2)* | | | |

- **PK:** `id`.
- **FK:** ninguna saliente.
- **Unicidad:** `UNIQUE (tipo_documento, numero_documento)` — es la clave de negocio que impide duplicar la misma identidad (`00_6_DATA_PHILOSOPHY.md` §20.2-3, invariante 1 del Domain Model). Ver riesgo en sección 27 sobre organismos sin documento estándar.
- **Índices:** `(tipo_documento, numero_documento)` (ya cubierto por la unicidad), `nombre_completo` (búsqueda tipo `trigram`/`ILIKE`, ver §24). *(v1.2)* `(telefono) WHERE telefono IS NOT NULL` — nuevo, justificado por el caso de uso real de matching de importación (sección 29.7); **no** se agrega `UNIQUE(telefono)` — el teléfono sigue sin ser identidad (`01_5_DOMAIN_MODEL.md` v1.4, decisión de la Etapa 1: "el teléfono nunca debe producir una fusión silenciosa").

### `asignaciones_rol`

- **Por qué existe:** traduce la entidad derivada Asignación de Rol (`01_5_DOMAIN_MODEL.md` §2) — el Rol de Contacto (Propietario, Inquilino, Cliente/Prospecto, Garante, Comprador/Vendedor, etc.), distinto del Rol de acceso de `usuarios`.
- **Propietaria de:** el hecho, con vigencia, de que un Contacto tiene un rol de negocio.
- **Relaciones:** `contacto_id` → `contactos`; `rol` → `catalogo_valores` (tipo `rol_contacto`).
- **Obligatorios:** `contacto_id`, `rol`, `vigente_desde`.
- **Nulos:** `vigente_hasta` (nulo = rol vigente).
- **Integridad:** un Contacto puede tener varios roles simultáneos (no hay unicidad de `rol` por Contacto); sí se valida (Postgres `EXCLUDE`, ver §24) que no haya dos filas idénticas (`contacto_id`, `rol`) con vigencias solapadas.
- **Histórico:** sí, es en sí misma la tabla histórica (Patrón B).
- **Eliminación:** nunca — un rol dejado de tener se cierra (`vigente_hasta`), no se borra.
- **Auditoría:** sí.

| Campo | Tipo | Nulo | Descripción |
|---|---|---|---|
| `id` | UUID | No | PK |
| `contacto_id` | UUID (FK `contactos.id`) | No | — |
| `rol` | UUID (FK `catalogo_valores.id`) | No | Tipo `rol_contacto` |
| `vigente_desde` | DATE | No | — |
| `vigente_hasta` | DATE | Sí | Nulo = vigente |
| *(+ columnas estándar)* | | | |

- **Índices:** `(contacto_id)`, `(rol) WHERE vigente_hasta IS NULL` (parcial, para "quiénes son Propietarios hoy").

---

## 6. Diseño detallado — Dominio Operación Inmobiliaria

### `propiedades`

- **Por qué existe:** entidad maestra Propiedad.
- **Propietaria de:** atributos físicos y comerciales del inmueble.
- **Relaciones:** referenciada por `propiedad_estado_historial`, `titularidades`, `reservas`, `contratos`, `documento_propiedades`, `eventos_agenda`, `liquidaciones` (indirecta). No referencia a Contacto directamente — esa relación pasa siempre por `titularidades` (ver sección 16).
- **Obligatorios:** `tipo_propiedad`, dirección completa.
- **Nulos:** `m2_cubiertos`/`m2_totales` (no toda propiedad tiene superficie cargada al alta), `descripcion`.
- **Integridad:** ninguna Propiedad se elimina si tiene Contratos, Titularidades o Reservas asociadas (invariante 11).
- **Histórico:** el estado comercial vive en `propiedad_estado_historial` (no acá).
- **Eliminación:** soft.
- **Auditoría:** sí.

| Campo | Tipo | Nulo | Descripción |
|---|---|---|---|
| `id` | UUID | No | PK |
| `tipo_propiedad` | UUID (FK `catalogo_valores`, tipo `tipo_propiedad`) | No | — |
| `direccion_calle`, `direccion_altura`, `direccion_barrio`, `direccion_zona` | TEXT | No/Sí | VO Dirección — calle y altura obligatorias, barrio/zona opcionales |
| `m2_cubiertos`, `m2_totales` | NUMERIC(8,2) | Sí | VO Superficie |
| `dormitorios`, `banos`, `ambientes`, `cocheras` *(v1.2)* | SMALLINT | Sí | VO Composición física (`01_5_DOMAIN_MODEL.md` v1.4 §9) — características relativamente estables del inmueble. **No versionadas** (no Patrón B): no se encontró una necesidad de negocio confirmada para consultar su valor histórico; una corrección real (remodelación) es un `UPDATE` simple, capturado genéricamente por `auditoria` como cualquier otro cambio — si el negocio confirma más adelante que necesita ver "cuántos dormitorios tenía en una fecha pasada" como consulta de primera clase, se revisita como Patrón B (ver riesgo, sección 27). |
| `descripcion` | TEXT | Sí | — |
| `deleted_at` | TIMESTAMPTZ | Sí | Soft delete |
| *(+ columnas estándar)* | | | |

- **Índices:** `(direccion_barrio, direccion_zona)` para búsqueda; `trigram` sobre dirección completa (ver §24). *(v1.2)* `(telefono) WHERE telefono IS NOT NULL` se agrega, no acá, sino en `contactos` — ver sección 29.7 (identificación por teléfono).

### `propiedad_estado_historial`

- **Por qué existe:** traduce "el historial completo de cambios de estado se conserva" (`00_6_DATA_PHILOSOPHY.md` §4.2) — a diferencia del estado de Contrato/Alquiler, el estado comercial de una Propiedad (disponible/reservada/alquilada/vendida) **no** es puramente calculable de fechas: lo declara un evento de negocio (Patrón B, no Patrón H).
- **Relaciones:** `propiedad_id` → `propiedades`; `estado` → `catalogo_valores` (tipo `estado_propiedad`).
- **Integridad:** solo puede existir una fila con `vigente_hasta IS NULL` por `propiedad_id` (el estado actual es único).
- **Histórico:** es el histórico.
- **Eliminación:** nunca.
- **Auditoría:** sí.

| Campo | Tipo | Nulo | Descripción |
|---|---|---|---|
| `id` | UUID | No | PK |
| `propiedad_id` | UUID (FK) | No | — |
| `estado` | UUID (FK `catalogo_valores`) | No | Tipo `estado_propiedad` |
| `vigente_desde` | TIMESTAMPTZ | No | — |
| `vigente_hasta` | TIMESTAMPTZ | Sí | Nulo = estado actual |
| `motivo` | TEXT | Sí | — |
| *(+ columnas estándar)* | | | |

- **Índices:** índice único parcial `(propiedad_id) WHERE vigente_hasta IS NULL`.

### `titularidades`

- **Por qué existe:** resuelve explícitamente la entidad Titularidad aprobada en `01_5_DOMAIN_MODEL.md` v1.1/v1.2 — la relación histórica y con porcentaje entre Propiedad y Contacto-Propietario, **distinta** de `asignaciones_rol`.
- **Propietaria de:** quién posee derechos sobre qué Propiedad, con qué porcentaje y durante qué período.
- **Relaciones:** `propiedad_id` → `propiedades`; `contacto_id` → `contactos` (que debe tener, o adquirir junto con esta fila, el rol Propietario en `asignaciones_rol`).
- **Obligatorios:** `propiedad_id`, `contacto_id`, `porcentaje`, `vigente_desde`.
- **Integridad:** `CHECK (porcentaje > 0 AND porcentaje <= 100)` a nivel de fila; **la suma de porcentajes vigentes y simultáneos por Propiedad ≤ 100% (invariante 14) no es expresable con un `CHECK` de fila simple** — requiere un trigger de validación (ver §24 y riesgo en §27: ¿se aplica solo en Dominio/Aplicación, o también como trigger de base de datos como defensa adicional?).
- **Histórico:** sí (Patrón B) — múltiples filas por Propiedad a lo largo del tiempo, y co-titularidad = múltiples filas simultáneas.
- **Eliminación:** nunca — cesar la titularidad cierra `vigente_hasta`.
- **Auditoría:** sí.

| Campo | Tipo | Nulo | Descripción |
|---|---|---|---|
| `id` | UUID | No | PK |
| `propiedad_id` | UUID (FK) | No | — |
| `contacto_id` | UUID (FK) | No | — |
| `porcentaje` | NUMERIC(5,2) | No | VO Porcentaje de titularidad |
| `vigente_desde` | DATE | No | — |
| `vigente_hasta` | DATE | Sí | Nulo = vigente |
| *(+ columnas estándar)* | | | |

- **Índices:** `(propiedad_id)`, `(contacto_id)`.

### `reservas`

- **Por qué existe:** entidad Reserva (`01_5_DOMAIN_MODEL.md` v1.2 §2, dominio Operación Inmobiliaria). Puede existir **antes** de que exista un Contrato — no depende de él.
- **Propietaria de:** el compromiso comercial sobre una Propiedad: importe, condiciones, vencimiento y estado de la etapa previa a la venta.
- **Relaciones:** `propiedad_id` → `propiedades`; `contacto_id` → `contactos` (interesado/comprador); `contrato_id` → `contratos`, **nulo hasta que la Reserva se aplica** a un Contrato formal. El componente financiero (dinero entregado/devuelto/aplicado) vive en `reserva_movimientos_financieros` (dominio Financiero) — ver sección 17.
- **Obligatorios:** `propiedad_id`, `contacto_id`, `importe`, `moneda`, `fecha_reserva`, `estado`.
- **Nulos:** `condiciones`, `vencimiento`, `contrato_id`.
- **Integridad:** `estado` gobernado por catálogo (`activa`/`aplicada`/`devuelta`/`vencida`/`desistida`); si `estado = 'aplicada'` entonces `contrato_id` no puede ser nulo (regla de aplicación, no expresable como `CHECK` simple entre dos columnas de forma portable sin función — mencionar como constraint a nivel de trigger o validación de Aplicación).
- **Histórico:** no versiona valores (no es Patrón B) — es Patrón A con una máquina de estados (transiciones registradas indirectamente vía `auditoria`).
- **Eliminación:** nunca — el ciclo de vida se cierra por estado, nunca se borra (invariante 11 aplica también acá: hay dinero de por medio).
- **Auditoría:** sí — es sensible (hay importe involucrado).

| Campo | Tipo | Nulo | Descripción |
|---|---|---|---|
| `id` | UUID | No | PK |
| `propiedad_id` | UUID (FK) | No | — |
| `contacto_id` | UUID (FK) | No | — |
| `importe` | NUMERIC(14,2) | No | VO Monto (parte 1) |
| `moneda` | UUID (FK `catalogo_valores`, tipo `moneda`) | No | VO Monto (parte 2) |
| `fecha_reserva` | DATE | No | — |
| `estado` | UUID (FK `catalogo_valores`, tipo `estado_reserva`) | No | — |
| `condiciones` | TEXT o JSONB | Sí | Condiciones libres de la reserva |
| `vencimiento` | DATE | Sí | — |
| `contrato_id` | UUID (FK `contratos.id`) | Sí | Se completa solo si se aplica a un Contrato |
| `lead_id` *(v1.2)* | UUID (FK `leads.id`) | Sí | Trazabilidad opcional de conversión (`01_5_DOMAIN_MODEL.md` v1.4, invariante 25) — **no** una dependencia existencial: una Reserva existe con total independencia de que este campo esté completo. La referencia se ubica acá (Operación Inmobiliaria → Comercial) y no al revés, porque es exactamente el mismo sentido ya aprobado y usado por `contacto_id` en esta misma tabla — no introduce ninguna categoría nueva de relación entre dominios (ver sección 29.8). |
| *(+ columnas estándar)* | | | |

- **Índices:** `(propiedad_id)`, `(estado) WHERE estado = 'activa'` (parcial, para saber rápido si una Propiedad tiene una reserva activa). *(v1.2)* `(lead_id) WHERE lead_id IS NOT NULL`.

### `contratos`

- **Por qué existe:** entidad maestra Contrato (venta o locación).
- **Propietaria de:** los términos jurídicos y comerciales fijados al firmarse.
- **Relaciones:** `propiedad_id` → `propiedades`; partes vía `contrato_partes` (Patrón D, no columnas directas — un Contrato puede tener Propietario/Vendedor + contraparte + Garante opcional, cardinalidad variable); historial de cambios vía `contrato_eventos`.
- **Obligatorios:** `tipo_contrato`, `propiedad_id`, `fecha_firma`.
- **Nulos:** `fecha_fin` (una venta no siempre tiene fecha de fin en el mismo sentido que una locación).
- **Integridad:** invariante 2 del Domain Model (un Contrato de locación exige Propietario e Inquilino en `contrato_partes`) se aplica en la capa de Aplicación al crear el Contrato, no es expresable como `CHECK` de la tabla `contratos` en sí (depende de una tabla relacionada) — se refuerza con un `CHECK`/trigger sobre `contrato_partes` (ver §24).
- **Histórico:** el contenido original no se edita tras la firma (`00_6_DATA_PHILOSOPHY.md` §5.1) — los cambios posteriores son filas nuevas en `contrato_eventos`.
- **Eliminación:** nunca (invariante 5 del Domain Model — "un Contrato firmado nunca se elimina").
- **Auditoría:** sí.
- **Estado:** **no se persiste una columna de estado editable** (Patrón H) — vigente/por vencer/finalizado/rescindido se calcula a partir de `fecha_inicio`, `fecha_fin` y la existencia de un evento de rescisión en `contrato_eventos` (invariante 8). Ver sección 12 y riesgo en sección 27 sobre materializar este cálculo por performance.
- **Depósito y comisión** *(v1.3, microfase de definición del vertical slice)*: `deposito_importe`/`deposito_moneda` y `comision_porcentaje` son términos jurídicos fijados al firmar — **no** son condiciones económicas operativas (esas son responsabilidad exclusiva de `alquiler_condiciones_economicas`, sección 6 más abajo; ver decisión cerrada explícita: importe y mecanismo de actualización nunca se duplican en `contratos`). El depósito no se indexa ni se recalcula — es un monto fijo entregado en garantía, cuyo movimiento real (entrega/devolución) se registra en `movimientos_financieros` (`contrato_id` ya es una referencia opcional existente de esa tabla, `categoria` = valor de Catálogo "Depósito en garantía"), sin necesitar una tabla nueva (mismo criterio ya usado por `reserva_movimientos_financieros`, pero sin ameritar una tabla dedicada porque el ciclo de un depósito es más simple que el de una Reserva). `comision_porcentaje` es lo que se copia, sin reinterpretarlo, a `liquidaciones.comision_porcentaje_aplicada` al cerrar cada Liquidación de esa Propiedad mientras este Contrato esté vigente — resuelve el origen de ese campo, que hasta esta versión no estaba definido.
- **Obligatoriedad de comisión condicionada por tipo:** `comision_porcentaje` es `NOT NULL` únicamente cuando `tipo_contrato = 'locacion'` — no expresable como `CHECK` de fila simple sin condicionalidad por tipo, pero sí lo es (`CHECK (tipo_contrato <> 'locacion' OR comision_porcentaje IS NOT NULL)`), igual criterio que el resto de los `CHECK` condicionales por tipo ya usados en este documento (ej. `obligaciones_financieras.estado`).

| Campo | Tipo | Nulo | Descripción |
|---|---|---|---|
| `id` | UUID | No | PK |
| `tipo_contrato` | TEXT + CHECK (`venta`/`locacion`) | No | Estructural, no catálogo (ver §3.4) |
| `propiedad_id` | UUID (FK) | No | — |
| `fecha_firma` | DATE | No | — |
| `fecha_inicio` | DATE | Sí | — |
| `fecha_fin` | DATE | Sí | Nulo posible en venta |
| `deposito_importe` *(v1.3)* | NUMERIC(14,2) | Sí | No todo contrato de locación exige depósito; nulo siempre en venta |
| `deposito_moneda` *(v1.3)* | UUID (FK `catalogo_valores`, tipo `moneda`) | Sí | VO Monto (parte 2) — obligatorio si `deposito_importe` no es nulo |
| `comision_porcentaje` *(v1.3)* | NUMERIC(7,4) | Sí* | *Obligatorio si `tipo_contrato = 'locacion'` (ver arriba); fuente de `liquidaciones.comision_porcentaje_aplicada` |
| `lead_id` *(v1.2)* | UUID (FK `leads.id`) | Sí | Mismo criterio que `reservas.lead_id` — trazabilidad opcional de conversión, no dependencia existencial (ver sección 29.8). |
| *(+ columnas estándar)* | | | |

- **Índices:** `(propiedad_id)`, `(tipo_contrato, fecha_inicio, fecha_fin)` para cálculo de vigencia. *(v1.2)* `(lead_id) WHERE lead_id IS NOT NULL`.

### `contrato_partes` (tabla de asociación — Patrón D)

| Campo | Tipo | Nulo | Descripción |
|---|---|---|---|
| `id` | UUID | No | PK |
| `contrato_id` | UUID (FK `contratos.id`) | No | — |
| `contacto_id` | UUID (FK `contactos.id`) | No | — |
| `rol_en_contrato` | UUID (FK `catalogo_valores`, tipo `rol_en_contrato`: Propietario/Vendedor/Inquilino/Comprador/Garante) | No | — |
| `created_at`, `created_by` | — | No/Sí | — |

- **Unicidad:** `UNIQUE (contrato_id, contacto_id, rol_en_contrato)`.
- **Eliminación:** no se elimina tras la firma (es parte del contenido histórico fijado, `00_6_DATA_PHILOSOPHY.md` §5.2).

### `contrato_eventos`

- **Por qué existe:** agregado "Eventos contractuales" de `01_5_DOMAIN_MODEL.md` §5 — toda renovación, modificación o rescisión se registra como evento nuevo, nunca como edición del Contrato (`00_6_DATA_PHILOSOPHY.md` §5.3).
- **Eliminación:** nunca — append-only, es en sí mismo el histórico.
- **Auditoría:** sí (y además es, junto con `auditoria`, insumo directo para calcular el estado de un Contrato — Patrón H).

| Campo | Tipo | Nulo | Descripción |
|---|---|---|---|
| `id` | UUID | No | PK |
| `contrato_id` | UUID (FK) | No | — |
| `tipo_evento` | UUID (FK `catalogo_valores`, tipo `tipo_evento_contractual`: renovación/modificación/rescisión) | No | — |
| `fecha` | DATE | No | — |
| `detalle` | JSONB | Sí | Contenido específico del evento (ej. nuevas condiciones) |
| *(+ columnas estándar)* | | | |

### `alquileres`

- **Por qué existe:** entidad derivada Alquiler — 1:1 con un Contrato de locación.
- **Relaciones:** `contrato_id` → `contratos`, único (`UNIQUE`).
- **Integridad:** solo existe si `contratos.tipo_contrato = 'locacion'` (validado en Aplicación, no expresable como FK cruzando tipo).
- **Estado de cumplimiento:** **no se persiste** como columna editable (Patrón H, invariante 9) — se deriva de `cobranzas` en tiempo de consulta.
- **Eliminación:** nunca.
- **Auditoría:** sí.

| Campo | Tipo | Nulo | Descripción |
|---|---|---|---|
| `id` | UUID | No | PK |
| `contrato_id` | UUID (FK, `UNIQUE`) | No | 1:1 |
| *(+ columnas estándar)* | | | |

### `alquiler_condiciones_economicas`

- **Por qué existe:** VO "Condición económica" versionado (`01_5_DOMAIN_MODEL.md` §9) — cada indexación o renegociación agrega una fila, nunca sobrescribe.
- **Integridad:** solo una fila con `vigente_hasta IS NULL` por `alquiler_id`.
- **Histórico:** es el histórico.
- **Eliminación:** nunca.
- **Auditoría:** sí.

| Campo | Tipo | Nulo | Descripción |
|---|---|---|---|
| `id` | UUID | No | PK |
| `alquiler_id` | UUID (FK) | No | — |
| `monto` | NUMERIC(14,2) | No | VO Monto (parte 1) |
| `moneda` | UUID (FK `catalogo_valores`) | No | VO Monto (parte 2) |
| `indice_actualizacion` | UUID (FK `catalogo_valores`, tipo `indice_actualizacion`) | Sí | ICL, IPC, ninguno |
| `dia_vencimiento` | SMALLINT + CHECK (1-31) | No | — |
| `vigente_desde` | DATE | No | — |
| `vigente_hasta` | DATE | Sí | Nulo = vigente |
| *(+ columnas estándar)* | | | |

- **Índices:** índice único parcial `(alquiler_id) WHERE vigente_hasta IS NULL`.

---

## 7. Diseño detallado — Dominio Financiero

### `carteras`

- **Por qué existe:** entidad maestra Cartera (`01_5_DOMAIN_MODEL.md` v1.3 §1) — el único mecanismo que representa un ámbito financiero (cuenta bancaria, caja u otra fuente) y distingue lo empresarial de lo personal. **No existe un módulo ni un modelo financiero paralelo para "finanzas personales"** — es la misma tabla, clasificada por `ambito`.
- **Propietaria de:** la identidad de un ámbito financiero y su clasificación. **No es propietaria de un saldo** — el saldo nunca se almacena acá (invariante 17 del Domain Model; ver también sección 17-bis de este documento).
- **Relaciones:** `contacto_id` → `contactos`, obligatorio solo si `ambito = 'personal'`; referenciada por `movimientos_financieros` (origen/destino) y `obligaciones_financieras` (cartera prevista de pago).
- **Obligatorios:** `ambito`, `tipo`, `moneda`, `nombre`, `estado`.
- **Nulos:** `contacto_id` (nulo si y solo si `ambito = 'empresarial'`).
- **Integridad:** `CHECK` de coherencia entre `ambito` y `contacto_id` (ver más abajo) — expresable como `CHECK` de fila simple, no requiere trigger.
- **Histórico:** no propio (Patrón A) — Cartera es una identidad estable; su historia económica se reconstruye desde `movimientos_financieros`, no desde una tabla de vigencias de la Cartera en sí.
- **Eliminación:** nunca si tiene Movimientos Financieros asociados (invariante 11 del Domain Model); se desactiva (`estado = 'inactiva'`) si deja de operarse.
- **Saldo nunca negativo** *(v1.4, cierre de `01_6_FINANCIERO_DOMAIN_VALIDATION.md` decisión 3, invariante 28 del Domain Model)*: ningún Movimiento Financiero de tipo egreso o transferencia puede registrarse si, aplicado sobre el saldo calculado de su Cartera de origen, lo dejaría por debajo de cero. No es expresable como `CHECK` de fila (depende de agregar todos los Movimientos previos de esa Cartera) — requiere un trigger, mismo mecanismo ya usado para la suma de porcentajes de Titularidad (ver §24, punto 3). La falta de fondos se representa con una Obligación Financiera pendiente, nunca forzando el saldo.
- **Auditoría:** sí — es la puerta de entrada a todo el dominio financiero.

| Campo | Tipo | Nulo | Descripción |
|---|---|---|---|
| `id` | UUID | No | PK |
| `ambito` | TEXT + CHECK (`empresarial`/`personal`) | No | Estructural, no catálogo (define el mecanismo mismo de separación — ver §3.4) |
| `contacto_id` | UUID (FK `contactos.id`) | Sí* | *Obligatorio si `ambito = 'personal'`; debe ser nulo si `ambito = 'empresarial'` |
| `tipo` | UUID (FK `catalogo_valores`, tipo `tipo_cartera`: cuenta_bancaria/caja/otro) | No | — |
| `moneda` | UUID (FK `catalogo_valores`, tipo `moneda`) | No | Moneda principal de la Cartera — ver riesgo multi-moneda en §27 |
| `nombre` | TEXT | No | Identificador legible (ej. "Cuenta Santander Empresarial", "Caja Oficina") |
| `estado` | TEXT + CHECK (`activa`/`inactiva`) | No | Estructural — refleja el ciclo de vida ya definido en el Domain Model (se desactiva, no se elimina) |
| *(+ columnas estándar §3.2)* | | | |

- **PK:** `id`.
- **FK:** `contacto_id` → `contactos.id`; `tipo` y `moneda` → `catalogo_valores.id`.
- **Constraint de coherencia:** `CHECK ( (ambito = 'personal' AND contacto_id IS NOT NULL) OR (ambito = 'empresarial' AND contacto_id IS NULL) )` — expresable como `CHECK` de fila (no cruza filas), sin necesidad de trigger.
- **Índices:** `(ambito, contacto_id)` — resuelve directamente "todas las Carteras personales de este Contacto" y "todas las Carteras empresariales"; `(estado) WHERE estado = 'activa'`.

### `movimientos_financieros`

*(Ver también sección 17-bis — estrategia dedicada al motor financiero.)*

- **Por qué existe:** entidad derivada Movimiento Financiero — el registro de un ingreso, egreso, transferencia o ajuste **efectivamente realizado**, distinto de una Obligación Financiera (compromiso futuro, ver más abajo) y distinto de Cobranza/Liquidación (que siguen existiendo sin cambios — ver sección 17-bis sobre cómo conviven).
- **Propietaria de:** el hecho financiero en sí: monto, fecha, tipo, y las Carteras involucradas.
- **Relaciones:** `cartera_origen_id`/`cartera_destino_id` → `carteras` (uno, otro o ambos según `tipo`); `categoria`/`centro_gasto`/`moneda` → `catalogo_valores`; `contacto_id` → `contactos` (opcional, ej. un proveedor); `propiedad_id` → `propiedades` (opcional); `contrato_id`/`alquiler_id`/`reserva_id` → la operación inmobiliaria que lo originó (opcionales, como mucho una de las tres normalmente aplica); `cobranza_id` → **obligatorio** cuando este Movimiento es el ingreso real de una Cobranza *(v1.4, ver más abajo)*; `liquidacion_id` → referencia opcional a la Liquidación cuyo egreso de tesorería representa (ver sección 17-bis); `obligacion_id` → `obligaciones_financieras`, se completa cuando este Movimiento es el que salda una Obligación; `gasto_id` *(v1.3)* → `gastos`, se completa cuando este Movimiento es el hecho de caja real de un Gasto (ver sección 17-ter).
- **Cobranza → Movimiento, vínculo obligatorio, no anotación diferida** *(v1.4, cierre de `01_6_FINANCIERO_DOMAIN_VALIDATION.md` decisión/laguna 7, invariante 30 del Domain Model)*: toda Cobranza que representa dinero efectivamente recibido por Bancora se registra, en la misma operación de Aplicación, junto con al menos un Movimiento Financiero de tipo `ingreso` que la referencia vía `cobranza_id`. Esto reemplaza la lectura de v1.3 de `cobranza_id` como "columna opcional... decisión de implementación diferida" (§17-bis punto 5 y §27 punto 10 de esa versión, ambos resueltos ahora) — la razón del cambio es evitar el riesgo real de doble conteo (un cobro que existe como Cobranza sin ningún rastro de caja, o un Movimiento manual posterior no vinculado que duplica el ingreso). Cobranza y Movimiento Financiero **no se fusionan**: la Cobranza sigue siendo el hecho de que un pago fue recibido e imputado a un Alquiler; el Movimiento sigue siendo el hecho de que ese dinero entró a una Cartera concreta. Una Cobranza puede tener más de un Movimiento vinculado (cobro acreditado en tramos), nunca al revés. No se agrega ningún estado nuevo tipo "conciliado" — la sola existencia del Movimiento vinculado ya cumple esa función.
- **Obligatorios:** `tipo`, `importe`, `moneda`, `fecha`, y al menos una de `cartera_origen_id`/`cartera_destino_id` según las reglas de `tipo` (ver constraint).
- **Nulos:** todas las referencias opcionales (`categoria`, `centro_gasto`, `contacto_id`, `propiedad_id`, `contrato_id`, `alquiler_id`, `reserva_id`, `cobranza_id`, `liquidacion_id`, `obligacion_id`, `gasto_id`).
- **Integridad:** la coherencia entre `tipo` y qué Cartera(s) están presentes es un `CHECK` de fila (ver más abajo) — **no requiere trigger**, a diferencia de la validación de porcentajes de Titularidad, porque solo depende de columnas de la misma fila.
- **Histórico:** no se versiona — es, igual que Cobranza, un hecho cerrado desde su creación.
- **Eliminación:** nunca — se corrige con un Movimiento nuevo, referenciado vía `ajusta_movimiento_id` (mismo patrón que `cobranzas.ajusta_cobranza_id`).
- **Auditoría:** sí — máxima exigencia, hay dinero de por medio.

| Campo | Tipo | Nulo | Descripción |
|---|---|---|---|
| `id` | UUID | No | PK |
| `tipo` | TEXT + CHECK (`ingreso`/`egreso`/`transferencia`/`ajuste`) | No | Estructural — conjunto fijo, no catálogo (ver §3.4) |
| `importe` | NUMERIC(14,2) | No | VO Monto (parte 1) |
| `moneda` | UUID (FK `catalogo_valores`) | No | VO Monto (parte 2) |
| `fecha` | DATE | No | — |
| `cartera_origen_id` | UUID (FK `carteras.id`) | Sí* | *Ver constraint por `tipo` |
| `cartera_destino_id` | UUID (FK `carteras.id`) | Sí* | *Ver constraint por `tipo` |
| `categoria` | UUID (FK `catalogo_valores`, tipo `categoria_movimiento_financiero`) | Sí | — |
| `centro_gasto` | UUID (FK `catalogo_valores`, tipo `centro_gasto`) | Sí | — |
| `contacto_id` | UUID (FK `contactos.id`) | Sí | Ej. un proveedor |
| `propiedad_id` | UUID (FK `propiedades.id`) | Sí | — |
| `contrato_id` | UUID (FK `contratos.id`) | Sí | Operación inmobiliaria de origen, cuando corresponde |
| `alquiler_id` | UUID (FK `alquileres.id`) | Sí | Ídem |
| `reserva_id` | UUID (FK `reservas.id`) | Sí | Ídem |
| `cobranza_id` | UUID (FK `cobranzas.id`) | Sí* | Columna nullable (no todo Movimiento se origina en un cobro de alquiler), pero *(v1.4)* obligatoria en la práctica de Aplicación cuando el Movimiento sí es el ingreso real de una Cobranza — ver sección 17-bis |
| `liquidacion_id` | UUID (FK `liquidaciones.id`) | Sí | Ver sección 17-bis |
| `obligacion_id` | UUID (FK `obligaciones_financieras.id`) | Sí | Se completa si este Movimiento salda una Obligación |
| `gasto_id` *(v1.3)* | UUID (FK `gastos.id`) | Sí | Se completa cuando este Movimiento es el hecho de caja real de un Gasto (ver sección 17-ter) — mismo patrón que `cobranza_id`/`liquidacion_id`/`obligacion_id` |
| `estado` | TEXT + CHECK (`registrado`/`corregido`) | No | `'corregido'` cuando otro Movimiento lo ajusta (ver `ajusta_movimiento_id`) — mismo patrón que Cobranza |
| `ajusta_movimiento_id` | UUID (FK `movimientos_financieros.id`, auto-referencia) | Sí | Solo si esta fila es una corrección de otra |
| `responsable_id` | UUID (FK `usuarios.id`) | No | Mismo criterio que `cobranzas.responsable_id` |
| *(+ columnas estándar)* | | | |

- **PK:** `id`.
- **FK:** todas las columnas `*_id` listadas arriba, cada una hacia su tabla correspondiente.
- **Constraint por `tipo` (expresable como `CHECK` de fila, sin trigger):**
  ```
  (tipo = 'ingreso'       AND cartera_destino_id IS NOT NULL AND cartera_origen_id IS NULL)
  OR (tipo = 'egreso'        AND cartera_origen_id  IS NOT NULL AND cartera_destino_id IS NULL)
  OR (tipo = 'transferencia' AND cartera_origen_id  IS NOT NULL AND cartera_destino_id IS NOT NULL
                             AND cartera_origen_id <> cartera_destino_id)
  OR (tipo = 'ajuste'        AND (cartera_origen_id IS NOT NULL OR cartera_destino_id IS NOT NULL))
  ```
  Esta única regla es, a nivel de esquema, la garantía de que **una transferencia nunca se contabiliza como ingreso ni egreso artificial** (invariante 18 del Domain Model) — el propio `CHECK` lo impide.
- **Índices:** `(cartera_origen_id)`, `(cartera_destino_id)`, `(fecha)`, `(categoria)`, `(centro_gasto)`, `(contacto_id)`, `(propiedad_id)`, `(obligacion_id)`.

### `obligaciones_financieras`

- **Por qué existe:** entidad maestra Obligación Financiera — un compromiso de pago **futuro**, explícitamente distinto de un Movimiento Financiero ya realizado (mismo principio que ya distingue a Reserva de Cobranza).
- **Propietaria de:** el compromiso en sí — a quién se le debe, cuánto, para cuándo, en qué estado.
- **Relaciones:** `contacto_id` → `contactos` (opcional — el acreedor/proveedor); `propiedad_id` → `propiedades` (opcional); `cartera_prevista_id` → `carteras` (opcional — desde qué Cartera se prevé pagarla); `categoria`/`centro_gasto`/`moneda` → `catalogo_valores`; `movimiento_id` → `movimientos_financieros`, se completa **únicamente** cuando se paga.
- **Obligatorios:** `tipo_obligacion`, `importe_estimado`, `moneda`, `fecha_vencimiento`, `estado`.
- **Nulos:** `contacto_id`, `propiedad_id`, `cartera_prevista_id`, `categoria`, `centro_gasto`, `movimiento_id`.
- **Integridad:** si `estado = 'pagada'` entonces `movimiento_id` no puede ser nulo — `CHECK` de fila, sin trigger.
- **Estado "vencida":** **no se almacena** — se calcula (Patrón H, igual que el estado de Contrato) a partir de `fecha_vencimiento < hoy AND estado = 'pendiente'`. La columna `estado` solo almacena las transiciones que requieren una acción explícita (`pendiente`/`pagada`/`cancelada`); "vencida" es una condición de lectura, no una transición que alguien tenga que ejecutar.
- **Histórico:** no versiona valores — es una máquina de estados simple (igual que Reserva), con el detalle de cuándo cambió cubierto por `auditoria`.
- **Eliminación:** nunca (hay un compromiso financiero de por medio, con o sin pagar).
- **Auditoría:** sí.

| Campo | Tipo | Nulo | Descripción |
|---|---|---|---|
| `id` | UUID | No | PK |
| `tipo_obligacion` | UUID (FK `catalogo_valores`, tipo `tipo_obligacion`: servicio/impuesto/seguro/proveedor/alquiler/tarjeta/otro) | No | — |
| `contacto_id` | UUID (FK `contactos.id`) | Sí | Acreedor/proveedor |
| `propiedad_id` | UUID (FK `propiedades.id`) | Sí | — |
| `cartera_prevista_id` | UUID (FK `carteras.id`) | Sí | Desde qué Cartera se prevé pagarla |
| `categoria` | UUID (FK `catalogo_valores`, tipo `categoria_movimiento_financiero`) | Sí | Mismo catálogo que usa Movimiento Financiero, para que una Obligación y el Movimiento que la paga puedan compararse por categoría |
| `centro_gasto` | UUID (FK `catalogo_valores`, tipo `centro_gasto`) | Sí | — |
| `importe_estimado` | NUMERIC(14,2) | No | VO Monto (parte 1) — "estimado" porque el importe real puede diferir levemente al pagarse (ej. recargo, descuento) |
| `moneda` | UUID (FK `catalogo_valores`) | No | VO Monto (parte 2) |
| `fecha_vencimiento` | DATE | No | — |
| `estado` | TEXT + CHECK (`pendiente`/`pagada`/`cancelada`) | No | "Vencida" es calculada, no almacenada (ver arriba) |
| `movimiento_id` | UUID (FK `movimientos_financieros.id`) | Sí* | *Obligatorio si `estado = 'pagada'` |
| *(+ columnas estándar)* | | | |

- **PK:** `id`.
- **FK:** `contacto_id`, `propiedad_id`, `cartera_prevista_id`, `categoria`, `centro_gasto`, `moneda`, `movimiento_id`.
- **Constraint:** `CHECK (estado <> 'pagada' OR movimiento_id IS NOT NULL)` — fila simple, sin trigger.
- **Índices:** `(estado, fecha_vencimiento) WHERE estado = 'pendiente'` (parcial — resuelve directamente "próximos vencimientos"), `(contacto_id)`, `(propiedad_id)`.

### `cobranzas`

- **Por qué existe:** entidad Cobranza — el registro de un cobro efectivo.
- **Relaciones:** `alquiler_id` → `alquileres` (nulo) **XOR** `contrato_id` → `contratos` (nulo) — exactamente uno de los dos, nunca ambos ni ninguno (invariante 4 del Domain Model).
- **Integridad:** `CHECK ((alquiler_id IS NOT NULL) <> (contrato_id IS NOT NULL))` (XOR expresable como `CHECK` real de Postgres).
- **Correcciones:** no se edita `importe` tras creada (`00_6_DATA_PHILOSOPHY.md` §8.1) — se corrige con una fila nueva que referencia a la original vía `ajusta_cobranza_id` (auto-FK nullable), nunca con `UPDATE` del importe original.
- **Eliminación:** nunca.
- **Auditoría:** sí — máxima exigencia de trazabilidad (`00_6_DATA_PHILOSOPHY.md` §8.5).

| Campo | Tipo | Nulo | Descripción |
|---|---|---|---|
| `id` | UUID | No | PK |
| `alquiler_id` | UUID (FK) | Sí* | XOR con `contrato_id` |
| `contrato_id` | UUID (FK) | Sí* | XOR con `alquiler_id` |
| `importe` | NUMERIC(14,2) | No | VO Monto (parte 1) |
| `moneda` | UUID (FK `catalogo_valores`) | No | VO Monto (parte 2) |
| `fecha_cobro` | DATE | No | — |
| `concepto` | UUID (FK `catalogo_valores`, tipo `concepto_cobranza`: canon/expensas/otro) | No | — |
| `metodo_pago` | UUID (FK `catalogo_valores`, tipo `metodo_pago`) | No | — |
| `responsable_id` | UUID (FK `usuarios.id`) | No | Invariante "toda operación financiera con responsable identificado" (`00_6_DATA_PHILOSOPHY.md` §8.3) |
| `comprobante_documento_id` | UUID (FK `documentos.id`) | Sí | — |
| `periodo_devengado` *(v1.4)* | DATE (día 1 del mes que corresponde) | No | A qué mes corresponde económicamente el cobro — **distinto** de `fecha_cobro` (cuándo entró el dinero). Ej.: `fecha_cobro = 2026-10-05`, `periodo_devengado = 2026-09-01` para un canon de septiembre pagado en octubre. Es la columna que permite comparar lo cobrado contra lo devengado de un período sin ambigüedad (`01_6_FINANCIERO_DOMAIN_VALIDATION.md` sección H) |
| `ajusta_cobranza_id` | UUID (FK `cobranzas.id`, auto-referencia) | Sí | Solo si esta fila es una corrección de otra |
| *(+ columnas estándar)* | | | |

- **Índices:** `(alquiler_id)`, `(contrato_id)`, `(fecha_cobro)`, `(alquiler_id, periodo_devengado)` *(v1.4)* — resuelve directamente "¿qué se cobró para el período X de este Alquiler?".

### `reserva_movimientos_financieros`

- **Por qué existe:** traduce directamente la regla explícita de `01_5_DOMAIN_MODEL.md` (invariante 16): el dinero de una Reserva pertenece al dominio Financiero, aunque la Reserva como entidad de negocio no. **No es una Cobranza ni una variante de ella** — es su propia tabla, en su propio dominio, referenciando a `reservas` (Operación Inmobiliaria) del mismo modo legítimo en que `cobranzas` ya referencia `alquileres`/`contratos` (Financiero consultando Operación Inmobiliaria es una dependencia permitida y no circular — `01_SYSTEM_ARCHITECTURE.md` §7.2-7.3).
- **Relaciones:** `reserva_id` → `reservas` (obligatorio, no XOR con nada — esta tabla no reemplaza a `cobranzas`).
- **Obligatorios:** `reserva_id`, `tipo_movimiento`, `importe`, `moneda`, `fecha`.
- **Eliminación:** nunca (movimiento financiero, invariante "no se destruye, se corrige").
- **Auditoría:** sí.

| Campo | Tipo | Nulo | Descripción |
|---|---|---|---|
| `id` | UUID | No | PK |
| `reserva_id` | UUID (FK) | No | — |
| `tipo_movimiento` | TEXT + CHECK (`entrega`/`devolucion`/`aplicacion`) | No | Estructural — el ciclo de vida financiero de una reserva es un conjunto fijo y acotado |
| `importe` | NUMERIC(14,2) | No | VO Monto |
| `moneda` | UUID (FK `catalogo_valores`) | No | VO Monto |
| `fecha` | DATE | No | — |
| `metodo_pago` | UUID (FK `catalogo_valores`) | Sí | — |
| `comprobante_documento_id` | UUID (FK `documentos.id`) | Sí | — |
| *(+ columnas estándar)* | | | |

- **Índices:** `(reserva_id)`.

### `gastos` *(v1.3 — nueva, ver sección 17-ter)*

- **Por qué existe:** entidad derivada Gasto (`01_5_DOMAIN_MODEL.md` v1.5) — un costo real sobre una Propiedad cuyo responsable económico y cuyo pagador real pueden ser personas distintas. Ni `movimientos_financieros` (solo existe cuando el dinero ya se movió) ni `obligaciones_financieras` (representa a quién se le debe, no de quién es la responsabilidad de un costo) alcanzan por sí solos para representar esto — ver sección 17-ter para el desarrollo completo con los cuatro casos que motivaron esta tabla.
- **Propietaria de:** el hecho de que existió un costo, cuánto fue, de quién es la responsabilidad económica y quién lo pagó.
- **Relaciones:** `propiedad_id` → `propiedades` (obligatoria); `contrato_id` → `contratos` (opcional — nula si la Propiedad no tiene contrato vigente, ej. vacante); `categoria` → `catalogo_valores`, mismo tipo `categoria_movimiento_financiero` ya usado por Movimiento Financiero y Obligación Financiera (sin catálogo nuevo); `obligacion_id` → `obligaciones_financieras` (opcional, se completa si queda un compromiso pendiente, en cualquier dirección); `comprobante_documento_id` → `documentos` (opcional, agregable después de creado el Gasto, igual que `cobranzas.comprobante_documento_id`). **El vínculo con el hecho de caja real vive del lado de `movimientos_financieros.gasto_id`** *(v1.5)* — no acá; ver corrección más abajo.
- **Obligatorios:** `propiedad_id`, `fecha`, `importe`, `moneda`, `porcentaje_responsable_propietario` *(v1.4, ver más abajo)*, `pagador`.
- **Nulos:** `contrato_id`, `categoria`, `obligacion_id`, `comprobante_documento_id`.
- **Corrección *(v1.5)*: sin columna `movimiento_id` propia.** La v1.3 original agregaba tanto `gastos.movimiento_id` (Gasto→Movimiento) como `movimientos_financieros.gasto_id` (Movimiento→Gasto) — dos columnas para el mismo vínculo, en violación directa de `00_6_DATA_PHILOSOPHY.md` §20.1 ("cada dato tiene una única fuente de verdad"), detectado recién al implementar el vertical slice de Gasto. Se resuelve con el mismo criterio ya usado para Cobranza (que nunca tuvo este problema): la FK vive únicamente en `movimientos_financieros.gasto_id`; `Gasto` la consulta como relación inversa (`movimientos_financieros WHERE gasto_id = :id`), nunca como columna propia. No cambia ningún caso de negocio de la sección 17-ter — sigue habiendo, como mucho, un Movimiento por Gasto para el hecho de caja inmediato.
- **Integridad:** `porcentaje_responsable_propietario` y `pagador` son estructurales (`CHECK`), no catálogo — son parte del mecanismo mismo de cálculo de Liquidación (mismo criterio que `movimientos_financieros.tipo`), no una clasificación reclasificable por negocio.
- **Responsabilidad económica como reparto porcentual** *(v1.4, cierre de `01_6_FINANCIERO_DOMAIN_VALIDATION.md` decisión 2)*: el campo `responsable` (TEXT, `propietario`/`inquilino`) de v1.3 se reemplaza por `porcentaje_responsable_propietario` (NUMERIC, 0-100) — el objeto de valor "Reparto de responsabilidad económica" de `01_5_DOMAIN_MODEL.md` v1.6 §9. Los dos valores que existían (`propietario`→100, `inquilino`→0) son los extremos de este campo, no se pierde ninguna semántica. **Para este primer slice, un `CHECK` adicional restringe el valor a `{0, 100}`** — el negocio confirmó que puede existir responsabilidad compartida (reparto intermedio), pero no hay todavía una operación real que lo requiera, y `01_5_DOMAIN_MODEL.md` §12 principio 8 pide no implementar complejidad especulativa. Ampliar a valores intermedios más adelante es **remover ese segundo `CHECK`**, no una migración de datos ni un cambio de tipo de columna — ninguna fila existente se reinterpreta.
- **Correcciones:** no se edita `importe`/`responsable`/`pagador` tras creado — se corrige con una fila nueva que referencia a la original vía `ajusta_gasto_id` (auto-FK nullable), mismo patrón exacto que `cobranzas.ajusta_cobranza_id` y `movimientos_financieros.ajusta_movimiento_id`.
- **Eliminación:** nunca — hecho financiero, mismo criterio que Cobranza/Movimiento Financiero.
- **Auditoría:** sí — máxima exigencia, hay dinero e imputación de responsabilidad de por medio.

| Campo | Tipo | Nulo | Descripción |
|---|---|---|---|
| `id` | UUID | No | PK |
| `propiedad_id` | UUID (FK `propiedades.id`) | No | — |
| `contrato_id` | UUID (FK `contratos.id`) | Sí | Nulo si la Propiedad no tiene contrato vigente |
| `fecha` | DATE | No | Fecha del gasto, no necesariamente la del pago |
| `categoria` | UUID (FK `catalogo_valores`, tipo `categoria_movimiento_financiero`) | Sí | Mismo catálogo que Movimiento Financiero/Obligación Financiera |
| `importe` | NUMERIC(14,2) | No | VO Monto (parte 1) |
| `moneda` | UUID (FK `catalogo_valores`, tipo `moneda`) | No | VO Monto (parte 2) |
| `porcentaje_responsable_propietario` *(v1.4)* | NUMERIC(5,2) + CHECK (0-100), + CHECK adicional `IN (0, 100)` en este slice | No | Determina en qué proporción impacta la Liquidación del Propietario (invariante 27 del Domain Model, generalizada en v1.6); el porcentaje del Inquilino es siempre el complemento a 100 |
| `pagador` | TEXT + CHECK (`bancora`/`inquilino`/`propietario`) | No | Independiente de `porcentaje_responsable_propietario` — determina si hay Movimiento inmediato y/o reintegro pendiente |
| `obligacion_id` | UUID (FK `obligaciones_financieras.id`) | Sí | Se completa si queda un compromiso pendiente (en cualquier dirección) |
| `comprobante_documento_id` | UUID (FK `documentos.id`) | Sí | Agregable después de creado el Gasto |
| `estado` | TEXT + CHECK (`registrado`/`corregido`) | No | Mismo patrón que `cobranzas.estado`/`movimientos_financieros.estado` |
| `ajusta_gasto_id` | UUID (FK `gastos.id`, auto-referencia) | Sí | Solo si esta fila es una corrección de otra |
| `responsable_id` | UUID (FK `usuarios.id`) | No | Mismo criterio que `cobranzas.responsable_id` |
| *(+ columnas estándar)* | | | |

- **Índices:** `(propiedad_id, fecha)`, `(contrato_id)`, `(porcentaje_responsable_propietario) WHERE porcentaje_responsable_propietario > 0` *(v1.4, reemplaza el índice parcial sobre `responsable`)* — resuelve directamente el insumo de `total_gastos` de Liquidación, ahora también para reparto intermedio si se habilita más adelante.

### `liquidaciones`

*(Ver también sección 15 — estrategia dedicada al snapshot inmutable.)*

- **Por qué existe:** entidad Liquidación — el cierre periódico de rendición de cuentas a un Propietario.
- **Relaciones:** `contacto_id` → `contactos` (rol Propietario); `propiedad_id` → `propiedades`. Detalle de cálculo en `liquidacion_detalle`, `liquidacion_detalle_gastos` y `liquidacion_detalle_titularidad` *(v1.4)*. `movimiento_id` *(v1.4)* → `movimientos_financieros`, se completa únicamente cuando se transfiere efectivamente al Propietario.
- **Obligatorios:** `contacto_id`, `propiedad_id`, `periodo_desde`, `periodo_hasta`, `estado`.
- **Integridad:** invariante 6 — el período de una Liquidación no se solapa con otra ya emitida para el mismo `(contacto_id, propiedad_id)` — requiere `EXCLUDE` con rango de fechas (ver §24), no un `UNIQUE` simple.
- **Base de cálculo de `total_bruto` y de la comisión** *(v1.4, cierre de `01_6_FINANCIERO_DOMAIN_VALIDATION.md` decisión 1)*: `total_bruto` es siempre la suma de `cobranzas.importe` cuyo `periodo_devengado` cae dentro de `[periodo_desde, periodo_hasta]` — es decir, **lo efectivamente cobrado**, nunca lo meramente devengado según `alquiler_condiciones_economicas`. La comisión (`comision_porcentaje_aplicada × total_bruto`) hereda la misma base: si el Alquiler no se cobró completo ese período, la comisión de ese período se calcula solo sobre lo que sí se cobró (invariante 29 del Domain Model v1.6).
- **Inmutabilidad:** una vez `estado = 'cerrada'`, ningún campo económico (`comision_porcentaje_aplicada`, `total_bruto`, `total_gastos`, `total_neto`) puede volver a cambiar — se refuerza con un trigger `BEFORE UPDATE` (ver §15, §24). El mismo trigger bloquea cualquier `UPDATE` sobre una fila ya `pagada`.
- **Estado `pagada`** *(v1.4)*: tercer estado, alcanzable únicamente desde `cerrada`, y únicamente junto con `movimiento_id` (ver `CHECK` más abajo) — representa que existe un Movimiento Financiero real (egreso o transferencia desde la Cartera empresarial) que efectivamente pagó la Liquidación al Propietario. Es terminal, igual que `cerrada` lo era hasta v1.3; no existe transición de vuelta a `cerrada` ni a `borrador`.
- **Eliminación:** nunca.
- **Auditoría:** sí.

| Campo | Tipo | Nulo | Descripción |
|---|---|---|---|
| `id` | UUID | No | PK |
| `contacto_id` | UUID (FK) | No | Propietario |
| `propiedad_id` | UUID (FK) | No | — |
| `periodo_desde`, `periodo_hasta` | DATE | No | — |
| `estado` | TEXT + CHECK (`borrador`/`cerrada`/`pagada` *(v1.4)*) | No | Estructural — tres estados fijos, sin necesidad de catálogo gobernable |
| `comision_porcentaje_aplicada` | NUMERIC(7,4) | Sí | Se completa al cerrar — snapshot; aplicada sobre `total_bruto` (ver arriba) |
| `total_bruto`, `total_gastos`, `total_neto` | NUMERIC(14,2) | Sí | Se completan al cerrar — snapshot |
| `cerrada_at` | TIMESTAMPTZ | Sí | Momento del cierre |
| `movimiento_id` *(v1.4)* | UUID (FK `movimientos_financieros.id`) | Sí* | *Obligatorio si `estado = 'pagada'`; mismo patrón que `obligaciones_financieras.movimiento_id` |
| `pagada_at` *(v1.4)* | TIMESTAMPTZ | Sí | Momento del pago efectivo |
| *(+ columnas estándar)* | | | |

- **Constraint** *(v1.4)*: `CHECK (estado <> 'pagada' OR movimiento_id IS NOT NULL)` — fila simple, sin trigger, mismo criterio que `obligaciones_financieras`. Que no pueda pagarse dos veces la misma Liquidación se refuerza en la capa de Aplicación (una fila ya `pagada` es de solo lectura por el mismo trigger que protege `cerrada`) — no requiere una columna ni un `CHECK` adicional.
- **Índices:** `(contacto_id, propiedad_id, periodo_desde, periodo_hasta)`.

### `liquidacion_detalle`

- **Por qué existe:** es la implementación concreta del snapshot inmutable exigido por `01_5_DOMAIN_MODEL.md` invariante 15 — ver sección 15 para el desarrollo completo.
- **Eliminación:** nunca, ni siquiera soft — append-only real.
- **Auditoría:** solo de creación (no puede haber "modificación" de una fila de este tipo).

| Campo | Tipo | Nulo | Descripción |
|---|---|---|---|
| `id` | UUID | No | PK |
| `liquidacion_id` | UUID (FK) | No | — |
| `cobranza_id` | UUID (FK `cobranzas.id`) | No | Referencia para trazabilidad (no se borra aunque la Cobranza se corrija después) |
| `importe_snapshot` | NUMERIC(14,2) | No | Copia inmutable del importe al momento del cierre |
| `fecha_cobranza_snapshot` | DATE | No | Copia inmutable |
| `concepto_snapshot` | TEXT | No | Copia inmutable (texto, no FK — para no depender de que el catálogo no cambie después) |
| `created_at`, `created_by` | — | No | Sin `updated_*` — nunca se actualiza |

### `liquidacion_detalle_gastos` *(v1.3 — nueva, ver sección 17-ter)*

- **Por qué existe:** mismo principio de snapshot inmutable que `liquidacion_detalle` (invariante 15 del Domain Model), aplicado ahora también a Gasto — resuelve el hallazgo de que `liquidaciones.total_gastos` no tenía ninguna fuente que lo poblara. Tabla hermana, no una modificación de `liquidacion_detalle`: `liquidacion_detalle.cobranza_id` sigue siendo `NOT NULL` y esa tabla no cambia.
- **Eliminación:** nunca, ni siquiera soft — append-only real, igual que `liquidacion_detalle`.
- **Auditoría:** solo de creación.

| Campo | Tipo | Nulo | Descripción |
|---|---|---|---|
| `id` | UUID | No | PK |
| `liquidacion_id` | UUID (FK) | No | — |
| `gasto_id` | UUID (FK `gastos.id`) | No | Referencia para trazabilidad (no se borra aunque el Gasto se corrija después) |
| `importe_snapshot` | NUMERIC(14,2) | No | Copia inmutable del importe **total** del Gasto (no ya prorrateado) |
| `fecha_gasto_snapshot` | DATE | No | Copia inmutable |
| `concepto_snapshot` | TEXT | No | Copia inmutable (texto, no FK — mismo criterio que `liquidacion_detalle.concepto_snapshot`) |
| `porcentaje_responsable_propietario_snapshot` *(v1.4, reemplaza `responsable_snapshot`)* | NUMERIC(5,2) | No | Copia inmutable de `gastos.porcentaje_responsable_propietario` al momento del cierre — en este slice siempre `100` (solo Gastos con responsabilidad íntegra del Propietario entran a este detalle), preparado para valores intermedios cuando se habilite el reparto compartido |
| `importe_imputado_snapshot` *(v1.4)* | NUMERIC(14,2) | No | `importe_snapshot × porcentaje_responsable_propietario_snapshot / 100` — el importe que efectivamente descontó a esta Liquidación, ya calculado y congelado, sin depender de recalcular el porcentaje después |
| `pagador_snapshot` | TEXT | No | Copia inmutable de `gastos.pagador`, para que la Liquidación cerrada pueda explicar por sí sola por qué un gasto no generó reintegro (ver sección 17-ter) |
| `created_at`, `created_by` | — | No | Sin `updated_*` — nunca se actualiza |

### `liquidacion_detalle_titularidad` *(v1.4 — nueva, cierre de `01_6_FINANCIERO_DOMAIN_VALIDATION.md`)*

- **Por qué existe:** mismo principio de snapshot inmutable que `liquidacion_detalle`/`liquidacion_detalle_gastos` (invariante 15 del Domain Model), aplicado ahora al porcentaje de titularidad usado para calcular esta Liquidación — resuelve el hallazgo de que, con co-titularidad, nada dejaba constancia de qué porcentaje se usó al prorratear. Una modificación futura de `titularidades` (corrección de un dato mal cargado, por ejemplo) nunca debe poder alterar retrospectivamente una Liquidación ya cerrada — exactamente el mismo criterio que ya protege a comisión, cobranzas y gastos.
- **Relaciones:** `liquidacion_id` → `liquidaciones` (obligatoria); `titularidad_id` → `titularidades` (obligatoria, referencia para trazabilidad, no como fuente viva de la que dependa el importe ya calculado).
- **Eliminación:** nunca, ni siquiera soft — append-only real, igual que sus dos tablas hermanas.
- **Auditoría:** solo de creación.

| Campo | Tipo | Nulo | Descripción |
|---|---|---|---|
| `id` | UUID | No | PK |
| `liquidacion_id` | UUID (FK) | No | — |
| `titularidad_id` | UUID (FK `titularidades.id`) | No | Referencia para trazabilidad (no se borra aunque la Titularidad cambie después) |
| `contacto_id_snapshot` | UUID (FK `contactos.id`) | No | Copia del Propietario titular al momento del cierre — mismo Propietario que `liquidaciones.contacto_id`, redundante deliberadamente por legibilidad del detalle sin joins |
| `porcentaje_snapshot` | NUMERIC(5,2) | No | Copia inmutable del porcentaje de titularidad usado para prorratear esta Liquidación |
| `vigente_desde_snapshot`, `vigente_hasta_snapshot` | DATE | No / Sí | Copia del rango de vigencia de la Titularidad tal como estaba al cerrar — permite reconstruir, sin ambigüedad, por qué se aplicó ese porcentaje y no otro |
| `created_at`, `created_by` | — | No | Sin `updated_*` — nunca se actualiza |

- **Índices:** `(liquidacion_id)`.
- **Nota sobre co-titularidad y cambios de titularidad a mitad de período:** esta tabla registra, por cada Liquidación, el porcentaje de **un** Propietario — el mismo al que pertenece esa fila de `liquidaciones` (invariante: una Liquidación es siempre de un único Propietario, `01_5_DOMAIN_MODEL.md` v1.6 §3). Cuando hay co-titularidad simultánea, cada Propietario tiene su propia Liquidación "hermana" del mismo período, y cada una tiene su propia fila acá. Cuando la titularidad **cambia** a mitad de un período en curso, no se generan "tramos" dentro de una misma Liquidación — se generan Liquidaciones más cortas, cada una con la composición de titularidad constante durante todo su rango (invariante 32 del Domain Model); esto ya es representable con el diseño existente de `liquidaciones.periodo_desde/periodo_hasta` sin ninguna tabla ni columna adicional.

---

## 8. Diseño detallado — Dominio Productividad

### `eventos_agenda`

- **Relaciones:** `contacto_id`, `propiedad_id`, `contrato_id` — los tres **nullables directos** en la misma tabla (no Patrón D): a diferencia de Documento, un Evento de Agenda referencia "las entidades relevantes según el tipo de evento" (`01_5_DOMAIN_MODEL.md` §3), típicamente una cantidad acotada y no una relación muchos-a-muchos abierta.
- **Eliminación:** no se elimina, transiciona de estado.
- **Auditoría:** sí.

| Campo | Tipo | Nulo | Descripción |
|---|---|---|---|
| `id` | UUID | No | PK |
| `tipo_evento` | UUID (FK `catalogo_valores`, tipo `tipo_evento_agenda`) | No | Visita/firma/llamado/vencimiento/reunión |
| `contacto_id`, `propiedad_id`, `contrato_id` | UUID (FK) | Sí | Al menos una debería estar presente (validado en Aplicación) |
| `fecha_hora` | TIMESTAMPTZ | No | — |
| `estado` | TEXT + CHECK (`planificado`/`realizado`/`no_realizado`/`reprogramado`) | No | Estructural, conjunto fijo y pequeño |
| `responsable_id` | UUID (FK `usuarios.id`) | No | — |
| `notas` | TEXT | Sí | — |
| *(+ columnas estándar)* | | | |

- **Índices:** `(responsable_id, fecha_hora)`, `(contacto_id)`, `(propiedad_id)`.

### `documentos`

- **Por qué existe:** entidad Documento — metadata de negocio, **separada** del contenido binario (ver sección 18).
- **Relaciones:** entidades asociadas vía `documento_contactos`/`documento_propiedades`/`documento_contratos` (Patrón D); versiones vía `documento_version`.
- **Integridad:** un Documento no existe sin al menos una asociación (invariante 7) — no expresable como `CHECK` de tabla, se valida en Aplicación al crear (transacción que inserta `documentos` + al menos una fila de asociación).
- **Eliminación:** soft.
- **Auditoría:** sí.

| Campo | Tipo | Nulo | Descripción |
|---|---|---|---|
| `id` | UUID | No | PK |
| `tipo_documento` | UUID (FK `catalogo_valores`, tipo `tipo_documento_archivo`) | No | Contrato firmado, boleto, recibo, comprobante, etc. |
| `titulo` | TEXT | No | — |
| `descripcion` | TEXT | Sí | — |
| `deleted_at` | TIMESTAMPTZ | Sí | Soft delete |
| *(+ columnas estándar)* | | | |

### `documento_version`

- **Por qué existe:** entidad Versión de Documento — cada carga nueva agrega, nunca sobrescribe.
- **Eliminación:** nunca — append-only.

| Campo | Tipo | Nulo | Descripción |
|---|---|---|---|
| `id` | UUID | No | PK |
| `documento_id` | UUID (FK) | No | — |
| `numero_version` | INTEGER | No | Secuencial por documento |
| `archivo_id` | UUID (FK `archivos.id`) | No | — |
| `created_at`, `created_by` | — | No | Sin `updated_*` |

- **Unicidad:** `UNIQUE (documento_id, numero_version)`.

### `archivos`

- **Por qué existe:** separa explícitamente el binario (`00_6_DATA_PHILOSOPHY.md` §10) de su significado de negocio — ver sección 18.
- **Eliminación:** no se elimina mientras esté referenciado por una `documento_version`.

| Campo | Tipo | Nulo | Descripción |
|---|---|---|---|
| `id` | UUID | No | PK |
| `storage_key` | TEXT | No | Ruta/clave en S3/MinIO — el contenido en sí **no** vive en Postgres |
| `nombre_original` | TEXT | No | — |
| `mime_type` | TEXT | No | — |
| `tamano_bytes` | BIGINT | No | — |
| `checksum` | TEXT | No | Integridad verificable (`00_6_DATA_PHILOSOPHY.md` §10.3) |
| `created_at`, `created_by` | — | No | — |

### `documento_contactos` / `documento_propiedades` / `documento_contratos` (Patrón D)

Misma estructura en las tres — `documento_id` (FK), `entidad_id` (FK a `contactos`/`propiedades`/`contratos` según corresponda), `created_at`, `created_by`. `UNIQUE (documento_id, entidad_id)` en cada una. Se elimina una fila si se desasocia el Documento de esa entidad puntual (no implica eliminar el Documento ni el Archivo).

---

## 9. Diseño detallado — Dominio Plataforma

### `usuarios`

- **Relaciones:** ninguna hacia `contactos` en v1 — deliberado (invariante 13 del Domain Model, `00_PROJECT_VISION.md` §5.2). Si en el futuro se habilita un portal externo, se agregará un `contacto_id` nullable — no se anticipa hoy (ver riesgos, §27).
- **Rol de acceso:** el detalle de RBAC queda diferido (`01_5_DOMAIN_MODEL.md` §1) — se modela acá como referencia a catálogo, suficiente para la v1 (Administrador/Agente/Administración-Contable, `00_PROJECT_VISION.md` §5.1), sin diseñar todavía una matriz de permisos granular.
- **Eliminación:** soft (desactivación) — nunca hard, conserva su historia de acciones auditadas.

| Campo | Tipo | Nulo | Descripción |
|---|---|---|---|
| `id` | UUID | No | PK |
| `nombre_completo` | TEXT | No | — |
| `email` | TEXT | No | `UNIQUE` |
| `rol_acceso` | UUID (FK `catalogo_valores`, tipo `rol_acceso`) | No | Administrador/Agente/Administración-Contable — ver riesgo §27 |
| `deleted_at` | TIMESTAMPTZ | Sí | Desactivación |
| *(+ columnas estándar)* | | | |

### `catalogo_tipos` / `catalogo_valores`

Ver desarrollo completo en sección 20.

### `parametros` / `parametro_valores`

Ver desarrollo completo en sección 20.

### `auditoria`

Ver desarrollo completo en sección 19.

---

## 10. Tablas de asociación (Patrón D en detalle)

| Tabla | Entidad A | Entidad B | Campos propios | Cardinalidad |
|---|---|---|---|---|
| `contrato_partes` | Contrato | Contacto | `rol_en_contrato` | N:M (un Contrato tiene 2-3 partes; un Contacto participa en muchos Contratos) |
| `documento_contactos` | Documento | Contacto | — | N:M |
| `documento_propiedades` | Documento | Propiedad | — | N:M |
| `documento_contratos` | Documento | Contrato | — | N:M |

**Por qué no una asociación polimórfica genérica** (`entidad_tipo TEXT` + `entidad_id UUID` sin FK real): Postgres no puede validar una FK condicional a "la tabla que indique `entidad_tipo`". Una tabla por par de entidades es más código de mapeo (Prisma, fase siguiente) pero preserva integridad referencial real de base de datos — coherente con `00_6_DATA_PHILOSOPHY.md` §19.1 ("ninguna entidad puede hacer referencia a otra que no exista o que no sea del tipo esperado"). La única tabla de este documento que **sí** usa el patrón `entidad_tipo`/`entidad_id` sin FK es `auditoria`, por una razón distinta y explícita (sección 19).

---

## 11. Estrategia para históricos

Dos mecanismos distintos, sin mezclarlos (coherente con `01_5_DOMAIN_MODEL.md` Patrón B vs. Patrón F ya definidos en sección 2):

1. **Historización por vigencia (Patrón B):** para atributos que cambian y cuyo valor anterior importa (Asignación de Rol, Titularidad, condiciones económicas de Alquiler, estado comercial de Propiedad, valores de Parámetro). Mecanismo: `vigente_desde`/`vigente_hasta`, nunca `UPDATE` del valor histórico, índice único parcial `WHERE vigente_hasta IS NULL` para encontrar el valor actual en O(1).
2. **Append-only (eventos):** para hechos que ocurren una vez y no se "reemplazan" entre sí (`contrato_eventos`, `documento_version`, `auditoria`, `liquidacion_detalle`). Mecanismo: solo `INSERT`, nunca `UPDATE`/`DELETE` sobre filas ya creadas.

Ninguna tabla de negocio usa un tercer mecanismo ("guardar el JSON completo del estado anterior en la misma fila al hacer `UPDATE`") — eso es exactamente lo que hace `auditoria` de forma centralizada (Patrón G), no algo que cada tabla deba reimplementar (`01_SYSTEM_ARCHITECTURE.md` §14.1).

---

## 12. Estrategia para estados y transiciones

Se distinguen explícitamente tres categorías, para no tratarlas todas igual:

1. **Estado calculado, nunca almacenado como campo editable (Patrón H):** Contrato (vigente/por vencer/finalizado/rescindido — invariante 8) y cumplimiento de Alquiler (al día/atrasado — invariante 9). No hay columna `estado` en `contratos` ni `alquileres`; se deriva de fechas + `contrato_eventos`/`cobranzas` en la capa de Aplicación (o una vista/vista materializada — decisión de performance diferida a §27). Esto impide, por diseño de esquema, que alguien "declare" manualmente que un contrato está vigente sin que sea cierto.
2. **Estado declarado por un evento de negocio, con historia (Patrón B):** estado comercial de Propiedad (`propiedad_estado_historial`). Un agente lo cambia explícitamente; el sistema conserva cada cambio.
3. **Estado como máquina de transiciones simple, sin versionar valores (columna `estado` con `CHECK` o catálogo):** Reserva (activa/aplicada/devuelta/vencida/desistida), Liquidación (borrador/cerrada), Evento de Agenda (planificado/realizado/no_realizado/reprogramado). Acá sí hay una columna `estado` que se actualiza con `UPDATE`, porque lo que importa no es "qué valor tuvo antes" sino "en qué transición está ahora" — el detalle de cuándo cambió ya lo cubre `auditoria` (Patrón G), no hace falta una tabla de historial de estado dedicada para estas tres.

---

## 13. Estrategia para fechas y timestamps

- **`TIMESTAMPTZ`** para todo instante de negocio o técnico: `created_at`, `fecha_hora` de un Evento de Agenda, `ocurrido_en` de auditoría, `cerrada_at` de Liquidación. Siempre con zona horaria — el servidor normaliza a UTC en almacenamiento; la conversión a horario de Argentina (`00_PROJECT_VISION.md` §12 — formato DD/MM/AAAA) es responsabilidad de la capa de presentación, nunca del almacenamiento.
- **`DATE`** para conceptos de calendario puro, donde la hora no tiene significado de negocio: `fecha_firma`/`fecha_inicio`/`fecha_fin` de Contrato, `vigente_desde`/`vigente_hasta` de todas las tablas con Patrón B, `fecha_cobro`, `periodo_desde`/`periodo_hasta` de Liquidación, `vencimiento` de Reserva.
- **Nunca se combinan** ambos tipos para el mismo concepto en dos tablas distintas (por ejemplo, todas las vigencias son `DATE`, ninguna es `TIMESTAMPTZ`), para que comparar rangos entre tablas (ej. `EXCLUDE` de Liquidación, sección 24) sea directo.

---

## 14. Estrategia para dinero, moneda y precisión decimal

1. **Nunca `FLOAT`/`DOUBLE PRECISION`** para dinero — error de redondeo inaceptable en un sistema financiero (`00_5_PRODUCT_PHILOSOPHY.md` §4 — "los números financieros... se muestran con exactitud y claridad absoluta").
2. **`NUMERIC(14,2)`** para todo importe monetario (Cobranza, Liquidación, Alquiler, Contrato, Reserva, `reserva_movimientos_financieros`) — 2 decimales, suficiente para ARS/USD, con margen amplio de magnitud.
3. **`NUMERIC(7,4)`** para porcentajes y coeficientes (comisión aplicada, porcentaje de Titularidad) — más precisión decimal que el dinero porque son multiplicadores, no montos finales.
4. **Todo Monto se persiste siempre junto a su columna de moneda** (`moneda`, FK a `catalogo_valores` tipo `moneda`) — nunca un importe sin moneda explícita (invariante 10 del Domain Model, `00_6_DATA_PHILOSOPHY.md` §8.2). No existe una tabla `montos` separada (los VO no son tablas, sección 2, Patrón C) — el par importe+moneda se repite como columnas en cada tabla que lo necesita.
5. **No hay conversión de moneda implícita en ningún lugar del esquema.** Si una Liquidación involucra montos en más de una moneda, eso es una decisión de negocio explícita que este documento no resuelve — queda como riesgo abierto (sección 27).

---

## 15. Estrategia para snapshots inmutables de Liquidaciones

Implementación concreta de la excepción aprobada en `01_5_DOMAIN_MODEL.md` invariante 15 y principio 2 de la sección 12:

1. **Mientras `liquidaciones.estado = 'borrador'`**, los campos `comision_porcentaje_aplicada`/`total_bruto`/`total_gastos`/`total_neto` pueden recalcularse libremente (típicamente derivados en la capa de Aplicación a partir de `cobranzas` vivas del período) y `liquidacion_detalle` puede reconstruirse.
2. **Al pasar `estado` a `'cerrada'`** (una única transición, irreversible — no existe un estado posterior que vuelva a `'borrador'`): la Aplicación escribe, en una única transacción:
   - los cuatro campos económicos definitivos en `liquidaciones`;
   - una fila en `liquidacion_detalle` por cada Cobranza incluida, **copiando** (no referenciando en vivo) `importe_snapshot`, `fecha_cobranza_snapshot` y `concepto_snapshot`, además de la referencia `cobranza_id` (que se conserva para trazabilidad, pero de la que **no dependen** los totales ya calculados);
   - `cerrada_at = now()`.
3. **A partir de ahí, `liquidaciones` y `liquidacion_detalle` son de solo lectura para esos campos.** Se recomienda un trigger `BEFORE UPDATE` sobre `liquidaciones` que rechace cualquier cambio a los cuatro campos económicos si `OLD.estado = 'cerrada'`, y que `liquidacion_detalle` no tenga siquiera una ruta de `UPDATE`/`DELETE` expuesta a nivel de Aplicación (ver §24).
4. **Si después se detecta un error en una Liquidación cerrada**, la corrección es una **Liquidación complementaria nueva** (fila nueva en `liquidaciones`, período declarado explícitamente como corrección — invariante 6 lo permite como excepción declarada), nunca un `UPDATE` de la cerrada. Esto es exactamente lo que exige `00_6_DATA_PHILOSOPHY.md` §7.1.
5. Si después una `cobranza` referenciada se corrige (fila `ajusta_cobranza_id`), eso **no altera** `liquidacion_detalle` ni los totales ya cerrados — el ajuste es visible como una Cobranza nueva, y afectará como máximo a una Liquidación futura, nunca a la ya cerrada. Esta es precisamente la garantía que motivó el snapshot.

---

## 16. Estrategia para Titularidad y su historial

*(Diseño de tabla ya cubierto en sección 6 — acá se resume la estrategia.)*

1. `titularidades` es la única fuente de verdad de quién posee qué porcentaje de qué Propiedad y desde/hasta cuándo. **No se guarda un "propietario actual" como columna en `propiedades`** — se consulta como `SELECT ... FROM titularidades WHERE propiedad_id = ? AND vigente_hasta IS NULL` (posiblemente más de una fila, por co-titularidad).
2. **Múltiples titulares simultáneos** se representan como múltiples filas con el mismo `propiedad_id`, mismo rango de vigencia, `porcentaje` distinto cada una, sumando ≤ 100%.
3. **Cambio de titularidad** (venta, sucesión, cesión): se cierra la vigencia de la(s) fila(s) anterior(es) (`vigente_hasta`) y se abre(n) fila(s) nueva(s) — nunca se sobrescribe el `contacto_id` de una fila existente.
4. **Distinción con `asignaciones_rol`:** una fila en `titularidades` presupone (pero no sustituye) una fila vigente en `asignaciones_rol` con `rol = 'Propietario'` para ese mismo `contacto_id` — son dos tablas, dos preguntas distintas ("¿tiene este Contacto alguna vez el rol Propietario?" vs. "¿qué porcentaje de esta Propiedad puntual posee, y cuándo lo tuvo?").

---

## 17. Estrategia para Reserva/Seña y sus relaciones financieras

*(Diseño de tabla ya cubierto en secciones 6 y 7 — acá se resume la estrategia.)*

1. **`reservas`** (Operación Inmobiliaria) registra el compromiso de negocio: quién, sobre qué Propiedad, con qué condiciones y vencimiento, en qué estado. Puede crearse sin que exista ningún Contrato.
2. **`reserva_movimientos_financieros`** (Financiero) registra cada movimiento de dinero real asociado (entrega, devolución, aplicación), cada uno con su propio importe, moneda, fecha y método de pago — no un único campo `importe` mutado en `reservas`.
3. **Una Reserva puede tener varios movimientos financieros** a lo largo de su ciclo de vida (ej. una entrega inicial y, más adelante, una aplicación al Contrato) — relación 1:N.
4. **Al aplicarse a un Contrato:** se actualiza `reservas.estado = 'aplicada'` y `reservas.contrato_id`, y se agrega una fila `tipo_movimiento = 'aplicacion'` en `reserva_movimientos_financieros` — la Reserva no se borra ni se convierte en una Cobranza; queda como historia de cómo se llegó al Contrato.
5. **Explícitamente no se modela** ninguna tabla `senas` separada de `reservas` — "Seña" es el término coloquial/glosario (`00_PROJECT_VISION.md` §13) para el mismo concepto de negocio que Reserva ya cubre.

---

## 17-bis. Estrategia para el motor financiero (Cartera, Movimiento Financiero, Obligación Financiera)

*(Diseño de tabla ya cubierto en sección 7 — acá se resume la estrategia y se distingue explícitamente Obligación de Movimiento, como se pidió.)*

1. **Un único motor, dos ámbitos.** `carteras.ambito` (`empresarial`/`personal`) es la única bifurcación del modelo — no hay un segundo conjunto de tablas para "finanzas personales" (ver también sección 23). Toda Cartera, sea de la inmobiliaria o de un Propietario, se comporta igual: acumula Movimientos, puede tener Obligaciones previstas contra ella, nunca almacena su propio saldo.
2. **El saldo de una Cartera nunca es un campo — siempre es una agregación.** `SELECT SUM(importe) FILTER (WHERE cartera_destino_id = :id) - SUM(importe) FILTER (WHERE cartera_origen_id = :id) FROM movimientos_financieros WHERE cartera_origen_id = :id OR cartera_destino_id = :id` (expresado en prosa, no como SQL ejecutable de este documento) es la única fuente de verdad del saldo — invariante 17 del Domain Model. Ver riesgo de materialización por performance en sección 27.
3. **OBLIGACIÓN ≠ MOVIMIENTO, siempre dos filas en dos tablas distintas:**
   - **Obligación Financiera** (`obligaciones_financieras`) = el compromiso: "hay que pagar $X al proveedor Y antes del día Z". Existe con estado `pendiente` sin que se haya movido un peso todavía.
   - **Movimiento Financiero** (`movimientos_financieros`) = el hecho: "se pagaron efectivamente $X desde la Cartera W el día real que sea". Se crea recién cuando el pago ocurre.
   - **El vínculo es siempre por referencia, nunca por fusión:** al pagar, se crea un Movimiento Financiero nuevo (`tipo = 'egreso'`), se completa `obligaciones_financieras.movimiento_id` con su `id`, y se actualiza `obligaciones_financieras.estado = 'pagada'` — en una única transacción de Aplicación. La Obligación **nunca se borra ni se convierte** en el Movimiento; ambas filas coexisten permanentemente, cada una con su propio significado (compromiso vs. hecho realizado).
   - El `importe_estimado` de la Obligación y el `importe` del Movimiento que la salda **pueden diferir** (recargos, descuentos, redondeo) — el modelo no fuerza que sean iguales, precisamente porque son conceptos distintos.
4. **Transferencia es un `tipo` de Movimiento, no una tabla ni una pareja de movimientos.** Una transferencia dueño↔inmobiliaria es **una única fila** en `movimientos_financieros` con `cartera_origen_id` y `cartera_destino_id` ambas completas — nunca dos filas (un "egreso" en una Cartera + un "ingreso" en la otra) que artificialmente inflarían los totales de ingresos/egresos de ambos ámbitos (invariante 18).
5. **Relación con Cobranza y Liquidación — aditiva, no invasiva, y ya no diferida** *(v1.4)*. `movimientos_financieros.cobranza_id`/`liquidacion_id` son columnas que permiten anotar "este ingreso de tesorería corresponde a esa Cobranza" o "este egreso de tesorería es el pago de esa Liquidación" — sin que `cobranzas`/`liquidaciones` cambien en absoluto (siguen sin snapshot propio más que el ya aprobado de Liquidación, sin `cartera_id`, sin ninguna columna nueva salvo el `movimiento_id` de `liquidaciones` ya descripto en sección 7). **Resuelto (cierre de `01_6_FINANCIERO_DOMAIN_VALIDATION.md`):** para `cobranza_id`, la Aplicación **sí** genera el Movimiento Financiero automáticamente, en la misma operación que registra la Cobranza — ya no es una anotación manual posterior (ver sección 7, decisión/laguna 7). Para `liquidacion_id`, el Movimiento se genera en el paso explícito de "pagar la Liquidación" (transición a `pagada`, sección 7) — tampoco es una anotación posterior desconectada, es parte del mismo caso de uso. Si un flujo de trabajo no tiene ninguna Cobranza ni Liquidación de por medio (por ejemplo, un gasto de oficina), ambas columnas simplemente quedan nulas.
6. **`tipo = 'ajuste'` no es un atajo de corrección** *(v1.4, cierre de `01_6_FINANCIERO_DOMAIN_VALIDATION.md` sección 11)*: se usa únicamente para diferencias que son, en sí mismas, un hecho financiero distinto de una corrección — redondeos, diferencias menores de conciliación bancaria. **Nunca** se usa para corregir un Movimiento cargado con un importe equivocado — eso siempre pasa por el mecanismo ya aprobado (`ajusta_movimiento_id` + fila nueva, sección 7). Confundir ambos caminos reescribiría silenciosamente un hecho financiero histórico, exactamente lo que `00_6_DATA_PHILOSOPHY.md` §8.1 prohíbe.
7. **Proveedor es siempre `contactos.id` con rol Proveedor** (`asignaciones_rol`) — `movimientos_financieros.contacto_id` y `obligaciones_financieras.contacto_id` no tienen ninguna restricción de rol a nivel de `FOREIGN KEY` (Postgres no puede expresar "FK solo a Contactos con este rol"); esa validación —¿el Contacto elegido tiene rol Proveedor vigente?— es responsabilidad de la capa de Aplicación al momento de crear el Movimiento/Obligación, no del esquema. Se documenta acá para que no se asuma que el `CHECK`/`FK` ya lo garantiza.

---

## 17-ter. Estrategia para Gasto *(v1.3, nueva)*

*(Diseño de tabla ya cubierto en sección 7 — acá se resuelven los cuatro casos que motivaron la entidad `gastos`, hallazgo crítico de la microfase de definición de negocio.)*

1. **Responsable ≠ Pagador, siempre dos campos independientes.** `porcentaje_responsable_propietario` *(v1.4, generaliza el `responsable` binario de v1.3)* decide en qué proporción el Gasto entra al cálculo de la Liquidación del Propietario; `pagador` decide si ya existe un hecho de caja (`movimiento_id`) y/o un compromiso pendiente (`obligacion_id`). Ninguno de los dos se infiere del otro.
2. **Cobranza nunca se reduce para "descontar" un gasto.** Aunque el Inquilino haya pagado un gasto en lugar de una parte del canon en efectivo, la Cobranza de ese período sigue registrando el canon completo pactado. La compensación queda explicada por el Gasto vinculado (mismo período, mismo Alquiler), no deformando el importe de Cobranza — esto es lo que permite que `liquidaciones.total_bruto` siga siendo simplemente `SUM(cobranzas)`, sin lógica especial por caso.
3. **Los cuatro casos de referencia** (mismo importe de ejemplo, $50.000, a cargo de una Propiedad con Contrato de locación vigente):

   | Caso | Responsable | Pagador | `movimiento_id` | `obligacion_id` | Impacta Liquidación | Reintegro/deuda |
   |---|---|---|---|---|---|---|
   | A | Propietario | Bancora | Sí, de inmediato (egreso desde Cartera empresarial) | No (salvo que existiera una deuda previa con el proveedor, ajena a este caso) | Sí — descuenta de `total_gastos` | Ninguno |
   | B | Propietario | Inquilino | Puede no existir nunca (el Inquilino pagó directo al proveedor) | Solo si el Inquilino ya había pagado el canon completo ese período *antes* de conocerse el gasto — ahí sí hay un reintegro real pendiente | Sí — descuenta de `total_gastos` | Ninguno si se compensa en el mismo período (el Inquilino paga menos canon en efectivo ese mes); si no, Obligación a favor del Inquilino, saldada con un Movimiento `egreso` desde la Cartera empresarial |
   | C | Inquilino | Inquilino | Puede no existir nunca | No | No — nunca entra a `total_gastos` de ningún Propietario | Ninguno — gasto propio del Inquilino, registrado igual por trazabilidad del historial de la Propiedad |
   | D | Inquilino | Bancora | Sí, de inmediato (egreso desde Cartera empresarial) | Sí — Bancora es acreedora del Inquilino hasta que este reintegre | No — nunca entra a `total_gastos` de ningún Propietario | Obligación a favor de Bancora, saldada con un Movimiento `ingreso` (efectivo, o descontado de la próxima Cobranza) |

   Los cuatro casos son la especialización de `porcentaje_responsable_propietario ∈ {0, 100}`. Un **quinto caso, compartido** (ej. `porcentaje_responsable_propietario = 60`, pagador Bancora) queda diseñado conceptualmente por el mismo mecanismo — `total_gastos` de la Liquidación del Propietario descontaría el 60% del importe, y el 40% restante sería la porción atribuible al Inquilino — pero **no está habilitado en este primer slice** (el `CHECK` adicional de la sección 7 lo restringe a 0/100); el cálculo del reintegro proporcional al Inquilino cuando exista ese caso real es un detalle de la capa de Aplicación a resolver cuando se habilite, no algo que este documento deba anticipar sin un caso de uso confirmado (`01_5_DOMAIN_MODEL.md` §12 principio 8).

4. **La dirección de una Obligación Financiera vinculada a un Gasto no requiere ningún campo nuevo en `obligaciones_financieras`.** Se lee del `tipo` del Movimiento que eventualmente la salda: si es `egreso`, Bancora está pagando (le debía a alguien — caso B con reintegro real); si es `ingreso`, Bancora está cobrando (le debían a Bancora — caso D). Esto es una aclaración de uso de una tabla ya aprobada, no una modificación de su esquema.
5. **Comprobante adjuntable después, igual que en Cobranza.** `comprobante_documento_id` nace nulo y se completa cuando el archivo esté disponible — no bloquea el registro del Gasto.
6. **Corrección sin romper trazabilidad.** Un Gasto mal cargado nunca se edita — se crea uno nuevo con `ajusta_gasto_id` apuntando al original (mismo patrón que `cobranzas.ajusta_cobranza_id`). Si el Gasto corregido ya estaba snapshoteado en una Liquidación cerrada, esa Liquidación no se toca — la corrección se refleja en la próxima Liquidación (ordinaria o complementaria) que incluya al Gasto nuevo.
7. **Decisión de implementación explícitamente diferida** (mismo criterio que el punto 10 de la sección 27 para Cobranza/Movimiento): si la compensación del Caso B se resuelve como una reducción operativa del efectivo cobrado en la misma Cobranza del período, o como una Obligación de reintegro explícita, es una decisión del flujo de Aplicación al implementar Liquidación/Cobranza — no de este esquema, que soporta ambos caminos sin cambios.

---

## 18. Estrategia para Documentos y Archivos

Traduce directamente la distinción ya aprobada en `00_6_DATA_PHILOSOPHY.md` §10 y `01_SYSTEM_ARCHITECTURE.md` §12:

1. **`documentos`** = metadata de negocio (qué es, a qué se asocia, quién lo cargó). Vive siempre en Postgres.
2. **`archivos`** = referencia al binario (S3/MinIO): `storage_key`, tipo MIME, tamaño, checksum. **El contenido del archivo en sí nunca se almacena en Postgres** (ni siquiera como `BYTEA`) — coherente con `00_PROJECT_VISION.md` §12 (almacenamiento compatible con S3) y `01_SYSTEM_ARCHITECTURE.md` §12.1 (Infraestructura de almacenamiento, invocada solo por el módulo Documentos).
3. **`documento_version`** conecta ambas: cada versión de un Documento apunta a un `archivo_id` distinto — subir una corrección crea una fila nueva en `documento_version` con un `archivo_id` nuevo, nunca reemplaza el `storage_key` de un archivo existente (`00_6_DATA_PHILOSOPHY.md` §9.3, §10.2).
4. **Ningún otro módulo ni la interfaz acceden a `archivos`/storage de forma directa** — todo acceso pasa por el módulo Documentos (`01_SYSTEM_ARCHITECTURE.md` §12.1), reflejado en que `archivos` no es referenciada directamente por ninguna tabla fuera de `documento_version` (las referencias de `cobranzas.comprobante_documento_id` y `reserva_movimientos_financieros.comprobante_documento_id` apuntan a `documentos`, nunca a `archivos`).
5. **Integridad del Archivo:** `checksum` permite verificar que el contenido no fue alterado desde la carga (`00_6_DATA_PHILOSOPHY.md` §10.3) — su cálculo y verificación es responsabilidad de la capa de Infraestructura, no de Postgres, pero el valor se persiste para poder auditarlo.

---

## 19. Estrategia de auditoría

Implementación concreta del Patrón G y de `01_SYSTEM_ARCHITECTURE.md` §14.1 ("capacidad de plataforma... no reimplementada módulo por módulo"):

1. **Una única tabla `auditoria` para todo el sistema.** No hay una tabla `_historial`/`_log` por entidad.
2. **Es la única tabla del documento que usa asociación sin FK real** (`entidad_tipo TEXT` + `entidad_id UUID`), y es una excepción deliberada al Patrón D — justificación: (a) debe poder registrar cambios sobre *cualquier* tabla del sistema sin que agregar una tabla nueva implique tocar `auditoria`; (b) debe seguir existiendo aunque, en un caso excepcional autorizado (`00_6_DATA_PHILOSOPHY.md` §12.2), la fila original se elimine físicamente — una FK real lo impediría. Se documenta acá con el mismo nivel de explicitud que la excepción de snapshot de Liquidación (sección 15), para que no se generalice sin justificación equivalente (`01_5_DOMAIN_MODEL.md` §12, principio 2).
3. **`usuario_id` nunca es nulo.** Para procesos en segundo plano (`01_SYSTEM_ARCHITECTURE.md` §13.3 — "el propio proceso, identificado como tal"), se usa una fila sintética en `usuarios` (ej. `sistema-liquidaciones`) en vez de permitir `NULL` — así toda fila de auditoría es siempre atribuible a alguien o a un proceso identificado, nunca a "nadie".
4. **`valor_anterior`/`valor_nuevo` en `JSONB`**, no una columna por campo — permite auditar cualquier tabla sin rediseñar `auditoria` cuando una tabla de negocio gana un campo nuevo.
5. **Es estrictamente `INSERT`-only.** Se recomienda revocar los privilegios `UPDATE`/`DELETE` sobre esta tabla a nivel de rol de base de datos (ver §24) — el registro de auditoría es, por regla de negocio, inmutable (`00_6_DATA_PHILOSOPHY.md` §13.4), y acá se refuerza también a nivel de motor, no solo de código de Aplicación.
6. **Quién la escribe:** la capa de Aplicación (`01_SYSTEM_ARCHITECTURE.md` §4), en la misma transacción que la operación de negocio que audita — nunca un trigger que reconstruya el diff a ciegas a partir de `OLD`/`NEW`, porque la Aplicación conoce el significado de negocio del cambio (qué caso de uso lo originó) mejor que un trigger genérico. Esto es una decisión de diseño, documentada acá como tal — la alternativa (trigger genérico de auditoría) se deja registrada como opción no elegida en sección 27.

| Campo | Tipo | Nulo | Descripción |
|---|---|---|---|
| `id` | UUID | No | PK |
| `entidad_tipo` | TEXT | No | Nombre lógico de la entidad/tabla auditada |
| `entidad_id` | UUID | No | Sin FK (ver justificación arriba) |
| `dominio` | TEXT | No | Para filtrar por dominio de negocio |
| `accion` | TEXT + CHECK (`create`/`update`/`delete`/`read` *(v1.2)*) | No | Estructural, conjunto fijo. `'read'` agregado en v1.2, acotado por `CHECK (accion <> 'read' OR entidad_tipo IN ('conversacion','mensaje'))` — ver sección 29.5, no es una capacidad general de auditar lectura de cualquier entidad |
| `valor_anterior` | JSONB | Sí | Nulo si `accion = 'create'` |
| `valor_nuevo` | JSONB | Sí | Nulo si `accion = 'delete'` |
| `usuario_id` | UUID (FK `usuarios.id`) | No | Nunca nulo (ver punto 3) |
| `ocurrido_en` | TIMESTAMPTZ | No | `DEFAULT now()` |

- **Índices:** `(entidad_tipo, entidad_id, ocurrido_en)` (reconstruir la historia de una fila puntual), `(usuario_id, ocurrido_en)` (reconstruir lo que hizo una persona).

---

## 20. Catálogos vs Parámetros

Traduce directamente la separación conceptual aprobada en `01_5_DOMAIN_MODEL.md` v1.1 (§1, principio 6):

### Catálogo (Patrón E) — `catalogo_tipos` + `catalogo_valores`

Para listas de valores gobernadas usadas para **clasificar** entidades (rol de Contacto, tipo de documento, estado de Propiedad/Reserva, método de pago, índice de actualización, moneda, tipo de evento, etc.). Desde v1.1, también gobierna los valores de Tesorería: `tipo_cartera` (cuenta_bancaria/caja/otro), `categoria_movimiento_financiero` (libre y ampliable, ej. "Sueldos", "Servicios", "Comisiones"), `centro_gasto` (ej. "Inmobiliaria", "Oficina", "Administración", "Personal") y `tipo_obligacion` (servicio/impuesto/seguro/proveedor/alquiler/tarjeta/otro) — mismo mecanismo, sin tablas nuevas. Desde v1.2, gobierna también los valores del módulo CRM y de Oferta (sección 29): `origen_lead`, `estado_lead`, `prioridad_lead`, `motivo_perdida_lead`, `estado_consulta`, `operacion_buscada`, `canal_comunicacion`, `tipo_adjunto_mensaje`, `operacion_oferta`, `estado_publicacion_oferta`, `caracteristica_propiedad` (compartido entre `consulta_caracteristicas` y `oferta_caracteristicas`, deliberadamente — sección 29.6), `tipo_fuente_importacion` y `clasificacion_importacion` — trece tipos nuevos, cero tablas nuevas de catálogo.

| Tabla | Campo | Tipo | Nulo | Descripción |
|---|---|---|---|---|
| `catalogo_tipos` | `id` | UUID | No | PK |
| | `codigo` | TEXT | No | `UNIQUE` — ej. `rol_contacto`, `estado_propiedad` |
| | `descripcion` | TEXT | Sí | — |
| `catalogo_valores` | `id` | UUID | No | PK |
| | `catalogo_tipo_id` | UUID (FK) | No | — |
| | `codigo` | TEXT | No | Valor estable usado por el código, ej. `propietario` |
| | `etiqueta` | TEXT | No | Texto mostrado al usuario, editable sin romper referencias |
| | `orden` | INTEGER | Sí | Orden de presentación |
| | `deleted_at`/`activo`* | — | — | *Ver nota — Data Philosophy exige "se desactiva, no se elimina" (§16.3): se usa un booleano `activo` en vez de `deleted_at`, porque acá "inactivo" es un estado de negocio consultado activamente (ej. para no ofrecerlo en un formulario nuevo), no una baja lógica genérica |

- **Unicidad:** `UNIQUE (catalogo_tipo_id, codigo)`.
- **Por qué dos tablas genéricas y no un `ENUM` nativo de Postgres por concepto:** un `ENUM` de Postgres no admite desactivar un valor en uso sin migración, y agregar un valor nuevo (`ALTER TYPE ... ADD VALUE`) tiene restricciones transaccionales molestas. Un catálogo como datos permite que el equipo de producto gestione valores sin depender de una migración de esquema — coherente con "los catálogos tienen gobierno claro... no por edición libre... pero cambian de forma controlada" (`00_6_DATA_PHILOSOPHY.md` §16.2).
- **Por qué no un `ENUM`/`CHECK` para *todo*:** los valores verdaderamente estructurales y que nunca requieren gestión de negocio en tiempo de ejecución (`tipo_persona`, `tipo_contrato`, `accion` de auditoría, `estado` de Liquidación) sí usan `TEXT + CHECK` — son decisiones de modelo, no de catálogo de negocio, y forzarlos a la tabla `catalogo_valores` sería sobre-ingeniería.

### Parámetro (Patrón B) — `parametros` + `parametro_valores`

Para configuración que **no es una lista clasificatoria** sino un valor de negocio versionado (ej. porcentaje de comisión vigente).

| Tabla | Campo | Tipo | Nulo | Descripción |
|---|---|---|---|---|
| `parametros` | `id` | UUID | No | PK |
| | `clave` | TEXT | No | `UNIQUE`, ej. `comision_default_porcentaje` |
| | `tipo_dato` | TEXT + CHECK (`numero`/`texto`/`booleano`/`porcentaje`) | No | — |
| `parametro_valores` | `id` | UUID | No | PK |
| | `parametro_id` | UUID (FK) | No | — |
| | `valor` | TEXT | No | Se interpreta según `tipo_dato` — ver riesgo §27 |
| | `vigente_desde` | TIMESTAMPTZ | No | — |
| | `vigente_hasta` | TIMESTAMPTZ | Sí | Nulo = valor actual |

- **Por qué `parametro_valores` versiona igual que `titularidades`/`asignaciones_rol`:** "un cambio de Parámetro nunca altera retroactivamente cálculos ya realizados con el valor anterior" (`00_6_DATA_PHILOSOPHY.md` §16.4) — exige exactamente el mismo patrón de vigencia que cualquier otro atributo mutable con valor histórico. (Nótese que esto es independiente y compatible con el snapshot de Liquidación, sección 15: una Liquidación cerrada ya copió el `comision_porcentaje_aplicada` real usado, así que ni siquiera necesita consultar `parametro_valores` para reconstruirse — doble garantía.)

---

## 21. Relaciones entre dominios e integridad referencial

Mapa de FKs que cruzan dominio, verificado contra `01_5_DOMAIN_MODEL.md` §11 y `01_SYSTEM_ARCHITECTURE.md` §7 — **ninguna dirección de flecha es circular**:

```
Comercial (contactos, asignaciones_rol, leads, consultas, conversaciones, mensajes)
   ↑                    ↑                     ↑                    ↑
   │                    │                     │                    │
Operación Inmob.   Financiero            Productividad         (nadie más apunta
(titularidades,    (cobranzas,           (eventos_agenda,       a Comercial por
 reservas,          liquidaciones,        documento_contactos)  dependencia existencial)
 contrato_partes,   reserva_movs.,
 reservas.lead_id,  carteras,
 contratos.lead_id) movimientos_fin.,
                     obligaciones_fin.)

Operación Inmobiliaria (propiedades, titularidades, reservas, contratos, alquileres, ofertas)
   ↑                                        ↑
   │                                        │
Financiero                            Productividad
(cobranzas→alquileres/contratos,      (eventos_agenda,
 reserva_movs.→reservas,               documento_propiedades,
 liquidaciones→propiedades,            documento_contratos)
 movimientos_fin.→propiedades/
   contratos/alquileres/reservas,
 obligaciones_fin.→propiedades)

(v1.2 — categoría distinta, NO es una flecha de dependencia existencial, ver nota debajo del diagrama)
Comercial (consultas.oferta_id) ┄┄ referencia de lectura/asociación ┄┄> Operación Inmobiliaria (ofertas)
```

- **Comercial no depende existencialmente de ningún otro dominio** — ninguna tabla de `contactos`/`asignaciones_rol`/`leads`/`consultas`/`conversaciones`/`mensajes` tiene una FK saliente que la haga depender de otro dominio para existir. Se mantiene exactamente lo resuelto en `01_5_DOMAIN_MODEL.md` v1.2, ampliado en v1.4. **(v1.2 de este documento)** `consultas.oferta_id` es una excepción deliberada y acotada a la categoría *referencia de lectura/asociación* (`01_SYSTEM_ARCHITECTURE.md` §7.5) — no es una dependencia existencial: una Consulta tiene sentido de negocio completo sin ninguna Oferta asociada. No se agrega ninguna otra referencia de este tipo sin la misma justificación explícita.
- **Operación Inmobiliaria depende de Comercial** (vía `contacto_id` en `titularidades`, `reservas`, `contrato_partes`, y desde v1.2 también `lead_id` en `reservas`/`contratos`), nunca al revés por dependencia existencial.
- **Financiero depende de Comercial y de Operación Inmobiliaria** (vía `contacto_id`/`propiedad_id`/`alquiler_id`/`contrato_id`/`reserva_id`, ahora también desde `carteras` — `contacto_id` — y `movimientos_financieros`/`obligaciones_financieras` — `contacto_id`/`propiedad_id`/`contrato_id`/`alquiler_id`/`reserva_id`), nunca al revés — ninguna tabla de Operación Inmobiliaria ni de Comercial tiene FK hacia ninguna tabla de Financiero (`cobranzas`, `liquidaciones`, `reserva_movimientos_financieros`, `carteras`, `movimientos_financieros`, `obligaciones_financieras`). `movimientos_financieros.cobranza_id`/`liquidacion_id`/`obligacion_id`/`gasto_id` *(v1.3)* son referencias **dentro** del propio dominio Financiero, no cruzan dominio. `gastos` *(v1.3)* sigue el mismo patrón que `cobranzas`: depende de `propiedades` (obligatoria) y `contratos` (opcional), ambas de Operación Inmobiliaria, en la misma dirección ya aprobada. `liquidacion_detalle_titularidad` *(v1.4)* referencia `titularidades` (Operación Inmobiliaria) y `contactos` (Comercial) — misma dirección que `liquidaciones` ya tenía, sin ciclo nuevo.
- **Productividad depende de Comercial, Operación Inmobiliaria y (potencialmente) Financiero** (`comprobante_documento_id` en `cobranzas`/`reserva_movimientos_financieros` apunta *hacia* Documentos, es decir Financiero depende de Productividad para esa columna puntual — ver nota siguiente), nunca al revés en las demás direcciones.
- **Excepción a anotar:** `cobranzas.comprobante_documento_id` y `reserva_movimientos_financieros.comprobante_documento_id` hacen que Financiero también dependa puntualmente de Productividad (Documentos). Esto es válido bajo `01_SYSTEM_ARCHITECTURE.md` §7.3 (consulta/referencia por necesidad funcional legítima) siempre que Productividad no dependa, a su vez, de Financiero — y no lo hace: ninguna tabla de `documentos`/`documento_version`/`archivos` referencia `cobranzas`, `liquidaciones` ni `reserva_movimientos_financieros`. No hay ciclo.
- **Plataforma no es referenciada por ninguna tabla de negocio salvo a través de `created_by`/`updated_by`/`responsable_id`/`usuario_id`** (columnas de trazabilidad hacia `usuarios`) y `catalogo_valores`/`parametro_valores` (referenciados masivamente por casi todas las tablas). Esto es consistente con `01_5_DOMAIN_MODEL.md` §11 ("Plataforma... soporte transversal para que el resto de los dominios operen con seguridad y consistencia") — todos dependen de Plataforma, Plataforma no depende de nadie.

**Regla de integridad referencial aplicada de punta a punta:** toda FK de este documento existe como `FOREIGN KEY` real de Postgres (no simulada), salvo la única excepción documentada (`auditoria`, sección 19) — cumpliendo `00_6_DATA_PHILOSOPHY.md` §19.1.

---

## 22. Campos de trazabilidad

Ya definidos como convención transversal en sección 3.2 (`created_at`/`created_by`/`updated_at`/`updated_by`) y reforzados por:

- **`responsable_id` en `cobranzas`** — exigido explícitamente por `00_6_DATA_PHILOSOPHY.md` §8.3 ("ninguna operación financiera queda completa sin... responsable identificado"), además de (no en reemplazo de) `created_by`.
- **La tabla `auditoria`** (sección 19), que es la fuente de verdad última de "quién hizo qué, cuándo, sobre qué" a nivel de todo el sistema (`00_6_DATA_PHILOSOPHY.md` §13-14) — los campos `created_by`/`updated_by` de cada tabla son un atajo de lectura rápida, `auditoria` es la reconstrucción completa y detallada.

---

## 23. Finanzas: operación de la inmobiliaria vs. finanzas personales de propietarios

> **Nota de versión:** en v1.0 de este documento, esta sección explicaba por qué **no** se creaba ningún motor financiero de carteras/movimientos — en ese momento no había alcance aprobado para ello. `00_PROJECT_VISION.md` v1.2 aprobó explícitamente ese alcance (módulo Tesorería, §4.1/§8.1) y `01_5_DOMAIN_MODEL.md` v1.3 lo tradujo a tres entidades (Cartera, Movimiento Financiero, Obligación Financiera). Esta sección se reescribe para describir el diseño ya aprobado, no para volver a decidir si corresponde crearlo.

1. **Un único motor financiero (`carteras` + `movimientos_financieros` + `obligaciones_financieras`), no dos.** No existe una tabla ni un conjunto de tablas separado para "finanzas personales". La separación entre lo empresarial y lo personal surge **únicamente** de la columna `carteras.ambito` — una Cartera es de la inmobiliaria (`ambito = 'empresarial'`, `contacto_id` nulo) o de un Contacto puntual (`ambito = 'personal'`, `contacto_id` obligatorio). No hay un segundo esquema, un segundo conjunto de tipos ni una segunda jerarquía de tablas — es el mismo modelo, filtrado por un atributo.
2. **`cobranzas` y `liquidaciones` no se modifican ni se generalizan.** Siguen siendo exactamente lo que eran en v1.0: el registro específico de cobros de alquiler y la rendición periódica a propietarios, con sus propios invariantes y su propio snapshot inmutable (secciones 7 y 15) intactos. `movimientos_financieros` **puede referenciarlas opcionalmente** (`cobranza_id`, `liquidacion_id`) para anotar en qué Cartera impactó ese ingreso/egreso de tesorería — sin que Cobranza o Liquidación dependan de Tesorería, sin que Tesorería las reescriba, y sin obligar a que exista ese vínculo (son columnas nulas, no una relación obligatoria). Ver también sección 27, punto 10.
3. **La "cartera" de un Propietario, en el sentido de "todo su patrimonio administrado por la inmobiliaria"** (sus Propiedades vía `titularidades`, sus Liquidaciones, sus Cobranzas) sigue sin requerir una tabla nueva — sigue siendo una proyección de Dashboard/Reportes (`01_5_DOMAIN_MODEL.md` §11), ahora ampliable para incluir también sus Carteras de ámbito personal y sus Movimientos/Obligaciones. Ninguna de estas vistas consolidadas es una tabla propia — el término "Cartera" de la tabla `carteras` (un ámbito financiero puntual) y el término coloquial "cartera de un propietario" (su patrimonio consolidado) no deben confundirse; este documento usa "Cartera" exclusivamente en el primer sentido.
4. **Proveedor sigue siendo Contacto con rol Proveedor** (invariante 20 del Domain Model) — `movimientos_financieros.contacto_id` y `obligaciones_financieras.contacto_id` referencian `contactos` directamente, sin ninguna tabla de "proveedores" independiente.
5. **Categoría y Centro de Gasto no tienen tabla propia** — son valores nuevos de `catalogo_valores` (tipos `categoria_movimiento_financiero` y `centro_gasto`), gobernados exactamente igual que `rol_contacto` o `estado_propiedad` (sección 20). Esto es lo que permite clasificar ingresos/egresos "sin hardcodear categorías en la aplicación", tal como se pidió.
6. **Contabilidad formal/impositiva sigue fuera de alcance** (`00_PROJECT_VISION.md` §4.2 v1.2): este diseño no incluye libros IVA, declaraciones fiscales ni balances contables formales — `movimientos_financieros`/`obligaciones_financieras` son un libro de tesorería (caja/banco + compromisos), no un sistema contable de partida doble. Si en el futuro se aprobara contabilidad formal, sería una ampliación explícita de alcance con el mismo proceso ya seguido acá (Visión → Arquitectura → Domain Model → este documento), no una extensión silenciosa de estas tablas.

---

## 24. Consideraciones específicas de PostgreSQL

Este diseño usa deliberadamente capacidades de Postgres que un modelo "mínimo común denominador SQL" no aprovecharía:

1. **`EXCLUDE USING gist` (extensión `btree_gist`)** para invariantes de no-solapamiento de rangos que un `UNIQUE` no puede expresar:
   - `liquidaciones`: no solapamiento de `[periodo_desde, periodo_hasta]` para el mismo `(contacto_id, propiedad_id)` (invariante 6).
   - `asignaciones_rol`: no solapamiento de `[vigente_desde, vigente_hasta]` para el mismo `(contacto_id, rol)`.
   - `alquiler_condiciones_economicas` y `titularidades`: mismo mecanismo para sus respectivas vigencias por clave.
2. **Índices únicos parciales (`CREATE UNIQUE INDEX ... WHERE ...`)** para expresar "solo un registro vigente a la vez" sin un `EXCLUDE` completo cuando alcanza con eso: `propiedad_estado_historial`, `alquiler_condiciones_economicas`, `parametro_valores` (todas con `WHERE vigente_hasta IS NULL`).
3. **Triggers de validación cross-row** donde un `CHECK` de fila no alcanza:
   - Suma de `porcentaje` vigente por `propiedad_id` en `titularidades` ≤ 100% (invariante 14) — no es expresable como `CHECK`, requiere trigger `AFTER INSERT/UPDATE`.
   - Rechazo de `UPDATE` sobre campos económicos de `liquidaciones` cuando `estado` es `cerrada` o `pagada` *(v1.4)* (sección 15).
   - **Saldo de Cartera nunca negativo** *(v1.4, invariante 28 del Domain Model)* — trigger `BEFORE INSERT` sobre `movimientos_financieros` que, para `tipo IN ('egreso', 'transferencia')`, calcule el saldo vigente de `cartera_origen_id` (agregando las filas existentes, mismo cálculo del punto 2 de sección 17-bis) y rechace la fila si el resultado quedaría por debajo de cero. Mismo tipo de trigger cross-row que el de Titularidad, mismo motivo: la condición depende de filas ya existentes, no solo de la fila que se está insertando.
   - `reservas.estado = 'aplicada'` exige `contrato_id IS NOT NULL` — dado que ambas columnas viven en la misma fila de `reservas`, en rigor **sí** es expresable como `CHECK` de fila (`CHECK (estado <> 'aplicada' OR contrato_id IS NOT NULL)`); se mantiene acá como nota de coherencia con `carteras`/`obligaciones_financieras` (punto 8), que usan exactamente ese mecanismo — no un trigger.
4. **`JSONB`** para `auditoria.valor_anterior`/`valor_nuevo`, `contrato_eventos.detalle` y opcionalmente `reservas.condiciones` — datos semiestructurados que no ameritan columnas propias ni una tabla EAV.
5. **Extensión `pg_trgm`** recomendada para búsqueda flexible de texto (nombre de Contacto, dirección de Propiedad) sin depender de un motor de búsqueda externo en la v1.
6. **Privilegios de rol de base de datos:** revocar `UPDATE`/`DELETE` sobre `auditoria` y `liquidacion_detalle` al rol de aplicación estándar (sección 15, 19) — refuerzo de motor, no solo de código.
7. **Zona horaria de sesión:** fijar explícitamente `America/Argentina/Buenos_Aires` (o mantener UTC en almacenamiento y convertir en la capa de Aplicación) — decisión operativa menor, sin impacto en este diseño conceptual, pero a definir antes de la fase Prisma/SQL.
8. **Constraints de coherencia por fila del motor financiero (sección 7, sin necesidad de trigger — todas referencian solo columnas de la misma fila):**
   - `carteras`: `ambito` ↔ `contacto_id` (personal exige Contacto, empresarial lo prohíbe).
   - `movimientos_financieros`: `tipo` ↔ qué combinación de `cartera_origen_id`/`cartera_destino_id` está presente (la regla completa está en sección 7) — es, a nivel de motor, la garantía de que una transferencia nunca se cuente como ingreso/egreso.
   - `obligaciones_financieras`: `estado = 'pagada'` ↔ `movimiento_id IS NOT NULL`.
9. **Vista o vista materializada de saldo de Cartera** (sección 17-bis, punto 2) — candidato natural a `MATERIALIZED VIEW` refrescada periódicamente o por trigger si el cálculo en vivo (`SUM` sobre `movimientos_financieros`) no escala; decisión de performance diferida (sección 27), no de diseño conceptual.

---

## 25. Consideraciones específicas de Prisma

*(Conceptual únicamente — no se escribe `schema.prisma` en este documento, por instrucción explícita.)*

1. Cada tabla de este documento se espera que sea un `model` de Prisma con nombre en `PascalCase` singular (convención de Prisma), mapeado a la tabla `snake_case` plural de Postgres vía `@@map`.
2. `catalogo_valores` como FK omnipresente implica que casi todos los `model` tendrán una relación hacia `CatalogoValor` — Prisma lo soporta bien vía relaciones nombradas (`@relation("rol_contacto")` etc.) para distinguir múltiples FKs hacia la misma tabla desde un mismo modelo (ej. `Contrato` no las necesita, pero `Reserva` sí para distinguir `moneda` de otros catálogos si los hubiera).
3. El patrón "solo una fila vigente" (índice único parcial `WHERE vigente_hasta IS NULL`) **no es expresable directamente en el DSL de Prisma** (`@@unique` no soporta condición `WHERE`) — se debe crear como índice manual vía `CREATE UNIQUE INDEX` en una migración, documentado en el `schema.prisma` como comentario. Esto es una decisión a resolver en la fase de implementación, no en este documento.
4. Los `EXCLUDE USING gist` (sección 24) tampoco son expresables en el DSL de Prisma — se aplican como SQL crudo dentro de una migración generada por Prisma (`prisma migrate dev` + edición manual del SQL generado, o `prisma db execute`). Riesgo operativo a tener presente: estas constraints no viajan "gratis" con el resto del schema declarativo.
5. Los triggers (sección 24, punto 3) tampoco son expresables en Prisma — viven como SQL crudo agregado a las migraciones. Prisma no tiene noción nativa de trigger.
6. Se recomienda **no** usar `enum` nativo de Prisma/Postgres para los conceptos gobernados como Catálogo (sección 20) — usarlo únicamente para los valores verdaderamente estructurales (`tipo_persona`, `tipo_contrato`, `accion` de auditoría, `estado` de Liquidación, `tipo_movimiento` de `reserva_movimientos_financieros`, y del motor financiero: `carteras.ambito`/`estado`, `movimientos_financieros.tipo`/`estado`, `obligaciones_financieras.estado`), coherente con la distinción ya hecha en este documento.

---

## 26. Cumplimiento explícito de las reglas impuestas

| Regla | Cómo se cumple |
|---|---|
| No crear una tabla `workspace` | No existe en el mapa maestro (sección 4); Dashboard/Reportes/Workspace son consultas, no tablas (sección 1, punto 3) |
| No duplicar Contactos por rol | Una única tabla `contactos`; los roles son filas en `asignaciones_rol`, no tablas ni columnas booleanas por rol |
| Contacto = identidad única | `UNIQUE (tipo_documento, numero_documento)` en `contactos` (sección 5) |
| Rol de Contacto ≠ Rol de acceso | `asignaciones_rol.rol` (catálogo `rol_contacto`) vs. `usuarios.rol_acceso` (catálogo `rol_acceso`) — dos columnas, dos catálogos, ninguna relación entre `usuarios` y `contactos` en v1 (sección 9) |
| Titularidad = relación histórica Propiedad↔Contacto | Tabla `titularidades`, Patrón B, distinta de `asignaciones_rol` (sección 6, 16) |
| Reserva pertenece a Operación Inmobiliaria | `reservas` en sección 6 (dominio Operación Inmobiliaria), no en Comercial ni Financiero |
| Dinero de Reserva pertenece a Financiero | `reserva_movimientos_financieros` en sección 7 (dominio Financiero), separada de `reservas` |
| Liquidación cerrada = snapshot inmutable | `liquidacion_detalle` (Patrón F) + trigger de bloqueo de `UPDATE` (secciones 15, 24) |
| Dashboard/Reportes = proyecciones, no entidades | Ninguna tabla propia; explícito en sección 1 y 23 |
| No crear entidades artificiales para una pantalla | Cada una de las 28 tablas traza a una entidad/VO versionado/relación N:M ya aprobada (mapa de sección 4); sección 23 rechaza explícitamente crear `cartera` sin necesidad funcional aprobada |
| No almacenar dato derivado como primario salvo snapshot aprobado | Patrón H (sección 12): estado de Contrato/cumplimiento de Alquiler nunca se persisten como columna editable; única excepción es el snapshot de Liquidación, ya aprobado |
| Ownership de datos por dominio | Mapa maestro (sección 4) + sección 21 (relaciones entre dominios) |
| No crear dependencias circulares entre dominios | Verificado exhaustivamente en sección 21 — ningún ciclo, incluyendo las tres tablas nuevas |
| Cartera no almacena saldo como dato primario | Tabla `carteras` (sección 7) no tiene columna `saldo`; se calcula (sección 17-bis, punto 2) |
| Movimiento Financiero soporta ingreso/egreso/transferencia/ajuste | `movimientos_financieros.tipo` + `CHECK` de coherencia (sección 7, sección 24 punto 8) |
| Transferencia no se contabiliza como ingreso/egreso artificial | Mismo `CHECK` — una transferencia es una única fila con origen y destino, nunca dos filas simuladas |
| Obligación Financiera es un compromiso futuro, no un Movimiento | Dos tablas distintas, vinculadas solo por referencia (`movimiento_id`), nunca fusionadas (sección 17-bis, punto 3) |
| El pago de una Obligación se registra mediante un Movimiento | `obligaciones_financieras.movimiento_id` + `CHECK (estado = 'pagada' → movimiento_id NOT NULL)` |
| Proveedor es Contacto con rol Proveedor | `movimientos_financieros.contacto_id`/`obligaciones_financieras.contacto_id` → `contactos`, sin tabla de proveedores (sección 17-bis, punto 7) |
| Categoría y Centro de Gasto usan Catálogo existente | Nuevos tipos de `catalogo_valores`, sin tablas nuevas (sección 20) |
| Finanzas personales y empresariales, mismo motor, sin módulo separado | `carteras.ambito` como único mecanismo de separación (sección 23) |
| *(v1.2)* El modelo no se diseña a partir de WhatsApp/WASendly | Ninguna tabla, columna ni catálogo lleva nombre o estructura acoplada a WASendly (`conversaciones`/`mensajes` genéricos, canal como valor de Catálogo) — sección 29.3-29.4 |
| *(v1.2)* Lead no depende de Reserva/Contrato para existir, ni viceversa | `reservas.lead_id`/`contratos.lead_id` nullable, sin `UNIQUE`, sin columna equivalente en `leads` — sección 29.8 |
| *(v1.2)* Consulta→Oferta es referencia de lectura, no dependencia de dominio | `consultas.oferta_id` nullable; única instancia de esta categoría en el sistema (`01_SYSTEM_ARCHITECTURE.md` §7.5) — sección 29.6 |
| *(v1.2)* Contactos no comerciales no contaminan `contactos` | Clasificación vive en `importacion_items.clasificacion`, nunca en `contactos` — sección 29.9 |
| *(v1.2)* Proveniencia por campo, no un único estado global de Consulta | `consultas.proveniencia_campos` JSONB, una entrada por campo lógico — sección 29.10 |
| *(v1.2)* Mensaje históricamente inmutable, remitente nunca inferido | Sin `updated_*` en `mensajes`; `CHECK` de fila solo impide remitente en entrantes, nunca completa uno saliente automáticamente — sección 29.4 |
| *(v1.2)* Importación idempotente sin bloquear mensajes legítimos duplicados | `UNIQUE (importacion_id, origen_hash)` en `importacion_items`, nunca sobre el contenido de `mensajes` — sección 29.9 |
| *(v1.4)* Cartera nunca queda en saldo negativo | Trigger sobre `movimientos_financieros` que rechaza el egreso/transferencia si el saldo calculado de la Cartera de origen quedaría bajo cero (sección 7, sección 24 punto 3) |
| *(v1.4)* Comisión de Liquidación calculada sobre lo cobrado, no sobre lo devengado | `total_bruto` = suma de `cobranzas.importe` por `periodo_devengado`; `comision_porcentaje_aplicada` se aplica sobre ese `total_bruto` (sección 7, invariante 29 del Domain Model) |
| *(v1.4)* Cobranza y Movimiento Financiero no se duplican ni se fusionan | `movimientos_financieros.cobranza_id` obligatorio en la práctica cuando el ingreso corresponde a un cobro; ambas tablas conservan su propio significado (sección 17-bis, punto 5) |
| *(v1.4)* Gasto preparado para responsabilidad compartida sin implementarla de más | `gastos.porcentaje_responsable_propietario` (0-100) generaliza el binario de v1.3; `CHECK` adicional lo acota a `{0,100}` en este slice, removible sin migración (sección 7, 17-ter) |
| *(v1.4)* Una Liquidación es siempre de un único Propietario; co-titularidad genera Liquidaciones hermanas | `liquidaciones.contacto_id` singular; `liquidacion_detalle_titularidad` snapshotea el % aplicado por cada una (sección 7, invariante 32 del Domain Model) |

---

## 27. Riesgos y decisiones pendientes

Decisiones que este documento identifica pero **no resuelve**, porque son de implementación (no de diseño conceptual) o requieren una decisión de negocio que todavía no se tomó:

1. **UUID v4 vs. UUID v7** para todas las PK — afecta performance de índice, no el modelo. Pendiente para la fase Prisma/SQL.
2. **Materialización de estados calculados (Patrón H).** Contrato y Alquiler no persisten su estado, pero calcularlo en cada consulta puede ser costoso a volumen alto (`00_PROJECT_VISION.md` §10.1 — años de historial). Alternativas: vista, vista materializada refrescada por trigger/job, o columna cacheada actualizada solo por la capa de Aplicación (nunca editable directamente). No se decide acá — es una decisión de performance, no de dominio.
3. **Trigger de base de datos vs. validación solo en Aplicación** para la suma de porcentajes de Titularidad ≤ 100% (invariante 14) y para el bloqueo de edición de Liquidación cerrada. Este documento recomienda ambas capas (defensa en profundidad) pero la decisión final de si el trigger es obligatorio u opcional queda pendiente de la fase de implementación.
4. **Múltiples emails/teléfonos por Contacto.** El VO "Datos de contacto" se modeló en v1 como un único email/teléfono por simplicidad. Si el negocio necesita varios (ej. teléfono personal + laboral), requiere una tabla `contacto_datos_contacto` (Patrón D-lite) — no incluida en esta versión por no estar confirmada como necesidad real.
5. **Contactos/organismos sin documento de identidad estándar** (ej. un organismo público, un colega inmobiliario sin CUIT cargado). La unicidad `(tipo_documento, numero_documento)` NOT NULL asume que siempre hay un identificador — si eso no es cierto en la práctica, hay que definir una clave de unicidad alternativa o un catálogo `tipo_documento = 'sin_documento'` con una regla de deduplicación manual. Pendiente de confirmación de negocio.
6. **Multi-moneda dentro de una misma Liquidación.** No resuelto — se asume, sin confirmar, que una Liquidación es de una única moneda por período/Propiedad.
7. **Matriz de permisos (RBAC) detrás de `usuarios.rol_acceso`.** Modelado como referencia simple a catálogo; `01_5_DOMAIN_MODEL.md` §1 difiere explícitamente el diseño detallado de RBAC — este documento no lo anticipa más allá de la columna.
8. **Trigger genérico de auditoría vs. escritura explícita desde Aplicación** (sección 19, punto 6) — se recomendó escritura explícita; queda registrado que la alternativa (trigger genérico sobre todas las tablas) se consideró y se descartó por perder contexto de negocio del cambio, no por imposibilidad técnica.
9. **Alcance de `documento_contactos`/`documento_propiedades`/`documento_contratos`** — no se agregaron `documento_alquileres`/`documento_liquidaciones`/`documento_reservas` en esta versión por no tener un caso de uso confirmado en `00_PROJECT_VISION.md`; el patrón (D) es extensible sin fricción si aparece esa necesidad.
10. ~~¿La Aplicación genera automáticamente un Movimiento Financiero al registrar una Cobranza o cerrar una Liquidación, o es una anotación manual posterior?~~ **Resuelto en v1.4** (sección 17-bis, punto 5; cierre de `01_6_FINANCIERO_DOMAIN_VALIDATION.md`) — sí, en ambos casos, en la misma operación.
10-bis. **Prorrateo de una Cobranza que cae a caballo entre dos tramos de titularidad distinta dentro de su mismo `periodo_devengado`** *(v1.4, detalle de implementación, no decisión de negocio pendiente — la regla de negocio ya es clara: prorratear por día calendario)*. Si la titularidad de una Propiedad cambia a mitad de un mes y una única Cobranza mensual cubre ese mes completo, corresponde dividir su importe entre las Liquidaciones hermanas de cada tramo en proporción a los días de vigencia de cada uno — el mecanismo de cálculo exacto (cómo se refleja esa división en `liquidacion_detalle`) es una decisión de la capa de Aplicación, no de este esquema, que ya soporta ambos escenarios (una Cobranza, una o más Liquidaciones que la referencian a través de su período).
11. **Materialización del saldo de Cartera** (sección 17-bis, punto 2; sección 24, punto 9) — mismo tipo de decisión de performance ya señalada para el estado de Contrato/Alquiler (punto 2 de esta lista): vista, vista materializada, o cálculo en vivo, a definir según volumen real de Movimientos.
12. **Cartera multi-moneda** — se asumió que una Cartera tiene una única moneda principal (sección 7); si el negocio necesita una cuenta que opera indistintamente en ARS y USD, requiere revisar ese supuesto.
13. **Jerarquía de Categoría/Centro de Gasto** — se modelaron como valores planos de Catálogo (sección 20); si el negocio necesita sub-categorías (ej. "Servicios > Luz", "Servicios > Gas"), el patrón Catálogo actual no soporta jerarquía sin extenderse (ej. `catalogo_valores.parent_id` autorreferenciado) — no incluido en esta versión por no tener caso de uso confirmado.
14. **Obligaciones recurrentes** (ej. un servicio que vence todos los meses) — este documento modela `obligaciones_financieras` como compromisos individuales; una "plantilla" que genere automáticamente una Obligación nueva cada período no está diseñada acá — quedaría como una funcionalidad de Aplicación (proceso en segundo plano, `01_SYSTEM_ARCHITECTURE.md` §13) o una entidad futura explícitamente aprobada primero en `01_5_DOMAIN_MODEL.md`, no una tabla que se agregue sin ese paso.

Ninguno de estos puntos es una contradicción con los documentos aprobados — son decisiones de implementación explícitamente diferidas, no vacíos de diseño conceptual. El punto 10 original quedó resuelto en v1.4 (se conserva tachado para no perder el historial de la decisión).

---

## 28. Revisión cruzada final

Verificación contra las versiones **vigentes** de los cinco documentos aprobados (`00_PROJECT_VISION.md` v1.2, `01_SYSTEM_ARCHITECTURE.md` v1.3, `01_5_DOMAIN_MODEL.md` v1.3):

| Documento | Verificación | Resultado |
|---|---|---|
| `00_PROJECT_VISION.md` v1.2 | Restricciones técnicas §12 (PostgreSQL, Prisma, Redis, S3/MinIO); módulo Tesorería §4.1/§8.1 (carteras, movimientos, categorías, centros de gasto, vencimientos, separación personal/empresarial); exclusión de contabilidad formal/impositiva §4.2; Proveedor como rol de Contacto §5.2 | ✅ Coherente — el motor financiero de `carteras`/`movimientos_financieros`/`obligaciones_financieras` traduce exactamente ese alcance, sin excederlo (sección 23, punto 6) |
| `00_5_PRODUCT_PHILOSOPHY.md` | Precisión de datos financieros (§4) — aplica con el mismo rigor a Tesorería (`NUMERIC`, nunca `FLOAT`, sección 14) que ya aplicaba a Cobranzas/Liquidaciones | ✅ Coherente |
| `00_6_DATA_PHILOSOPHY.md` | No-duplicación (§20 — saldo de Cartera nunca almacenado, invariante 17); auditoría (§13); trazabilidad (§14); integridad referencial (§19); catálogos (§16 — Categoría/Centro de Gasto sin tablas nuevas) | ✅ Coherente en cada punto — mapeado explícitamente en secciones 7, 17-bis, 20, 23, 26 |
| `01_SYSTEM_ARCHITECTURE.md` v1.3 | Cinco dominios sin sexto dominio (§5); Financiero ampliado a Tesorería sin dominio "Finanzas Personales" separado (§5-6); ownership/dependencias/consultas/circularidad (§7) | ✅ Coherente — sección 21 actualizada verifica que Cartera/Movimiento Financiero/Obligación Financiera referencian Comercial y Operación Inmobiliaria en la misma dirección ya aprobada, sin ciclos nuevos |
| `01_5_DOMAIN_MODEL.md` v1.3 | Las 3 entidades nuevas (Cartera, Movimiento Financiero, Obligación Financiera) y las invariantes 17-20 | ✅ Cada entidad, cada relación y cada invariante nueva tiene traducción explícita a tabla/constraint (sección 7, 17-bis) |

**Verificación específica de las reglas ya aprobadas que no debían reabrirse:** Cobranza, Liquidación (con su snapshot inmutable), Titularidad, Reserva, Workspace (ausente), unicidad de Contacto, y las reglas de ownership entre dominios — **ninguna tabla de v1.0 fue modificada**; los únicos cambios sobre tablas existentes son columnas *nuevas y nulas* en `movimientos_financieros` que referencian a `cobranzas`/`liquidaciones` (no al revés), verificado en sección 21.

**No se detectó ninguna contradicción estructural real** entre este diseño relacional y los cinco documentos vigentes (v1.1). Los catorce puntos de la sección 27 son decisiones de implementación diferidas, no contradicciones.

*(v1.2 — ver sección 29.12 para la revisión cruzada equivalente contra `00_PROJECT_VISION.md` v1.3, `01_SYSTEM_ARCHITECTURE.md` v1.4 y `01_5_DOMAIN_MODEL.md` v1.4.)*

---

## 29. Diseño detallado — Módulo CRM (Lead, Consulta, Conversación, Mensaje), Oferta e Importaciones (v1.2)

> Esta sección traduce `01_5_DOMAIN_MODEL.md` v1.4 y `01_SYSTEM_ARCHITECTURE.md` v1.4 a diseño relacional. **Nota preliminar de revisión**, tal como se pidió antes de modificar: se releyeron íntegramente las 31 tablas, los patrones A-H, la estrategia de historización, los catálogos, la auditoría y las reglas de identidad de Contacto ya aprobadas (secciones 1-28). El pedido original de esta revisión describía "28 tablas OLTP, 4 tablas BI, 2 materialized views y particionamiento existente" — **eso no corresponde al estado real del documento**: la v1.1 tiene 31 tablas (no 28), ninguna es una tabla BI, no existe ninguna materialized view implementada (solo dos menciones como decisión de performance *diferida*, sección 27 puntos 2 y 11), y no existe particionamiento implementado en ninguna tabla, incluyendo las de mayor crecimiento ya existentes (`auditoria`, `movimientos_financieros`, `contrato_eventos`). Esta sección diseña sobre la base real, y trata el crecimiento de `mensajes` con el mismo criterio ya aplicado a esas tablas (sección 29.4, punto de partición).

### 29.1 `leads`

- **Por qué existe:** entidad derivada Lead (`01_5_DOMAIN_MODEL.md` v1.4 §2) — oportunidad comercial concreta, distinta del rol de Contacto y de la Consulta.
- **Relaciones:** `contacto_id` → `contactos` (obligatoria); referenciada opcionalmente desde `reservas.lead_id`/`contratos.lead_id` (Operación Inmobiliaria → Comercial, sección 29.8 — nunca al revés).
- **No duplica:** ningún dato de `contactos` ni de `asignaciones_rol`. Un Lead no reemplaza ni requiere una fila específica en `asignaciones_rol` — un Contacto puede ganar el rol Cliente/Prospecto (o ya tenerlo) independientemente de cuántos Leads tenga; la relación conceptual es la misma que ya existe entre Titularidad y el rol Propietario (`01_5_DOMAIN_MODEL.md` §3): dos preguntas distintas, dos tablas distintas.
- **Elección de patrón para `estado` y `prioridad`: Catálogo, no `TEXT + CHECK`.** A diferencia de `liquidaciones.estado` (dos valores fijos, arquitectónicos) o `eventos_agenda.estado` (conjunto técnico pequeño), el pipeline de un Lead es vocabulario de negocio que el equipo comercial va a querer ajustar (renombrar una etapa, agregar una intermedia) sin una migración — es exactamente el mismo razonamiento ya aplicado a `reservas.estado` (`estado_reserva`, Catálogo) y no al de `liquidaciones.estado`. Se sigue el precedente ya existente, no se inventa uno nuevo.
- **Histórico:** no versiona valores (no Patrón B) — es una máquina de estados simple (igual que Reserva), con el detalle de cada transición cubierto por `auditoria`.
- **Eliminación:** nunca (mismo criterio que Reserva — invariante 21 del Domain Model).
- **Auditoría:** sí.

| Campo | Tipo | Nulo | Descripción |
|---|---|---|---|
| `id` | UUID | No | PK |
| `contacto_id` | UUID (FK `contactos.id`) | No | — |
| `origen` | UUID (FK `catalogo_valores`, tipo `origen_lead`) | No | WhatsApp, Web, Instagram, Referido, Cartel, Facebook Marketplace, MercadoLibre, Tokko, Colega, etc. — catálogo abierto y ampliable |
| `estado` | UUID (FK `catalogo_valores`, tipo `estado_lead`) | No | Semilla inicial: NUEVO, CONTACTADO, CALIFICANDO, ACTIVO, PROPUESTA, NEGOCIACION, CONVERTIDO, PERDIDO, PAUSADO (`01_5_DOMAIN_MODEL.md` v1.4) — el conjunto exacto y sus transiciones válidas son una regla de negocio de la capa de Aplicación, no de este documento |
| `prioridad` | UUID (FK `catalogo_valores`, tipo `prioridad_lead`) | Sí | Frío/tibio/caliente — opcional, tal como se aprobó ("si se justifica") |
| `agente_asignado_id` | UUID (FK `usuarios.id`) | Sí | Puede quedar sin asignar hasta la triage |
| `motivo_perdida` | UUID (FK `catalogo_valores`, tipo `motivo_perdida_lead`) | Sí | Se espera completo cuando `estado` = Perdido — regla de Aplicación, ver sección 29.9 sobre qué queda en constraint vs. Aplicación |
| `cerrado_at` | TIMESTAMPTZ | Sí | Momento en que pasó a Convertido o Perdido; nulo mientras esté abierto o pausado |
| *(+ columnas estándar §3.2)* | | | |

- **PK:** `id`. **FK:** `contacto_id`, `origen`, `estado`, `prioridad`, `motivo_perdida`, `agente_asignado_id`.
- **No se agrega ninguna restricción de unicidad por Contacto** — un Contacto puede tener varios Leads simultáneamente activos (decisión explícita de la Etapa 1: "no imponemos un solo Lead activo por Contacto").
- **Índices:** `(contacto_id)`; `(agente_asignado_id, estado)`; `(estado) WHERE cerrado_at IS NULL` (parcial, Leads abiertos — el caso de uso más frecuente de un tablero comercial).

### 29.2 `consultas` y `consulta_caracteristicas`

- **Por qué existe:** entidad derivada Consulta — necesidad concreta y temporal expresada por un Contacto, con o sin Lead asociado (`01_5_DOMAIN_MODEL.md` v1.4 §2, invariante 22).
- **Relaciones:** `contacto_id` → `contactos` (obligatoria); `lead_id` → `leads` (**nullable**, puede completarse después de creada la Consulta, nunca al revés); `oferta_id` → `ofertas` (**nullable**, referencia de lectura/asociación, `01_SYSTEM_ARCHITECTURE.md` v1.4 §7.5 — ver sección 29.6); `mensaje_origen_id` → `mensajes` (nullable, trazabilidad hacia el mensaje puntual que la originó, cuando existe).
- **Simplificación deliberada frente al modelo conceptual:** `01_5_DOMAIN_MODEL.md` v1.4 permite que una Consulta se origine en "el o los Mensajes" (plural). Este documento modela una única referencia (`mensaje_origen_id`) por pragmatismo — cubre el caso real (un mensaje puntual dispara la extracción) sin construir una tabla de asociación N:M que hoy no tiene un caso de uso confirmado. Si el negocio confirma que necesita trazar varios mensajes de origen por Consulta, se agrega `consulta_mensajes` (Patrón D) sin romper nada de lo aquí definido — queda anotado como riesgo (sección 29.13).
- **Campos de demanda:** se convierten en columnas concretas y tipadas (no JSON, no EAV) porque el futuro motor de matching (Fase 4, sección 29.11) necesita compararlas, ordenarlas y filtrarlas con índices reales — un valor dentro de un JSON no es indexable ni comparable con la misma eficiencia.
- **`ubicacion_buscada` queda como `TEXT` libre**, no como Catálogo de zonas: la Propiedad ya usa `direccion_barrio`/`direccion_zona` como texto libre (sección 6), y gobernar "zona buscada" como catálogo exigiría primero gobernar "zona de la Propiedad" como catálogo — cambio que no se pidió y que excede el alcance de esta revisión. Se deja como riesgo anotado (sección 29.13), no como decisión tomada.
- **Historización de la necesidad (lo pedido en el punto 6 del pedido):** se resuelve **reutilizando `auditoria`, sin tabla ni Patrón B nuevo**. La distinción de negocio ya la diste vos mismo (Etapa 1, punto 3):
  - **Corrección/aclaración sobre la misma necesidad** → `UPDATE` de la fila de `consultas` → capturado automáticamente por `auditoria` (`valor_anterior`/`valor_nuevo`, Patrón G ya existente) — el valor previo nunca se pierde.
  - **Evolución significativa dentro del mismo proceso comercial** → **nueva fila** en `consultas`, mismo `lead_id`.
  - **Oportunidad distinta** → nuevo `lead_id` + nueva fila en `consultas`.
  Esta distinción es de negocio (capa de Aplicación), no expresable ni debida expresarse como constraint de esquema.
- **Eliminación:** nunca. **Auditoría:** sí, con especial atención al punto anterior.

| Campo | Tipo | Nulo | Descripción |
|---|---|---|---|
| `id` | UUID | No | PK |
| `contacto_id` | UUID (FK `contactos.id`) | No | — |
| `lead_id` | UUID (FK `leads.id`) | Sí | Nullable — invariante 22 |
| `mensaje_origen_id` | UUID (FK `mensajes.id`) | Sí | Trazabilidad opcional (ver simplificación arriba) |
| `oferta_id` | UUID (FK `ofertas.id`) | Sí | Referencia de lectura/asociación (sección 29.6) — **interés explícito**, nunca un match calculado (ver sección 29.11) |
| `fecha` | DATE | No | Fecha de la necesidad expresada — distinta de `created_at` (fecha de carga en el sistema), relevante especialmente para Consultas reconstruidas desde un historial importado |
| `canal_origen` | UUID (FK `catalogo_valores`, tipo `canal_comunicacion`) | Sí | Puede heredarse del `mensaje_origen_id` o cargarse manualmente si no hay Mensaje |
| `operacion_buscada` | UUID (FK `catalogo_valores`, tipo `operacion_buscada`) | Sí | compra / alquiler / alquiler_temporario |
| `presupuesto_monto` | NUMERIC(14,2) | Sí | VO Monto (parte 1) |
| `presupuesto_moneda` | UUID (FK `catalogo_valores`, tipo `moneda`) | Sí | VO Monto (parte 2) — mismo catálogo `moneda` ya existente |
| `ubicacion_buscada` | TEXT | Sí | Texto libre (ver nota arriba) |
| `ambientes`, `dormitorios`, `banos` | SMALLINT | Sí | Valor expresado por el Contacto — la semántica de "mínimo" vs. "exacto" la resuelve la Aplicación/matching, no el esquema |
| `superficie_m2` | NUMERIC(8,2) | Sí | — |
| `cochera` | BOOLEAN | Sí | `NULL` = sin preferencia informada (tri-estado real, no un booleano forzado a `false`) |
| `observaciones` | TEXT | Sí | — |
| `estado` | UUID (FK `catalogo_valores`, tipo `estado_consulta`) | No | NUEVA, EN_ANALISIS, ACTIVA, SATISFECHA, CANCELADA, ARCHIVADA — mismo criterio de Catálogo que `leads.estado` |
| `proxima_accion` | TEXT | Sí | Descriptivo simple — **no** se modela como referencia a `eventos_agenda`: introducir esa referencia cruzada Comercial→Productividad no fue evaluada ni aprobada con el mismo rigor que Consulta→Oferta (`01_SYSTEM_ARCHITECTURE.md` §7.5); si se confirma esa necesidad, sigue el mismo proceso (documentar antes de implementar) |
| `proxima_accion_fecha` | DATE | Sí | — |
| `proveniencia_campos` | JSONB | Sí | Ver sección 29.10 — proveniencia por campo lógico |
| *(+ columnas estándar §3.2)* | | | |

- **PK:** `id`. **FK:** `contacto_id`, `lead_id`, `mensaje_origen_id`, `oferta_id`, `canal_origen`, `operacion_buscada`, `presupuesto_moneda`, `estado`.
- **Índices:** `(contacto_id)`; `(lead_id) WHERE lead_id IS NOT NULL`; `(estado) WHERE estado NOT IN ('SATISFECHA','CANCELADA','ARCHIVADA')` (parcial, "consultas activas" — requiere resolver los códigos de catálogo concretos en la fase Prisma/SQL, anotado igual que casos análogos de esta misma sección 24 del documento base); `(operacion_buscada, presupuesto_moneda)` para apoyar matching; GIN sobre `proveniencia_campos` solo si el reporting por proveniencia resulta un caso de uso real (no se crea preventivamente).

**`consulta_caracteristicas`** (Patrón D, N:M — mismo estilo que `documento_contactos` etc.):

| Campo | Tipo | Nulo | Descripción |
|---|---|---|---|
| `consulta_id` | UUID (FK `consultas.id`) | No | — |
| `caracteristica_id` | UUID (FK `catalogo_valores.id`, tipo `caracteristica_propiedad`) | No | Mismo catálogo que usa `oferta_caracteristicas` (sección 29.6) — deliberado, es lo que permite comparar demanda y oferta con el mismo vocabulario en el futuro motor de matching |
| `created_at`, `created_by` | — | No/Sí | — |

- **Unicidad:** `UNIQUE (consulta_id, caracteristica_id)`.

### 29.3 `conversaciones`

- **Por qué existe:** entidad derivada Conversación — hilo de comunicación con un Contacto por un canal determinado. **Deliberadamente sin ningún campo, tabla o nombre acoplado a WhatsApp o WASendly** — el canal es un valor de catálogo, no una tabla ni un tipo especial.
- **Relaciones:** `contacto_id` → `contactos` (obligatoria).
- **Deduplicación (punto 11 del pedido):** esta tabla **no** usa nombre de archivo, `saved_name` ni nombre del Contacto como identidad — su PK es un UUID propio, igual que cualquier otra tabla del sistema. La idempotencia de "no crear la misma Conversación dos veces al reimportar" es responsabilidad de `importacion_items` (sección 29.9), no de esta tabla ni de un `UNIQUE` sobre `(contacto_id, canal)` — ese `UNIQUE` sería incorrecto para canales que sí admiten varios hilos simultáneos con el mismo Contacto (ej. varios asuntos de email); para WhatsApp 1:1, en la práctica solo existirá una Conversación por Contacto porque la fuente actual (WASendly) exporta un único hilo por número, pero eso es una propiedad de la fuente, no una regla que deba imponerse en el esquema.
- **Eliminación:** nunca. **Auditoría:** sí (creación/modificación) + lectura, ver sección 29.5.

| Campo | Tipo | Nulo | Descripción |
|---|---|---|---|
| `id` | UUID | No | PK |
| `contacto_id` | UUID (FK `contactos.id`) | No | — |
| `canal` | UUID (FK `catalogo_valores`, tipo `canal_comunicacion`) | No | WhatsApp, llamada, email, reunión, nota interna — ampliable sin migración |
| `referencia_externa` | TEXT | Sí | ID de hilo de una fuente externa, cuando exista (ej. una futura API de WhatsApp Business); `NULL` en la importación actual porque WASendly no provee uno |
| *(+ columnas estándar §3.2)* | | | |

- **Índices:** `(contacto_id, canal)`.

### 29.4 `mensajes`

- **Por qué existe:** entidad derivada Mensaje — comunicación puntual, inmutable, dentro de una Conversación.
- **Relaciones:** `conversacion_id` → `conversaciones` (obligatoria); `remitente_usuario_id` → `usuarios` (**nullable, nunca inferido** — ver punto siguiente).
- **Sobre el remitente (punto 9 del pedido, regla explícita):** para un mensaje `entrante`, el remitente conceptual es siempre el Contacto de la Conversación (no requiere columna propia). Para un mensaje `saliente` cuyo autor interno no se puede determinar a partir de la fuente (el caso real de los 1:1 de WhatsApp exportados hoy), `remitente_usuario_id` **queda `NULL`** — un `CHECK` de fila lo impide activamente para el caso `entrante` (no puede tener remitente interno), pero no hay ningún mecanismo, trigger ni valor por defecto que complete `remitente_usuario_id` automáticamente con el agente del Lead o del Contacto: eso sería exactamente la "inferencia falsa" que se pidió evitar. Completar este campo, cuando sea posible, es siempre una acción explícita de una persona o de una fuente que sí lo provea.
- **Inmutabilidad (invariante 23):** sin `updated_at`/`updated_by` — mismo criterio ya usado en `contrato_eventos`/`documento_version`/`liquidacion_detalle` (tablas append-only de v1.0-v1.1). Se recomienda revocar `UPDATE`/`DELETE` a nivel de rol de base de datos (mismo mecanismo ya recomendado para `auditoria` y `liquidacion_detalle`, §24 punto 6).
- **Origen (importado vs. nativo):** **no se almacena como columna en `mensajes`.** Se deriva por la existencia (o no) de una fila en `importacion_items` con `mensaje_id` igual al de este Mensaje (sección 29.9) — evita duplicar el concepto de "origen" en dos lugares distintos, coherente con `00_6_DATA_PHILOSOPHY.md` §20.4 (dato derivado no se almacena como primario cuando se puede obtener de forma confiable).
- **Adjuntos:** se modela únicamente un indicador de tipo (`tipo_adjunto`), sin tabla de archivos ni vínculo a `documentos` — la fuente actual (export de WhatsApp) no trae ningún archivo real, solo un texto de reemplazo ("📷 Photo"). Si en el futuro una fuente sí provee archivos reales, la extensión natural es asociar `documentos`/`archivos` (ya existentes, sección 18) a un Mensaje puntual — no se construye esa asociación ahora sin un caso de uso real.
- **Eliminación:** nunca, ni siquiera soft — no existe ninguna vía de borrado. **Auditoría:** de creación (no aplica modificación, es inmutable).

| Campo | Tipo | Nulo | Descripción |
|---|---|---|---|
| `id` | UUID | No | PK |
| `conversacion_id` | UUID (FK `conversaciones.id`) | No | — |
| `fecha_hora` | TIMESTAMPTZ | No | Momento real de la comunicación (no el de importación) |
| `direccion` | TEXT + CHECK (`entrante`/`saliente`) | No | Estructural, conjunto fijo — mismo criterio que `movimientos_financieros.tipo` |
| `contenido` | TEXT | Sí | `NULL` si el mensaje es puramente un adjunto sin texto |
| `remitente_usuario_id` | UUID (FK `usuarios.id`) | Sí | Ver nota arriba — nunca inferido |
| `tipo_adjunto` | UUID (FK `catalogo_valores`, tipo `tipo_adjunto_mensaje`) | Sí | foto, contacto, producto, audio, documento, ninguno |
| `identificador_externo` | TEXT | Sí | ID propio de la fuente, cuando exista (no es el caso de WASendly hoy) |
| `created_at`, `created_by` | — | No/Sí | Sin `updated_*` — inmutable |

- **PK:** `id`. **FK:** `conversacion_id`, `remitente_usuario_id`, `tipo_adjunto`.
- **Constraint de fila:** `CHECK (direccion = 'saliente' OR remitente_usuario_id IS NULL)` — impide, a nivel de esquema, que un mensaje entrante tenga un remitente interno asignado. No impide (porque ningún constraint de fila puede impedirlo) que la Aplicación complete mal un `remitente_usuario_id` en un saliente — esa parte sigue siendo disciplina de Aplicación, documentada como límite explícito de este constraint.
- **Índices:** `(conversacion_id, fecha_hora)` — el caso de uso principal, reconstruir el hilo en orden; `(remitente_usuario_id) WHERE remitente_usuario_id IS NOT NULL`.
- **Sobre particionamiento (punto 21 del pedido):** `mensajes` es, igual que `auditoria` y `movimientos_financieros`, una tabla de alto crecimiento potencial. Ninguna de esas dos tablas ya aprobadas está particionada en este documento — aplico el mismo criterio a `mensajes`, no uno distinto: se anota como candidato a particionamiento por rango de `fecha_hora` (mensual o anual) **si el volumen real lo justifica**, decisión de performance diferida (sección 29.13), no una partición que se implemente preventivamente "porque puede crecer" — instrucción explícita del pedido.
- **Idempotencia de importación (punto 10):** no vive acá. Ver sección 29.9 — el hash de deduplicación es responsabilidad de `importacion_items`, no de `mensajes`, precisamente para no acoplar la tabla de dominio a un detalle de una fuente de importación concreta.

### 29.5 Auditoría de lectura de Conversación (extensión de `auditoria`, no tabla nueva)

- El requisito (punto 20 del pedido) es específico: poder saber quién accedió al **contenido de una Conversación** — no una capacidad general de auditar toda lectura de cualquier entidad del sistema.
- **No se crea una tabla `conversacion_accesos`.** Se reutiliza `auditoria` (Patrón G, sección 19), ampliando su `CHECK` de `accion`:

  `accion TEXT + CHECK (accion IN ('create','update','delete','read'))` — antes solo admitía `create`/`update`/`delete`.

  Con una restricción adicional de fila: `CHECK (accion <> 'read' OR entidad_tipo IN ('conversacion','mensaje'))` — impide, a nivel de esquema, que `'read'` se use para cualquier otra entidad del sistema, manteniendo el alcance acotado exactamente al requisito planteado.
- Para una fila con `accion = 'read'`: `valor_anterior` y `valor_nuevo` quedan ambos `NULL` (no hubo cambio de dato), `entidad_id` identifica la Conversación o el Mensaje leído, `usuario_id` identifica quién accedió — la misma estructura ya existente, sin columnas nuevas.
- **Quién escribe esta fila:** la capa de Aplicación, en el caso de uso "ver conversación" — mismo criterio ya establecido para el resto de `auditoria` (§19 punto 6, escritura explícita desde Aplicación, nunca un trigger genérico).
- Esta extensión es aditiva y no rompe ninguna fila ni consulta existente sobre `auditoria` (ampliar un `CHECK` con un valor nuevo no invalida datos previos).

### 29.6 `ofertas` y `oferta_caracteristicas`

- **Por qué existe:** entidad derivada Oferta (`01_5_DOMAIN_MODEL.md` v1.4) — cómo se comercializa una Propiedad en un momento determinado, distinta de su identidad física y de Reserva/Contrato.
- **Relaciones:** `propiedad_id` → `propiedades` (obligatoria). Referenciada opcionalmente desde `consultas.oferta_id` (Comercial → Operación Inmobiliaria, referencia de lectura/asociación, `01_SYSTEM_ARCHITECTURE.md` §7.5 — la única relación de este tipo en todo el sistema; no habilita ningún otro caso sin la misma justificación explícita, tal como esa sección exige).
- **Patrón B, igual mecanismo que `alquiler_condiciones_economicas`/`propiedad_estado_historial`:** una Propiedad puede tener más de una Oferta vigente simultánea, pero nunca dos para la **misma** `operacion` (invariante 24 del Domain Model) — se garantiza con un índice único parcial, sin necesidad de trigger.
- **Eliminación:** nunca — se cierra por estado, igual que Reserva. **Auditoría:** sí.

| Campo | Tipo | Nulo | Descripción |
|---|---|---|---|
| `id` | UUID | No | PK |
| `propiedad_id` | UUID (FK `propiedades.id`) | No | — |
| `operacion` | UUID (FK `catalogo_valores`, tipo `operacion_oferta`) | No | venta / alquiler / alquiler_temporario |
| `precio` | NUMERIC(14,2) | No | VO Monto (parte 1) |
| `moneda` | UUID (FK `catalogo_valores`, tipo `moneda`) | No | VO Monto (parte 2) |
| `estado_publicacion` | UUID (FK `catalogo_valores`, tipo `estado_publicacion_oferta`) | No | activa / pausada / cerrada |
| `codigo_referencia` | TEXT | Sí | Código de publicación; sin `UNIQUE` forzado (podría repetirse entre Ofertas de distinta operación sobre la misma Propiedad según cómo el negocio use sus códigos — no confirmado, ver riesgo) |
| `condiciones_comerciales` | TEXT | Sí | Condiciones libres no cubiertas por el catálogo de características (mismo criterio que `reservas.condiciones`) |
| `vigente_desde` | DATE | No | — |
| `vigente_hasta` | DATE | Sí | Nulo = vigente |
| *(+ columnas estándar §3.2)* | | | |

- **PK:** `id`. **FK:** `propiedad_id`, `operacion`, `moneda`, `estado_publicacion`.
- **Índice único parcial:** `(propiedad_id, operacion) WHERE vigente_hasta IS NULL` — implementa directamente la invariante 24.
- **Índices:** `(propiedad_id)`; `(operacion, estado_publicacion) WHERE estado_publicacion = 'activa'` (parcial — el universo de "oferta disponible" que consultará el futuro matching).

**`oferta_caracteristicas`** (Patrón D, N:M):

| Campo | Tipo | Nulo | Descripción |
|---|---|---|---|
| `oferta_id` | UUID (FK `ofertas.id`) | No | — |
| `caracteristica_id` | UUID (FK `catalogo_valores.id`, tipo `caracteristica_propiedad`) | No | amoblado, acepta mascotas, apto profesional, apto crédito, etc. — mismo catálogo que `consulta_caracteristicas` |
| `created_at`, `created_by` | — | No/Sí | — |

- **Unicidad:** `UNIQUE (oferta_id, caracteristica_id)`.
- **Por qué N:M contra Catálogo y no JSON ni tabla por característica:** las características son un conjunto abierto pero gobernado (se agregan/desactivan con el tiempo, exactamente lo que `catalogo_valores` ya resuelve, sección 20) — un `JSONB` no permitiría gobernar ni desactivar valores en uso (`00_6_DATA_PHILOSOPHY.md` §16.3), y una tabla por característica (`oferta_acepta_mascotas`, `oferta_amoblado`, ...) multiplicaría tablas sin necesidad, exactamente lo que el pedido pidió evitar.

### 29.7 Identificación por teléfono — sin cambiar la identidad de Contacto

- **La unicidad de `contactos` no se toca:** sigue siendo `UNIQUE (tipo_documento, numero_documento)` (sección 5). Este punto era, de los 29, el más explícitamente protegido por el pedido ("NO cambiar esa regla") y se respeta sin excepción.
- **Cambio único y acotado:** se agrega el índice `(telefono) WHERE telefono IS NOT NULL` sobre `contactos` (sección 5, actualizada) — hoy `telefono` es un atributo simple sin índice porque ningún caso de uso lo necesitaba; la importación de WhatsApp sí lo necesita para buscar candidatos.
- **No se agrega `UNIQUE(telefono)`:** dos Contactos legítimamente distintos podrían compartir un teléfono (línea familiar, línea comercial compartida) — forzar unicidad sería una regla de identidad nueva que el modelo conceptual nunca aprobó.
- **No se crea una tabla `contacto_telefonos`** (múltiples teléfonos por Contacto) en esta versión — es exactamente el riesgo ya identificado y diferido en la sección 27, punto 4, de la v1.0 de este documento, antes de que existiera el módulo de CRM. Sigue diferido: no hay una necesidad de negocio confirmada de más de un teléfono por Contacto, más allá de la conveniencia puntual del importador. Si aparece esa necesidad, el Patrón D-lite ya descrito en ese punto sigue siendo la vía.
- **Estrategia de matching (capa de Aplicación, no de esquema):** (1) búsqueda exacta por `telefono` normalizado (E.164) — alta confianza; (2) si no hay coincidencia, búsqueda aproximada por `nombre_completo` vía `pg_trgm` (ya previsto, §24 punto 5); (3) si hay ambigüedad o cero candidatos confiables, el ítem de importación queda `pendiente_revision` (sección 29.9) — nunca se fuerza una asociación automática.
- **Normalización de `telefono`:** se recomienda que la Aplicación almacene siempre el valor normalizado (E.164) al escribir, no un `CHECK` de formato estricto en el esquema — el formato de teléfonos internacionales tiene demasiadas variantes legítimas para un `CHECK` simple y confiable (mismo criterio de pragmatismo ya aplicado en otras partes de este documento a validaciones de formato).

### 29.8 Trazabilidad Lead → Reserva / Contrato

- **Antes de agregar cualquier columna, se revisó si ya existía un camino para esta trazabilidad** (instrucción explícita del pedido) — no existe: `reservas` y `contratos` no tenían, hasta v1.1, ninguna referencia hacia Comercial más allá de `contacto_id`, y esa referencia no permite saber *cuál* Lead concreto originó la operación cuando un mismo Contacto tiene varios Leads simultáneos (v1.4 del Domain Model aprobó exactamente esa posibilidad) — la trazabilidad no puede reconstruirse de forma confiable sin una columna nueva.
- **Decisión de dirección:** `lead_id` se agrega en `reservas` y en `contratos` (Operación Inmobiliaria → Comercial), **no** en `leads` (que no gana ninguna columna hacia Reserva/Contrato). Esto no crea ninguna categoría nueva de relación entre dominios — es el mismo sentido de dependencia que `contacto_id` ya tiene en esas dos tablas desde v1.0. La alternativa (una columna en `leads` apuntando a Reserva/Contrato) sí habría sido una dependencia nueva en el sentido prohibido y **no** se implementó.
- **Ambas columnas son `NULL`-ables sin excepción y sin `UNIQUE`:** un Lead puede no convertirse nunca (quedan en `NULL`); un Lead puede, en teoría, estar referenciado desde más de una Reserva a lo largo del tiempo (una Reserva cae, se intenta con otra Propiedad bajo la misma oportunidad) — no se fuerza cardinalidad 1:1.
- Cumple explícitamente lo pedido: Lead no depende de Reserva/Contrato para existir; Reserva/Contrato no dependen de Lead para existir — ver detalle de columnas en las secciones `reservas`/`contratos` ya actualizadas (sección 6).

### 29.9 `importaciones` e `importacion_items` (dominio Plataforma)

- **Mínimo necesario, no las cuatro tablas evaluadas.** El pedido pedía evaluar `importaciones`/lotes/ítems/errores/resultados y determinar el mínimo real. Se llega a **dos** tablas, no cinco:
  - **`importaciones`** = una corrida/lote (se usan como sinónimos en v1 — no hay caso de uso confirmado hoy de subdividir una corrida en varios lotes independientes; si aparece, se agrega `importacion_lotes` entre ambas tablas sin romper nada).
  - **`importacion_items`** = un ítem de origen procesado (un contacto, una conversación, un mensaje, un grupo). Errores y resultados **no son tablas propias** — son columnas (`resultado`, `error_detalle`) de este mismo ítem, porque un error y un resultado son, conceptualmente, dos posibles desenlaces del mismo hecho ("se procesó este ítem de origen"), no dos hechos distintos.
- **Por qué existen (dominio Plataforma, no Comercial):** son la persistencia del módulo Importaciones ya aprobado (`01_SYSTEM_ARCHITECTURE.md` v1.4 §6) — ejecución técnica genérica, sin conocer el significado de negocio de lo que procesan. Ninguna de las dos es una entidad de `01_5_DOMAIN_MODEL.md` — son infraestructura de un módulo ya aprobado explícitamente, igual que `archivos` (sección 18) es infraestructura del módulo Documentos.

**`importaciones`**

| Campo | Tipo | Nulo | Descripción |
|---|---|---|---|
| `id` | UUID | No | PK |
| `tipo_fuente` | UUID (FK `catalogo_valores`, tipo `tipo_fuente_importacion`) | No | Ej. `whatsapp_wasendly` — catálogo, no `CHECK`, porque se espera que la lista de fuentes crezca (email, formularios web, MercadoLibre, Facebook) sin migración |
| `estado` | TEXT + CHECK (`pendiente`/`procesando`/`completada`/`completada_con_errores`/`fallida`) | No | Estructural — ciclo de vida técnico de un job, no vocabulario de negocio (a diferencia de `leads.estado`) |
| `iniciado_at` | TIMESTAMPTZ | No | — |
| `finalizado_at` | TIMESTAMPTZ | Sí | — |
| `iniciado_por` | UUID (FK `usuarios.id`) | No | Usuario real o el usuario técnico sintético ya usado por procesos en segundo plano (§19 punto 3) |
| `metadata_fuente` | JSONB | Sí | Detalles propios de la fuente: herramienta (`WASendly`), fecha del export, rango de cobertura temporal, y **explícitamente si representa o no el historial completo** — ver siguiente punto |
| `resumen` | JSONB | Sí | Reporte final: contactos encontrados/nuevos/coincidentes/dudosos, conversaciones, mensajes, ítems sin asociar, errores — de solo lectura, no se recalcula desde `importacion_items` en cada consulta salvo que el volumen lo justifique |
| *(+ columnas estándar §3.2)* | | | |

- **Cumplimiento explícito de `00_6_DATA_PHILOSOPHY.md` §21.4** (no presentar una importación parcial como historial completo): el campo `metadata_fuente.es_historial_completo` es donde ese hecho queda registrado de forma persistente y consultable, no solo como una advertencia de interfaz.
- **Índices:** `(tipo_fuente, iniciado_at)`; `(estado) WHERE estado IN ('pendiente','procesando')` (parcial — jobs en curso).

**`importacion_items`**

| Campo | Tipo | Nulo | Descripción |
|---|---|---|---|
| `id` | UUID | No | PK |
| `importacion_id` | UUID (FK `importaciones.id`) | No | — |
| `tipo_item` | TEXT + CHECK (`contacto`/`conversacion`/`mensaje`/`grupo`) | No | Estructural |
| `origen_hash` | TEXT | No | Hash determinístico del registro de origen, calculado por el adaptador de Infraestructura (WASendly hoy) — mecanismo de idempotencia, ver abajo |
| `clasificacion` | UUID (FK `catalogo_valores`, tipo `clasificacion_importacion`) | Sí | comercial / no_comercial / pendiente_revision — solo aplica a ítems `tipo_item = 'contacto'` |
| `resultado` | TEXT + CHECK (`creado`/`asociado_existente`/`omitido`/`error`) | No | Estructural |
| `contacto_id` | UUID (FK `contactos.id`) | Sí | Si el resultado creó o asoció un Contacto |
| `conversacion_id` | UUID (FK `conversaciones.id`) | Sí | — |
| `mensaje_id` | UUID (FK `mensajes.id`) | Sí | — |
| `error_detalle` | TEXT | Sí | Si `resultado = 'error'` |
| `datos_origen` | JSONB | Sí | Copia liviana del registro de origen relevante — en particular para ítems `no_comercial`/`pendiente_revision`, de forma que la información **no se pierda silenciosamente** aunque no se cree un Contacto (punto 13 del pedido) |
| *(+ columnas estándar §3.2 — `updated_at`/`updated_by` sí aplican acá, a diferencia de otras tablas append-only: un ítem `pendiente_revision` se resuelve más tarde por una persona, y eso es una modificación real)* | | | |

- **PK:** `id`. **FK:** `importacion_id`, `clasificacion`, `contacto_id`, `conversacion_id`, `mensaje_id`.
- **Idempotencia (punto 10 del pedido) — la pieza central de esta sección:** `UNIQUE (importacion_id, origen_hash)`. Esto garantiza que reprocesar la **misma corrida** (ej. tras un fallo parcial y un reintento) no duplique ítems ya procesados, sin imponer ninguna restricción sobre el contenido de `mensajes` — es exactamente la distinción pedida: *"un mecanismo idempotente para la importación"* sin *"una constraint artificial que impida dos mensajes legítimos idénticos"*. Dos mensajes de contenido idéntico enviados en momentos distintos producen registros de origen distintos (distinta posición en el archivo fuente, o distinto timestamp) y por lo tanto distinto `origen_hash` — nunca colisionan.
- **Reimportar el mismo archivo como una corrida nueva** (una segunda `importación` distinta del mismo export) no está bloqueado por esta `UNIQUE` (que es por `importacion_id`) — se resuelve como lógica de Aplicación: antes de iniciar una importación nueva, consultar si el `origen_hash` de sus ítems ya apareció en una importación previa y advertir al usuario, sin impedirlo de forma rígida (podría ser una recarga intencional).
- **Clasificación comercial/no comercial (punto 13):** vive en `importacion_items.clasificacion`, **nunca** en `contactos` — la entidad Contacto no se "contamina" con un concepto que solo tiene sentido en el momento de la importación (`00_6_DATA_PHILOSOPHY.md` §1.1, un dato pertenece a la tabla cuyo significado de negocio representa). Un ítem `no_comercial` nunca genera fila en `contactos`; uno `pendiente_revision` tampoco, hasta que una persona lo resuelve (actualizando `clasificacion` y, si corresponde, completando `contacto_id`).
- **Índices:** `(importacion_id, origen_hash)` (ya cubierto por la `UNIQUE`); `(clasificacion) WHERE clasificacion = 'pendiente_revision'` (parcial — la bandeja de revisión pendiente); `(contacto_id) WHERE contacto_id IS NOT NULL`.

### 29.10 Proveniencia de Consulta — decisión A vs. B, documentada

Comparación explícita, como se pidió:

| | **A. JSONB en `consultas.proveniencia_campos`** | **B. Tabla normalizada `consulta_campo_valor` (EAV)** |
|---|---|---|
| Consultas futuras (matching) | No las toca — el matching usa las columnas tipadas de `consultas`, no el JSON | El valor real tendría que vivir en una columna `TEXT` genérica, perdiendo tipo (`NUMERIC`, `SMALLINT`) e indexabilidad real para matching |
| Reporting | Soportado con `GIN` + operadores `@>` de Postgres si aparece un caso de uso real; no optimizado por defecto, pero no bloqueado | Naturalmente mejor para "cuántos campos en estado X", pero ese reporting no fue pedido como caso de uso confirmado |
| Auditoría | El propio cambio de proveniencia queda cubierto por `auditoria` al hacer `UPDATE` de la fila de `consultas` (igual que cualquier otro campo) | Cada fila de la tabla EAV sería auditada por separado — más aparato para el mismo resultado |
| Performance | Una sola fila por Consulta, sin `JOIN` adicional para renderizarla completa (el caso de uso más frecuente) | Requiere `JOIN`/agregación para reconstruir una Consulta completa con toda su proveniencia |
| Evolución | Agregar un campo nuevo con proveniencia no requiere migración | Igual de flexible en ese aspecto puntual |
| Consistencia con el documento | Mismo patrón ya usado en `auditoria.valor_*` y `contrato_eventos.detalle` (Patrón semiestructurado ya aprobado, §3.4/§24 punto 4) | Repite el patrón EAV que la sección 10 de este mismo documento **ya rechazó explícitamente** para asociaciones genéricas, por razones análogas |
| Complejidad | Baja — una columna | Alta — una tabla nueva, tipos perdidos, JOIN permanente |

**Decisión: A.** `consultas.proveniencia_campos JSONB`, con la forma:

```
{ "<nombre_de_campo>": { "origen": "HUMAN_CONFIRMED | IMPORTED | AI_EXTRACTED | AI_INFERRED | PENDING",
                          "confirmado_por": "<usuario_id o null>",
                          "confirmado_en": "<timestamp o null>" } }
```

- Solo se incluyen claves para los campos que efectivamente tuvieron alguna vez un origen automatizado — una Consulta cargada íntegramente a mano por un agente puede tener `proveniencia_campos = NULL` sin que eso sea un error (`00_6_DATA_PHILOSOPHY.md` §18.6, "se aplica donde exista una necesidad de negocio concreta").
- La validación de que `origen` sea uno de los cinco valores reconocidos es responsabilidad de la capa de Aplicación, no un `CHECK` de Postgres sobre claves anidadas de JSON — mismo nivel de rigor que ya se acepta hoy para `auditoria.valor_anterior`/`valor_nuevo` (JSONB sin esquema forzado a nivel de motor).
- El **valor anterior de un campo cuando cambia su proveniencia** (pedido explícito: "eventualmente valor anterior... para auditoría/historial") no se duplica dentro de este JSON — ya vive en `auditoria.valor_anterior` cuando se actualiza la fila completa de `consultas`, evitando dos fuentes de verdad para el mismo hecho.

### 29.11 Matching — qué queda preparado y qué explícitamente no

- **Preparado:** columnas tipadas y comparables en `consultas` (operación, presupuesto+moneda, ubicación, ambientes, dormitorios, baños, superficie, cochera) y en `ofertas` (operación, precio+moneda, estado de publicación) + características compartidas vía el mismo catálogo (`caracteristica_propiedad`) desde ambos lados (`consulta_caracteristicas`/`oferta_caracteristicas`) — exactamente lo necesario para que un futuro proceso compare *hard constraints* (operación, presupuesto, zona, dormitorios mínimos) y *soft preferences* (cochera, características) sin rediseñar el esquema.
- **Explícitamente NO implementado ahora** (instrucción directa del pedido):
  - Ningún algoritmo de scoring.
  - Ninguna tabla `matching_resultados`/`matching_score` — un match calculado por un futuro proceso **no se persiste** por defecto; se calcula en el momento de la consulta (o se cachea de forma transitoria fuera de Postgres, ej. Redis, si el performance lo exige — decisión de infraestructura futura, no de este documento).
- **Distinción que sí queda modelada, tal como se pidió:**
  - **Interés explícito** ("el cliente preguntó específicamente por esta oferta") → `consultas.oferta_id`, una fila persistente, con sentido de negocio propio, independiente de cualquier algoritmo.
  - **Match calculado** ("el algoritmo considera que esta oferta coincide") → no tiene tabla propia; si en el futuro se aprueba persistir un historial de sugerencias (por ejemplo, para poder explicar "por qué le sugerimos esto"), es una decisión nueva a documentar primero en `01_5_DOMAIN_MODEL.md` (probablemente una entidad "Sugerencia de Match" propia de Comercial, referenciando `consultas`/`ofertas` con el mismo mecanismo de referencia de lectura ya aprobado) — no algo que este documento anticipe sin esa aprobación.

### 29.12 Revisión cruzada v1.2

| Documento | Verificación | Resultado |
|---|---|---|
| `00_PROJECT_VISION.md` v1.3 | Módulo CRM (§4.1, §8.1 módulos 14-15); aclaración envío vs. importación (§4.2) | ✅ Coherente — ninguna tabla implementa envío automatizado; `importaciones`/`importacion_items` son estrictamente de importación histórica de solo lectura hacia el sistema |
| `00_5_PRODUCT_PHILOSOPHY.md` | §18 punto 6 — proveniencia visible en UI | ✅ Coherente — `proveniencia_campos` provee exactamente los datos que esa regla de interfaz necesita mostrar; este documento no diseña la UI, solo los datos que la soportan |
| `00_6_DATA_PHILOSOPHY.md` | §9 (Mensaje ≠ Documento); §18.6 (proveniencia por campo); §21 (Conversación/Mensaje) | ✅ Coherente — ninguna tabla nueva se modela como Documento; el mecanismo de proveniencia de la sección 29.10 traduce exactamente §18.6 |
| `01_SYSTEM_ARCHITECTURE.md` v1.4 | §5-6 (CRM en Comercial, Oferta en Operación Inmobiliaria, Importaciones en Plataforma); §7.5 (referencia de lectura) | ✅ Coherente — `consultas.oferta_id` es la única instancia de referencia de lectura del sistema, tal como esa sección la define y acota; `reservas.lead_id`/`contratos.lead_id` usan el sentido de dependencia ya existente, no una referencia de lectura nueva |
| `01_5_DOMAIN_MODEL.md` v1.4 | Lead, Consulta, Conversación, Mensaje, Oferta; invariantes 21-26 | ✅ Cada entidad, cada relación y cada invariante tiene traducción explícita a tabla/constraint en esta sección |

**Ninguna tabla de v1.0-v1.1 fue modificada de forma incompatible.** Los únicos cambios sobre tablas existentes son: columnas nuevas y nullable en `propiedades`, `reservas`, `contratos`; un índice nuevo en `contactos`; y una ampliación aditiva de un `CHECK` en `auditoria`. No se tocó ninguna tabla del dominio Financiero.

### 29.13 Riesgos y decisiones pendientes específicos de v1.2

Mismo criterio que la sección 27 (no resueltos acá, documentados para la fase de implementación o para una decisión de negocio pendiente):

15. **`consulta_mensajes` (N:M)** — si el negocio confirma que una Consulta necesita trazar más de un Mensaje de origen, se agrega esta tabla (Patrón D) sin romper `consultas.mensaje_origen_id`, que puede convivir o deprecarse según se decida en ese momento.
16. **Gobernanza de `ubicacion_buscada` como texto libre vs. catálogo de zonas** — hoy es `TEXT`, igual que `direccion_barrio`/`direccion_zona` de Propiedad; si el negocio confirma que necesita zonas gobernadas para un matching más estricto, es un cambio conjunto sobre Propiedad y Consulta, no solo sobre esta última.
17. **Particionamiento de `mensajes`** — candidato por rango de `fecha_hora`, no implementado, mismo criterio ya aplicado a `auditoria`/`movimientos_financieros` en v1.0-v1.1. A revisar con volumen real.
18. **Reporting sobre `proveniencia_campos`** — si aparece un caso de uso confirmado de reportar por proveniencia a escala, evaluar un índice `GIN` (no descartado, solo no creado preventivamente).
19. **`codigo_referencia` de Oferta sin `UNIQUE`** — si el negocio confirma un formato de código único por publicación, se agrega la constraint después.
20. **Semántica de "mínimo" vs. "exacto" en `ambientes`/`dormitorios`/`banos`/`cochera` de Consulta** — el esquema guarda el valor informado; si el negocio necesita distinguir explícitamente "hasta", "desde" o "exacto" como parte del dato (no solo de la lógica de matching), requiere columnas adicionales (ej. `_min`/`_max`) — no confirmado como necesidad real todavía.
21. **`estado_lead`/`estado_consulta`/`estado_publicacion_oferta`: transiciones válidas** — modelados como Catálogo (valor gobernado), pero **qué transición es válida desde qué estado** es una regla de la capa de Aplicación, no de este documento ni de la base de datos — mismo criterio ya aplicado a Reserva en v1.0.
22. **Multi-agencia y CRM** — fuera de alcance de la v1 (`00_PROJECT_VISION.md` §10.4); ninguna tabla de esta sección asume una única agencia de forma más rígida que el resto del sistema ya aprobado, pero tampoco se verificó activamente ese caso, porque no es un requisito de esta etapa.

Ninguno de estos ocho puntos es una contradicción con los documentos aprobados — son decisiones de implementación o de negocio explícitamente diferidas, mismo criterio que la sección 27.

---

## 30. Cierre de la Etapa 2

**`docs/02_DATABASE_DESIGN.md` queda en `v1.2`, `Draft — Ready for Final Review`.**

No se continúa con `schema.prisma`, NestJS, endpoints ni ningún código hasta recibir aprobación explícita de este diseño — instrucción reiterada del pedido, respetada en su totalidad. Esta sección y la 29 son el único contenido nuevo; ninguna sección 1-28 fue reescrita, solo ampliada puntualmente donde se indicó explícitamente (secciones 4, 5, 6, 19 — mapa maestro, `contactos`, `propiedades`/`reservas`/`contratos`, `auditoria`).

---

## 31. Cierre de la microfase de definición de negocio del vertical slice *(v1.3)*

**`docs/02_DATABASE_DESIGN.md` queda en `v1.3`, aprobado para el primer vertical slice.**

Aprobación explícita recibida para implementar: Prisma schema, migración, módulos NestJS y frontend de `AsignacionRol`, `Titularidad`, `Contrato` (con `deposito_importe`/`deposito_moneda`/`comision_porcentaje`), `ContratoParte`, `ContratoEvento`, `Alquiler` y `AlquilerCondicionEconomica` — todas ya diseñadas desde v1.0-v1.2, sin cambios de fondo en este cierre. Se agrega, como hallazgo crítico resuelto durante la definición de negocio, la entidad **Gasto** (`gastos` + `liquidacion_detalle_gastos` + `movimientos_financieros.gasto_id`, sección 17-ter) — **fuera del alcance de implementación de este vertical slice** (no hay Cobranza/Gasto/Liquidación/Tesorería en este slice), pero diseñada ahora para que Alquiler quede preparado para conectarse con Cobranza → Gasto → Liquidación → Tesorería sin rediseño posterior.

---

## 32. Cierre de las decisiones de negocio de Financiero *(v1.4)*

**`docs/02_DATABASE_DESIGN.md` queda en `v1.4`, aprobado.** Cierra, junto con `01_5_DOMAIN_MODEL.md` v1.6, las cuatro decisiones de negocio y las tres lagunas de diseño identificadas por `01_6_FINANCIERO_DOMAIN_VALIDATION.md`:

| # | Punto cerrado | Resolución | Dónde queda |
|---|---|---|---|
| 1 | Comisión: ¿sobre devengado o cobrado? | Sobre lo **efectivamente cobrado** del período | Sección 7 (`liquidaciones`), invariante 29 del Domain Model |
| 2 | Gasto compartido | Modelo conceptual generalizado a reparto porcentual; primer slice acotado a 0/100 por `CHECK`, ampliable sin migración | Sección 7 (`gastos`), 17-ter; VO "Reparto de responsabilidad económica" del Domain Model |
| 3 | ¿Cartera con saldo negativo? | Nunca — trigger de rechazo | Sección 7 (`carteras`), 24; invariante 28 del Domain Model |
| 4 | Cambios de titularidad/condición económica a mitad de período | Liquidaciones más cortas con composición de titularidad constante, sin mecanismo de "tramos" nuevo; condición económica ya versionada alcanza para el cálculo de devengado en lectura | Sección 7 (`liquidaciones`), invariante 32 del Domain Model |
| Laguna A | `cobranzas` sin período devengado | Columna `periodo_devengado`, distinta de `fecha_cobro` | Sección 7 (`cobranzas`) |
| Laguna B | `liquidaciones` sin estado "transferida" | Estado `pagada` + `movimiento_id` | Sección 7 (`liquidaciones`) |
| Laguna C | Sin snapshot de % de titularidad aplicado | Tabla nueva `liquidacion_detalle_titularidad` | Sección 7 |
| Corrección | Invariante de co-titularidad matemáticamente incorrecta (exigía que los netos sumaran el 100%) | Reemplazada por una invariante correcta sobre `total_bruto` | Invariante 32 del Domain Model, nota de revisión cruzada v1.6 |

No queda ninguna **DECISIÓN PENDIENTE DEL NEGOCIO** abierta sobre Financiero. Quedan dos detalles de implementación explícitamente diferidos a la capa de Aplicación, ninguno de negocio: el prorrateo día-a-día de una Cobranza que cae a caballo entre dos tramos de titularidad (sección 27, punto 10-bis) y el cálculo del reintegro proporcional al Inquilino cuando se habilite el reparto compartido de Gasto (sección 17-ter, punto 3).

**Con este cierre, el dominio Financiero de Bancora queda funcionalmente definido y documentado.** Recién ahora está habilitado el diseño técnico (schema Prisma, migraciones, módulos NestJS, frontend) — ninguno de los tres documentos que participaron de esta microfase (`01_5_DOMAIN_MODEL.md` v1.6, `01_6_FINANCIERO_DOMAIN_VALIDATION.md`, este documento v1.4) lo autoriza por sí solo hasta este punto.

---

*Fin del documento 02_DATABASE_DESIGN.md — v1.5, aprobado. Este documento rige, junto con `00_PROJECT_VISION.md`, `00_5_PRODUCT_PHILOSOPHY.md`, `00_6_DATA_PHILOSOPHY.md`, `01_SYSTEM_ARCHITECTURE.md` y `01_5_DOMAIN_MODEL.md` v1.6, como base obligatoria para el schema Prisma y la implementación que le sigue.*
