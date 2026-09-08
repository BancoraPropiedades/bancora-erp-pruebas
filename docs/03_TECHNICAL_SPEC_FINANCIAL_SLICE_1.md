# 03 · Especificación Técnica — Slice 1: Cartera + Movimiento Financiero

| | |
|---|---|
| **Documento** | 03_TECHNICAL_SPEC_FINANCIAL_SLICE_1.md |
| **Tipo** | Especificación técnica (no funcional) — primer documento de la serie `03_*` |
| **Producto** | ERP/CRM Inmobiliario — Bancora Propiedades |
| **Depende de** | `01_5_DOMAIN_MODEL.md` v1.6, `01_6_FINANCIERO_DOMAIN_VALIDATION.md` (cerrado), `02_DATABASE_DESIGN.md` v1.4, `01_SYSTEM_ARCHITECTURE.md`, y el código real de `apps/api` al 2026-09-07 |
| **Audiencia** | Quien implemente Slice 1 (puede ser una sesión distinta de la que definió el negocio) |
| **Estado** | **IMPLEMENTED** (2026-09-07) — implementación real ejecutada sobre esta especificación. Ver "Cierre de implementación" al final del documento para el detalle completo, diferencias encontradas y evidencia de verificación. |

> Este documento no reabre ninguna decisión de negocio. Todo lo que dice sobre Cartera y Movimiento Financiero es una traducción a decisiones técnicas concretas de lo ya cerrado en `01_5_DOMAIN_MODEL.md` v1.6 y `02_DATABASE_DESIGN.md` v1.4. Donde una decisión es puramente técnica (un patrón de NestJS, un mecanismo de lock de Postgres, un nombre de endpoint), este documento la toma y la justifica. Donde una pregunta requeriría inventar una regla de negocio nueva, no la resuelve — queda en la sección S.

---

## A. Auditoría del código actual relevante

Código real leído en `apps/api` antes de especificar nada (ningún archivo fue modificado):

- **`FinancieroModule` está vacío a propósito** (`domains/financiero/financiero.module.ts`, `@Module({})`). Las carpetas `domain/`, `application/`, `infrastructure/` ya existen con `.gitkeep` — el layout de tres capas ya está decidido por convención de repo (`domains/financiero/README.md`): `domain/` sin NestJS ni Prisma, `application/` casos de uso, `infrastructure/` HTTP + persistencia. Slice 1 llena esas tres carpetas, no las reestructura.
- **Prisma 6.1.0.** El schema actual (`apps/api/prisma/schema.prisma`) no tiene ninguna tabla de Financiero — Cartera/MovimientoFinanciero/etc. no existen todavía, confirmando lo que dice el propio comentario de cabecera del schema ("Explícitamente NO se implementan todavía... Cartera, MovimientoFinanciero...").
- **Convención de modelos** ya establecida y sin excepciones en las 24 tablas existentes: modelo Prisma `PascalCase` singular ↔ tabla `snake_case` plural (`@@map`), campo `camelCase` ↔ columna `snake_case` (`@map`); `id String @id @default(uuid()) @db.Uuid`; timestamps `createdAt`/`updatedAt DateTime @db.Timestamptz(6)` (`updatedAt` con `@updatedAt`); `createdBy`/`updatedBy String? @db.Uuid` como **UUID crudo, sin relación Prisma hacia `Usuario`** (nunca se ve un `@relation` en esas dos columnas en ningún modelo existente) — es una convención deliberada, no un olvido.
- **Dinero:** siempre `Decimal @db.Decimal(14,2)` (`Contrato.depositoImporte`, `Oferta.precio`, `Consulta.presupuestoMonto`) — nunca `Float`. Porcentajes: `Decimal @db.Decimal(5,2)` (`Titularidad.porcentaje`) o `Decimal @db.Decimal(7,4)` (`Contrato.comisionPorcentaje`, más precisión porque una comisión puede llevar decimales finos). Slice 1 reutiliza ambas escalas tal cual, sin inventar una tercera.
- **Enum de Prisma vs. Catálogo (`CatalogoValor`)** — el schema real ya aplica exactamente el criterio de `02_DATABASE_DESIGN.md` §25.6: `enum` nativo solo para conjuntos verdaderamente estructurales y cerrados (`TipoContrato`, `DireccionMensaje`, `AccionAuditoria`, `EstadoImportacion`); todo lo demás (moneda, tipo de propiedad, roles, índice de actualización) es una fila de `CatalogoValor` referenciada por FK. Slice 1 sigue el mismo criterio (sección J).
- **Invariantes cross-row se validan hoy exclusivamente en Aplicación, nunca con trigger de Postgres.** `TitularidadesService.sumaVigente()` sí valida la suma de porcentajes ≤ 100% (invariante 14), pero lo hace leyendo filas y sumando en TypeScript, no con un `EXCLUDE`/trigger — el propio comentario del schema lo llama "refuerzo diferido" (`docs/02_DATABASE_DESIGN.md §27.3`). **Esta es la primera vez que este repositorio necesita, de verdad, protección a nivel de motor** — el pedido explícito de esta etapa ("no alcanza con validarlo únicamente en un service") es correcto y no tiene precedente que copiar; sección F lo resuelve desde cero.
- **Transacciones:** `prisma.$transaction(async (tx) => {...})` es el único patrón usado (`TitularidadesService.crear`, `ContratosService.crear`, `AlquileresService.activar`) — nunca transacciones interactivas con locks explícitos todavía. Slice 1 es el primero en necesitar `SELECT ... FOR UPDATE` dentro de la transacción.
- **Auditoría:** `AuditService.record()` (inyectado, nunca instanciado a mano) escribe en la tabla `auditoria` sin relanzar si falla — un fallo de auditoría nunca tumba la operación de negocio. `AuditModule` **no es `@Global()`** — cada módulo de dominio que llama a `AuditService` debe importarlo explícitamente (bug real ya encontrado y corregido en `ComercialModule`/`OperacionInmobiliariaModule` en una sesión anterior) — `FinancieroModule` deberá importarlo también, o el arranque fallará de la misma forma exacta en que ya falló antes.
- **Auth/permisos — estado real, no aspiracional:** `JwtAuthGuard` + `RolesGuard` están registrados globalmente (`APP_GUARD` en `app.module.ts`), pero **todos los controllers existentes están marcados `@Public()`** porque no existe todavía un login real (`Usuario` no tiene contraseña ni endpoint de login — ver comentario en `PrismaService`/`JwtStrategy`, "decisión D5"). La identidad del actor humano se resuelve hoy con un mecanismo explícitamente temporal: el header `X-Usuario-Id` vía el decorator `@ActorId()`, que lanza `BadRequestException` si falta. Ningún controller usa `@Roles(...)` todavía — `AccessRole` (`ADMINISTRADOR`/`AGENTE`/`ADMINISTRACION_CONTABLE`) existe como enum pero no está aplicado en ningún endpoint real. Ver sección I y S — Financiero es el primer dominio donde esto pesa de verdad.
- **Catálogo:** `CatalogosService.obtenerId(tipoCodigo, valorCodigo)` es el único mecanismo para resolver un código de catálogo a un id — ningún service concatena códigos como texto libre. `CATALOGO_TIPOS`/`ROL_CONTACTO`/`ROL_EN_CONTRATO`/`ESTADO_LEAD` (en `domains/plataforma/domain/catalogo-tipos.const.ts`) son el lugar donde viven las constantes de código — Slice 1 agrega sus propias constantes ahí, no en `domains/financiero`.
- **Errores de negocio:** siempre excepciones nativas de Nest (`NotFoundException`, `BadRequestException`, `ConflictException`) con mensaje descriptivo en español citando la regla/invariante que la origina — **no existe ningún sistema de código de error machine-readable** (no hay un campo `code` estructurado en ninguna respuesta de error hoy). Ver sección Q.
- **Testing: no existe ningún test en el repositorio.** `apps/api/package.json` no tiene Jest ni ningún framework de test como dependencia, ni un script `test`. `Glob` de `*.spec.ts`/`*.e2e-spec.ts` en todo `apps/api` no encontró nada. Esto no es una omisión de este slice — es el estado real heredado (ya reportado en una sesión anterior, "no test scripts/files exist yet anywhere, no es un fallo, es infraestructura no construida"). Slice 1 es, de hecho, el primer candidato natural para introducir testing de verdad, porque es el primer módulo cuya corrección depende de concurrencia real, no solo de lógica secuencial — ver sección Q.
- **Redis está disponible** (`RedisModule`, `REDIS_CLIENT` inyectable) — hoy sin ningún uso real más que la conexión. Candidato razonable para un cache de idempotencia de lectura rápida, nunca como única fuente de verdad de dinero (sección H).
- **Swagger** se genera automáticamente desde los DTOs/controllers (`main.ts`) — cualquier DTO con decorators de `class-validator` ya documenta el endpoint sin trabajo adicional.

---

## B. Dependencias encontradas

`FinancieroModule` (Slice 1) necesita importar:

| Módulo | Para qué | Misma dirección ya aprobada? |
|---|---|---|
| `AuditModule` | `AuditService` en cada service — **import explícito obligatorio**, no es `@Global()` (ver hallazgo de sección A) | N/A (infraestructura transversal) |
| `PlataformaModule` | `CatalogosService` — resolver `moneda`, y los códigos nuevos de catálogo de esta sección (`tipo_cartera`, `categoria_movimiento_financiero`, `centro_gasto`) | Sí — mismo patrón que Comercial y Operación Inmobiliaria ya usan |
| `ComercialModule` | Validar que `contactoId` existe (Cartera de ámbito personal) y, opcionalmente, que tiene rol Proveedor vigente para `MovimientoFinanciero.contactoId` (no bloqueante en Slice 1, ver sección D) | Sí — Financiero depende de Comercial, nunca al revés (`01_5_DOMAIN_MODEL.md` §11) |
| `OperacionInmobiliariaModule` | Validar que `propiedadId`/`contratoId`/`alquilerId` (columnas de anotación opcional de `MovimientoFinanciero`) existen cuando se informan | Sí — Financiero depende de Operación Inmobiliaria, nunca al revés |

Nada de `ProductividadModule` (Documentos no existe todavía; `comprobante_documento_id` no aplica a `MovimientoFinanciero`/`Cartera` de todos modos, no está en su diseño). Nada de `Redis` como dependencia dura del módulo — es opcional (sección H).

---

## C. Modelo técnico definitivo de Cartera

**Qué representa:** un ámbito financiero con identidad propia — una cuenta bancaria, una caja u otra fuente — de ámbito **empresarial** (de Bancora) o **personal** (de un Contacto). Es el único mecanismo de separación entre dinero de la inmobiliaria y dinero de terceros (`01_5_DOMAIN_MODEL.md` §1). No tiene tenant/organización — el sistema es de una sola inmobiliaria, no multi-tenant (confirmado por `00_PROJECT_VISION.md`, sin ninguna tabla `organizacion`/`tenant` en el schema real).

**Tipos de cartera:** valor de Catálogo (`tipo_cartera`), no un enum de Prisma, porque el negocio puede necesitar agregar tipos sin migración (`cuenta_bancaria`, `caja`, `otro` como semilla inicial) — mismo criterio ya usado para `tipo_propiedad`, `rol_contacto`, etc.

**Identificación:** UUID, igual que toda entidad del sistema. No hay un código humano corto (tipo "CTA-001") en el diseño aprobado — si el negocio lo pide más adelante, es un campo nuevo, no algo que este slice deba anticipar.

**Relación con persona/empresa/propietario:** `contactoId` nullable, obligatorio si y solo si `ambito = 'personal'` (`CHECK` de fila, sección J). Una Cartera empresarial no pertenece a ningún Contacto.

**¿Más de una Cartera por titular?** Sí, sin restricción de cardinalidad — un mismo Contacto puede tener varias Carteras personales (ej. una cuenta bancaria y un efectivo en mano), y Bancora puede tener varias Carteras empresariales (ej. una cuenta y una caja chica). No hay `UNIQUE` sobre `contactoId` ni sobre `ambito` para el caso empresarial.

**Disponibilidad y saldo — NO se persiste.** No existe una columna `saldo` en este modelo, por instrucción explícita y porque contradice `01_5_DOMAIN_MODEL.md` invariante 17 y `00_6_DATA_PHILOSOPHY.md` §20.4. El saldo se calcula siempre así (`CarterasService.calcularSaldo`, sección K):

```
saldo(carteraId) =
    SUM(importe) DE movimientos_financieros WHERE carteraDestinoId = carteraId
  − SUM(importe) DE movimientos_financieros WHERE carteraOrigenId = carteraId
```

Sin filtrar por `tipo` ni por ningún otro campo: un `INGRESO` solo tiene `carteraDestinoId`, un `EGRESO` solo `carteraOrigenId`, una `TRANSFERENCIA` tiene ambas (y por eso resta de una y suma de la otra automáticamente, sin lógica especial), un `AJUSTE` tiene la que corresponda según su signo económico real. **La existencia de una fila "corregida" (referenciada por `ajustaMovimientoId` de otra) no se excluye de esta suma** — la corrección es un movimiento adicional con signo contrario, no un reemplazo; excluir filas "corregidas" de la suma sería, de hecho, el error de doble contabilización que la sección N.2 prohíbe explícitamente. Ver sección G.

### Campos

| Campo | Tipo Prisma | Nulo | Notas |
|---|---|---|---|
| `id` | `String @id @default(uuid()) @db.Uuid` | No | — |
| `ambito` | `AmbitoCartera` (enum Prisma nuevo: `EMPRESARIAL`/`PERSONAL`) | No | Estructural — mismo criterio que `TipoContrato` |
| `contactoId` | `String? @db.Uuid` + `@relation` a `Contacto` | Sí* | *Obligatorio si `ambito = PERSONAL`, prohibido si `EMPRESARIAL` — `CHECK` en migración (Prisma DSL no expresa esta condicionalidad, ver sección J) |
| `tipoId` | `String @db.Uuid` + `@relation` a `CatalogoValor` (nombrada `"CarteraTipo"`) | No | Catálogo `tipo_cartera` |
| `monedaId` | `String @db.Uuid` + `@relation` a `CatalogoValor` (nombrada `"CarteraMoneda"`) | No | Reutiliza el catálogo `moneda` ya existente (`CATALOGO_TIPOS.MONEDA`) — no se crea un catálogo nuevo |
| `nombre` | `String` | No | Ej. "Cuenta Santander Empresarial" |
| `estado` | `EstadoCartera` (enum Prisma nuevo: `ACTIVA`/`INACTIVA`) | No | Estructural, dos valores fijos |
| `createdAt` / `updatedAt` | `DateTime @db.Timestamptz(6)` | No | Estándar |
| `createdBy` / `updatedBy` | `String? @db.Uuid` | Sí | Estándar (UUID crudo, sin `@relation`, mismo criterio que el resto del schema) |

**Sin `deletedAt`.** Una Cartera nunca se elimina (ni soft) si tiene Movimientos — se desactiva vía `estado = INACTIVA` (mismo patrón que `Titularidad`/`AsignacionRol`, que tampoco tienen `deletedAt` y usan su propio campo de vigencia/estado).

**Índices:** `@@index([ambito, contactoId])`, `@@index([estado])`, `@@index([tipoId])`.

---

## D. Modelo técnico definitivo de Movimiento Financiero

**Qué representa:** el hecho de que un ingreso, egreso, transferencia o ajuste ocurrió de verdad — nunca un compromiso (eso es Obligación Financiera, fuera de este slice) ni un cálculo derivado.

### Alcance de columnas de este slice — decisión explícita (ver también sección R)

`02_DATABASE_DESIGN.md` §7 diseña `movimientos_financieros` con columnas de anotación hacia `cobranza_id`, `gasto_id`, `liquidacion_id`, `obligacion_id` y `reserva_id`. **Ninguna de esas cinco tablas existe todavía en Prisma** (Cobranza es Slice 2, Gasto Slice 3, Obligación Financiera Slice 4, Liquidación Slice 5; Reserva sigue sin implementar, fuera de todos los slices financieros). Por instrucción explícita de esta etapa ("no anticipar columnas innecesarias... no romper la integridad referencial por anticipar una entidad no implementada"), **Slice 1 no incluye esas cinco columnas**. Se agregan como migraciones aditivas, una por una, exactamente cuando el slice correspondiente implemente la tabla que referencian — mismo patrón aditivo que ya usó `02_DATABASE_DESIGN.md` en cada una de sus versiones anteriores. Esto significa que la invariante 30 del Domain Model ("toda Cobranza con dinero real tiene un Movimiento vinculado obligatorio") **no es violable ni cumplible todavía en Slice 1** — no hay Cobranza con la que violarla; se vuelve exigible recién en Slice 2, y su especificación técnica le corresponde a la spec de Slice 2, no a esta.

Sí se incluyen ahora `contactoId`, `propiedadId`, `contratoId`, `alquilerId`, `categoriaId`, `centroGastoId`: las cuatro entidades referenciadas (`Contacto`, `Propiedad`, `Contrato`, `Alquiler`) **ya existen** en Prisma, y `categoria`/`centro_gasto` no son tablas nuevas — son valores nuevos del Catálogo ya existente (`02_DATABASE_DESIGN.md` §20, §23.5). No incluirlas ahora sería, en cambio, quitarle a Slice 1 su utilidad real e inmediata (ej. registrar un gasto operativo de oficina categorizado, o un egreso asociado a una Propiedad puntual, cosas que no dependen de que exista todavía Gasto/Cobranza).

### Tipos de movimiento

Enum Prisma estructural `TipoMovimientoFinanciero`: `INGRESO` / `EGRESO` / `TRANSFERENCIA` / `AJUSTE` — conjunto cerrado, invariante 18 del Domain Model lo exige así (transferencia es su propio tipo, nunca dos filas).

### Campos

| Campo | Tipo Prisma | Nulo | Notas |
|---|---|---|---|
| `id` | `String @id @default(uuid()) @db.Uuid` | No | — |
| `tipo` | `TipoMovimientoFinanciero` | No | — |
| `importe` | `Decimal @db.Decimal(14,2)` | No | **Siempre positivo** — el signo lo da `tipo` + cuál columna de cartera está poblada, nunca un importe negativo (ver validación en sección F) |
| `monedaId` | `String @db.Uuid` + `@relation` `CatalogoValor` | No | Catálogo `moneda` |
| `fecha` | `DateTime @db.Date` | No | Fecha del hecho económico (puede diferir de `createdAt`, ej. una carga tardía) |
| `carteraOrigenId` | `String? @db.Uuid` + `@relation` `Cartera` (`"MovimientoCarteraOrigen"`) | Sí* | *Obligatoria según `tipo`, ver `CHECK` sección J |
| `carteraDestinoId` | `String? @db.Uuid` + `@relation` `Cartera` (`"MovimientoCarteraDestino"`) | Sí* | *Ídem |
| `categoriaId` | `String? @db.Uuid` + `@relation` `CatalogoValor` (`"MovimientoCategoria"`) | Sí | Catálogo nuevo `categoria_movimiento_financiero` |
| `centroGastoId` | `String? @db.Uuid` + `@relation` `CatalogoValor` (`"MovimientoCentroGasto"`) | Sí | Catálogo nuevo `centro_gasto` |
| `contactoId` | `String? @db.Uuid` + `@relation` `Contacto` | Sí | Ej. un Proveedor |
| `propiedadId` | `String? @db.Uuid` + `@relation` `Propiedad` | Sí | — |
| `contratoId` | `String? @db.Uuid` + `@relation` `Contrato` | Sí | — |
| `alquilerId` | `String? @db.Uuid` + `@relation` `Alquiler` | Sí | — |
| `concepto` | `String?` | Sí | Descripción libre corta — no reemplaza a `categoriaId`, es texto humano complementario |
| `referenciaExterna` | `String?` | Sí | Ej. número de comprobante bancario/transferencia — trazabilidad hacia afuera del sistema |
| `ajustaMovimientoId` | `String? @db.Uuid` + `@relation` auto-referencia | Sí | Solo si esta fila corrige a otra (sección G) |
| `idempotencyKey` | `String? @unique` | Sí | Ver sección H — `NULL` no colisiona con otro `NULL` en un `UNIQUE` de Postgres, así que múltiples filas sin clave conviven sin problema |
| `responsableId` | `String @db.Uuid` | No | Quién ejecutó el registro — mismo criterio que `cobranzas.responsable_id` (`00_6_DATA_PHILOSOPHY.md` §8.3, "ninguna operación financiera sin responsable identificado"). Hoy es el mismo valor que `createdBy` (viene de `@ActorId()`, sección A) — se dejan como dos columnas igual, porque conceptualmente responden preguntas distintas y el día que exista un actor "sistema" (proceso en segundo plano) podrían divergir |
| `createdAt` | `DateTime @default(now()) @db.Timestamptz(6)` | No | — |
| `createdBy` | `String? @db.Uuid` | Sí | Estándar |

**Sin `updatedAt`/`updatedBy`, sin `deletedAt`, y sin columna `estado`.** Ver sección G — decisión explícita, más estricta que la de `02_DATABASE_DESIGN.md` (que sí listaba un campo `estado registrado/corregido`).

**Índices:** `@@index([carteraOrigenId])`, `@@index([carteraDestinoId])`, `@@index([fecha])`, `@@index([categoriaId])`, `@@index([centroGastoId])`, `@@index([contactoId])`, `@@index([propiedadId])`, `@@index([ajustaMovimientoId])`.

---

## E. Reglas de transferencia

Una transferencia es **una única fila** con `tipo = TRANSFERENCIA`, `carteraOrigenId` y `carteraDestinoId` ambas pobladas y distintas — nunca dos filas (invariante 18 del Domain Model; ver hallazgo de doble conteo en `01_6` sección 16). Se refuerza con el mismo `CHECK` de fila que ya cubre `tipo` (sección J), más un segundo `CHECK` explícito `carteraOrigenId <> carteraDestinoId` — transferirse a sí misma no es un error de negocio distinto, es el mismo `CHECK`.

**Cómo afecta el saldo:** con la fórmula única de la sección C — la Cartera de origen aparece del lado que resta, la de destino del lado que suma, en la misma fila, sin ninguna rama de código especial para `tipo = TRANSFERENCIA`. Esto es, en sí mismo, la garantía de que no hay doble conteo: no existe ningún camino de código que sume el importe dos veces ni que lo pierda.

**Atomicidad — secuencia exacta dentro de una única transacción de Prisma (`prisma.$transaction`, modo interactivo):**

```
BEGIN
  1. Lockear ambas Carteras (origen y destino) en orden determinístico
     por id (ver sección F — evita deadlock) vía SELECT ... FOR UPDATE.
  2. Validar: ambas Carteras existen y están ACTIVA.
  3. Validar: carteraOrigenId <> carteraDestinoId.
  4. Validar: importe > 0.
  5. Calcular saldo actual de la Cartera de origen (con las filas ya
     lockeadas, ninguna otra transacción puede alterarlo entre este
     cálculo y el INSERT).
  6. Validar: saldo suficiente (saldo >= importe).
  7. INSERT del Movimiento Financiero (tipo=TRANSFERENCIA).
  8. Registrar auditoría (fuera de la transacción de negocio si falla no
     debe revertirla — ver sección I).
COMMIT
```

Si cualquier paso 2-6 falla, se lanza la excepción correspondiente (sección N) **antes** de llegar al `INSERT` — Prisma revierte automáticamentela transacción completa al lanzar dentro del callback de `$transaction`, así que nunca existe una transferencia parcialmente aplicada (ni "salió de origen pero no entró a destino": es la misma fila, no dos pasos separados).

---

## F. Reglas de saldo y concurrencia

**La regla de negocio es innegociable** (invariante 28 del Domain Model): ninguna Cartera puede quedar con saldo negativo. Como el saldo nunca se almacena, la única forma de garantizarlo bajo concurrencia es impedir que dos transacciones lean el mismo saldo "viejo" y decidan, cada una por su cuenta, que hay fondos suficientes.

### Mecanismo elegido: `SELECT ... FOR UPDATE` sobre la fila de Cartera, en dos capas

**Capa 1 — Aplicación (obligatoria, primera línea de defensa):** dentro de la transacción interactiva de Prisma, antes de calcular el saldo y antes de insertar el Movimiento, se ejecuta `tx.$queryRaw` con `SELECT id FROM carteras WHERE id = ANY($1) FOR UPDATE` sobre la o las Carteras involucradas. Esto no necesita que `Cartera` tenga una columna `saldo` para lockear — se lockea la fila de identidad, no un dato derivado, y eso alcanza: cualquier otra transacción que intente lockear la misma fila (para su propio egreso/transferencia) queda bloqueada hasta que la primera haga `COMMIT` o `ROLLBACK`. Recién después de obtener el lock se calcula el saldo (agregando `movimientos_financieros`) y se valida contra el importe — ninguna otra transacción pudo insertar un Movimiento contra esa Cartera en el medio, porque para hacerlo también necesitaba el mismo lock.

**Capa 2 — trigger de Postgres (defensa en profundidad, obligatoria por instrucción explícita — "no alcanza con un service"):** un trigger `BEFORE INSERT` sobre `movimientos_financieros` que, para `tipo IN ('egreso','transferencia')`, hace `PERFORM 1 FROM carteras WHERE id = NEW.cartera_origen_id FOR UPDATE`, calcula el saldo agregando la tabla, y hace `RAISE EXCEPTION` si `saldo_actual - NEW.importe < 0`. Esta capa protege contra cualquier escritura que no pase por `CarterasService`/`MovimientosFinancierosService` — un script de migración de datos, un acceso directo a la base, un bug futuro en otro service — exactamente el escenario que la instrucción pide cubrir explícitamente ("no alcanza con validarlo únicamente en un service").

**Por qué esta combinación y no otra:**

- **No se eligió `SERIALIZABLE`** como nivel de aislamiento por defecto de estas transacciones. `SERIALIZABLE` resolvería la carrera igual, pero obliga a implementar una lógica de *retry* ante el error `40001` (serialization failure) en **todo** caller — más superficie de código, más lugares donde un desarrollador puede olvidarse el retry y dejar un bug silencioso. El lock explícito (`FOR UPDATE`) resuelve exactamente el mismo problema con un bloqueo determinístico (la segunda transacción simplemente espera, no falla) y es el patrón estándar de Postgres para "serializar acceso a un agregado derivado de una fila padre" — más simple de razonar y de testear.
- **No alcanza un `CHECK` de fila** (el saldo depende de filas ya existentes, no de columnas de la fila que se inserta) — de ahí que el trigger sea imprescindible, no opcional, para esta invariante puntual (a diferencia de la mayoría de los `CHECK` de este documento, que sí son de fila simple).
- **Un trigger sin lock explícito no alcanza por sí solo**: bajo `READ COMMITTED` (el nivel por defecto de Postgres/Prisma), dos transacciones podrían calcular el mismo saldo "viejo" antes de que ninguna haga commit, y ambas pasarían la validación — el mismo riesgo que en Aplicación. El `FOR UPDATE` dentro del propio trigger es lo que cierra ese hueco a nivel de motor.

### Orden de lock determinístico (evita deadlock)

Cuando una operación involucra dos Carteras (transferencia), **siempre se lockean en el mismo orden**, independientemente de cuál sea origen y cuál destino — orden ascendente por el propio `id` (UUID) comparado como string. Sin esta regla, dos transferencias simultáneas en sentido contrario (A→B y B→A) podrían lockear en orden inverso cada una y quedar esperándose mutuamente (deadlock clásico). Con orden fijo, ambas piden los locks en la misma secuencia y una de las dos simplemente espera a la otra.

### Casos de concurrencia — sección 11 del pedido

| Caso | Riesgo | Mecanismo que lo cubre | Resultado |
|---|---|---|---|
| **A.** Dos egresos simultáneos sobre la misma Cartera | Ambos leen el mismo saldo "viejo", ambos pasan validación, saldo queda negativo | `FOR UPDATE` sobre la Cartera de origen en ambas transacciones — la segunda espera a que la primera haga commit, y recalcula el saldo ya actualizado | Uno se aplica; el otro se aplica solo si el saldo restante alcanza, o es rechazado con `SaldoInsuficiente` |
| **B.** Dos transferencias simultáneas desde la misma Cartera | Igual que A | Igual que A (la Cartera de origen es el punto de lock en ambas) | Igual que A |
| **C.** Un egreso y una transferencia simultáneos sobre la misma Cartera de origen | Igual que A | Igual que A — ambas piden `FOR UPDATE` sobre la misma fila de Cartera, sin importar el `tipo` de la operación | Igual que A |
| **D.** Dos ingresos simultáneos sobre la misma Cartera | Ninguno — un ingreso nunca puede dejar el saldo negativo, no necesita lock de saldo | Ninguna protección especial requerida (aunque igual conviene lockear si el ingreso también actualizara algo derivado en el futuro — hoy no lo hace) | Ambos se aplican, en cualquier orden |
| **E.** Dos requests idénticos por retry (doble submit, timeout) | Dos Movimientos reales por una sola intención económica | Idempotencia (sección H), no concurrencia de saldo — es un problema distinto que el lock no resuelve por sí solo | El segundo request devuelve el mismo Movimiento ya creado, sin crear uno nuevo |

### Rollback y retry

Si el `INSERT` falla dentro de la transacción interactiva (por cualquier motivo, incluida la excepción del trigger de saldo), Prisma revierte toda la transacción — ninguna fila queda escrita, ningún lock queda retenido (Postgres libera los locks al terminar la transacción, sea `COMMIT` o `ROLLBACK`). No se implementa retry automático a nivel de Aplicación para el caso de saldo insuficiente — es un rechazo de negocio legítimo, no una falla transitoria; si el cliente HTTP reintenta un `SaldoInsuficienteException`, debe hacerlo con una intención nueva (y, si repite la misma `Idempotency-Key`, la sección H garantiza que no se duplique nada).

---

## G. Inmutabilidad y correcciones

**No existe ningún endpoint `PATCH`/`PUT`/`DELETE` sobre `movimientos_financieros`.** Ningún campo económico (`importe`, `fecha`, `tipo`, `carteraOrigenId`, `carteraDestinoId`, `monedaId`) puede modificarse jamás después de creado — ni "antes de confirmar", porque **no existe ningún estado previo a la confirmación**: a diferencia de Liquidación (que sí tiene un `borrador` editable antes de cerrar), un Movimiento Financiero es, desde el instante de su creación, un hecho ya ocurrido (`01_5_DOMAIN_MODEL.md` §6 — "es, igual que la Cobranza, un hecho cerrado desde su creación"). No hay campo que sea editable en ningún momento, ni siquiera `concepto`/`referenciaExterna` (una aclaración posterior se agrega como un nuevo Movimiento de tipo `AJUSTE` con importe si corresponde, o simplemente queda como está — no se inventa un campo "editable" que el propio Domain Model no pidió).

### Mecanismo de corrección

```
Movimiento incorrecto (id = M1)
  → POST /financiero/movimientos/M1/corregir
  → crea un Movimiento nuevo (M2) con ajustaMovimientoId = M1
  → M1 nunca se toca — ni una columna, ni siquiera un campo "estado"
```

**Decisión explícita, más estricta que la de `02_DATABASE_DESIGN.md`:** ese documento (§7) proponía una columna `estado` (`registrado`/`corregido`) que se actualizaría en la fila original cuando otra la corrige. Esta especificación **no persiste esa columna** — "¿esta fila fue corregida?" se calcula en lectura (`EXISTS (SELECT 1 FROM movimientos_financieros m2 WHERE m2.ajusta_movimiento_id = m1.id)`), el mismo Patrón H (estado calculado, nunca columna editable) que este mismo repositorio ya usa para el estado de Contrato y de Alquiler. Es una garantía estrictamente más fuerte: la fila original no tiene **ningún** camino de `UPDATE`, ni siquiera uno tan aparentemente inocuo como marcar un flag — cero superficie para que un bug futuro reintroduzca edición.

### Qué contiene M2 (el Movimiento correctivo)

- `tipo`: el que corresponda al efecto económico real de la corrección — casi siempre el tipo contrario al de M1 (si M1 fue un `EGRESO` de más, M2 es un `INGRESO` a la misma Cartera; si M1 fue de menos, M2 es un `EGRESO` adicional) o, si la corrección es puramente de metadata (categoría mal cargada, sin diferencia de importe), un `AJUSTE` de importe 0 no tiene sentido — en ese caso la corrección de metadata pura no requiere una fila de dinero nueva en absoluto, solo la anotación de trazabilidad se resuelve dejando constancia en `concepto` de M1... pero M1 no se edita. **Conclusión:** una corrección de metadata sin efecto económico no es un caso que este mecanismo resuelva — no se inventa una excepción a la inmutabilidad para eso; si aparece como necesidad real, es una decisión de negocio nueva (fuera de esta especificación).
- `ajustaMovimientoId`: `M1.id`.
- `carteraOrigenId`/`carteraDestinoId`: los que correspondan al efecto real de la corrección (no necesariamente los mismos que M1 — corregir puede significar mover el dinero a la Cartera correcta).
- `importe`, `fecha` (fecha en que se detecta/corrige, no se reescribe la fecha de M1), `responsableId`: normales, como cualquier Movimiento nuevo.

### Reglas sobre `ajustaMovimientoId`

- **Puede haber más de una corrección sobre el mismo Movimiento** — `ajustaMovimientoId` no es `UNIQUE`. Ej.: un egreso mal cargado que primero se revierte parcialmente y después se ajusta de nuevo por un segundo error detectado más tarde. Cada corrección es una fila propia, todas apuntando a M1.
- **No se permite corregir una corrección de forma que genere un ciclo.** `ajustaMovimientoId` de M2 nunca puede apuntar a M2 mismo (auto-referencia directa, trivial de evitar con un `CHECK (ajusta_movimiento_id <> id)`) ni, transitivamente, formar un ciclo A→B→A. En la práctica esto no puede ocurrir por construcción: `ajustaMovimientoId` solo se completa en el momento de creación de una fila (nunca se actualiza después, sección D), así que M2 no puede empezar apuntando a M1 y que luego M1 empiece a apuntar a M2 — M1 ya existía antes que M2 y nunca se modifica. El `CHECK` de auto-referencia directa se agrega igual, como defensa barata.
- **Corregir una corrección es válido y esperado** (M3 con `ajustaMovimientoId = M2.id`) — no hay límite de profundidad. La cadena completa de un Movimiento y sus correcciones se reconstruye seri recursivamente desde cualquier fila de la cadena (útil para el endpoint de detalle, sección L).

---

## H. Idempotencia

**Sí hace falta.** Las cuatro operaciones que crean dinero real (`ingreso`, `egreso`, `transferencia`, `ajuste`) son las que necesitan protección — un doble click, un retry HTTP tras un timeout, o un reintento automático de un proxy/gateway no debe generar dos Movimientos reales por una sola intención económica.

### Mecanismo elegido

- **Header `Idempotency-Key`** (convención de industria, ej. Stripe) en los cuatro endpoints de creación de Movimiento. El cliente genera un identificador único (un UUID v4 propio) por cada intento **lógico** de operación — reenviar el mismo header en un retry es la señal de "esto es el mismo intento, no uno nuevo".
- **Persistencia en Postgres, no solo en Redis** — `movimientos_financieros.idempotencyKey` es `UNIQUE` (nullable, así que las filas sin clave no colisionan entre sí — comportamiento estándar de un `UNIQUE` de Postgres sobre columna nullable). Es dinero real: la garantía tiene que sobrevivir un reinicio de Redis o una caché vaciada, así que la fuente de verdad de la idempotencia es la misma tabla que la fuente de verdad del dinero, no una capa aparte que pueda desincronizarse.
- **Redis es un atajo de lectura opcional, nunca la garantía.** Se puede cachear `idempotencyKey → movimientoId` con un TTL corto (ej. 24hs) para responder rápido sin ir a Postgres en el camino feliz de un retry inmediato — pero el `UNIQUE` de Postgres es quien realmente impide la duplicación si Redis no tiene el dato (frío, vaciado, o nunca se llegó a escribir ahí por una caída a mitad de camino).
- **Flujo dentro del service:** antes de insertar, buscar si ya existe un Movimiento con esa `idempotencyKey`; si existe, devolverlo tal cual (mismo código HTTP 201, mismo body) en vez de crear uno nuevo — el cliente no puede distinguir "se creó ahora" de "ya existía", y no debería necesitar distinguirlo. Si no existe, seguir el flujo normal y guardar la clave en el `INSERT`. Una colisión de `UNIQUE` en el instante exacto de una carrera (dos requests con la misma clave llegando en simultáneo) se resuelve dejando que Postgres rechace el segundo `INSERT` (error `23505`) y, en ese caso puntual, el service atrapa ese error específico y responde con el Movimiento ya creado por el otro request, en vez de propagar un 500.
- **`Idempotency-Key` es opcional a nivel de contrato HTTP** (no se rechaza un request sin ella) pero **fuertemente recomendada** — el frontend de Bancora, al ser el único cliente conocido hoy, la debería enviar siempre en estos cuatro endpoints; queda documentado en Swagger como tal.

No se aplica idempotencia a `GET` (no tiene efecto de escritura) ni a la creación de `Cartera` (crear una Cartera duplicada por error es un problema de calidad de datos, corregible desactivándola, no un problema de duplicación de dinero — no amerita el mismo mecanismo).

---

## I. Auditoría y permisos

### Auditoría de negocio (tabla `auditoria`, vía `AuditService.record()`)

Se audita, igual que cualquier otro dominio: creación de Cartera, desactivación de Cartera, cada uno de los cuatro tipos de Movimiento, y la creación de un Movimiento correctivo. **No se audita en la tabla `auditoria` un intento rechazado** (saldo insuficiente, permisos, validación) — porque ninguna entidad llegó a existir para que `entidadId` (`NOT NULL`, sin FK real por diseño — sección 19 de `02_DATABASE_DESIGN.md`) tenga sentido, y porque ningún otro dominio del sistema audita rechazos hoy tampoco (sería una excepción de comportamiento sin precedente, no una consistencia). Los intentos rechazados sí quedan en el log técnico estructurado (Pino, ya inyectado en todo el proyecto vía `nestjs-pino`) a nivel `warn` para saldo insuficiente y permisos denegados, y a nivel `info` para duplicados de idempotencia — visible para observabilidad/soporte sin mezclar "log técnico" con "historia financiera" (distinción pedida explícitamente en la sección 13 del pedido).

**Auditoría de sistema vs. historia financiera — no son lo mismo, y ninguna reemplaza a la otra:** la tabla `auditoria` es el rastro genérico "qué cambió, quién, cuándo" que existe para *cualquier* entidad del sistema (Contacto, Contrato, Lead, etc.). El ledger (`movimientos_financieros` en sí mismo) es la fuente de verdad económica — reconstruir "qué pasó con el dinero de esta Propiedad" se hace consultando `movimientos_financieros`, nunca `auditoria`. Si un día ambas quedaran en desacuerdo (ej. `auditoria` dice que se creó un Movimiento pero la fila no está), el ledger manda — `auditoria` es una bitácora de conveniencia, no el registro legal del hecho.

### Permisos

Reutiliza el `AccessRole` ya existente (`ADMINISTRADOR`, `AGENTE`, `ADMINISTRACION_CONTABLE`) — **no se crea ningún rol nuevo**, siguiendo la instrucción explícita y porque `ADMINISTRACION_CONTABLE` ya es, por nombre, exactamente el rol pensado para este dominio.

| Operación | Roles permitidos | Razonamiento |
|---|---|---|
| Consultar Carteras/Movimientos/saldo | `ADMINISTRADOR`, `ADMINISTRACION_CONTABLE` | `AGENTE` no tiene, por defecto, necesidad de ver tesorería — asunción documentada en sección S, fácil de ampliar (agregar un rol a un `@Roles(...)` no rompe nada) |
| Crear/desactivar Cartera | `ADMINISTRADOR` | Operación estructural, poco frecuente |
| Registrar ingreso/egreso/transferencia | `ADMINISTRADOR`, `ADMINISTRACION_CONTABLE` | Operación diaria del área contable |
| Registrar ajuste | `ADMINISTRADOR`, `ADMINISTRACION_CONTABLE` | Igual que arriba — no se restringe más porque no hay indicio de que el negocio lo pida (evitar inventar fricción no pedida) |
| Corregir un Movimiento | `ADMINISTRADOR`, `ADMINISTRACION_CONTABLE` | Mismo criterio — una corrección es una operación normal del área contable, no un caso excepcional que amerite escalarlo solo a `ADMINISTRADOR` |

**Advertencia real, no cosmética:** hoy `@Roles(...)` **no tendría ningún efecto** si los endpoints de Financiero se marcan `@Public()` igual que el resto del sistema — `RolesGuard` nunca llega a ejecutarse de forma útil sin un `request.user` real, y `request.user` no existe sin login real. Se especifica igual (`@Roles(...)` en cada endpoint) porque es gratis, autodocumentado y queda listo para el día en que el login real exista — pero no se debe reportar "Financiero ya tiene control de acceso por rol" hasta que ese día llegue. Ver decisión abierta en sección S.

---

## J. Especificación Prisma

### Enums nuevos

```
enum AmbitoCartera { EMPRESARIAL  PERSONAL }              // @@map("ambito_cartera")
enum EstadoCartera { ACTIVA  INACTIVA }                    // @@map("estado_cartera")
enum TipoMovimientoFinanciero { INGRESO EGRESO TRANSFERENCIA AJUSTE }  // @@map("tipo_movimiento_financiero")
```

Cada valor de enum en minúscula en la columna real (`@map` de valor no existe en Prisma — se resuelve, como ya hace `TipoContrato`/`TipoPersona` en el schema actual, dejando que Prisma persista el nombre del enum tal cual en mayúsculas; el schema actual ya tiene este mismo patrón, no es una inconsistencia nueva).

### Modelos (forma final, sin escribir `schema.prisma` todavía)

```
model Cartera {
  id         String        @id @default(uuid()) @db.Uuid
  ambito     AmbitoCartera
  contactoId String?       @map("contacto_id") @db.Uuid
  contacto   Contacto?     @relation(fields: [contactoId], references: [id])
  tipoId     String        @map("tipo_id") @db.Uuid
  tipo       CatalogoValor @relation("CarteraTipo", fields: [tipoId], references: [id])
  monedaId   String        @map("moneda_id") @db.Uuid
  moneda     CatalogoValor @relation("CarteraMoneda", fields: [monedaId], references: [id])
  nombre     String
  estado     EstadoCartera @default(ACTIVA)
  createdAt  DateTime      @default(now()) @map("created_at") @db.Timestamptz(6)
  createdBy  String?       @map("created_by") @db.Uuid
  updatedAt  DateTime      @updatedAt @map("updated_at") @db.Timestamptz(6)
  updatedBy  String?       @map("updated_by") @db.Uuid

  movimientosOrigen  MovimientoFinanciero[] @relation("MovimientoCarteraOrigen")
  movimientosDestino MovimientoFinanciero[] @relation("MovimientoCarteraDestino")

  @@index([ambito, contactoId])
  @@index([estado])
  @@index([tipoId])
  @@map("carteras")
}

model MovimientoFinanciero {
  id                String                   @id @default(uuid()) @db.Uuid
  tipo              TipoMovimientoFinanciero
  importe           Decimal                  @db.Decimal(14, 2)
  monedaId          String                   @map("moneda_id") @db.Uuid
  moneda            CatalogoValor            @relation("MovimientoMoneda", fields: [monedaId], references: [id])
  fecha             DateTime                 @db.Date
  carteraOrigenId   String?                  @map("cartera_origen_id") @db.Uuid
  carteraOrigen     Cartera?                 @relation("MovimientoCarteraOrigen", fields: [carteraOrigenId], references: [id])
  carteraDestinoId  String?                  @map("cartera_destino_id") @db.Uuid
  carteraDestino    Cartera?                 @relation("MovimientoCarteraDestino", fields: [carteraDestinoId], references: [id])
  categoriaId       String?                  @map("categoria_id") @db.Uuid
  categoria         CatalogoValor?           @relation("MovimientoCategoria", fields: [categoriaId], references: [id])
  centroGastoId     String?                  @map("centro_gasto_id") @db.Uuid
  centroGasto       CatalogoValor?           @relation("MovimientoCentroGasto", fields: [centroGastoId], references: [id])
  contactoId        String?                  @map("contacto_id") @db.Uuid
  contacto          Contacto?                @relation(fields: [contactoId], references: [id])
  propiedadId       String?                  @map("propiedad_id") @db.Uuid
  propiedad         Propiedad?               @relation(fields: [propiedadId], references: [id])
  contratoId        String?                  @map("contrato_id") @db.Uuid
  contrato          Contrato?                @relation(fields: [contratoId], references: [id])
  alquilerId        String?                  @map("alquiler_id") @db.Uuid
  alquiler          Alquiler?                @relation(fields: [alquilerId], references: [id])
  concepto          String?
  referenciaExterna String?                  @map("referencia_externa")
  ajustaMovimientoId String?                 @map("ajusta_movimiento_id") @db.Uuid
  ajustaMovimiento  MovimientoFinanciero?    @relation("MovimientoCorrige", fields: [ajustaMovimientoId], references: [id])
  correcciones      MovimientoFinanciero[]   @relation("MovimientoCorrige")
  idempotencyKey    String?                  @unique @map("idempotency_key")
  responsableId     String                   @map("responsable_id") @db.Uuid
  createdAt         DateTime                 @default(now()) @map("created_at") @db.Timestamptz(6)
  createdBy         String?                  @map("created_by") @db.Uuid

  @@index([carteraOrigenId])
  @@index([carteraDestinoId])
  @@index([fecha])
  @@index([categoriaId])
  @@index([centroGastoId])
  @@index([contactoId])
  @@index([propiedadId])
  @@index([ajustaMovimientoId])
  @@map("movimientos_financieros")
}
```

(`Contacto`, `Propiedad`, `Contrato`, `Alquiler`, `CatalogoValor` ganan las back-relations correspondientes — omitidas acá por brevedad, mismo patrón que cualquier FK nueva agregada al schema existente.)

### Fuera del DSL de Prisma — SQL crudo en la migración (mismo patrón ya usado por `alquiler_condiciones_economicas` y ya anticipado por `02_DATABASE_DESIGN.md` §25.3-25.5)

1. `CHECK` de coherencia `Cartera.ambito` ↔ `contactoId`.
2. `CHECK` de coherencia `MovimientoFinanciero.tipo` ↔ combinación de `carteraOrigenId`/`carteraDestinoId` presentes (la regla de cuatro ramas ya redactada en `02_DATABASE_DESIGN.md` §7), más `carteraOrigenId <> carteraDestinoId` cuando ambas están presentes.
3. `CHECK` `importe > 0`.
4. `CHECK` `ajustaMovimientoId <> id`.
5. El trigger `BEFORE INSERT` de saldo-nunca-negativo (sección F) — función PL/pgSQL + `CREATE TRIGGER`.

### Precisión monetaria

`Decimal @db.Decimal(14,2)` para `importe` — nunca `Float`/`Number` de JavaScript, que no puede representar exactamente valores decimales (`0.1 + 0.2 !== 0.3`) y es inaceptable para dinero. Ya es la convención sin excepciones de todo el schema actual (`Contrato.depositoImporte`, `Oferta.precio`, etc.) — Slice 1 no introduce una decisión nueva acá, solo la aplica. En TypeScript, el cliente de Prisma tipa esta columna como `Prisma.Decimal` (de `decimal.js`) — las sumas de saldo (`CarterasService.calcularSaldo`) deben hacerse con la aritmética de `Decimal`, nunca convirtiendo a `number` en un paso intermedio (perdería precisión exactamente en el caso que importa).

---

## K. Especificación NestJS

Sigue el layout de tres capas ya scaffoldeado en `domains/financiero/{domain,application,infrastructure}`:

```
domains/financiero/
  domain/
    saldo.ts                        — calcularSaldo(movimientos): Decimal (función pura, sin Prisma)
    movimiento-financiero-tipo.ts   — validarCoherenciaTipoCartera(tipo, origenId, destinoId): {valido, motivo?} (pura, espejo del CHECK, para fallar rápido en Aplicación antes de llegar a la DB)
  application/
    carteras.service.ts             — CarterasService
    movimientos-financieros.service.ts — MovimientosFinancierosService
  infrastructure/
    carteras.controller.ts
    movimientos-financieros.controller.ts
    dto/
      crear-cartera.dto.ts
      registrar-ingreso.dto.ts
      registrar-egreso.dto.ts
      registrar-transferencia.dto.ts
      registrar-ajuste.dto.ts
      corregir-movimiento.dto.ts
  financiero.module.ts              — se llena (imports: PlataformaModule, ComercialModule, OperacionInmobiliariaModule, AuditModule)
```

`domain/saldo.ts` y `movimiento-financiero-tipo.ts` replican en TypeScript puro las mismas reglas que el `CHECK`/trigger de Postgres ya garantizan — no porque no se confíe en la base de datos, sino para poder devolver un `BadRequestException` con mensaje claro **antes** de pagar el costo de una transacción y de un error crudo de Postgres, mismo criterio que `contrato-estado.ts`/`validarPartesMinimas` ya establecen en el dominio Operación Inmobiliaria.

**Services** (no hay capa `repository` separada en ningún dominio existente — `PrismaService` se inyecta directo en `application/`, Slice 1 no introduce un patrón nuevo):

- `CarterasService`: `crear`, `listar`, `obtener` (incluye saldo calculado), `desactivar`.
- `MovimientosFinancierosService`: `listar`, `obtener` (incluye cadena de correcciones), `registrarIngreso`, `registrarEgreso`, `registrarTransferencia`, `registrarAjuste`, `corregir`. Los cuatro `registrar*` comparten un método privado `ejecutarConLockYValidacion(...)` que implementa la secuencia de la sección E/F — evita repetir cuatro veces la lógica de lock+validación+idempotencia.

**Controllers:** siguen el mismo patrón mínimo ya visto en `TitularidadesController` (inyectar el service, delegar, sin lógica de negocio en el controller). `@ActorId()` para el actor en cada escritura (mismo mecanismo temporal que el resto del sistema — sección A). `@Roles(AccessRole.ADMINISTRADOR, AccessRole.ADMINISTRACION_CONTABLE)` en cada endpoint según la tabla de la sección I, aunque hoy sea decorativo mientras los controllers sigan `@Public()` (ver sección S sobre si Financiero debería ser la excepción).

**Errores** — se agregan al vocabulario ya existente de excepciones nativas de Nest, sin una jerarquía de excepciones custom nueva (consistencia con el resto del repo — ver sección Q sobre si vale la pena introducir códigos machine-readable):

| Situación | Excepción Nest | HTTP |
|---|---|---|
| Cartera/Movimiento inexistente | `NotFoundException` | 404 |
| Cartera inactiva | `BadRequestException` | 400 |
| Monto inválido (≤0) | `BadRequestException` | 400 |
| Saldo insuficiente | `UnprocessableEntityException` | 422 (distinto de 400: el request está bien formado, la regla de negocio lo rechaza por estado del sistema) |
| Transferencia a la misma Cartera | `BadRequestException` | 400 |
| Movimiento ya usado como origen de otra corrección — **no aplica, está permitido** (sección G) | — | — |
| Usuario sin permiso | `ForbiddenException` | 403 (vía `RolesGuard`, automático) |
| Operación duplicada (misma `Idempotency-Key`, mismo resultado devuelto) | Ninguna — 201 normal con el recurso ya existente | 201 |
| Conflicto de concurrencia real (debería ser invisible gracias al lock — ver nota) | — | — |

*Nota sobre "conflicto de concurrencia":* con el mecanismo de lock de la sección F, una carrera nunca debería manifestarse como un error de concurrencia visible para el cliente — se resuelve como una espera (la segunda transacción simplemente tarda un poco más) seguida de un resultado normal (éxito o `SaldoInsuficienteException` legítimo, no un error técnico de "otro proceso lo modificó mientras tanto").

---

## L. Especificación API

Prefijo global ya existente: `/api` (`main.ts`). Rutas de este slice bajo `/api/financiero/...`.

### Carteras

| Método y ruta | Propósito | Roles | Request | Response | Idempotencia |
|---|---|---|---|---|---|
| `GET /financiero/carteras` | Listar, filtros `?ambito=&contactoId=&estado=` | ADMINISTRADOR, ADMINISTRACION_CONTABLE | query params | `Cartera[]`, cada una con `saldo` calculado inline | N/A |
| `GET /financiero/carteras/:id` | Detalle | ídem | — | `Cartera` + `saldo` | N/A |
| `POST /financiero/carteras` | Crear | ADMINISTRADOR | `CrearCarteraDto` (`ambito`, `contactoId?`, `tipoCodigo`, `monedaCodigo`, `nombre`) | `Cartera` (saldo = 0) | No aplica (sección H) |
| `POST /financiero/carteras/:id/desactivar` | `estado → INACTIVA` | ADMINISTRADOR | — | `Cartera` | No aplica |

### Movimientos Financieros

| Método y ruta | Propósito | Roles | Request | Response | Idempotencia | Transacción |
|---|---|---|---|---|---|---|
| `GET /financiero/movimientos` | Listar, filtros `?carteraId=&tipo=&desde=&hasta=&categoriaId=`, paginado | ADMINISTRADOR, ADMINISTRACION_CONTABLE | query params | `MovimientoFinanciero[]` | N/A | Solo lectura |
| `GET /financiero/movimientos/:id` | Detalle, incluye cadena de correcciones (`ajustaMovimiento` y `correcciones[]`) | ídem | — | `MovimientoFinanciero` | N/A | Solo lectura |
| `POST /financiero/movimientos/ingresos` | Registrar ingreso | ADMINISTRADOR, ADMINISTRACION_CONTABLE | `RegistrarIngresoDto` (`carteraDestinoId`, `importe`, `monedaCodigo`, `fecha`, `categoriaCodigo?`, `centroGastoCodigo?`, `contactoId?`, `propiedadId?`, `contratoId?`, `alquilerId?`, `concepto?`, `referenciaExterna?`) + header `Idempotency-Key?` | `MovimientoFinanciero` | Sí | `$transaction` con lock de 1 Cartera |
| `POST /financiero/movimientos/egresos` | Registrar egreso | ídem | `RegistrarEgresoDto` (igual que ingreso, con `carteraOrigenId`) | `MovimientoFinanciero` | Sí | `$transaction` con lock de 1 Cartera + validación de saldo |
| `POST /financiero/movimientos/transferencias` | Registrar transferencia | ídem | `RegistrarTransferenciaDto` (`carteraOrigenId`, `carteraDestinoId`, `importe`, `monedaCodigo`, `fecha`, `concepto?`, `referenciaExterna?`) | `MovimientoFinanciero` | Sí | `$transaction` con lock de 2 Carteras (orden determinístico) + validación de saldo |
| `POST /financiero/movimientos/ajustes` | Registrar ajuste | ADMINISTRADOR, ADMINISTRACION_CONTABLE | `RegistrarAjusteDto` (misma forma que ingreso/egreso, pero exige indicar cuál columna de cartera aplica según el signo real del ajuste) | `MovimientoFinanciero` | Sí | Igual que ingreso/egreso según corresponda |
| `POST /financiero/movimientos/:id/corregir` | Registrar el Movimiento correctivo de `:id` | ADMINISTRADOR, ADMINISTRACION_CONTABLE | `CorregirMovimientoDto` (`tipo`, `importe`, `carteraOrigenId?`, `carteraDestinoId?`, `motivo`) | `MovimientoFinanciero` (con `ajustaMovimientoId` poblado) | Sí | Igual que el tipo que resulte |

**Sin `PATCH`/`PUT`/`DELETE` en ningún endpoint de `movimientos`** — sería, en sí mismo, contradecir la inmutabilidad del ledger (instrucción explícita de la sección 17 del pedido: "no crear endpoints CRUD genéricos si contradicen la naturaleza inmutable"). `Cartera` sí podría tener un `PATCH` para renombrarla más adelante — no incluido en este slice por no haber un caso de uso confirmado (`nombre` se define al crear y alcanza por ahora).

Todos los DTO de `POST` usan `class-validator` (mismo patrón que `CrearTitularidadDto`): `@IsUUID()` en ids, `@IsNumber()` + `@Min()` en importes/porcentajes, `@IsDateString()` en fechas, `@IsOptional()` en lo opcional — Swagger los documenta automáticamente sin trabajo adicional (ya visto en `main.ts`).

---

## M. Estrategia de testing

**Punto de partida real: cero infraestructura de testing en el repo** (sección A/Q) — Slice 1 la introduce. Se recomienda `@nestjs/testing` + `jest` + `ts-jest` (o `@swc/jest` para velocidad) como devDependencies nuevas, más un script `test`/`test:e2e` en `package.json` — parte de la implementación de Slice 1, no de esta especificación.

**Tres niveles**, porque el caso de uso central (saldo bajo concurrencia) no es verificable con mocks:

1. **Unitarios** (Jest + mocks de `PrismaService`) — para lógica pura y validaciones que no dependen de Postgres real: `domain/saldo.ts`, `domain/movimiento-financiero-tipo.ts`, y las ramas de validación de cada service que no requieren datos concurrentes reales (montos inválidos, cartera inexistente, permisos).
2. **Integración** (Postgres real de test, vía `docker/docker-compose.yml` ya existente — un schema/DB de test separado) — para todo lo que involucra el `CHECK`/trigger real de Postgres y el `FOR UPDATE`: no se puede simular un trigger de Postgres con un mock.
3. **E2E** (`supertest` contra la app Nest completa) — flujos HTTP completos, incluida la idempotencia vía header.

### Casos mínimos (siguiendo la lista de la sección 18 del pedido, con las adiciones que este análisis encontró necesarias)

**Cartera:** crear; consultar; saldo cero al crear (sin Movimientos); saldo positivo tras un ingreso; saldo tras egreso/transferencia; Cartera inválida (404); crear con `ambito=PERSONAL` sin `contactoId` (rechazado); crear con `ambito=EMPRESARIAL` y `contactoId` (rechazado).

**Ingresos:** ingreso válido (saldo sube); monto inválido (≤0, rechazado); moneda/cartera inexistente (404); idempotencia (mismo `Idempotency-Key` dos veces → un solo Movimiento).

**Egresos:** egreso válido con saldo suficiente; egreso que dejaría saldo negativo (rechazado, `UnprocessableEntityException`, saldo sin cambios); **concurrencia (integración, no unitario): dos egresos simultáneos que juntos superan el saldo disponible — exactamente uno debe aplicarse, el otro debe rechazarse limpio, el saldo final nunca negativo**; idempotencia.

**Transferencias:** transferencia válida (origen baja, destino sube, en una sola fila); saldo insuficiente (rechazada, ninguna Cartera cambia); misma Cartera origen/destino (rechazada); rollback ante fallo simulado a mitad de la transacción (ninguna fila queda escrita — verificable forzando una excepción entre el `INSERT` y el `COMMIT` en un test de integración); **concurrencia: dos transferencias en sentido opuesto entre las mismas dos Carteras, simultáneas — no deben deadlockear** (verifica el orden de lock determinístico de la sección F); idempotencia.

**Inmutabilidad:** no existe ruta `PATCH`/`PUT`/`DELETE` (test que verifica que esos métodos devuelven 404/405, no que "no se deben usar"); un intento de `UPDATE` directo vía SQL crudo contra `movimientos_financieros` en un test de integración debe ser rechazado por los privilegios de rol de base de datos si se configuran (`02_DATABASE_DESIGN.md` §24.6 — revocar `UPDATE`/`DELETE` al rol de aplicación estándar, mismo criterio ya recomendado para `auditoria`/`liquidacion_detalle`); corregir mediante nuevo Movimiento (verifica `ajustaMovimientoId` poblado y M1 exactamente sin cambios, comparando la fila completa antes/después).

**Ajustes:** ajuste válido; ajuste con importe inválido; referencia a Cartera inválida.

**Seguridad:** usuario sin el rol requerido → 403 (test que puede escribirse ya, simulando `request.user`, sin esperar al login real); acceso a una Cartera personal de otro Contacto — **no hay hoy ninguna regla de "ownership" que lo restrinja más allá del rol** (ver sección S — no se inventa una regla de scoping por Contacto sin que el negocio la pida).

---

## N. Casos negativos

Todos los ya identificados en la sección K de `01_6_FINANCIERO_DOMAIN_VALIDATION.md` que aplican a este slice, más los específicos de esta especificación técnica:

1. Registrar un Movimiento sin ninguna Cartera de origen ni destino → rechazado por el `CHECK` de `tipo` (sección J).
2. Registrar un `INGRESO` con `carteraOrigenId` poblada (o un `EGRESO` con `carteraDestinoId` poblada) → rechazado por el mismo `CHECK` — un ingreso/egreso solo puede tener la columna que le corresponde.
3. Transferir a la misma Cartera (`carteraOrigenId = carteraDestinoId`) → rechazado.
4. Importe ≤ 0 en cualquier tipo → rechazado (`CHECK importe > 0`).
5. Egreso o transferencia que dejaría el saldo negativo → rechazado (`UnprocessableEntityException` + trigger, sección F).
6. Cartera inexistente en cualquier rol (origen, destino, o de la Cartera a crear un Movimiento) → 404.
7. Cartera `INACTIVA` como origen o destino de un Movimiento nuevo → rechazado (`BadRequestException`) — una Cartera desactivada no debería seguir acumulando movimientos.
8. Crear Cartera con `ambito=PERSONAL` sin `contactoId`, o con `ambito=EMPRESARIAL` y `contactoId` presente → rechazado por `CHECK`.
9. Intentar `PATCH`/`PUT`/`DELETE` sobre un Movimiento → método no permitido (no existe la ruta).
10. Corregir un Movimiento inexistente → 404.
11. `ajustaMovimientoId` igual al propio `id` → rechazado por `CHECK`.
12. Dos requests con la misma `Idempotency-Key` pero **cuerpos distintos** — comportamiento a definir: esta especificación recomienda **ignorar el cuerpo del segundo request y devolver el Movimiento original igual**, documentado explícitamente como tal (una clave de idempotencia identifica un intento, no valida que el contenido coincida) — alternativa a considerar en la implementación si el negocio prefiere un 409 en ese caso puntual (ver sección S).
13. Dos transferencias simultáneas en sentido opuesto entre las mismas dos Carteras → no debe haber deadlock (orden de lock determinístico, sección F) — cubierto por test de integración, sección M.
14. Un usuario sin el rol requerido intenta cualquier operación de escritura → 403 (una vez exista enforcement real, sección S).

---

## O. Criterios de aceptación

Slice 1 está terminado cuando, verificablemente (no por inspección visual del código):

1. Ningún Movimiento Financiero confirmado puede eliminarse — no existe ninguna ruta HTTP ni método de service que lo permita, y los privilegios de rol de base de datos lo rechazan igual si se intenta por SQL directo.
2. Ningún Movimiento Financiero confirmado puede modificarse destructivamente — mismo criterio, para `UPDATE`.
3. Ninguna Cartera puede terminar con saldo negativo, **incluso bajo escritura concurrente real** (verificado con el test de integración de dos egresos simultáneos de la sección M, no solo con un test secuencial).
4. Una transferencia es atómica — un fallo a mitad de camino no deja ninguna fila escrita (test de rollback forzado).
5. Una transferencia no duplica ni pierde dinero — se implementa como una única fila, nunca dos.
6. Dos requests HTTP idénticos (misma `Idempotency-Key`) no crean dos Movimientos — verificado con al menos un test que dispara ambos requests en paralelo, no solo en secuencia.
7. Las operaciones concurrentes de la sección F (casos A-E) respetan el saldo y no deadlockean.
8. Todos los Movimientos y Carteras quedan auditados en la tabla `auditoria` (creación, desactivación, corrección).
9. El saldo de una Cartera se deriva siempre de `movimientos_financieros` — no existe ninguna columna `saldo` en `carteras` en el schema final.
10. `pnpm --filter @bancora/api typecheck/lint/build` quedan verdes con el módulo `Financiero` lleno (mismo umbral de calidad que cada slice anterior).
11. Existe al menos un test por cada fila de la tabla de la sección M, y los de concurrencia corren contra Postgres real (no mockeado).

---

## P. Cambios documentales necesarios

Ninguno de estos se ejecuta en esta etapa — quedan para cuando se implemente Slice 1 de verdad:

- `docs/02_DATABASE_DESIGN.md` → cuando se implemente, agregar una entrada de versión (v1.5) que traduzca esta especificación de vuelta al documento de diseño de base de datos si algo de lo decidido acá (ej. `estado` no persistido en `MovimientoFinanciero`, alcance acotado de columnas del slice) diverge de lo que ese documento dice literalmente hoy — para que `02_DATABASE_DESIGN.md` siga siendo la referencia canónica del diseño, no quede desactualizado silenciosamente por esta especificación técnica.
- `apps/api/src/domains/financiero/README.md` → hoy dice "Módulos: Cobranzas, Liquidaciones" y "Vacío hasta que se diseñe el modelo de datos de este dominio" — ambas frases quedan desactualizadas en cuanto Slice 1 se implemente. Se actualiza junto con el código, no antes (es parte de la implementación, no de esta especificación).
- `apps/api/prisma/schema.prisma` → el comentario de cabecera (líneas 25-34) lista a `Cartera`/`MovimientoFinanciero`/etc. como explícitamente no implementadas — se actualiza en la misma migración que las implemente, seguiendo la misma convención que ya usó el vertical slice de Contrato/Alquiler.
- **No se toca** `01_5_DOMAIN_MODEL.md`, `01_6_FINANCIERO_DOMAIN_VALIDATION.md` ni `02_DATABASE_DESIGN.md` como parte de esta especificación — ninguna decisión de negocio se reabrió.

---

## Q. Riesgos técnicos

1. **Cero infraestructura de testing en el repo.** Slice 1 es el primer módulo que de verdad no puede certificarse sin tests de concurrencia reales — construir esa infraestructura desde cero es trabajo real, no un detalle menor, y no debería subestimarse en el esfuerzo de implementación.
2. **Sin login real, ningún control de acceso de Financiero es efectivo hoy** (sección I) — es un riesgo heredado de todo el sistema, pero pesa más acá que en cualquier otro dominio implementado hasta ahora, porque acá hay dinero real de por medio. Ver decisión abierta en sección S.
3. **Sin sistema de códigos de error machine-readable.** El frontend de Financiero (cuando se construya) tendrá que distinguir "saldo insuficiente" de otros 422 por el texto del mensaje si no se introduce un campo `code` — funciona, pero es frágil (un cambio de texto rompe el frontend). No se resuelve en esta especificación por ser una decisión que afecta a todo el backend, no solo a Financiero — se dimensiona en sección S.
4. **Materialización futura del saldo por performance** — hoy la agregación en vivo (`SUM` sobre `movimientos_financieros`) alcanza sin problema al volumen inicial; si el volumen de Movimientos crece mucho (años de historial, muchas Carteras), puede necesitar una vista materializada — ya señalado como riesgo diferido en `02_DATABASE_DESIGN.md` §27.11, no distinto acá.
5. **El trigger de saldo-nunca-negativo es el primer trigger de Postgres de todo el proyecto.** No hay convención previa de cómo se versionan/prueban triggers en este repo (Prisma no los genera, viven como SQL editado a mano en la migración, `02_DATABASE_DESIGN.md` §25.5 ya lo anticipa) — el equipo que implemente esto necesita el flujo exacto (`prisma migrate dev --create-only` + edición manual del SQL generado) documentado en el propio PR, no asumido.
6. **Doble validación (Aplicación + trigger) puede divergir con el tiempo** si alguien cambia una sin cambiar la otra — quedan documentadas juntas en este archivo precisamente para que se mantengan sincronizadas; vale un comentario cruzado en el código de ambas apuntando a esta sección.

---

## R. Decisiones técnicas tomadas

Documentadas acá con su razón, para no tener que volver a decidirlas al implementar:

1. **`MovimientoFinanciero` no persiste `estado` (`registrado`/`corregido`)** — se calcula en lectura (Patrón H), más estricto que `02_DATABASE_DESIGN.md` §7 (que sí lo listaba como columna) y consistente con el propio Patrón H que el repo ya usa para Contrato/Alquiler. Cero superficie de `UPDATE` sobre la fila original.
2. **`MovimientoFinanciero` no incluye `cobranzaId`/`gastoId`/`liquidacionId`/`obligacionId`/`reservaId` en este slice** — las tablas referenciadas no existen todavía; se agregan por migración aditiva cuando cada slice correspondiente las implemente (sección D).
3. **Mecanismo de saldo-nunca-negativo: `SELECT ... FOR UPDATE` en dos capas (Aplicación + trigger), no `SERIALIZABLE` con retry** — más simple de razonar, sin necesidad de lógica de reintento en cada caller (sección F).
4. **Orden de lock determinístico por `id` ascendente** para operaciones de dos Carteras — evita deadlock sin necesitar detección de deadlock a nivel de Aplicación.
5. **Idempotencia con `UNIQUE` en Postgres como fuente de verdad, Redis como atajo opcional** — la garantía tiene que sobrevivir sin depender de una caché (sección H).
6. **Sin jerarquía de excepciones custom nueva** — se reutilizan las excepciones nativas de Nest ya usadas en todo el repo, con `UnprocessableEntityException` (422) como la única adición de criterio (para separar "saldo insuficiente" de un `BadRequestException` genérico).
7. **Sin roles de acceso nuevos** — se reutiliza `AccessRole.ADMINISTRACION_CONTABLE` ya existente.
8. **Sin capa `repository` separada** — se sigue el patrón ya establecido de inyectar `PrismaService` directo en `application/`.

---

## S. Decisiones que todavía requieren confirmación humana

Ninguna reabre una decisión de negocio ya cerrada — son, cada una, una decisión de producto/seguridad/alcance técnico que esta especificación no puede resolver sola sin arriesgar una suposición:

1. **¿Financiero debería exigir un actor autenticado real desde el día uno** (rechazar `@Public()`, forzar que exista al menos un login mínimo antes de que este slice se use con dinero real), **o hereda el mismo mecanismo temporal `X-Usuario-Id` que el resto del sistema** hasta que el login real llegue como parte del dominio Plataforma? Es una decisión de postura de seguridad, no de diseño de datos — esta especificación documentó el riesgo (sección Q.2) pero no lo resuelve por su cuenta.
2. **¿Vale la pena introducir un campo `code` machine-readable en las respuestas de error**, empezando por Financiero, o se mantiene el criterio actual (excepción tipada + mensaje en español) en todo el backend por consistencia? Afecta a más que este slice — no es una decisión que Financiero deba tomar unilateralmente.
3. **Rol de `AGENTE` sobre Financiero** — esta especificación asumió que un Agente comercial no necesita ver Carteras/Movimientos. Si el negocio quiere que un Agente vea, por ejemplo, el estado de cobranzas de sus propias operaciones más adelante (Slice 2), convendría saberlo ahora para no tener que revisar la matriz de roles de nuevo.
4. **Dos requests con la misma `Idempotency-Key` pero cuerpos distintos** (caso negativo 12) — esta especificación propuso ignorar la discrepancia y devolver el original; si el negocio prefiere un `409 Conflict` explícito en ese caso, es un cambio de una línea, pero cambia el contrato de la API.
5. **¿Un Movimiento puede registrarse con `fecha` futura?** Ninguno de los documentos de negocio lo prohíbe explícitamente, y esta especificación no lo restringió — si el negocio quiere prohibirlo (ej. para evitar cargar cobros "adelantados" que todavía no ocurrieron), es una validación de una línea a agregar antes de implementar.

---

---

## Cierre de implementación (2026-09-07)

**Estado: IMPLEMENTED.** Todos los criterios de aceptación de la sección O fueron verificados contra Postgres real, no solo por lectura de código.

**Qué se construyó**, siguiendo esta especificación sin desviaciones de fondo: `Cartera`/`MovimientoFinanciero` en `schema.prisma` con los dos enums estructurales y la migración `20260907232229_financiero_slice1_cartera_movimiento` (4 `CHECK` + el trigger `fn_validar_saldo_no_negativo` agregados a mano sobre la migración generada, tal como anticipaba la sección J); `domain/saldo.ts` y `domain/movimiento-financiero-tipo.ts` puros; `CarterasService`/`MovimientosFinancierosService`; los 4+7 endpoints de la sección L; catálogos nuevos (`tipo_cartera`, `categoria_movimiento_financiero`, `centro_gasto`) sembrados; 19 tests unitarios + 13 de integración contra Postgres real (32 en total, todos verdes); pantalla `/financiero` (listado + alta de Cartera) y `/financiero/[id]` (detalle, saldo, movimientos, alta de ingreso/egreso/transferencia) en `apps/web`.

**Dos diferencias encontradas respecto del diseño de esta especificación, ninguna de negocio:**

1. **Bug real descubierto en infraestructura compartida, corregido**: `RolesGuard` no contemplaba `@Public()` — un endpoint público que además declara `@Roles(...)` quedaba con 403 para todo el mundo, porque el guard exigía `request.user` sin importar que el endpoint fuera público. Como ningún controller existente combinaba ambos decorators hasta este slice, el bug nunca se había manifestado. Corregido en `apps/api/src/infrastructure/permissions/roles.guard.ts` (mismo criterio que ya usa `JwtAuthGuard`) — cambio de infraestructura transversal, sin efecto en ningún endpoint ya en uso, verificado (Comercial/Operación Inmobiliaria siguen respondiendo 200 después del cambio).
2. **Regresión de tooling detectada y corregida**: instalar Jest vía `pnpm --filter @bancora/api add -D ...` dejó `apps/web/node_modules` con symlinks desactualizados (`@ducanh2912/next-pwa` no resoluble), rompiendo `next build`. Se resolvió con `pnpm install` a nivel raíz del workspace — no es un cambio de código, quedó documentado acá porque casi pasa desapercibido en la verificación de no-regresión.

**Verificación manual contra Postgres real (sección 31 del pedido), los 10 casos**: crear Cartera (saldo 0) → ingreso (saldo sube) → egreso válido (saldo baja) → egreso que excede el saldo (rechazado 422, saldo intacto) → transferencia válida (origen baja, destino sube, una sola fila) → transferencia con saldo insuficiente (rechazada, ambos saldos intactos) → mismo `Idempotency-Key` repetido (mismo id devuelto, sin duplicar, saldo sube una sola vez) → `PATCH`/`PUT`/`DELETE` sobre un Movimiento (404, no existen esas rutas) → corregir un Movimiento (original exactamente intacto, corrección en `correcciones[]`) → `GET` vs. Postgres directo (`psql`) con los mismos valores exactos. Los 10 pasaron.

**Concurrencia real (sección 32 del pedido)**: dos `EGRESO` de $40.000 simultáneos contra una Cartera con $60.000 — verificado dos veces, con `curl` en paralelo contra la API real y con `Promise.allSettled` en el test de integración: en ambos casos exactamente una operación tuvo éxito, la otra fue rechazada con 422 leyendo el saldo ya actualizado por la primera (el lock `FOR UPDATE` serializó el acceso, no hubo carrera), y el saldo final nunca bajó de cero.

**No se completó, y por qué no bloquea el cierre**: no se agregó un flujo de UI para `AJUSTE` ni para "corregir" (no estaban en el alcance mínimo pedido para la UI, sección 26 del pedido — el backend los soporta y están verificados por API/tests); el frontend no envía `Idempotency-Key` desde los formularios (la garantía del lado del servidor está probada igual; agregarlo es extender `apiPost` con un header opcional, cambio de infraestructura compartida fuera del alcance mínimo de esta UI). Ambos quedan anotados para si se retoma este módulo de frontend.

**Servers**: quedaron corriendo en background al cerrar la sesión (`apps/api` `pnpm --filter @bancora/api dev` puerto 3001, `apps/web` `pnpm --filter @bancora/web dev` puerto 3000) — mismo criterio que sesiones anteriores; `pnpm docker:up` sigue siendo necesario si Docker Desktop se cierra.

---

*Fin del documento 03_TECHNICAL_SPEC_FINANCIAL_SLICE_1.md — IMPLEMENTED.*
