# 03 · Especificación Técnica — Slice 3: Gasto

| | |
|---|---|
| **Documento** | 03_TECHNICAL_SPEC_FINANCIAL_SLICE_3.md |
| **Depende de** | `01_5_DOMAIN_MODEL.md` v1.6, `02_DATABASE_DESIGN.md` v1.5 (corregida en esta misma etapa — ver su historial de versiones), Slices 1 y 2 (IMPLEMENTED) |
| **Estado** | IMPLEMENTED — ver cierre al final |

> Mismo criterio que la spec de Slice 2: solo lo nuevo. Capas, permisos, errores, idempotencia, testing e inmutabilidad se heredan sin cambios de Slice 1.

## Corrección de diseño previa (ver `02_DATABASE_DESIGN.md` v1.5)

`gastos.movimiento_id` (Gasto→Movimiento) y `movimientos_financieros.gasto_id` (Movimiento→Gasto) eran, desde v1.3, dos columnas para el mismo vínculo — violación de fuente única de verdad. Se eliminó `gastos.movimiento_id`; el vínculo vive únicamente en `movimientos_financieros.gasto_id`, mismo criterio ya usado (sin este problema) para `cobranza_id`.

## Qué es nuevo

**Responsabilidad económica como reparto porcentual, acotado a `{0, 100}` en este slice** (`porcentaje_responsable_propietario`, decisión 2 del cierre de Financiero) — Gasto no tiene el vínculo *obligatorio* que sí tiene Cobranza: puede existir sin ningún Movimiento (el dinero nunca pasó por Bancora, casos B/C de `02_DATABASE_DESIGN.md` §17-ter). El Movimiento (siempre un **EGRESO**) se crea en la misma transacción **solo cuando `pagador = BANCORA`** (casos A/D) — reusa `crearMovimientoEnTx` igual que Cobranza, pero del lado egreso, no ingreso, y con `carteraOrigenId` elegida por quien registra el Gasto.

`obligacion_id` **no se incluye** en este slice — `ObligacionFinanciera` (Slice 4) no existe todavía; se agrega por migración aditiva cuando ese slice la implemente (mismo criterio que ya se aplicó a `cobranza_id`/`gasto_id` en su momento).

## Modelo Prisma

```
enum PagadorGasto { BANCORA INQUILINO PROPIETARIO }

model Gasto {
  id            String    @id @default(uuid()) @db.Uuid
  propiedadId   String    @map("propiedad_id") @db.Uuid
  propiedad     Propiedad @relation(fields: [propiedadId], references: [id])
  contratoId    String?   @map("contrato_id") @db.Uuid
  contrato      Contrato? @relation(fields: [contratoId], references: [id])
  fecha         DateTime  @db.Date
  categoriaId   String?   @map("categoria_id") @db.Uuid
  categoria     CatalogoValor? @relation("GastoCategoria", fields: [categoriaId], references: [id])
  importe       Decimal   @db.Decimal(14, 2)
  monedaId      String    @map("moneda_id") @db.Uuid
  moneda        CatalogoValor @relation("GastoMoneda", fields: [monedaId], references: [id])
  /// 0-100; en este slice solo 0 o 100 (CHECK adicional, removible sin migración — docs/02_DATABASE_DESIGN.md §7).
  porcentajeResponsablePropietario Decimal @map("porcentaje_responsable_propietario") @db.Decimal(5, 2)
  pagador       PagadorGasto
  ajustaGastoId String?   @map("ajusta_gasto_id") @db.Uuid
  ajustaGasto   Gasto?    @relation("GastoCorrige", fields: [ajustaGastoId], references: [id])
  correcciones  Gasto[]   @relation("GastoCorrige")
  idempotencyKey String?  @unique @map("idempotency_key")
  responsableId String    @map("responsable_id") @db.Uuid
  createdAt     DateTime  @default(now()) @map("created_at") @db.Timestamptz(6)
  createdBy     String?   @map("created_by") @db.Uuid

  movimientos MovimientoFinanciero[]

  @@index([propiedadId, fecha])
  @@index([contratoId])
  @@index([porcentajeResponsablePropietario])
  @@map("gastos")
}
```

`MovimientoFinanciero` gana `gastoId String? @map("gasto_id") @db.Uuid` + relación (aditivo).

**`CHECK` nuevos en la migración**: `importe > 0`; `porcentaje_responsable_propietario BETWEEN 0 AND 100`; `porcentaje_responsable_propietario IN (0, 100)` (acotamiento de este slice, removible); `ajusta_gasto_id <> id`.

## API

| Endpoint | Notas |
|---|---|
| `GET /financiero/gastos` | filtros `propiedadId`/`contratoId`/`desde`/`hasta` |
| `GET /financiero/gastos/:id` | incluye el Movimiento vinculado (si `pagador=BANCORA`) y correcciones |
| `POST /financiero/gastos` | `{ propiedadId, contratoId?, fecha, categoriaCodigo?, importe, monedaCodigo, porcentajeResponsablePropietario, pagador, carteraOrigenId? }` — `carteraOrigenId` obligatoria si y solo si `pagador=BANCORA` (validado en Aplicación) |
| `POST /financiero/gastos/:id/corregir` | mismo patrón que Movimiento/Cobranza |

Sin `PATCH`/`PUT`/`DELETE`.

## Explícitamente fuera de este slice

Reparto porcentual intermedio (compartido) — el `CHECK` lo impide a propósito. Cálculo de `total_gastos` de Liquidación — pertenece a Slice 5. Obligación Financiera para los casos B/D con reintegro pendiente — Slice 4.

---

## Cierre de implementación (2026-09-08)

**Estado: IMPLEMENTED.** `Gasto` + `movimientos_financieros.gasto_id` (migración `20260908135300_financiero_slice3_gasto`, 4 `CHECK` a mano) construidos y verificados contra Postgres real, reusando `crearMovimientoEnTx` del lado EGRESO. Casos A (`pagador=BANCORA`, `responsable=propietario`, genera egreso real — saldo de Cartera verificado bajando exactamente el importe) y C (`pagador=INQUILINO`, `responsable=inquilino`, sin ningún Movimiento) verificados manualmente vía API contra Postgres real, además de 5 tests de integración nuevos. Financiero queda en 45 tests totales (23 unit + 22 integración), todos verdes.
