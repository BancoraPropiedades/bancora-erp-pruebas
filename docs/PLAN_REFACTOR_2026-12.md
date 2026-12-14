# Plan: ficha única de Propiedad, contratos y Recibos (pedido del 2026-12-14)

Objetivo: menos clics, edición directa y todo conectado
(Propiedades ↔ Contratos ↔ Personas ↔ Tesorería/Recibos).

## Lo que ya existe (punto de partida)

| Tema | Hoy |
|---|---|
| Ficha de Propiedad | 11 pestañas: Resumen, Galería, Características, Ubicación, Propietarios e inquilinos, Contratos, Alquiler, Gastos, Liquidaciones, Documentos, Historial. La edición se hace en un modal (`PropiedadFormButton`). |
| Datos | ambientes, dormitorios, baños, cocheras, m², expensas (monto + moneda), `servicios` (un texto libre), llaves, acceso, notas. **No** hay título interno, etiquetas, calefacción ni "paga expensas sí/no". |
| Características | Lista cerrada del catálogo `caracteristica_propiedad`, sin valor (es sí/no). |
| Buscador | El de propiedades busca por calle, barrio y zona. |
| Contrato | Exige al menos dos partes con los roles principales (ej. propietario + inquilino). La comisión es **una sola**: % mensual, suma fija mensual o cobro único (pagado por inquilino **o** propietario, sin cuotas). El depósito ya va por persona y en cuotas. No dice quién lo custodia. Desde el #55 dice quién se queda con la comisión. |
| Agenda de cobros | `CobroProgramado`: cuotas de depósito y la comisión única. Se saldan al registrar una Cobranza. Se ven en Tesorería → "Por cobrar". |
| Tesorería | Cobranzas (siempre ligadas a un contrato o alquiler, con su Movimiento y la caja/cuenta = `Cartera`), Movimientos, Gastos, Liquidaciones (con página para imprimir). **No hay recibos.** |
| Alertas de aumentos | **Ya existen** (#53): índices IPC/ICL que se actualizan solos, propuesta de aumento por contrato, página Propiedades → Aumentos y notificaciones en la campana (aumentos próximos y cobros vencidos). No hay que construirlas de nuevo. |

## Etapas (cada una es un PR, con su OK antes de mergear)

### Etapa 1: Ficha única de Propiedad
**Base de datos** (columnas nuevas en `propiedades`, todas opcionales):
- `titulo_interno` (ej. "Nuba").
- `etiquetas` (lista de textos: "mono ana", "24 de septiembre").
- `calefaccion` (texto libre con sugerencias: gas natural, losa radiante, leña…).
- `paga_expensas` (sí/no/sin dato).

**Características libres:** `propiedad_caracteristicas` suma una columna `valor`, para pares clave-valor (ej. "Pileta: climatizada"). Las características nuevas se crean al vuelo en el mismo catálogo, así se pueden reutilizar en otras propiedades.

**Pantalla:**
- "Resumen" absorbe Galería, Características y Ubicación, en bloques: cabecera con título interno y etiquetas, fotos, datos generales, características, ubicación con mapa, llaves y acceso.
- Cada dato se edita en el lugar: clic, cambiar, y se guarda solo al salir del campo, con un "Guardado ✓" discreto.
- El modal grande queda solo para el alta.
- Las pestañas pasan de 11 a 8.

**Buscador:** el de Propiedades, los selectores de propiedad y la paleta (Ctrl+K) buscan también por título interno y etiquetas.

### Etapa 2: Servicios y cuentas
- Tabla nueva `propiedad_servicios` con estos campos: servicio (Luz, Gas, Agua, Internet, Municipal, Expensas, Otro), empresa, número de cuenta/cliente/medidor, titular y observaciones.
- Se carga en el Resumen, fila por fila, con edición directa.
- El texto libre actual de `servicios` queda visible como nota, para pasarlo a filas a mano.
- Botón **"Copiar servicios"**: arma un texto limpio para pegar en WhatsApp. Ejemplo:
  ```
  Servicios — Morel 8035, 2
  • Luz (Edersa): cuenta 123456 — titular Juan Pérez
  • Gas (Camuzzi): cliente 98765
  ```

### Etapa 3: Contratos: partes en cualquier orden, comisión por parte, honorarios y depósito
1. **Partes en cualquier orden:**
   - Un contrato se puede guardar con las partes que haya, por ejemplo hoy solo el garante.
   - La ficha muestra "Faltan: propietario, inquilino".
   - Lo único que sigue exigiendo las partes completas es **activar el Alquiler**, porque sin inquilino no hay a quién cobrar.
   - Las partes se agregan o se sacan cuando sea, desde Editar contrato.
2. **Comisión inmobiliaria por parte:**
   - Tabla nueva `contrato_honorarios`, con una fila por quien paga: inquilino, propietario, comprador o vendedor.
   - Cada fila lleva monto fijo o % (del total del contrato o del precio), moneda, pago único o en N cuotas, y el primer vencimiento.
   - Cada cuota va a la agenda de cobros ("Por cobrar"), igual que el depósito.
   - La comisión "Cobro único" de hoy se migra a esta tabla sola.
3. **Honorarios de administración (mensuales):**
   - Es lo que hoy es "Porcentaje" o "Suma fija por mes": lo que Bancora descuenta en cada liquidación.
   - Queda como un bloque aparte y con su nombre, para que no se mezcle con la comisión de la operación.
4. **Custodia del depósito:** campo `deposito_custodia` (Propietario / Inmobiliaria / Otro, a definir) con una nota. Se ve en la ficha del contrato junto al monto y la moneda.

### Etapa 4: Recibos en Tesorería
**Base de datos:**
- `recibos`:
  - Número correlativo automático, asignado **al emitir** para que los borradores no consuman números, y fecha.
  - Estado: Borrador / Emitido / Cobrado / Anulado, con motivo si se anula.
  - Moneda, medio de pago y caja/cuenta de destino (`Cartera`, ya existe).
  - Vínculos: propiedad, contrato y pagador (contacto, o un nombre libre si es un tercero).
  - Observaciones y total.
- `recibo_items`:
  - Concepto: alquiler, comisión, honorarios, depósito, expensas, servicios u otro.
  - Descripción, período (mes) e importe.
  - Opcionalmente, la cuota (`CobroProgramado`) que salda.

**Al marcarlo Cobrado**, todo en una sola operación:
- Se registra la Cobranza de cada ítem, con su movimiento en la caja elegida.
- Se saldan las cuotas vinculadas (depósito, comisión, honorarios).
- En la ficha, el mes de alquiler queda pagado.
- Anular revierte lo anterior.

**Pantalla** (Tesorería → Recibos, en una sola página):
- Se elige la propiedad y se sugieren solos el inquilino activo, el propietario, el contrato vigente y el alquiler del mes con su valor actualizado. También aparecen las cuotas pendientes (comisión, depósito, honorarios) y las expensas.
- Cada sugerencia se suma al recibo con un clic, y los totales se calculan solos.
- Vista previa del recibo con el logo, que se imprime o se guarda como PDF desde el navegador, igual que las liquidaciones.
- Botón "Copiar para WhatsApp".

**Aviso legal:** el recibo es un comprobante interno, no una factura. Va a decir "Documento no válido como factura". La facturación electrónica de ARCA (ex AFIP) queda fuera de este alcance.

**Base para la Tesorería completa:** caja diaria, cuentas corrientes por persona y conciliación bancaria se apoyan en las mismas tablas (recibos, cobranzas, movimientos y carteras).

## Orden propuesto
1 → 2 → 3 → 4. Los Recibos van al final porque usan las cuotas de la etapa 3. Las etapas 1 y 2 son independientes y se pueden revisar mientras avanzo con la siguiente.
