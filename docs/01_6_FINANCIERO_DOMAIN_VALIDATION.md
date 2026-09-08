# 01.6 · Validación Funcional del Dominio Financiero

| | |
|---|---|
| **Documento** | 01_6_FINANCIERO_DOMAIN_VALIDATION.md |
| **Tipo** | Validación de negocio previa a implementación (no técnico) |
| **Producto** | ERP/CRM Inmobiliario — Bancora Propiedades |
| **Depende de** | `01_5_DOMAIN_MODEL.md` (v1.5 al momento de esta validación, v1.6 tras el cierre), `02_DATABASE_DESIGN.md` (v1.3 al momento de esta validación, v1.4 tras el cierre), `00_6_DATA_PHILOSOPHY.md` |
| **Audiencia** | Equipo de arquitectura y desarrollo, dueño del negocio |
| **Estado** | **Cerrado** — decisiones incorporadas en `01_5_DOMAIN_MODEL.md` v1.6 y `02_DATABASE_DESIGN.md` v1.4 |

> Este documento no define endpoints, `schema.prisma` ni código. Valida si el modelo Financiero ya diseñado en `01_5_DOMAIN_MODEL.md` y `02_DATABASE_DESIGN.md` representa correctamente la operación real de Bancora, antes de convertirlo en especificación técnica. Donde encuentra una laguna, la nombra; donde encuentra una decisión de negocio no tomada, la marca como **DECISIÓN PENDIENTE DEL NEGOCIO** en vez de asumirla.

---

## A. Resumen ejecutivo

**Veredicto: aprobado con cambios.**

El núcleo conceptual es sólido y ya resuelve, correctamente, el problema que motivó crear `Gasto` en v1.5: separar **responsable económico** de **pagador real**. Ese hallazgo (sección 8 de este documento) es la parte del diseño mejor validada — los cuatro casos A-D de `02_DATABASE_DESIGN.md` §17-ter cubren la casuística real sin ambigüedad.

Pero la validación encontró **tres lagunas de diseño concretas** (no de negocio) que hay que cerrar antes de programar, porque tocan justo la distinción que se pidió cuidar — devengado vs. cobrado vs. liquidado vs. transferido — y **tres decisiones de negocio** que ningún documento actual resuelve:

**Lagunas de diseño** (sección N tiene el detalle):
1. `cobranzas` no tiene un campo de **período devengado**, distinto de `fecha_cobro` — hoy no hay forma no ambigua de saber si un pago de octubre corresponde al canon de septiembre o de octubre.
2. `liquidaciones` no tiene una forma de representar **"cerrada pero todavía no transferida al propietario"** — solo existen dos estados (`borrador`/`cerrada`), y no hay vínculo hacia el `movimiento_financiero` que efectivamente le paga al propietario.
3. `liquidaciones` no snapshotea el **porcentaje de titularidad aplicado** cuando hay co-titularidad — solo snapshotea comisión, gastos y bruto/neto.

**Decisiones de negocio pendientes** (sección J/K tienen el detalle): comisión ¿sobre lo devengado o sobre lo cobrado?; ¿existe el "gasto compartido" entre propietario e inquilino?; ¿se permite que una Cartera quede en saldo negativo?

Ninguna de las seis requiere rediseñar el modelo desde cero — son extensiones puntuales sobre tablas ya aprobadas, coherentes con los patrones que el propio `02_DATABASE_DESIGN.md` ya usa en otras entidades (snapshot, referencia opcional, `CHECK` condicional).

---

## B. Modelo conceptual final

Se confirman, sin cambios, las nueve entidades financieras ya aprobadas: **Cartera, Movimiento Financiero, Obligación Financiera, Cobranza, Liquidación, Gasto** (+ tablas de snapshot `liquidacion_detalle`/`liquidacion_detalle_gastos` y la tabla puente `reserva_movimientos_financieros`). No se propone ninguna entidad nueva.

Se proponen **extensiones de campo** sobre entidades existentes (detalle en sección N):

- `cobranzas.periodo_devengado` (nuevo) — a qué mes corresponde el cobro, independiente de cuándo se cobró.
- `liquidaciones`: nuevo estado `pagada` + `movimiento_id` (nullable, FK a `movimientos_financieros`) — mismo patrón exacto que `obligaciones_financieras.movimiento_id`.
- `liquidacion_detalle_titularidad` (nueva tabla hermana, mismo patrón que `liquidacion_detalle_gastos`) — snapshot del/los porcentaje(s) de titularidad vigentes al cerrar.
- Aclaración documental (no de esquema): **una Liquidación es siempre de un único Propietario** — con co-titularidad, un mismo período/Propiedad genera tantas Liquidaciones "hermanas" como Propietarios vigentes, cada una con su `total_bruto`/`total_gastos`/`total_neto` ya prorrateados por su porcentaje. Esto es una consecuencia directa de que `liquidaciones.contacto_id` es una columna singular, no una relación N:M — hoy es implícito, debería quedar explícito.

---

## C. Flujo económico completo

La secuencia propuesta en el brief es correcta en su mayoría; se ajusta en dos puntos (marcados con →):

```
Propiedad
 → Contrato de locación (fija comisión, depósito)
 → Alquiler (condición económica vigente = lo que se devenga cada mes)
 → Cobranza(s) del período  → [período devengado explícito, no solo fecha de cobro]
 → Gasto(s) del período con responsable = Propietario (afecta neto)
 → cierre de Liquidación (snapshot: cobranzas + gastos + comisión + % titularidad)
 → Movimiento Financiero de egreso/transferencia (Cartera empresarial → Cartera del Propietario)
 → Liquidación queda "pagada", referenciando ese Movimiento  → [vínculo hoy inexistente]
```

En paralelo, un Gasto con `responsable = Inquilino` y `pagador = Bancora` no pasa por Liquidación — genera una Obligación Financiera a favor de Bancora, saldada con un Movimiento de tipo `ingreso` (reintegro del Inquilino).

---

## D. Gastos — reglas completas

El mecanismo `responsable` (Propietario/Inquilino) × `pagador` (Bancora/Inquilino/Propietario) ya cubre correctamente la casuística real, incluyendo los casos que el negocio necesita distinguir:

| Variante mencionada en el brief | Cómo se representa hoy | ¿Alcanza? |
|---|---|---|
| Gasto de propietario / de inquilino | `responsable` | Sí |
| Gasto pagado por Bancora / por el inquilino / por el propietario | `pagador` | Sí |
| Gasto ya pagado / pendiente | presencia de `movimiento_id` / `obligacion_id` con estado `pendiente` / ninguno (nunca pasó por Bancora) | Sí |
| Gasto asociado a Propiedad / Contrato | `propiedad_id` obligatorio, `contrato_id` opcional | Sí |
| Gasto común (expensas) vs. particular; recurrente vs. extraordinario | `categoria` (Catálogo) | Sí — es una clasificación, no cambia identidad |
| **Gasto de Bancora** sin ninguna Propiedad (ej. alquiler de la oficina, software) | **No es un `Gasto`** — es un `movimiento_financiero` egreso directo desde la Cartera empresarial, sin fila en `gastos` | Correcto por diseño: `Gasto` existe específicamente para costos atribuibles a una Propiedad con posible divergencia responsable/pagador; un gasto puramente interno no tiene esa divergencia que resolver |
| **Gasto compartido** (ej. una reparación que el contrato dice que se paga 50/50 entre propietario e inquilino) | **No representable** — `responsable` es de un único valor | **DECISIÓN PENDIENTE DEL NEGOCIO** — ver sección K |

---

## E. Liquidaciones — reglas completas

- **Ingresos (`total_bruto`)**: suma de `cobranzas.importe` cuyo período devengado cae dentro de `[periodo_desde, periodo_hasta]` de la Liquidación (una vez agregado el campo de la sección N).
- **Gastos (`total_gastos`)**: suma de `gastos.importe` con `responsable = 'propietario'` cuya fecha cae dentro del mismo rango.
- **Comisión**: `contratos.comision_porcentaje` vigente, copiado sin reinterpretar a `liquidaciones.comision_porcentaje_aplicada` al cerrar. **Base de cálculo no resuelta** — ver sección K.
- **Neto**: `total_bruto − total_gastos − comisión`. Coincide exactamente con el caso de referencia ya usado en el prototipo (LQ-401: $1.200.000 − $120.000 − $80.000 − $96.000 = $904.000).
- **Estados** (propuesta, ver sección I): `borrador` (recalculable) → `cerrada` (snapshot inmutable, compromiso fijado con el propietario) → `pagada` (existe un Movimiento Financiero real que la saldó). Ningún estado se crea "por conveniencia de UI" — cada uno representa un hecho distinto: borrador = todavía no es un compromiso; cerrada = compromiso fijado pero el dinero no se movió; pagada = el dinero ya se movió.

---

## F. Tesorería — reglas completas

- **Ingreso / Egreso**: una Cartera, un Movimiento, `importe` positivo — ya bien resuelto.
- **Transferencia**: una única fila con origen y destino simultáneos — correctamente impide el doble conteo (invariante 18).
- **Ajuste — ¿hace falta?** Sí, pero con un criterio más estrecho del que el esquema deja ver hoy: `ajuste` es para diferencias que **no** son un hecho económico nuevo (redondeo, una diferencia de conciliación bancaria de centavos) — **nunca** para corregir un importe cargado mal, que ya tiene su propio mecanismo (`ajusta_movimiento_id`, fila nueva). Los documentos actuales no distinguen esto explícitamente entre sí; vale aclararlo en `02_DATABASE_DESIGN.md` §7 para que nadie use `tipo = 'ajuste'` como atajo para lo que debería ser una corrección con trazabilidad (`ajusta_movimiento_id`).

---

## G. Obligaciones vs. Movimientos

Ya modelado sin ambigüedad y confirmado correcto: la Obligación es el compromiso ("hay que pagar"), el Movimiento es el hecho ("se pagó"). Nunca se fusionan; el vínculo es siempre por referencia (`obligaciones_financieras.movimiento_id`), nunca por reemplazo de fila. La dirección (a favor o en contra de Bancora) se lee del `tipo` del Movimiento que la salda, no de un campo nuevo — esto ya está bien resuelto en `02_DATABASE_DESIGN.md` §17-ter punto 4.

---

## H. Devengado vs. Cobrado vs. Liquidado vs. Transferido

Este es el punto que más se pidió cuidar, y donde aparece el hallazgo principal de esta validación:

| Concepto | Qué es | Dónde vive hoy | ¿Está bien separado? |
|---|---|---|---|
| **Devengado** | Lo que corresponde según el contrato para un período (el canon vigente ese mes) | `alquiler_condiciones_economicas.monto` vigente en la fecha | Sí, en la medida en que se sepa a qué mes corresponde comparar — ver fila siguiente |
| **Cobrado** | Lo que efectivamente ingresó | `cobranzas.importe` | **No completamente** — falta el campo de período devengado (sección N); hoy `fecha_cobro` mezcla "cuándo entró la plata" con "qué mes paga", que son preguntas distintas |
| **Liquidado** | Lo que Bancora determinó que corresponde distribuir | `liquidaciones.total_neto` (snapshot al cerrar) | Sí, bien separado — es un cálculo cerrado propio |
| **Transferido** | Lo que efectivamente salió de la Cartera de Bancora hacia el Propietario | **No tiene un lugar hoy** — no existe el vínculo `liquidaciones → movimiento_financiero` | **No** — laguna real (sección N) |
| **Registrado en Tesorería** | El movimiento financiero real | `movimientos_financieros` | Sí |

La consecuencia concreta de la laguna de "Cobrado": sin período devengado explícito, dos cobros legítimos y distintos (el canon de septiembre pagado en octubre, y el canon de octubre pagado en octubre) son indistinguibles por fecha, lo que hace frágil justo la pregunta que un contador necesita responder con certeza.

---

## I. Estados y transiciones

| Entidad | Estados | Transición | Se calcula o se declara |
|---|---|---|---|
| Contrato | vigente / por vencer / finalizado / rescindido | automática por fecha + `contrato_eventos` | Calculado (Patrón H) |
| Alquiler | al día / atrasado | automática por cobranzas reales | Calculado |
| Cobranza | registrada / corregida | solo hacia adelante, vía fila nueva | Declarado (hecho cerrado) |
| Gasto | registrado / corregido | ídem | Declarado |
| Movimiento Financiero | registrado / corregido | ídem | Declarado |
| Obligación Financiera | pendiente → pagada / cancelada; "vencida" | pagada solo con `movimiento_id`; vencida es de lectura | Mixto |
| **Liquidación** | borrador → cerrada → **pagada** (propuesto) | cerrada es irreversible; pagada exige `movimiento_id` | Declarado + snapshot |
| Cartera | activa / inactiva | manual | Declarado |

---

## J. Casos normales

**Caso 1 — Alquiler cobrado completo, sin gastos.** Entidades: Alquiler, Cobranza. Ocurre: una Cobranza cubre exactamente el devengado del período. Sistema registra: la Cobranza con su período. Estado: Alquiler "al día". Movimiento: opcional, si se quiere ver el ingreso reflejado en la Cartera empresarial. No debe permitirse: que el sistema invente un segundo cobro para "completar" el período.

**Caso 2 — Cobrado completo, gastos a cargo del Propietario.** Entidades: + Gasto (`responsable=propietario`). Sistema registra el Gasto de forma independiente del cobro. Al liquidar, `total_gastos` lo descuenta. No debe permitirse: reducir el importe de la Cobranza para "restar" el gasto — la Cobranza sigue completa (regla ya explícita en §17-ter punto 2).

**Caso 3 — Cobrado completo, gastos a cargo del Inquilino.** El Gasto (`responsable=inquilino`) nunca entra a `total_gastos` de ningún Propietario, exista o no Movimiento asociado.

**Caso 4 — Alquiler cobrado parcialmente.** Requiere poder comparar lo devengado del período contra la suma de Cobranzas de ese mismo período devengado (laguna de la sección H). Estado: Alquiler "atrasado" (parcial). No debe permitirse: que el sistema trate un cobro parcial como si fuera el período completo.

**Caso 5 — Alquiler no cobrado.** Cero Cobranzas para ese período devengado. Estado: "atrasado"/mora. No genera Liquidación con base positiva para ese período (o genera una con `total_bruto = 0`, decisión de UI, no de dominio).

**Caso 6 — Gasto del Propietario, todavía no pagado.** `responsable=propietario`, `pagador` en principio irrelevante hasta que se pague — pero el campo es obligatorio (`NOT NULL`) según el diseño actual. Aclaración necesaria: si nadie pagó todavía, ¿qué valor tiene `pagador`? Lo correcto es registrar el `pagador` esperado/previsto (quién va a pagarlo) y dejar `movimiento_id`/`obligacion_id` nulos hasta que ocurra — el campo describe intención/responsabilidad prevista, no un hecho ya consumado. Vale aclarar esto explícitamente en el documento (no es una laguna de esquema, es una aclaración de lectura).

**Caso 7 — Gasto que el Propietario ya pagó directamente.** `responsable=propietario`, `pagador=propietario`. No genera Movimiento de Bancora ni Obligación — el dinero nunca pasó por una Cartera de Bancora. Igual descuenta de `total_gastos` (porque sigue siendo su responsabilidad, ya cubierta, no algo a reintegrarle).

**Caso 8 — Bancora paga un gasto por cuenta del Propietario.** Caso A de §17-ter: `pagador=bancora`, Movimiento inmediato (egreso), descuenta de `total_gastos`, sin Obligación.

**Caso 9 — Dos propietarios con titularidades distintas.** Dos filas en `titularidades` (ej. 60/40). Con el modelo actual, esto exige **dos Liquidaciones** para el mismo período/Propiedad, una por Contacto, cada una con su `total_bruto`/`gastos`/`neto` prorrateado por su porcentaje — ver hallazgo de la sección B/N (no hay snapshot de qué % se usó).

**Caso 10 — Tres propietarios.** Igual que el Caso 9, generalizado a N Liquidaciones hermanas. No debe permitirse: que la suma de los `total_neto` prorrateados de las N Liquidaciones hermanas no reconstruya el 100% de lo devengado del período (salvo por gastos de responsabilidad del Inquilino, que no entran a ninguna).

**Caso 11 — Cambio de propietario durante la vigencia del Contrato.** `titularidades` ya soporta cerrar una vigencia y abrir otra. Laguna real: si el cambio ocurre **a mitad de un período de Liquidación**, ¿se prorratea un mismo período entre el Titular saliente y el entrante, o el período de Liquidación debe partirse en dos? **No resuelto por ningún documento actual** — marcar como pendiente de definición explícita (sección K).

**Caso 12 — Gasto que corresponde a un período anterior** (ej. una factura de luz de agosto que llega y se carga en septiembre). Se registra con `fecha` = la fecha real del gasto (agosto), no la fecha de carga — ya cubierto por el comentario existente en `gastos.fecha` ("fecha del gasto, no necesariamente la del pago"). Si la Liquidación de agosto ya está cerrada, este Gasto no puede modificarla (invariante 15) — entra en la próxima Liquidación (ordinaria o complementaria), tal como ya prevé §17-ter punto 6.

**Caso 13 — Gasto que corresponde a un período posterior** (ej. se paga por adelantado un seguro anual). Simétrico al Caso 12: `fecha` refleja cuándo corresponde económicamente, no cuándo se pagó. Si el negocio necesita prorratear un gasto anual entre 12 Liquidaciones mensuales, eso **no está diseñado** — marcar como decisión pendiente si llegara a ser un caso real (hoy no hay evidencia de que lo sea).

**Caso 14 — Se detecta un gasto después de cerrar la Liquidación.** Ya resuelto explícitamente: la Liquidación cerrada no se toca (invariante 15); el Gasto entra a la próxima Liquidación de ese Propietario/Propiedad, ordinaria o declarada explícitamente como complementaria (invariante 6 lo permite como excepción declarada).

**Caso 15 — Liquidación aprobada y se detecta un error.** Nunca se edita la cerrada — se emite una Liquidación complementaria nueva, con el período declarado explícitamente como corrección (mismo mecanismo del Caso 14, ya aprobado en `01_5_DOMAIN_MODEL.md` invariante 15 y `00_6_DATA_PHILOSOPHY.md` §7.1).

**Caso 16 — Liquidación generada pero todavía no pagada al Propietario.** Requiere el estado `pagada` propuesto en la sección N — hoy el modelo no distingue esto de "cerrada" a secas.

**Caso 17 — Liquidación pagada al Propietario.** Requiere el vínculo `liquidaciones.movimiento_id` propuesto — el Movimiento de egreso/transferencia desde la Cartera empresarial hacia la Cartera (o el medio de pago) del Propietario.

**Caso 18 — El Propietario recibe un importe distinto al calculado, por un ajuste.** No se edita la Liquidación cerrada (nunca). Se resuelve igual que el Caso 15: una Liquidación complementaria (positiva o negativa) que documente la diferencia, nunca sobrescribiendo el neto original.

**Caso 19 — Un Propietario con varias Propiedades administradas.** No requiere ningún cambio de modelo — son Liquidaciones independientes, una por (Contacto, Propiedad, período); el negocio puede agruparlas solo a nivel de reporte/Dashboard (proyección de lectura, nunca una tabla nueva, coherente con `01_5_DOMAIN_MODEL.md` §11).

**Caso 20 — Una misma Propiedad con varios Contratos a lo largo del tiempo.** Ya resuelto: Contrato no se reabre, cada relación nueva es un Contrato nuevo (invariante del Domain Model); las Liquidaciones de cada período siguen atadas a la Propiedad y al Propietario vigente en ese momento, no al Contrato específico — correcto, porque Liquidación depende de Contacto+Propiedad, no de Contrato.

---

## K. Casos negativos (deben fallar)

1. Liquidar una Propiedad inexistente → falla de integridad referencial.
2. Liquidar un Alquiler/Contrato inexistente.
3. Cerrar una Liquidación sin ninguna Cobranza ni Gasto que la respalde en el período (nada que liquidar).
4. Registrar un Movimiento Financiero sin ninguna Cartera de origen ni destino → viola el `CHECK` por `tipo` ya diseñado.
5. **Transferir más dinero del disponible en la Cartera de origen** — hoy el esquema no lo impide (el saldo es siempre calculado, nunca validado contra un mínimo). **DECISIÓN PENDIENTE DEL NEGOCIO:** ¿una Cartera puede quedar en saldo negativo (ej. una caja chica en descubierto momentáneo) o debe rechazarse siempre a nivel de Aplicación?
6. Modificar (`UPDATE`) una Liquidación cerrada → debe rechazarlo el trigger ya diseñado (§15, §24).
7. Eliminar un Movimiento Financiero histórico → no debe existir ninguna ruta de `DELETE` expuesta.
8. Asignar un Gasto a una Propiedad que no existe o no está administrada por Bancora.
9. Usar una Titularidad que no estaba vigente en la fecha de la Liquidación — mismo criterio que ya aplica `ContratosService` a Contrato (memoria de sesión anterior); debe extenderse a Liquidación explícitamente.
10. Generar doble Liquidación para el mismo `(Contacto, Propiedad, período)` → ya cubierto por el `EXCLUDE` de rango de fechas (invariante 6).
11. **Marcar como "pagada" una Liquidación que ya estaba pagada** (doble transferencia) → requiere el `CHECK` análogo al de Obligación una vez exista el estado `pagada` (hallazgo de esta validación, no cubierto hoy porque el estado no existe todavía).
12. Registrar una Obligación Financiera como `pagada` sin `movimiento_id` → ya cubierto por `CHECK` existente.
13. Crear un Gasto con `responsable`/`pagador` fuera del conjunto permitido → ya cubierto por `CHECK`.
14. Cerrar una Liquidación cuya suma de porcentajes de titularidad de sus Liquidaciones "hermanas" del mismo período no reconstruye el 100% vigente → regla nueva, no existe hoy (relacionada con el Caso 9/10).
15. Registrar un Gasto con fecha fuera de la vigencia del Contrato que referencia (ej. un Contrato ya rescindido antes de esa fecha) → no hay regla explícita hoy, debería agregarse.
16. Registrar una Cobranza cuyo período devengado cae fuera de la vigencia del Alquiler que la origina — aplica una vez exista el campo de período (Caso 4-5).
17. Cerrar dos veces la misma Liquidación (`borrador` → `cerrada` → intentar cerrar de nuevo) — la transición ya es irreversible por diseño, pero conviene un rechazo explícito, no solo "no pasa nada".

---

## L. Inmutabilidad

Ya bien resuelto para lo que existía hasta ahora: Cobranza, Movimiento Financiero y Gasto nunca se editan (se corrigen con fila nueva vía `ajusta_*_id`); una Liquidación cerrada es snapshot puro; Titularidad no se sobrescribe (cierra vigencia + abre fila nueva). El ejemplo del brief (titularidad 60%→70% no debe alterar una Liquidación ya cerrada) **ya se cumple hoy** porque `titularidades` es histórica por diseño — pero la garantía es más fuerte y más auditable si además se snapshotea el porcentaje aplicado directamente en la Liquidación (sección N), en vez de depender de reconstruir el estado histórico de Titularidad al leerla. Es el mismo criterio que ya se aplicó a `comision_porcentaje_aplicada` — vale aplicarlo también acá por consistencia, no porque lo actual esté roto.

---

## M. Historización / snapshots

Snapshots ya aprobados: `liquidacion_detalle` (Cobranzas), `liquidacion_detalle_gastos` (Gastos), `liquidaciones.comision_porcentaje_aplicada`. Snapshot que falta (sección N): porcentaje de titularidad aplicado por Liquidación, y la referencia al Movimiento que efectivamente la pagó.

---

## N. Cambios necesarios en documentación

| Documento | Cambio propuesto | Motivo |
|---|---|---|
| `02_DATABASE_DESIGN.md` §7 (`cobranzas`) | Agregar `periodo_devengado` (mes/período que paga), distinto de `fecha_cobro` | Cierra la laguna devengado↔cobrado (sección H) |
| `02_DATABASE_DESIGN.md` §7 (`liquidaciones`) | Agregar estado `pagada` + `movimiento_id` (nullable, FK a `movimientos_financieros`), mismo patrón que `obligaciones_financieras` | Representa "transferido al Propietario" (Casos 16-17) |
| `02_DATABASE_DESIGN.md` §7 | Nueva tabla hermana `liquidacion_detalle_titularidad` (mismo patrón que `liquidacion_detalle_gastos`) | Snapshot del % de titularidad aplicado, necesario para co-titularidad (Casos 9-11) |
| `01_5_DOMAIN_MODEL.md` §3 (relación Liquidación) | Aclarar explícitamente: una Liquidación es siempre de un único Propietario; co-titularidad implica Liquidaciones "hermanas" prorrateadas, no una Liquidación con múltiples Contactos | Hoy es implícito por el tipo de columna, no está dicho en prosa |
| `02_DATABASE_DESIGN.md` §27 (riesgos pendientes) | Agregar cuatro puntos: (a) comisión sobre devengado vs. cobrado, (b) gasto compartido propietario/inquilino, (c) prorrateo cuando cambia la condición económica o la titularidad a mitad de período, (d) ¿se permite saldo negativo de Cartera? | Decisiones de negocio, no de esquema — no deben quedar implícitas |
| `01_5_DOMAIN_MODEL.md` §10 (invariantes) | Evaluar agregar una invariante de coherencia de co-titularidad: la suma de `total_neto` de las Liquidaciones hermanas de un mismo período/Propiedad debe reconstruir el 100% de lo devengado (menos gastos de responsabilidad del Inquilino) | Consecuencia directa de aceptar el modelo de "Liquidaciones hermanas" |

---

## O. Orden recomendado de implementación

Slices verticales, cada uno usable de forma independiente y verificable end-to-end antes de avanzar al siguiente — mismo criterio que ya funcionó para Contrato→Alquiler:

1. **Cobranza** (con `periodo_devengado` ya resuelto en el diseño) — permite ver, por primera vez, el estado real de pago de un Alquiler, sin depender de nada del resto de Financiero.
2. **Gasto** (registro simple: responsable/pagador/comprobante, sin vínculo todavía a Movimiento u Obligación) — permite empezar a cargar costos reales de una Propiedad.
3. **Cartera + Movimiento Financiero** (el motor de tesorería genérico) — ya usable de forma independiente para gastos operativos internos de Bancora, sin esperar a Liquidación.
4. **Obligación Financiera** — conecta con los casos B/D de Gasto y con pagos previstos no financieros todavía (servicios, impuestos).
5. **Liquidación completa** (cálculo cerrado + snapshot de comisión, gastos y titularidad) — el slice más complejo; depende de que 1-4 ya tengan datos reales para poder validarse contra casos reales, no simulados.
6. **Liquidación → Transferencia** (estado `pagada`, vínculo con el Movimiento Financiero real) — cierre del circuito completo, último porque depende de que 5 exista.

---

## Regla final aplicada

Las siguientes preguntas quedan explícitamente marcadas como **DECISIÓN PENDIENTE DEL NEGOCIO** — no se asumió ninguna respuesta:

1. ¿La comisión de Bancora se calcula sobre lo **devengado** (el canon pactado, cobre o no cobre el inquilino) o sobre lo **efectivamente cobrado** ese período?
2. ¿Existe el "gasto compartido" — un costo cuya responsabilidad económica se divide por porcentaje entre Propietario e Inquilino — o todo gasto tiene siempre un único responsable?
3. ¿Puede una Cartera quedar en saldo negativo (sobregiro momentáneo) o toda transferencia/egreso debe rechazarse si excede el saldo disponible?
4. Cuando la condición económica de un Alquiler o la Titularidad de una Propiedad cambia **a mitad de un período de Liquidación**, ¿el período se prorratea entre el valor viejo y el nuevo, o el período de Liquidación debe cortarse en dos automáticamente?

---

## Cierre — decisiones de negocio incorporadas (2026-09-07)

Las cuatro decisiones marcadas como pendientes fueron resueltas por el negocio y ya están incorporadas en `01_5_DOMAIN_MODEL.md` v1.6 y `02_DATABASE_DESIGN.md` v1.4 (ver la sección 32 de cierre de ese documento):

1. **Comisión** → se calcula sobre lo **efectivamente cobrado** del período, nunca sobre lo devengado (invariante 29 del Domain Model).
2. **Gasto compartido** → el negocio confirmó que puede existir responsabilidad económica dividida entre Propietario e Inquilino. El modelo conceptual se generalizó a un reparto porcentual (VO "Reparto de responsabilidad económica"); la implementación del primer slice se acota deliberadamente a los dos valores extremos (100/0), ampliable después sin migración de datos ni cambio de tipo de columna.
3. **Cartera con saldo negativo** → nunca se permite; se rechaza a nivel de trigger cualquier egreso/transferencia que dejaría el saldo calculado por debajo de cero (invariante 28).
4. **Cambios a mitad de período** → resuelto sin un mecanismo nuevo de "tramos": el generador de Liquidaciones elige siempre períodos donde la composición de titularidad se mantiene constante (períodos más cortos cuando cambia), y la condición económica del Alquiler ya estaba versionada, alcanza para calcular el devengado de lectura sin persistir nada nuevo (invariante 32).

Se corrigió además, antes de canonizarse, una invariante de co-titularidad propuesta en este documento (sección J, Casos 9-10, y sección N) que exigía incorrectamente que la suma de los `total_neto` de las Liquidaciones hermanas reconstruyera el 100% del devengado — matemáticamente imposible porque `neto = bruto − gastos − comisión`. La invariante correcta (32 del Domain Model) aplica esa restricción solo sobre `total_bruto`.

**No queda ninguna DECISIÓN PENDIENTE DEL NEGOCIO abierta.** Quedan únicamente dos detalles de implementación explícitamente diferidos a la capa de Aplicación (no de negocio): el prorrateo día-a-día de una Cobranza que cae a caballo entre dos tramos de titularidad distinta, y el cálculo del reintegro proporcional al Inquilino cuando se habilite el reparto compartido de Gasto — ambos documentados en `02_DATABASE_DESIGN.md` §27 y §17-ter respectivamente.

**El dominio Financiero de Bancora queda funcionalmente definido y documentado.** Con este cierre, `01_5_DOMAIN_MODEL.md` v1.6 y `02_DATABASE_DESIGN.md` v1.4 habilitan recién ahora el diseño técnico (schema Prisma, migraciones, módulos NestJS, frontend) — este documento, por sí solo, sigue sin autorizarlo.

---

*Fin del documento 01_6_FINANCIERO_DOMAIN_VALIDATION.md — cerrado. Las decisiones y cambios de diseño de este documento ya están incorporados en `01_5_DOMAIN_MODEL.md` v1.6 y `02_DATABASE_DESIGN.md` v1.4, que son ahora la referencia canónica — este documento se conserva como registro de cómo se llegó a esas decisiones.*
