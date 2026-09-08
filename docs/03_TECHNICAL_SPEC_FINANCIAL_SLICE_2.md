# 03 · Especificación Técnica — Slice 2: Cobranza

| | |
|---|---|
| **Documento** | 03_TECHNICAL_SPEC_FINANCIAL_SLICE_2.md |
| **Tipo** | Especificación técnica (no funcional) |
| **Depende de** | `01_5_DOMAIN_MODEL.md` v1.6, `01_6_FINANCIERO_DOMAIN_VALIDATION.md`, `02_DATABASE_DESIGN.md` v1.4, `03_TECHNICAL_SPEC_FINANCIAL_SLICE_1.md` (IMPLEMENTED — Slice 2 se apoya en su código real, no lo repite) |
| **Estado** | **IMPLEMENTED** (2026-09-08) — ver cierre al final del documento |

> Más breve que la spec de Slice 1 a propósito: todo lo ya resuelto ahí (capas NestJS, convención Prisma, permisos, manejo de errores, idempotencia, testing contra Postgres real, patrón de inmutabilidad) se **reutiliza tal cual**, no se vuelve a diseñar. Este documento cubre solo lo que Cobranza agrega de nuevo.

## Qué es nuevo acá

**Cobranza no es una entidad financiera aislada — nace obligatoriamente atada a un Movimiento Financiero real** (invariante 30 del Domain Model, cerrada en la microfase de Financiero: "toda Cobranza que representa dinero efectivamente recibido tiene, desde su registro, al menos un Movimiento Financiero vinculado — no es una anotación diferible"). Eso significa que crear una Cobranza siempre implica indicar **a qué Cartera entró el dinero**, y ambas filas (`cobranzas` + `movimientos_financieros`) se crean en la misma transacción — ninguna puede existir sin la otra.

## Refactor necesario sobre Slice 1 (aditivo, sin romper nada)

`MovimientosFinancierosService.registrar()` hoy abre su propia `$transaction`. Para que `CobranzasService.crear()` pueda insertar la Cobranza **y** el Movimiento dentro de una única transacción atómica, se extrae la lógica interna a un método reutilizable que acepta un `tx` ya abierto:

```
private async crearMovimientoEnTx(tx: Prisma.TransactionClient, params: {...}): Promise<MovimientoFinanciero>
```

`registrarIngreso/Egreso/Transferencia/Ajuste` pasan a ser wrappers finos que abren su propia `$transaction` y delegan en `crearMovimientoEnTx` — mismo comportamiento externo, cero cambio de contrato público, los 32 tests de Slice 1 siguen pasando sin modificarse. `CobranzasService` inyecta `MovimientosFinancierosService` y llama a un nuevo método público `crearIngresoEnTx(tx, params)` (delgado, solo re-expone `crearMovimientoEnTx` con `tipo=INGRESO` fijo) desde dentro de su propia transacción.

## Modelo Prisma

```
model Cobranza {
  id                String    @id @default(uuid()) @db.Uuid
  alquilerId        String?   @map("alquiler_id") @db.Uuid
  alquiler          Alquiler? @relation(fields: [alquilerId], references: [id])
  contratoId        String?   @map("contrato_id") @db.Uuid
  contrato          Contrato? @relation(fields: [contratoId], references: [id])
  importe           Decimal   @db.Decimal(14, 2)
  monedaId          String    @map("moneda_id") @db.Uuid
  moneda            CatalogoValor @relation("CobranzaMoneda", fields: [monedaId], references: [id])
  fechaCobro        DateTime  @map("fecha_cobro") @db.Date
  /// Mes al que corresponde económicamente el cobro — distinto de fechaCobro (docs/03_TECHNICAL_SPEC_FINANCIAL_SLICE_1.md, cierre v1.4).
  periodoDevengado  DateTime  @map("periodo_devengado") @db.Date
  conceptoId        String    @map("concepto_id") @db.Uuid
  concepto          CatalogoValor @relation("CobranzaConcepto", fields: [conceptoId], references: [id])
  metodoPagoId      String    @map("metodo_pago_id") @db.Uuid
  metodoPago        CatalogoValor @relation("CobranzaMetodoPago", fields: [metodoPagoId], references: [id])
  responsableId     String    @map("responsable_id") @db.Uuid
  ajustaCobranzaId  String?   @map("ajusta_cobranza_id") @db.Uuid
  ajustaCobranza    Cobranza? @relation("CobranzaCorrige", fields: [ajustaCobranzaId], references: [id])
  correcciones      Cobranza[] @relation("CobranzaCorrige")
  idempotencyKey    String?   @unique @map("idempotency_key")
  createdAt         DateTime  @default(now()) @map("created_at") @db.Timestamptz(6)
  createdBy         String?   @map("created_by") @db.Uuid

  @@index([alquilerId, periodoDevengado])
  @@index([contratoId])
  @@index([fechaCobro])
  @@map("cobranzas")
}
```

Sin `comprobante_documento_id` (Documentos no implementado — mismo criterio que Slice 1 con `cobranza_id`/`gasto_id`/etc.: se agrega por migración aditiva cuando exista la tabla que referencia). Sin `estado` persistido — mismo Patrón H que `MovimientoFinanciero` (se calcula por `EXISTS` sobre `correcciones`).

`MovimientoFinanciero` gana, por migración aditiva sobre la tabla ya existente: `cobranzaId String? @map("cobranza_id") @db.Uuid` + relación.

**`CHECK` nuevos en la migración** (mismo flujo hand-edit ya usado en Slice 1):
- `(alquiler_id IS NOT NULL) <> (contrato_id IS NOT NULL)` — XOR (invariante 4 del Domain Model).
- `importe > 0`.
- `ajusta_cobranza_id <> id`.

**Catálogos nuevos a sembrar**: `concepto_cobranza` (canon/expensas/otro), `metodo_pago` (efectivo/transferencia/deposito/otro).

## API

| Endpoint | Notas |
|---|---|
| `GET /financiero/cobranzas` | filtros `alquilerId`/`contratoId`/`periodoDesde`/`periodoHasta` |
| `GET /financiero/cobranzas/:id` | incluye el Movimiento Financiero vinculado y la cadena de correcciones |
| `POST /financiero/cobranzas` | `{ alquilerId? , contratoId?, carteraDestinoId, importe, monedaCodigo, fechaCobro, periodoDevengado, conceptoCodigo, metodoPagoCodigo }` — XOR validado en Aplicación antes que en el `CHECK` |
| `POST /financiero/cobranzas/:id/corregir` | mismo patrón que Movimiento — crea una Cobranza nueva + su propio Movimiento correctivo, referenciando la original |

Sin `PATCH`/`PUT`/`DELETE` — mismo criterio de inmutabilidad que Slice 1.

## Explícitamente fuera de este slice

Calcular el "estado de cumplimiento" de un Alquiler (al día/atrasado, invariante 9 del Domain Model) comparando `periodoDevengado` cobrado contra la condición económica vigente **no se implementa acá** — es un cálculo de lectura (Patrón H) con su propia lógica de prorrateo que merece su propio diseño, no una adición apurada a este slice. Cobranza queda lista para que ese cálculo se construya después sin rediseño.

---

## Cierre de implementación (2026-09-08)

**Estado: IMPLEMENTED.** `Cobranza` + el vínculo obligatorio a `MovimientoFinanciero` (migración `20260908131811_financiero_slice2_cobranza`, con los 3 `CHECK` de la sección de migración agregados a mano) construidos y verificados contra Postgres real.

**Refactor de Slice 1 ejecutado tal como se especificó**: `MovimientosFinancierosService` expone ahora `crearMovimientoEnTx(tx, datos, opciones)` — el núcleo transaccional (lock determinístico, Cartera activa, saldo-nunca-negativo, `INSERT`) extraído de `registrar()`, reusado sin cambios por `CobranzasService.crear()`/`corregir()` dentro de su propia transacción. Los 32 tests de Slice 1 (19 unitarios + 13 integración) siguen pasando sin modificarse — el refactor fue aditivo de verdad, no solo de intención.

**Verificado manualmente contra Postgres real** (mismo rigor que Slice 1): Cobranza con `fechaCobro`/`periodoDevengado` distintos (canon de septiembre cobrado en octubre) → el saldo de la Cartera sube exactamente lo cobrado; XOR `alquilerId`/`contratoId` rechaza tanto "ambos" como "ninguno"; idempotencia (misma `Idempotency-Key`, mismo id devuelto, saldo sube una sola vez); corrección (`POST :id/corregir`) deja la original intacta y aparece en `correcciones[]`, hereda el `alquilerId`/`contratoId` de la original.

**Tests**: 4 nuevos de integración (`test/financiero-slice2-cobranza.integration-spec.ts`) + 4 unitarios de `domain/periodo.ts` (extraído de la normalización inline que tenía `CobranzasService`, mismo criterio de capas puras que Slice 1). Total del dominio Financiero tras Slice 2: 23 unitarios + 17 integración = 40 tests, todos verdes.

**No se completó, deliberadamente**: el estado de cumplimiento de Alquiler (sección "Explícitamente fuera de este slice", arriba) — sigue sin construirse; UI de frontend para Cobranza — no se pidió en esta ronda, queda como pendiente igual que Ajuste/Corrección lo quedaron para Slice 1.

---

*Fin del documento — IMPLEMENTED.*
