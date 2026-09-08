# 01.5 · Modelo Conceptual de Dominio

| | |
|---|---|
| **Documento** | 01_5_DOMAIN_MODEL.md |
| **Tipo** | Modelo conceptual de dominio (no técnico de implementación) |
| **Estado** | Ready for Database Design |
| **Producto** | ERP/CRM Inmobiliario — Bancora Propiedades |
| **Depende de** | `00_PROJECT_VISION.md`, `00_5_PRODUCT_PHILOSOPHY.md`, `00_6_DATA_PHILOSOPHY.md`, `01_SYSTEM_ARCHITECTURE.md` |
| **Audiencia** | Equipo de arquitectura y desarrollo |
| **Revisión** | v1.6 — ver historial de versiones |

### Historial de versiones

| Versión | Motivo del cambio |
|---|---|
| v1.6 | Cierra las cuatro decisiones de negocio pendientes detectadas por la validación funcional del dominio Financiero (`01_6_FINANCIERO_DOMAIN_VALIDATION.md`): (1) la comisión de una Liquidación se calcula siempre sobre lo **efectivamente cobrado** del período, nunca sobre lo devengado; (2) el responsable económico de un **Gasto** se generaliza de un valor binario a un **reparto porcentual** entre Propietario e Inquilino (100/0, 0/100 o intermedio), preparando el modelo para el caso de responsabilidad compartida sin obligar a implementarlo en el primer slice; (3) se agrega la invariante de que una **Cartera nunca puede tener saldo negativo**; (4) se resuelve el caso de cambio de titularidad o de condición económica a mitad de un período de Liquidación mediante una regla de generación (períodos más cortos cuando cambia la composición de titularidad) en vez de un mecanismo nuevo de "tramos". Corrige además una invariante propuesta (no aprobada) en la validación funcional que exigía incorrectamente que la suma de los `total_neto` de Liquidaciones "hermanas" reconstruyera el 100% del devengado — matemáticamente imposible una vez que se descuentan gastos y comisión; se reemplaza por una invariante correcta sobre `total_bruto`, no sobre el neto (ver invariantes 28-32, sección 10). No reabre ninguna otra decisión de v1.0-v1.5. |
| v1.5 | Cierra la microfase de definición de negocio previa al primer vertical slice (Contacto → Asignación de Rol → Titularidad → Contrato → Alquiler, con el camino hacia Cobranza → Gasto → Liquidación → Tesorería preparado conceptualmente). Incorpora al dominio Financiero la entidad derivada **Gasto** (hallazgo crítico: `movimientos_financieros`/`obligaciones_financieras` por sí solos no alcanzaban para representar un costo cuyo responsable económico y cuyo pagador real son personas distintas — ver secciones 2, 3, 7, 10). No reabre ninguna decisión de v1.0-v1.4: Titularidad, Contrato, Alquiler, Cobranza y Liquidación se confirman tal como estaban aprobadas, sin cambios de campos (esos son detalle de `02_DATABASE_DESIGN.md`, no de este documento conceptual). |
| v1.0 | Versión inicial del modelo conceptual de dominio, organizado en cinco dominios (Comercial, Operación Inmobiliaria, Financiero, Productividad, Plataforma), coherente con `01_SYSTEM_ARCHITECTURE.md`. |
| v1.1 | Incorpora la resolución de seis observaciones abiertas de la revisión cruzada de v1.0: (1) se agrega **Titularidad** como entidad derivada explícita, distinta de Asignación de Rol; (2) se documenta el **snapshot inmutable** de una Liquidación cerrada como excepción deliberada al principio de no-duplicación de datos; (3) se agrega **Reserva** como entidad del dominio Comercial para representar la etapa previa a un Contrato de venta; (4) se aclara explícitamente que **Workspace no es una entidad del dominio**; (5) se separan conceptualmente **Catálogo** y **Parámetro**; (6) se documenta la separación entre **Rol de Contacto** y **Rol de acceso**, difiriendo el diseño de RBAC al dominio Plataforma. La revisión cruzada posterior a estos cambios detectó una contradicción estructural nueva (dependencia circular Comercial ↔ Operación Inmobiliaria vía Reserva), documentada como pendiente de resolución. |
| v1.2 | Resuelve la contradicción estructural detectada en v1.1: **Reserva se reclasifica del dominio Comercial al dominio Operación Inmobiliaria**, aplicando el principio explícito "el dominio que inicia una acción no necesariamente es el dominio propietario de la entidad que esa acción crea" — Reserva puede iniciarse desde un flujo comercial, pero su dueño conceptual es Operación Inmobiliaria porque representa una operación sobre una Propiedad concreta. El componente financiero de una Reserva (importe entregado, devolución, aplicación) queda explícitamente a cargo del dominio Financiero, sin convertir a Reserva en una entidad financiera. Esta reclasificación se hizo posible porque `01_SYSTEM_ARCHITECTURE.md` v1.2 reformula la regla de dependencias entre dominios (antes una prohibición absoluta para Comercial) distinguiendo ownership de entidades, dependencia de dominio, consulta/referencia entre dominios y dependencia circular — ver `01_SYSTEM_ARCHITECTURE.md` sección 7. |
| v1.3 | Incorpora el nuevo alcance de **Tesorería y gestión financiera**, aprobado primero en `00_PROJECT_VISION.md` v1.2 y `01_SYSTEM_ARCHITECTURE.md` v1.3. Se agregan al dominio Financiero tres entidades nuevas: **Cartera** (maestra — un ámbito financiero, empresarial o personal), **Movimiento Financiero** (derivada — ingreso/egreso/transferencia/ajuste efectivamente realizado sobre una o más Carteras) y **Obligación Financiera** (maestra — un compromiso de pago futuro, distinto del Movimiento que eventualmente lo salda). Categoría y Centro de Gasto **no** se modelan como entidades nuevas — se resuelven como valores nuevos del Catálogo ya existente (Plataforma), evitando duplicar el mecanismo de gobierno de valores. Proveedor tampoco es una entidad nueva — sigue siendo un rol de Contacto ya aprobado (`00_PROJECT_VISION.md` §5.2). La separación entre finanzas empresariales y personales surge exclusivamente del atributo `ámbito` de Cartera, no de un modelo paralelo. No se modifica ninguna decisión ya aprobada sobre Contacto, Titularidad, Reserva, el snapshot de Liquidación, Workspace, los cinco dominios ni las reglas de ownership/dependencia entre dominios. |
| v1.4 | Incorpora el módulo de **CRM** (`00_PROJECT_VISION.md` v1.3). Se agregan al dominio Comercial cuatro entidades derivadas: **Lead** (de Contacto — oportunidad comercial concreta, con ciclo de vida propio), **Consulta** (de Contacto, opcionalmente asociada a un Lead — necesidad concreta y temporal expresada por un Contacto), **Conversación** (de Contacto — hilo de comunicación por canal) y **Mensaje** (de Conversación — comunicación puntual, inmutable). Se agrega al dominio Operación Inmobiliaria la entidad derivada **Oferta** (de Propiedad — cómo se comercializa una Propiedad en un momento determinado: operación, precio, condiciones; distinta de la identidad física de la Propiedad, de Reserva y de Contrato; una Propiedad puede tener más de una Oferta vigente simultánea si corresponden a operaciones distintas). Se agrega el Objeto de Valor **Proveniencia** (sección 9), usado por los campos estructurados de una Consulta que puedan originarse en una automatización. Se actualiza la sección 11 (límites entre dominios) para reflejar la nueva categoría de **referencia de lectura/asociación**, definida y acotada en `01_SYSTEM_ARCHITECTURE.md` v1.4 §7.5: Comercial puede referenciar opcionalmente una Oferta de Operación Inmobiliaria desde una Consulta, sin que eso invierta ni contradiga la dirección de dependencia existencial ya aprobada (Operación Inmobiliaria depende de Comercial, nunca al revés) — son dos categorías de relación distintas, no una excepción a la regla de circularidad ya vigente. Se agregan las invariantes 21-26 (sección 10, estrictamente al final de la lista existente, sin renumerar las anteriores) y las entradas correspondientes en las secciones 2 a 9. No se modifica ninguna entidad, relación, invariante ni regla de ownership/dependencia de v1.0-v1.3 ya aprobadas. |

> Este documento describe el **mapa conceptual del negocio**: qué entidades existen, qué representan, cómo se relacionan y qué reglas invariantes deben cumplir siempre. No define tablas, columnas, claves, tipos de dato de almacenamiento ni ningún detalle de ORM — esas decisiones pertenecen al futuro diseño de base de datos y deben derivarse de este modelo, nunca al revés. Los términos **Entidad**, **Objeto de valor** y **Agregado** se usan aquí en su sentido conceptual de modelado de dominio, no como construcciones técnicas.

---

## 1. Entidades maestras del sistema

Una **entidad maestra** tiene identidad propia, independiente y permanente (`00_6_DATA_PHILOSOPHY.md` §2): puede existir, ser referenciada y tener significado de negocio por sí sola, sin depender de que exista antes otra entidad de negocio específica.

| Entidad maestra | Qué representa | Dominio dueño |
|---|---|---|
| **Contacto** | Toda persona física, empresa u organismo que se relaciona con la inmobiliaria, bajo una identidad única (`00_PROJECT_VISION.md` §5.2). | Comercial |
| **Propiedad** | Un inmueble administrado por la inmobiliaria, en venta o en alquiler. | Operación Inmobiliaria |
| **Contrato** | El instrumento formal que origina una relación jurídica y comercial (venta o locación) sobre una Propiedad. | Operación Inmobiliaria |
| **Evento de Agenda** | Una actividad planificada o realizada (visita, firma, llamado, vencimiento, reunión). | Productividad |
| **Documento** | Un instrumento formal (contrato firmado, boleto, recibo, comprobante) que respalda información operativa. | Productividad |
| **Usuario** | Una identidad de acceso interno al sistema, con su rol de acceso. | Plataforma |
| **Catálogo** | Un conjunto gobernado de valores reutilizables del negocio, usado para clasificar o parametrizar entidades (tipos de propiedad, roles de Contacto, estados, métodos de pago, índices de actualización, tipos de documento, etc.). | Plataforma |
| **Parámetro** | Una configuración general que modifica el comportamiento del sistema o de una regla de negocio (por ejemplo, el porcentaje de comisión vigente). Distinto de un Catálogo: no es una lista de valores para clasificar entidades, sino un valor de configuración que la operación del sistema consulta. | Plataforma |
| **Cartera** | Un ámbito financiero con identidad propia — una cuenta bancaria, una caja u otra fuente financiera — de ámbito **empresarial** (de la inmobiliaria) o **personal** (de un Contacto, típicamente aunque no exclusivamente con rol Propietario), que acumula Movimientos Financieros a lo largo del tiempo. Es el único mecanismo que distingue lo empresarial de lo personal — no existe un modelo financiero paralelo para cada ámbito. | Financiero |
| **Obligación Financiera** | Un compromiso de pago futuro (vencimiento) — un servicio, un impuesto, un seguro, una deuda con un proveedor, un alquiler, una tarjeta, entre otros — distinto del Movimiento Financiero que eventualmente lo salda (ver sección 2). | Financiero |

> **Rol de Contacto vs. Rol de acceso.** Son dos conceptos independientes que este modelo no confunde ni fusiona. El **Rol de Contacto** (ver *Asignación de Rol*, sección 2) identifica la relación de negocio que un Contacto tiene con la inmobiliaria — Propietario, Inquilino, Cliente/Prospecto, Garante, etc. (`00_PROJECT_VISION.md` §5.2) — y no requiere que ese Contacto tenga acceso al sistema. El **Rol de acceso** identifica los permisos y capacidades que un **Usuario** tiene dentro del sistema (`00_PROJECT_VISION.md` §5.1) y es independiente de si ese Usuario es, además, un Contacto (`00_6_DATA_PHILOSOPHY.md` no exige ni asume esa relación; ver también invariante 13, sección 10). Este documento no modela el detalle interno de Rol de acceso ni de RBAC — su diseño queda diferido al dominio Plataforma y a la documentación de arquitectura funcional específica que lo detalle.

---

## 2. Entidades derivadas

Una **entidad derivada** solo tiene sentido de negocio en el contexto de una entidad maestra que la origina; no se crea ni se sostiene de forma independiente (`00_6_DATA_PHILOSOPHY.md` §6-7, §11).

| Entidad derivada | Deriva de | Qué representa |
|---|---|---|
| **Asignación de Rol** | Contacto | El hecho, con vigencia en el tiempo, de que un Contacto tiene un determinado rol de negocio (Propietario, Inquilino, Cliente/Prospecto, Garante, etc.). |
| **Titularidad** | Propiedad (con referencia a un Contacto con rol Propietario) | El hecho, con vigencia y porcentaje, de que uno o más Contactos poseen derechos de titularidad sobre una Propiedad específica. **No es lo mismo que la Asignación de Rol Propietario**: el rol identifica la relación de negocio del Contacto con la inmobiliaria (puede existir sin ninguna Propiedad puntual asociada), mientras que la Titularidad identifica la relación concreta de ese Contacto con una Propiedad determinada, con su propio porcentaje, vigencia e historial de cambios. |
| **Reserva** | Propiedad y Contacto (rol Cliente/Prospecto o Comprador) | La etapa comercial previa a la formalización de una operación de venta: un Contacto interesado compromete una Propiedad mediante un importe entregado, antes de que exista un Contrato. |
| **Alquiler** | Contrato (de locación) | La operación activa y continua que ejecuta un Contrato de locación mes a mes. |
| **Movimiento Financiero** | Al menos una Cartera (origen y/o destino según su tipo) | El registro de un ingreso, egreso, transferencia o ajuste efectivamente realizado sobre una o más Carteras. Una transferencia no es un ingreso ni un egreso artificial: es su propio tipo, con Cartera de origen y de destino simultáneas. |
| **Cobranza** | Alquiler / Contrato | El registro de un cobro efectivo asociado a una operación. |
| **Liquidación** | Cobranzas + Contacto (rol Propietario) + Propiedad | El cálculo cerrado de rendición de cuentas a un propietario para un período. |
| **Versión de Documento** | Documento | Cada instancia de contenido que un Documento tuvo a lo largo del tiempo. |
| **Registro de Auditoría** | Cualquier entidad del sistema | La constancia inmutable de un cambio ocurrido sobre un dato de negocio (`00_6_DATA_PHILOSOPHY.md` §13). |
| **Lead** *(v1.4)* | Contacto | La oportunidad comercial concreta y diferenciada que un Contacto representa en un momento dado, con ciclo de vida propio (estados, agente asignado, prioridad, conversión o pérdida) — independiente del rol de Contacto y de las Consultas que la componen. Un mismo Contacto puede tener varios Leads, incluso simultáneamente activos, si representan oportunidades diferenciadas. |
| **Consulta** *(v1.4)* | Contacto (opcionalmente asociada a un Lead) | La necesidad o demanda concreta y temporal que un Contacto expresa — qué busca, con qué condiciones —, sin que su existencia dependa de que ya haya una oportunidad comercial calificada. Puede asociarse a un Lead en cualquier momento posterior a su creación. |
| **Conversación** *(v1.4)* | Contacto | Un hilo de comunicación con un Contacto a través de un canal determinado (WhatsApp, llamada, email, reunión, nota interna, u otro que se incorpore en el futuro). |
| **Mensaje** *(v1.4)* | Conversación | Cada comunicación puntual dentro de una Conversación, inmutable una vez creada — en particular si proviene de una importación histórica. |
| **Oferta** *(v1.4)* | Propiedad | Cómo se comercializa una Propiedad en un momento determinado — operación (venta/alquiler), precio, condiciones —, distinta e independiente de la identidad física del inmueble. No sustituye a Reserva (compromiso de un interesado concreto) ni a Contrato (relación contractual formal): Oferta es la etapa previa y pública, sin comprador o inquilino concreto todavía. |
| **Gasto** *(v1.5, generalizado en v1.6)* | Propiedad (con referencia opcional a un Contrato) | Un costo real incurrido sobre una Propiedad administrada, con dos atributos independientes: quién es el **responsable económico** final y quién efectivamente **pagó** (Bancora, Inquilino o Propietario). *(v1.6)* El responsable económico se expresa como un **reparto porcentual** entre Propietario e Inquilino (objeto de valor "Reparto de responsabilidad económica", sección 9) — 100% Propietario y 100% Inquilino (los dos casos que existían hasta v1.5) son los extremos de ese reparto, no dos valores aislados; un reparto intermedio (por ejemplo 60/40) representa un gasto cuya responsabilidad el negocio decide dividir entre ambas partes. No es un Movimiento Financiero (que solo existe cuando el dinero efectivamente se movió) ni una Obligación Financiera (que representa a quién se le debe, no de quién es la responsabilidad de un costo): un Gasto puede existir, con comprobante y trazabilidad propia, sin que exista todavía ningún Movimiento ni ninguna Obligación asociada — por ejemplo, un gasto a cargo del Inquilino pagado directamente por él a un proveedor, sin que el dinero pase nunca por una Cartera de Bancora. |

---

## 3. Relaciones conceptuales entre entidades

- **Contacto ←→ Asignación de Rol**: un Contacto tiene cero, una o muchas Asignaciones de Rol, simultáneas o a lo largo del tiempo (`00_PROJECT_VISION.md` §5.2).
- **Propiedad ←→ Titularidad ←→ Contacto (rol Propietario)**: una Propiedad está vinculada, a lo largo de su historia, a uno o más registros de Titularidad, cada uno de los cuales vincula a un Contacto con rol Propietario, con su propio porcentaje y período de vigencia; en un momento dado puede tener una o varias Titularidades vigentes simultáneas (co-titularidad), cuyos porcentajes corresponden en conjunto a la propiedad completa (`00_6_DATA_PHILOSOPHY.md` §4.3).
- **Titularidad ←→ Contacto (rol Propietario)**: toda Titularidad presupone que el Contacto tiene, o adquiere junto con la Titularidad, el rol de Contacto Propietario; la Titularidad no reemplaza ni sustituye a la Asignación de Rol, la complementa con la relación concreta sobre una Propiedad determinada.
- **Contrato ←→ Propiedad**: un Contrato se celebra siempre sobre una Propiedad; una Propiedad puede tener muchos Contratos a lo largo de su historia (sucesivos, no simultáneos si son de la misma naturaleza).
- **Contrato ←→ Contacto**: un Contrato vincula al Contacto con rol Propietario (o Vendedor) con el Contacto que actúa como contraparte (Inquilino, Comprador), y opcionalmente con un Contacto con rol Garante.
- **Alquiler ←→ Contrato**: un Alquiler siempre deriva de exactamente un Contrato de locación; un Contrato de locación da origen, a lo largo de su vigencia, a la operación continua de un Alquiler.
- **Cobranza ←→ Alquiler**: una Cobranza está siempre asociada a un Alquiler (o, en el caso de una venta, directamente a un Contrato); un Alquiler acumula muchas Cobranzas a lo largo del tiempo.
- **Liquidación ←→ Cobranzas**: una Liquidación se calcula a partir de un conjunto acotado de Cobranzas correspondientes a un mismo Contacto (Propietario), una misma Propiedad y un mismo período.
- **Documento ←→ (Contacto | Propiedad | Contrato | …)**: un Documento se asocia a una o más entidades de negocio; nunca existe sin al menos una asociación (`00_6_DATA_PHILOSOPHY.md` §9.2).
- **Evento de Agenda ←→ (Contacto | Propiedad | Contrato)**: un Evento de Agenda referencia a las entidades relevantes para esa actividad (por ejemplo, una visita referencia un Contacto y una Propiedad), sin duplicar su información.
- **Reserva ←→ Propiedad**: una Reserva se realiza siempre sobre una Propiedad específica; una Propiedad puede tener, a lo largo de su historia, varias Reservas sucesivas, pero normalmente no más de una activa a la vez sobre la misma operación de venta.
- **Reserva ←→ Contacto**: una Reserva vincula a la Propiedad con el Contacto interesado (rol Cliente/Prospecto o Comprador).
- **Reserva ←→ Contrato**: una Reserva puede resolverse aplicándose a la formalización de un Contrato de venta, o puede cerrarse sin formalizarse (devolución, vencimiento, desistimiento) sin que eso implique la existencia de un Contrato.
- **Cartera ←→ Contacto**: una Cartera de ámbito personal pertenece a un Contacto (típicamente, aunque no exclusivamente, con rol Propietario); una Cartera de ámbito empresarial no pertenece a ningún Contacto — pertenece directamente a la operación de la inmobiliaria.
- **Movimiento Financiero ←→ Cartera**: todo Movimiento Financiero referencia al menos una Cartera — la de origen, la de destino, o ambas si es una transferencia entre dos Carteras; una Cartera acumula muchos Movimientos a lo largo del tiempo, pero **nunca almacena su saldo como dato propio** (ver invariante 17, sección 10).
- **Movimiento Financiero ←→ (Contacto | Propiedad | Contrato/Alquiler/Reserva)**: un Movimiento Financiero puede asociarse opcionalmente a un Contacto (por ejemplo, un proveedor), a una Propiedad, o a la operación inmobiliaria que lo originó, sin duplicar su información — mismo principio que ya rige a Documento y Evento de Agenda en esta sección.
- **Obligación Financiera ←→ (Contacto | Propiedad | Cartera)**: una Obligación Financiera puede referenciar opcionalmente al Contacto que la factura (por ejemplo, un proveedor), a la Propiedad a la que corresponde, y a la Cartera desde la que se prevé pagarla — ninguna de esas referencias es obligatoria para que la Obligación exista.
- **Obligación Financiera ←→ Movimiento Financiero**: una Obligación Financiera pendiente se resuelve cuando se registra el Movimiento Financiero que la paga; la Obligación conserva la referencia a ese Movimiento una vez saldada, pero son entidades distintas con ciclos de vida distintos — la Obligación representa el compromiso, el Movimiento representa el hecho realizado (mismo principio que ya distingue a Reserva de Cobranza).
- **Usuario ←→ Contacto**: son entidades independientes, sin vínculo automático ni obligatorio en la v1 (coherente con `01_SYSTEM_ARCHITECTURE.md` §6 — un usuario interno puede o no coincidir con la misma persona que un Contacto, pero el sistema no asume ni requiere esa relación).
- **Catálogo ←→ (múltiples entidades)**: cualquier entidad que use un valor gobernado (un rol de Contacto, un estado, un tipo de propiedad) lo referencia desde el Catálogo correspondiente; nunca lo reescribe como texto libre (`00_6_DATA_PHILOSOPHY.md` §16).
- **Contacto ←→ Lead** *(v1.4)*: un Contacto puede tener cero, uno o varios Leads, incluso simultáneos, cada uno representando una oportunidad comercial diferenciada (por ejemplo, una compra y un alquiler comercial a la vez).
- **Contacto ←→ Consulta** *(v1.4)*: un Contacto puede tener cero, una o varias Consultas a lo largo del tiempo, existan o no asociadas a un Lead.
- **Lead ←→ Consulta** *(v1.4)*: un Lead puede agrupar una o varias Consultas relacionadas con la misma oportunidad comercial; una Consulta puede existir sin Lead asignado todavía y asociarse a uno en cualquier momento posterior — nunca al revés (una Consulta no deja de existir si el Lead al que estaba asociada se pierde o se cierra).
- **Contacto ←→ Conversación ←→ Mensaje** *(v1.4)*: un Contacto acumula Conversaciones por canal; cada Conversación acumula Mensajes, inmutables una vez creados, en especial los importados desde una fuente histórica.
- **Consulta ←→ Mensaje** *(v1.4)*: una Consulta puede referenciar opcionalmente el o los Mensajes de los que se originó, para trazabilidad, sin depender existencialmente de ellos — una Consulta puede cargarse manualmente (por ejemplo, tras un llamado telefónico) sin que exista ningún Mensaje.
- **Propiedad ←→ Oferta** *(v1.4)*: una Propiedad puede tener, a lo largo del tiempo y de forma simultánea, más de una Oferta vigente, siempre que correspondan a una operación distinta (por ejemplo, venta y alquiler a la vez); no puede tener dos Ofertas vigentes para la misma operación al mismo tiempo.
- **Consulta ←→ Oferta** *(v1.4)*: una Consulta puede referenciar opcionalmente una Oferta concreta cuando la necesidad del Contacto apunta a una propiedad publicada puntual. Esta es una **referencia de lectura/asociación** (`01_SYSTEM_ARCHITECTURE.md` §7.5), no una dependencia existencial ni de ownership: Comercial no pasa a depender de Operación Inmobiliaria por esto, ni Operación Inmobiliaria pasa a depender de Comercial — ver sección 11.
- **Gasto ←→ Propiedad / Contrato** *(v1.5)*: un Gasto depende siempre de una Propiedad; su referencia a un Contrato es opcional (una Propiedad puede tener gastos de mantenimiento sin contrato vigente, por ejemplo vacante). Cuando el Gasto no referencia Contrato, su responsable económico es siempre el Propietario (no hay Inquilino a quien atribuírselo).
- **Gasto ←→ Movimiento Financiero / Obligación Financiera** *(v1.5)*: ambas referencias son opcionales y no simultáneamente obligatorias — un Gasto puede no tener ninguna (el dinero nunca pasó por Bancora), solo un Movimiento (se pagó de inmediato desde una Cartera), solo una Obligación (se reconoce un compromiso pendiente, no pagado todavía) o ambas en momentos distintos de su ciclo de vida (primero la Obligación, después el Movimiento que la salda). Esta flexibilidad es precisamente lo que Movimiento/Obligación por sí solos no podían representar.
- **Gasto ←→ Liquidación** *(v1.5, generalizado en v1.6)*: un Gasto, dentro del período de una Liquidación de esa Propiedad, se incluye en el cálculo del Propietario de esa Liquidación **en proporción a su porcentaje de responsabilidad económica** (100% si el reparto es todo-Propietario, 0% si es todo-Inquilino, la porción intermedia que corresponda si el reparto es compartido) y queda snapshoteado al cerrarse — mismo principio de snapshot inmutable ya aprobado para Cobranza (sección 5, invariante 15), aplicado ahora también a Gasto. La porción de un Gasto atribuible al Inquilino nunca participa de la Liquidación de ningún Propietario.
- **Cobranza ←→ Movimiento Financiero** *(v1.6)*: toda Cobranza que representa dinero efectivamente recibido por Bancora tiene, desde el momento de su registro, al menos un Movimiento Financiero vinculado (`movimientos_financieros.cobranza_id`) — no es una anotación diferible ni opcional. Ambas entidades conservan su significado propio y no se fusionan: la Cobranza es el hecho de que un pago fue recibido e imputado a una operación de alquiler; el Movimiento Financiero es el hecho de que ese dinero efectivamente entró a una Cartera concreta. Una Cobranza puede tener más de un Movimiento vinculado (por ejemplo, un mismo cobro acreditado en dos tramos), nunca al revés.
- **Lead ←→ Reserva / Contrato** *(v1.4)*: la conversión de un Lead en una operación concreta se traza mediante una referencia de lectura/asociación opcional (`01_SYSTEM_ARCHITECTURE.md` §7.5), nunca mediante una dependencia existencial en ninguna dirección — un Lead no requiere que exista una Reserva o un Contrato para existir, y una Reserva o un Contrato tampoco requieren que exista un Lead. El mecanismo técnico concreto para preservar esta trazabilidad se decide en el diseño de base de datos.

---

## 4. Responsabilidades de cada entidad

- **Contacto** — garantizar que exista una única identidad por persona u organización real, y ser el punto de referencia de todo rol de negocio que esa identidad tenga con la inmobiliaria.
- **Asignación de Rol** — dejar constancia de cuándo un Contacto adquirió o dejó de tener un rol de negocio determinado, sin alterar la identidad del Contacto.
- **Titularidad** — dejar constancia exacta de qué Contacto(s) poseen derechos sobre una Propiedad específica, con qué porcentaje y durante qué período, independientemente de si existe o no un Contrato vigente sobre esa Propiedad.
- **Propiedad** — representar un inmueble administrado, con sus características físicas relativamente estables (tipo, superficie, dormitorios, baños, ambientes, cantidad de cocheras) y su historia de estado comercial, independientemente de que hoy esté o no activo en cartera.
- **Reserva** — dejar constancia de una etapa comercial previa a la formalización, comprometiendo una Propiedad para un Contacto interesado, con un importe, condiciones y vencimiento propios, hasta que se resuelve en una operación formal o se cierra sin concretarse.
- **Contrato** — formalizar y fijar en el tiempo los términos jurídicos y comerciales de una operación sobre una Propiedad, entre Contactos identificados.
- **Alquiler** — sostener la operación mensual continua de una locación (condiciones económicas vigentes, vencimientos, estado de cumplimiento) mientras el Contrato que le da origen esté vigente.
- **Cartera** — sostener la identidad de un ámbito financiero (cuenta, caja u otra fuente) y su clasificación (empresarial o personal, y de qué Contacto si corresponde), sin almacenar un saldo propio: el saldo es siempre el resultado de sumar sus Movimientos Financieros, nunca un dato primario independiente.
- **Movimiento Financiero** — dejar constancia inalterable de un ingreso, egreso, transferencia o ajuste efectivamente realizado, con su fecha, monto, moneda y las Carteras involucradas.
- **Obligación Financiera** — dejar constancia de un compromiso de pago futuro y de su resolución eventual, sin confundirse nunca con el Movimiento Financiero que efectivamente lo salda.
- **Cobranza** — dejar constancia inalterable de un cobro efectivamente recibido, con su fecha, monto, moneda y origen.
- **Liquidación** — calcular y dejar constancia cerrada de cuánto corresponde rendir a un propietario en un período, y con qué respaldo.
- **Evento de Agenda** — coordinar y dejar registro de una actividad operativa planificada o realizada, y de su resultado.
- **Documento** — dar respaldo formal y trazable a la información operativa, asociándose siempre a las entidades de negocio que documenta.
- **Versión de Documento** — preservar el contenido exacto que un Documento tuvo en un momento dado, sin perderlo cuando se reemplaza.
- **Usuario** — representar una identidad con acceso al sistema y el nivel de permiso (rol de acceso) que le corresponde.
- **Catálogo** — sostener de forma centralizada y gobernada los valores clasificatorios que el negocio reutiliza, evitando texto libre disperso.
- **Parámetro** — sostener de forma centralizada un valor de configuración que modifica el comportamiento del sistema o de una regla de negocio, distinto de un Catálogo por no ser una lista de valores clasificatorios.
- **Registro de Auditoría** — dejar constancia permanente e inmutable de qué cambió, quién lo hizo y cuándo, para cualquier dato relevante del sistema.
- **Lead** *(v1.4)* — dejar constancia de una oportunidad comercial concreta asociada a un Contacto, diferenciada de otras oportunidades del mismo Contacto, y de su avance hasta la conversión o la pérdida.
- **Consulta** *(v1.4)* — dejar constancia de una necesidad o demanda concreta expresada por un Contacto en un momento dado, con o sin oportunidad comercial calificada asociada, y de la proveniencia de cada uno de sus datos estructurados.
- **Conversación** *(v1.4)* — agrupar los Mensajes intercambiados con un Contacto a través de un canal determinado.
- **Mensaje** *(v1.4)* — preservar, de forma inmutable, el contenido y la dirección de una comunicación puntual, en particular cuando proviene de una importación histórica.
- **Oferta** *(v1.4)* — representar cómo se comercializa una Propiedad en un momento determinado (operación, precio, condiciones), de forma distinta e independiente de la identidad física de la Propiedad.
- **Gasto** *(v1.5, generalizado en v1.6)* — dejar constancia de un costo real sobre una Propiedad, de qué proporción de responsabilidad económica corresponde a Propietario e Inquilino (reparto porcentual, no necesariamente binario) y de quién lo pagó, de forma independiente y trazable, exista o no todavía un Movimiento Financiero o una Obligación Financiera asociados.

---

## 5. Reglas de agregación y composición

Un **agregado** es un conjunto de entidades que se tratan como una unidad de consistencia: las entidades que lo componen no tienen sentido de negocio fuera de su entidad raíz, y toda regla que involucre al conjunto se resuelve a través de esa raíz.

| Agregado (raíz) | Entidades que agrupa | Regla de composición |
|---|---|---|
| **Contacto** | Asignaciones de Rol | Ninguna Asignación de Rol existe sin un Contacto; se crea, se cierra o se modifica siempre a través de él. |
| **Propiedad** | Historial de estado comercial | El historial es inseparable de la Propiedad; no se consulta ni se modifica de forma aislada. |
| **Contrato** | Eventos contractuales (renovación, modificación, rescisión) | Todo cambio a las condiciones de un Contrato se registra como parte de su propia historia, nunca como una entidad ajena a él (`00_6_DATA_PHILOSOPHY.md` §5.3). |
| **Alquiler** | Historial de condiciones económicas (versiones de monto/indexación) | Una condición económica nueva no reemplaza a la anterior: se agrega a la historia del Alquiler. |
| **Liquidación** | Detalle de cálculo cerrado (importes, comisión, gastos y descuentos aplicados) | Al cerrarse, la Liquidación captura un **snapshot inmutable** de los valores con los que fue calculada — no una referencia viva a las Cobranzas u otras entidades de origen. Las referencias a esas entidades se conservan para trazabilidad, pero el contenido económico de una Liquidación cerrada no cambia si esas entidades cambian después (`00_6_DATA_PHILOSOPHY.md` §7.1, §7.4). Esta es una **excepción deliberada** al principio general de no duplicar datos (sección 12, principio 2; ver también invariante 15, sección 10): se trata de persistencia histórica inmutable, no de duplicación por conveniencia. |
| **Documento** | Versiones de Documento | Una Versión nueva no sobrescribe a la anterior; se agrega conservando el acceso a las previas (`00_6_DATA_PHILOSOPHY.md` §11). |
| **Conversación** *(v1.4)* | Mensajes | Un Mensaje no tiene sentido de negocio fuera de la Conversación que lo contiene; se agrega conservando orden cronológico e inmutabilidad, especialmente si proviene de una importación histórica. |

**Cobranza**, **Evento de Agenda**, **Titularidad**, **Reserva**, **Movimiento Financiero** y **Obligación Financiera** son agregados mínimos de una sola entidad: no agrupan entidades subordinadas, pero mantienen su propia identidad y ciclo de vida independientes del agregado o entidad a la que referencian (Alquiler, Contacto, Propiedad, Cartera). **Lead**, **Consulta** y **Oferta** *(v1.4)* son también agregados mínimos de una sola entidad, con el mismo criterio. **Gasto** *(v1.5)* ídem — no agrupa entidades subordinadas; sus correcciones son filas nuevas enlazadas (mismo patrón ya aprobado para Cobranza y Movimiento Financiero), no una entidad hija.

Regla general de composición: **una entidad interna a un agregado nunca se referencia directamente desde fuera de él** — cualquier necesidad de negocio sobre esa información pasa por la raíz del agregado correspondiente.

---

## 6. Ciclo de vida de las entidades

Todas las entidades siguen el mismo patrón general de ciclo de vida, coherente con `00_6_DATA_PHILOSOPHY.md` §12 y §15: **creación → uso operativo activo → cierre o pasaje a histórico**, sin eliminación definitiva salvo excepción explícita.

- **Contacto**: se crea una única vez; permanece indefinidamente, incluso sin roles activos; nunca se elimina si tiene historial de roles u operaciones asociadas.
- **Asignación de Rol**: se crea cuando un Contacto adquiere un rol; puede cerrarse (dejar de estar vigente) cuando el Contacto deja ese rol, pero la asignación pasada permanece como historia.
- **Titularidad**: se crea cuando un Contacto adquiere derechos de titularidad sobre una Propiedad (incorporación a cartera, sucesión, compra); puede cerrarse cuando esos derechos cesan (venta, cesión a otro Contacto), pero la Titularidad pasada permanece como parte de la historia de la Propiedad.
- **Propiedad**: se crea al incorporarse a la cartera; atraviesa distintos estados comerciales a lo largo de su vida operativa (por ejemplo, disponible, reservada, alquilada, vendida — el catálogo exacto de estados se define en el diseño posterior); nunca se elimina si tiene historial operativo.
- **Reserva**: se crea cuando un Contacto interesado compromete una Propiedad mediante un importe, antes de la firma de un Contrato; transita hacia un resultado (aplicada a un Contrato, devuelta, vencida, desistida); permanece como historia una vez resuelta, sin eliminarse.
- **Contrato**: se crea al firmarse; permanece vigente hasta su finalización natural o su rescisión; una vez cerrado, no se reabre — cualquier nueva relación se instrumenta como un Contrato nuevo.
- **Alquiler**: se activa cuando su Contrato de locación entra en vigencia; se mantiene operativo mientras el Contrato lo esté; pasa a histórico cuando el Contrato finaliza o se rescinde, sin perder su historia de condiciones ni de cobranzas.
- **Cartera**: se crea al habilitarse un nuevo ámbito financiero (una cuenta, una caja); puede desactivarse si deja de operarse, pero nunca se elimina si tiene Movimientos Financieros asociados. *(v1.6)* En ningún momento de su vida operativa su saldo calculado puede quedar por debajo de cero (ver invariante 28, sección 10) — la falta de fondos se representa con una Obligación Financiera pendiente, nunca forzando el saldo a negativo.
- **Movimiento Financiero**: se crea en el momento en que el ingreso, egreso, transferencia o ajuste ocurre; es, igual que la Cobranza, un hecho cerrado desde su creación — no se edita, solo se corrige mediante un movimiento adicional.
- **Obligación Financiera**: se crea al conocerse un compromiso de pago futuro; transita hacia un resultado (pagada, vencida sin pagar, cancelada); permanece como historia una vez resuelta, sin eliminarse.
- **Cobranza**: se crea en el momento del cobro; es, por naturaleza, un hecho cerrado desde su creación — no se edita, solo se corrige mediante un movimiento adicional (`00_6_DATA_PHILOSOPHY.md` §8.1).
- **Liquidación**: se genera para un período; mientras no se confirme puede ajustarse; una vez confirmada, se cierra de forma permanente y captura el snapshot descripto en la sección 5. *(v1.6)* Desde `cerrada`, transiciona una única vez más a **pagada** cuando se registra el Movimiento Financiero que efectivamente la salda frente al Propietario — `pagada` es terminal, tan irreversible como `cerrada`, y no se alcanza sin ese Movimiento (invariante 31, ver sección 10). El período elegido para cada Liquidación mantiene siempre constante la composición de titularidad de la Propiedad durante todo su rango — si la titularidad cambia a mitad de un período en curso, se emiten Liquidaciones más cortas en vez de mezclar dos titularidades distintas en una sola (invariante 32).
- **Evento de Agenda**: se crea al planificarse; transita hacia un resultado (realizado, no realizado, reprogramado); permanece como historia una vez resuelto.
- **Documento**: se crea al asociarse una primera Versión; puede sumar nuevas Versiones a lo largo del tiempo; no se elimina si respalda historial operativo o financiero.
- **Usuario**: se crea al incorporarse una persona al equipo interno; puede desactivarse cuando deja de tener acceso, sin perder su historia de acciones auditadas.
- **Catálogo**: sus valores se crean y se desactivan (nunca se eliminan si están en uso), gobernados de forma centralizada (`00_6_DATA_PHILOSOPHY.md` §16).
- **Parámetro**: sus valores se crean y se actualizan de forma controlada; un cambio de Parámetro nunca altera retroactivamente cálculos ya realizados con el valor anterior (`00_6_DATA_PHILOSOPHY.md` §16.4).
- **Registro de Auditoría**: se crea automáticamente ante cualquier cambio relevante; no tiene ciclo de cierre — es permanente por definición.
- **Lead** *(v1.4)*: se crea cuando se identifica una oportunidad comercial concreta sobre un Contacto; transita por sus estados hasta Convertido o Perdido (con motivo de pérdida obligatorio en ese caso); puede pausarse y reactivarse mientras no esté cerrado; una vez Convertido o Perdido, queda cerrado históricamente, sin eliminarse.
- **Consulta** *(v1.4)*: se crea cuando se identifica una necesidad concreta; transita por sus propios estados, independientes de los del Lead si tiene uno asociado; puede asociarse a un Lead en cualquier momento posterior a su creación, nunca al revés.
- **Conversación** *(v1.4)*: se crea con su primer Mensaje; permanece indefinidamente, sin eliminarse, acumulando Mensajes.
- **Mensaje** *(v1.4)*: se crea en el momento en que la comunicación ocurre, o se importa desde una fuente histórica; es, desde su creación, inmutable — no se edita ni se elimina.
- **Oferta** *(v1.4)*: se crea al publicarse una operación sobre una Propiedad; puede pausarse, reactivarse o cerrarse (por ejemplo, al concretarse una Reserva o un Contrato); permanece como historia una vez cerrada, sin eliminarse.
- **Gasto** *(v1.5)*: se crea en el momento en que se conoce el costo (no necesariamente cuando se paga); es, igual que Cobranza y Movimiento Financiero, un hecho cerrado desde su creación — no se edita, solo se corrige mediante una fila nueva enlazada a la original.

---

## 7. Dependencias entre entidades

Dependencia existencial: una entidad **depende** de otra cuando no puede existir sin que la otra exista primero.

- **Asignación de Rol** depende de **Contacto**.
- **Titularidad** depende de una **Propiedad** y de un **Contacto** con rol Propietario.
- **Reserva** depende de una **Propiedad** y de un **Contacto**.
- **Contrato** depende de **Propiedad** y de al menos dos **Contactos** (parte propietaria/vendedora y contraparte).
- **Alquiler** depende de un **Contrato** de locación vigente.
- **Movimiento Financiero** depende de al menos una **Cartera**.
- **Cartera** de ámbito personal depende de un **Contacto**; una Cartera de ámbito empresarial no depende existencialmente de ninguna otra entidad de negocio (misma independencia que Usuario, Catálogo y Parámetro — ver cierre de esta sección).
- **Cobranza** depende de un **Alquiler** (o, en una venta, de un **Contrato**).
- **Liquidación** depende de un conjunto de **Cobranzas**, de un **Contacto** con rol Propietario y de una **Propiedad**.
- **Versión de Documento** depende de un **Documento**.
- **Documento** depende de al menos una entidad de negocio a la que asociarse (Contacto, Propiedad, Contrato, u otra).
- **Evento de Agenda** puede depender de un **Contacto**, una **Propiedad** o un **Contrato**, según el tipo de evento — pero no depende necesariamente de las tres a la vez.
- **Registro de Auditoría** depende de la existencia de un cambio sobre cualquier otra entidad; no existe de forma autónoma.
- **Usuario**, **Catálogo** y **Parámetro** no dependen existencialmente de ninguna otra entidad de negocio — son, junto con **Contacto**, **Propiedad** y **Contrato**, las entidades con mayor independencia del modelo.
- **Lead** *(v1.4)* depende de **Contacto**.
- **Consulta** *(v1.4)* depende de **Contacto**; su asociación a un **Lead** es opcional y no existencial.
- **Conversación** *(v1.4)* depende de **Contacto**.
- **Mensaje** *(v1.4)* depende de **Conversación**.
- **Oferta** *(v1.4)* depende de una **Propiedad**.
- **Gasto** *(v1.5)* depende de una **Propiedad**; su referencia a un **Contrato** es opcional y no existencial.

Ninguna dependencia existencial es circular: una entidad de la que otras dependen nunca depende, a su vez, de ninguna de ellas (coherente con `01_SYSTEM_ARCHITECTURE.md` §7.4). **(v1.4)** La referencia opcional de una Consulta hacia una Oferta, y la eventual referencia de trazabilidad entre un Lead y una Reserva/Contrato, no son dependencias existenciales en el sentido de esta sección — son referencias de lectura/asociación (`01_SYSTEM_ARCHITECTURE.md` §7.5), y por lo tanto no están sujetas a esta regla de no-circularidad ni la contradicen (ver sección 11).

---

## 8. Eventos de negocio relevantes

Un evento de negocio marca un cambio significativo de estado que puede tener consecuencias en otras partes del sistema (auditoría, notificaciones, procesos en segundo plano — `01_SYSTEM_ARCHITECTURE.md` §13-14).

**Dominio Comercial**
- Contacto creado.
- Rol asignado a un Contacto / rol retirado de un Contacto.
- Lead creado / Lead cambia de estado / Lead convertido / Lead perdido (con motivo). *(v1.4)*
- Consulta creada / Consulta asociada a un Lead / Consulta cambia de estado. *(v1.4)*
- Conversación iniciada. *(v1.4)*
- Mensaje recibido / enviado / importado. *(v1.4)*

**Dominio Operación Inmobiliaria**
- Propiedad incorporada a la cartera.
- Estado comercial de una Propiedad modificado.
- Titularidad registrada sobre una Propiedad.
- Titularidad cerrada o transferida a otro Contacto.
- Oferta publicada sobre una Propiedad / Oferta modificada (precio, condiciones) / Oferta pausada / Oferta cerrada. *(v1.4)*
- Reserva creada sobre una Propiedad.
- Reserva aplicada a un Contrato / Reserva devuelta, vencida o desistida sin concretarse.
- Contrato firmado.
- Contrato modificado (renovación, cambio de condiciones).
- Contrato rescindido / Contrato finalizado.
- Alquiler activado a partir de un Contrato.
- Condición económica de un Alquiler actualizada (indexación o renegociación).

**Dominio Financiero**
- Cartera habilitada / Cartera desactivada.
- Movimiento Financiero registrado (ingreso, egreso, transferencia o ajuste).
- Obligación Financiera creada / vencida sin pagar / pagada / cancelada.
- Cobranza registrada.
- Vencimiento de cobro incumplido (mora detectada).
- Liquidación generada.
- Liquidación confirmada / cerrada (snapshot capturado).
- Gasto registrado / corregido. *(v1.5)*
- Gasto vinculado a un Movimiento Financiero (pagado) / a una Obligación Financiera (compromiso pendiente reconocido). *(v1.5)*

**Dominio Productividad**
- Documento cargado.
- Nueva Versión de un Documento cargada.
- Evento de Agenda creado.
- Evento de Agenda completado / vencido sin resolver.

**Dominio Plataforma**
- Usuario creado / desactivado.
- Rol de acceso de un Usuario modificado.
- Valor de Catálogo creado, modificado o desactivado.
- Valor de Parámetro modificado.
- Cambio de negocio auditado (evento transversal generado por cualquiera de los anteriores).

---

## 9. Objetos de valor (Value Objects)

Un **objeto de valor** no tiene identidad propia: se define enteramente por sus atributos, es inmutable, y dos instancias con los mismos atributos son intercambiables. Cuando cambia, se reemplaza — no se edita.

| Objeto de valor | Compuesto por | Usado por |
|---|---|---|
| **Monto** | Importe + moneda | Cobranza, Liquidación, Alquiler, Contrato, Reserva, Movimiento Financiero, Obligación Financiera (`00_6_DATA_PHILOSOPHY.md` §8.2 — todo monto se registra siempre junto a su moneda). |
| **Vigencia / Período** | Fecha de inicio + fecha de fin (o período mensual) | Contrato, Alquiler, Asignación de Rol, Liquidación, Titularidad, Reserva (vencimiento). |
| **Dirección** | Calle, altura, barrio, zona | Propiedad, Contacto. |
| **Superficie** | m² cubiertos + m² totales | Propiedad. |
| **Composición física** *(v1.4)* | Dormitorios + baños + ambientes + cantidad de cocheras | Propiedad — características relativamente estables; un cambio real (remodelación) se registra como corrección auditada, no necesariamente como una nueva versión formal, salvo que el negocio confirme esa necesidad más adelante. |
| **Datos de contacto** | Teléfono, email | Contacto (pertenecen al Contacto como identidad única, no a cada rol — `00_PROJECT_VISION.md` §5.2). |
| **Condición económica** | Monto + índice de actualización + día de vencimiento | Alquiler — cada nueva condición es una nueva instancia de este objeto de valor que se agrega a la historia del Alquiler, nunca una edición de la anterior. |
| **Porcentaje de titularidad** | Valor porcentual (0–100%) | Titularidad — cada registro expresa qué proporción de la Propiedad corresponde a ese Contacto; la suma de los porcentajes vigentes y simultáneos sobre una misma Propiedad no debe superar el 100% (ver invariante 14, sección 10). |
| **Proveniencia** *(v1.4)* | Origen del dato (confirmado por una persona / importado / extraído por IA / inferido por IA / pendiente) + quién y cuándo lo confirmó, si corresponde | Consulta — por cada campo estructurado que pueda originarse en una automatización (`00_6_DATA_PHILOSOPHY.md` §18.6). |
| **Reparto de responsabilidad económica** *(v1.6)* | Porcentaje de responsabilidad del Propietario (0-100%); el porcentaje del Inquilino es siempre el complemento a 100 | Gasto — generaliza el atributo `responsable` binario de v1.5 sin invalidar los registros existentes (100% Propietario / 0% Propietario, es decir 100% Inquilino, son los dos valores que ya existían). Un reparto intermedio representa responsabilidad compartida; su implementación puede acotarse a los dos valores extremos en un primer slice sin que eso implique un modelo distinto (sección 12, principio 8 — simplicidad deliberada). |

Los objetos de valor son la herramienta conceptual que sostiene el principio de versionado (`00_6_DATA_PHILOSOPHY.md` §11): al no tener identidad propia, una "actualización" de un objeto de valor es, por definición, agregar una instancia nueva junto a la anterior, no modificarla.

---

## 10. Invariantes del dominio

Reglas que deben cumplirse siempre, sin excepción, en cualquier estado del sistema:

1. No pueden coexistir dos Contactos que representen a la misma persona u organización real (`00_6_DATA_PHILOSOPHY.md` §20).
2. Un Contrato de locación no existe sin un Contacto con rol Propietario y un Contacto con rol Inquilino asociados.
3. Un Alquiler no existe sin un Contrato de locación que le dé origen.
4. Una Cobranza no existe sin estar asociada a un Alquiler o a un Contrato.
5. Una Liquidación no existe sin al menos las Cobranzas, el Contacto (Propietario) y la Propiedad que la originan.
6. El período cubierto por una Liquidación no se superpone de forma ambigua con otra Liquidación ya emitida para el mismo Contacto y la misma Propiedad (`00_6_DATA_PHILOSOPHY.md` §7.3).
7. Un Documento no existe sin al menos una asociación a una entidad de negocio (`00_6_DATA_PHILOSOPHY.md` §9.2).
8. El estado de un Contrato es siempre una consecuencia calculable de su historia y sus fechas, nunca un valor arbitrario sin sustento (`00_6_DATA_PHILOSOPHY.md` §5.4).
9. El estado de cumplimiento de un Alquiler se deriva siempre de sus Cobranzas reales, nunca se declara de forma independiente (`00_6_DATA_PHILOSOPHY.md` §6.3).
10. Ningún Monto existe sin moneda asociada.
11. Ninguna entidad con historial operativo (movimientos financieros, contratos, documentos) puede eliminarse en forma definitiva mientras ese historial exista (`00_6_DATA_PHILOSOPHY.md` §12.3).
12. Todo cambio sobre una entidad de negocio relevante genera un Registro de Auditoría; no existe un cambio de negocio sin su correspondiente rastro (`00_6_DATA_PHILOSOPHY.md` §13).
13. Un Usuario y un Contacto son siempre entidades distintas; ninguna operación del sistema puede fusionarlos ni asumir que son la misma identidad sin una decisión explícita futura fuera del alcance de la v1.
14. La suma de los porcentajes de Titularidad vigentes y simultáneos sobre una misma Propiedad nunca supera el 100%.
15. Una Liquidación en estado cerrado conserva un snapshot inmutable de los valores con los que fue calculada (importes, comisión, gastos, descuentos); no se recalcula ni se actualiza a partir de valores vivos de las Cobranzas u otras entidades que la originaron. Esta es la única excepción admitida al principio general de evitar duplicación de datos (sección 12, principio 2), justificada por la exigencia de inmutabilidad histórica financiera (`00_6_DATA_PHILOSOPHY.md` §7.1, §7.4, §15).
16. Una Reserva no es una Cobranza ni una variante de ella. El movimiento económico que una Reserva genera (importe entregado, devolución, aplicación) se registra y traza según las reglas del dominio Financiero, pero la Reserva como entidad de negocio (estado, condiciones, vencimiento) pertenece al dominio Operación Inmobiliaria, porque representa una operación concreta sobre una Propiedad con ciclo de vida propio ligado a la disponibilidad de esa Propiedad — independientemente de que pueda iniciarse desde un flujo de trabajo comercial (ver sección 11, principio de ownership vs. iniciativa de la acción).
17. Una Cartera no almacena un saldo propio: su saldo es siempre el resultado de sumar sus Movimientos Financieros, nunca un dato primario independiente (coherente con `00_6_DATA_PHILOSOPHY.md` §20.4).
18. Un Movimiento Financiero de tipo transferencia no se contabiliza como ingreso ni como egreso — es su propio tipo, con Cartera de origen y de destino simultáneas, precisamente para no generar un ingreso o egreso económico artificial en ninguna de las dos Carteras involucradas.
19. Una Obligación Financiera y el Movimiento Financiero que eventualmente la paga son siempre entidades distintas: una Obligación pagada conserva la referencia al Movimiento que la saldó, pero nunca se fusiona con él ni se reescribe como si fuera el mismo hecho.
20. Proveedor no es una identidad separada: es un rol de Contacto (`00_PROJECT_VISION.md` §5.2). Ningún Movimiento Financiero ni Obligación Financiera que involucre a un proveedor crea o duplica una identidad — referencia siempre al Contacto existente con ese rol.
21. *(v1.4)* Un Lead no existe sin un Contacto asociado; un mismo Contacto puede tener varios Leads, incluso simultáneamente activos, si representan oportunidades comerciales diferenciadas.
22. *(v1.4)* Una Consulta no existe sin un Contacto asociado. Su asociación a un Lead es opcional y puede establecerse en cualquier momento posterior a su creación — la ausencia de Lead no invalida ni degrada una Consulta.
23. *(v1.4)* Un Mensaje no existe sin una Conversación que lo contenga, y una Conversación no existe sin un Contacto asociado. Un Mensaje importado desde una fuente histórica es inmutable: no se edita ni se elimina una vez creado, independientemente de su antigüedad o relevancia percibida.
24. *(v1.4)* Una Oferta no existe sin una Propiedad asociada. Una misma Propiedad puede tener más de una Oferta vigente simultánea siempre que correspondan a una operación distinta (por ejemplo, venta y alquiler a la vez); no puede tener dos Ofertas vigentes simultáneas para la misma operación sobre la misma Propiedad.
25. *(v1.4)* La conversión de un Lead en una operación concreta (Reserva o Contrato) se traza mediante una referencia opcional de negocio (`01_SYSTEM_ARCHITECTURE.md` §7.5), nunca mediante una dependencia existencial: un Lead no requiere que exista una Reserva o un Contrato para existir, y una Reserva o un Contrato tampoco requieren que exista un Lead para existir.
26. *(v1.4)* Todo campo estructurado de una Consulta que pueda originarse en una automatización debe conservar su proveniencia (confirmado por una persona / importado / extraído por IA / inferido por IA / pendiente). Ningún valor no confirmado por una persona puede presentarse ni tratarse como equivalente a uno confirmado (coherente con `00_6_DATA_PHILOSOPHY.md` §18.6).
27. *(v1.5, generalizada en v1.6)* Un Gasto tiene siempre dos atributos independientes — responsable económico (un reparto porcentual entre Propietario e Inquilino, sección 9) y pagador (Bancora/Inquilino/Propietario) — que pueden no coincidir. El responsable determina en qué proporción el Gasto impacta la Liquidación del Propietario; el pagador determina si existe o no un Movimiento Financiero inmediato y si queda un compromiso pendiente (Obligación Financiera) en cualquier dirección — a favor o en contra de Bancora, disambiguada por el tipo (ingreso/egreso) del Movimiento Financiero que eventualmente la salda, no por un campo adicional en la Obligación.
28. *(v1.6)* Una Cartera nunca puede tener saldo negativo. Todo Movimiento Financiero de tipo egreso o transferencia cuyo importe, aplicado sobre el saldo calculado de la Cartera de origen, lo dejaría por debajo de cero, debe rechazarse antes de registrarse. La falta de fondos para afrontar un compromiso se representa con una Obligación Financiera pendiente, nunca forzando un saldo negativo.
29. *(v1.6)* La comisión aplicada al cerrar una Liquidación se calcula siempre sobre el importe efectivamente cobrado (la suma de Cobranzas) correspondiente al período de esa Liquidación, nunca sobre el importe meramente devengado según la condición económica del Alquiler. Si el Alquiler no se cobra o se cobra parcialmente, la comisión de ese período se calcula únicamente sobre lo que sí se cobró.
30. *(v1.6)* Toda Cobranza que representa dinero efectivamente recibido por Bancora tiene, desde su registro, al menos un Movimiento Financiero vinculado que deja constancia de su ingreso real a una Cartera — la relación no es una anotación diferible ni opcional (ver sección 3).
31. *(v1.6)* Una Liquidación cerrada transiciona a **pagada** una única vez, y únicamente cuando queda vinculada a un Movimiento Financiero real que la salda frente al Propietario. Una Liquidación no puede marcarse pagada dos veces ni sin ese vínculo.
32. *(v1.6)* Cuando existe co-titularidad simultánea sobre una Propiedad, el conjunto de Liquidaciones "hermanas" de un mismo período reconstruye, en la suma de sus `total_bruto` prorrateados, el 100% del importe efectivamente cobrado correspondiente a ese período. Esto **no** se extiende al importe neto de cada Liquidación (`total_neto = total_bruto − total_gastos − comisión`): la suma de los netos de las Liquidaciones hermanas no tiene por qué reconstruir ningún total fijo, porque gastos y comisión pueden diferir entre ellas. El período elegido para cada conjunto de Liquidaciones hermanas mantiene siempre constante la composición de titularidad (propietarios y porcentajes) durante todo su rango; un cambio de titularidad a mitad de un período en curso obliga a cerrar Liquidaciones más cortas para cada tramo de composición constante, nunca a mezclar dos composiciones de titularidad distintas dentro de una misma Liquidación.

---

## 11. Límites entre dominios

> Esta sección adopta la organización de cinco dominios aprobada: **Comercial**, **Operación Inmobiliaria**, **Financiero**, **Productividad** y **Plataforma**.

| Dominio | Entidades que posee | Entidades de otros dominios que referencia |
|---|---|---|
| **Comercial** | Contacto, Asignación de Rol, Lead, Consulta, Conversación, Mensaje *(v1.4)* | Ninguna por dependencia existencial — sigue siendo el dominio más independiente del sistema; todos los demás dependen de él (ver `01_SYSTEM_ARCHITECTURE.md` sección 7 para la distinción entre dependencia de ownership y consulta funcional). **(v1.4)** Puede sostener, además, una referencia de lectura/asociación opcional hacia Operación Inmobiliaria (una Consulta hacia una Oferta) — ver nota más abajo; esto no constituye una dependencia de dominio en el sentido de esta tabla. |
| **Operación Inmobiliaria** | Propiedad, Titularidad, Reserva, Contrato, Alquiler, Oferta *(v1.4)* | Contacto (Comercial) |
| **Financiero** | Cobranza, Liquidación, Cartera, Movimiento Financiero, Obligación Financiera, Gasto *(v1.5)* | Contacto (Comercial), Propiedad y Contrato/Alquiler (Operación Inmobiliaria) |
| **Productividad** | Evento de Agenda, Documento, Versión de Documento | Contacto, Propiedad, Contrato (según el evento o documento) |
| **Plataforma** | Usuario, Catálogo, Parámetro, Registro de Auditoría | Ninguna entidad de negocio propia; el Registro de Auditoría referencia eventos ocurridos en cualquier otro dominio, sin poseer los datos de negocio en sí. |

**Dashboard y Reportes** (`00_PROJECT_VISION.md` §8.1) no poseen entidades propias en ningún dominio: leen y agregan información de los cinco dominios anteriores, coherente con su responsabilidad de solo lectura (`01_SYSTEM_ARCHITECTURE.md` §6).

**Workspace no es una entidad del dominio.** No posee datos de negocio, no tiene ciclo de vida persistente y no debe convertirse en una entidad o tabla de dominio. Es una representación de contexto de trabajo que combina y presenta información proveniente de distintos dominios (`00_PROJECT_VISION.md` §8.2, `01_SYSTEM_ARCHITECTURE.md` §5).

**Categoría y Centro de Gasto (Tesorería) no son entidades nuevas.** Son valores nuevos del **Catálogo** ya existente (dominio Plataforma, sección 1) — el mismo mecanismo que ya gobierna `rol_contacto`, `estado_propiedad` o `tipo_documento` — evitando crear un segundo mecanismo de clasificación gobernada solo para Tesorería. Un Movimiento Financiero o una Obligación Financiera referencian esos valores desde Catálogo, nunca los redefinen como texto libre (`00_6_DATA_PHILOSOPHY.md` §16.1). La **vista consolidada y separada de los distintos ámbitos financieros** (`00_PROJECT_VISION.md` §4.1) tampoco requiere una entidad nueva — es, igual que Dashboard/Reportes, una proyección de solo lectura que agrupa Carteras por `ámbito` (sección 1), no un dato que se almacena.

**Principio: el dominio que inicia una acción no necesariamente es su dueño.** Reserva es el caso de referencia: puede iniciarse desde un flujo de trabajo Comercial (un agente registra el interés de un Contacto sobre una Propiedad), pero eso no convierte a Comercial en propietario de la entidad Reserva. Su dueño es Operación Inmobiliaria, porque Reserva representa una operación concreta sobre una Propiedad, con un ciclo de vida propio ligado a la disponibilidad y eventual formalización de esa Propiedad. La propiedad (ownership) de una entidad se determina por su naturaleza y su ciclo de vida — nunca por qué flujo de trabajo o qué rol de usuario la originó (ver también `01_SYSTEM_ARCHITECTURE.md` sección 7.1).

**Regla de límite:** ninguna entidad de un dominio almacena una copia de datos que pertenecen a otro dominio — solo la referencia por identidad, salvo la excepción explícita del snapshot de Liquidación (sección 5, invariante 15). Un Alquiler no guarda los datos del Contacto Inquilino, los referencia; una Liquidación no guarda los datos de la Propiedad, la referencia. Esta regla es la traducción, a nivel de modelo conceptual, del principio de fuente única de verdad (`00_6_DATA_PHILOSOPHY.md` §1.2, §20.1).

**Referencia de lectura entre Comercial y Operación Inmobiliaria (nueva en v1.4).** Comercial puede sostener una referencia de lectura opcional hacia una entidad de Operación Inmobiliaria — concretamente, una Consulta puede referenciar una Oferta — sin que eso constituya una dependencia de dominio en el sentido de esta sección ni invierta la relación de dependencia existencial ya aprobada (Operación Inmobiliaria depende de Comercial, nunca al revés). Es una categoría distinta, definida y acotada en `01_SYSTEM_ARCHITECTURE.md` §7.5: una referencia de lectura/asociación no transfiere ownership, no es requisito de existencia de ninguna de las dos entidades involucradas, y se resuelve siempre a través del contrato público del dominio referenciado. Lo mismo aplica a la trazabilidad opcional de conversión de un Lead hacia una Reserva o un Contrato (invariante 25, sección 10). Esta categoría no habilita ningún otro caso de referencia cruzada sin la misma justificación explícita.

---

## 12. Principios para mantener la consistencia del modelo

1. **Toda entidad tiene un único dueño conceptual** (un único dominio y, dentro de él, una única entidad maestra o agregado que la gobierna). Ninguna entidad se modifica desde fuera de su agregado.
2. **Las referencias entre dominios son siempre por identidad, nunca por copia** (sección 11) — evita la duplicación que `00_6_DATA_PHILOSOPHY.md` §20 identifica como un defecto grave de integridad. **Excepción única y deliberada:** el snapshot inmutable de una Liquidación cerrada (sección 5, invariante 15) copia los valores de cálculo para garantizar reproducibilidad histórica exacta; no es duplicación por conveniencia sino persistencia histórica inmutable, y no habilita ningún otro caso de copia de datos entre entidades sin la misma justificación explícita y documentada.
3. **Lo que cambia con el tiempo y tiene valor de negocio se versiona, no se sobrescribe** (sección 9; `00_6_DATA_PHILOSOPHY.md` §11).
4. **Ninguna entidad derivada existe sin su entidad de origen** (sección 7) — mantiene la trazabilidad completa exigida por `00_6_DATA_PHILOSOPHY.md` §14.
5. **Los estados de negocio se derivan de hechos reales, nunca se declaran de forma aislada** (invariantes 8 y 9, sección 10) — un Contrato "vigente" o un Alquiler "al día" son siempre el resultado de calcular sobre datos reales, nunca un campo que alguien marca a mano sin sustento.
6. **Los valores reutilizables se gobiernan como Catálogo, nunca como texto libre repetido** (`00_6_DATA_PHILOSOPHY.md` §16); los valores de configuración que no son listas clasificatorias se gobiernan como Parámetro (sección 1).
7. **Ninguna entidad con historial operativo desaparece del sistema** — se cierra, se desactiva o pasa a histórico, pero permanece consultable (sección 6; `00_6_DATA_PHILOSOPHY.md` §12, §15).
8. **Todo cambio relevante dispara un Registro de Auditoría**, sin excepción de dominio ni de tipo de entidad (invariante 12).
9. **Este modelo es la referencia obligatoria para el diseño de base de datos y de API que le sigan.** Ninguna decisión técnica posterior puede introducir una entidad, relación o regla que contradiga lo aquí definido sin que ese cambio se documente y apruebe primero en este mismo documento.
10. **El dominio que inicia una acción no necesariamente es el dominio propietario de la entidad que esa acción crea.** El ownership de una entidad se determina por su naturaleza de negocio y su ciclo de vida (sección 11), nunca por qué flujo de trabajo, rol de usuario o Workspace la originó.

---

## Nota de revisión cruzada — historial de resolución

**v1.1 (detectada):** la incorporación de Reserva al dominio Comercial (secciones 2 y 11) introducía una referencia de Reserva hacia Propiedad (dominio Operación Inmobiliaria). Combinada con la dependencia ya existente de Operación Inmobiliaria hacia Comercial (a través de Contacto), configuraba una dependencia circular entre ambos dominios, en conflicto con `01_SYSTEM_ARCHITECTURE.md` §7.5 tal como estaba redactado en ese momento ("el dominio Comercial no depende de ningún otro módulo" / "no existen dependencias circulares entre módulos").

**v1.2 (resuelta):** se adoptó la alternativa (a) evaluada en v1.1: **Reserva se reclasifica al dominio Operación Inmobiliaria** (secciones 2, 8, 10 y 11 de este documento), aplicando el principio 10 de esta sección. Esto elimina la dependencia circular sin necesidad de excepción: Comercial vuelve a no depender de ningún otro dominio, y Operación Inmobiliaria pasa a poseer Propiedad, Titularidad, Reserva, Contrato y Alquiler. En paralelo, `01_SYSTEM_ARCHITECTURE.md` se actualizó a v1.2 para reformular la regla de dependencias entre dominios (antes una prohibición absoluta), distinguiendo explícitamente ownership de entidades, dependencia de dominio, consulta/referencia entre dominios y dependencia circular — ver `01_SYSTEM_ARCHITECTURE.md` sección 7. Esta reformulación no fue necesaria para resolver el caso puntual de Reserva, pero deja el principio general correctamente documentado para casos futuros análogos.

**v1.3 (ampliación de alcance, no una contradicción):** al diseñar `02_DATABASE_DESIGN.md`, se detectó que un "motor financiero común" (carteras, movimientos, transferencias, categorías, centros de gasto, vencimientos, finanzas personales de propietarios) excedía el alcance aprobado en `00_PROJECT_VISION.md` §4.1/§4.2/§8.1 vigente en ese momento (que excluía explícitamente "contabilidad formal/impositiva" y no listaba Tesorería como módulo). A diferencia de la contradicción de v1.1 (un conflicto entre reglas ya aprobadas), esto era una **laguna de alcance**, no una contradicción entre documentos aprobados — se resolvió en el orden correcto: primero `00_PROJECT_VISION.md` (v1.2, agrega el módulo Tesorería y acota expresamente fuera de alcance solo la contabilidad formal/impositiva), después `01_SYSTEM_ARCHITECTURE.md` (v1.3, amplía la responsabilidad del dominio Financiero sin crear un sexto dominio), y por último este documento (v1.3, agrega Cartera, Movimiento Financiero y Obligación Financiera). No se detectó ninguna dependencia circular nueva: Financiero ya estaba autorizado a referenciar Comercial y Operación Inmobiliaria (Cobranza/Liquidación lo hacían desde v1.0); Cartera, Movimiento Financiero y Obligación Financiera referencian esos mismos dominios en la misma dirección ya aprobada, nunca al revés.

**v1.6 (error detectado antes de canonizarse, no una contradicción entre documentos aprobados):** la validación funcional del dominio Financiero (`01_6_FINANCIERO_DOMAIN_VALIDATION.md`, sección 6 de su cierre) había propuesto, como borrador, una invariante de co-titularidad que exigía que la suma de los `total_neto` de las Liquidaciones "hermanas" de un mismo período reconstruyera el 100% del devengado. Esa propuesta nunca llegó a aprobarse en este documento — se detectó como matemáticamente incorrecta antes de canonizarse: `neto = bruto − gastos − comisión`, y gastos/comisión pueden ser distintos entre Liquidaciones hermanas, por lo que la suma de netos no tiene por qué reconstruir ningún total fijo. Se reemplazó, ya en su forma correcta, por la invariante 32 (sección 10), que aplica la restricción del 100% únicamente sobre `total_bruto`.

**v1.4 (contradicción real detectada y resuelta explícitamente, distinta en naturaleza de v1.1 y v1.3):** al incorporar el módulo de CRM, se detectó que una Consulta (Comercial) necesita referenciar opcionalmente una Oferta (Operación Inmobiliaria) para el caso de negocio "el Contacto pregunta por esta propiedad publicada puntual". A diferencia de la laguna de alcance de v1.3, esto **sí** era, leído literalmente, una contradicción con la regla de circularidad tal como estaba redactada hasta v1.3 (`01_SYSTEM_ARCHITECTURE.md` §7.4 anterior a esta revisión prohibía, sin matices, que dos dominios se referenciaran mutuamente): Operación Inmobiliaria ya depende existencialmente de Comercial (Titularidad/Reserva/Contrato referencian Contacto), y agregar una referencia en sentido contrario habría sido, en los términos de la v1.3 de `01_SYSTEM_ARCHITECTURE.md`, una dependencia circular prohibida. A diferencia del caso de Reserva en v1.1-v1.2 (donde la resolución fue reasignar el ownership de la entidad a otro dominio), acá reasignar Consulta a Operación Inmobiliaria no tenía sentido de negocio — Consulta es, por naturaleza, información de demanda de Comercial. La resolución fue distinguir explícitamente una categoría nueva y más estrecha, la **referencia de lectura/asociación** (`01_SYSTEM_ARCHITECTURE.md` v1.4 §7.5), que no está sujeta a la prohibición de circularidad porque, por definición, ninguna de las dos entidades depende existencialmente de la otra. Esto no relaja la regla de no-circularidad para dependencias existenciales (7.2), que sigue absoluta — acota con precisión a qué tipo de relación aplica.

---

*Fin del documento 01_5_DOMAIN_MODEL.md — v1.6, aprobado. Este documento rige, junto con `00_PROJECT_VISION.md`, `00_5_PRODUCT_PHILOSOPHY.md`, `00_6_DATA_PHILOSOPHY.md` y `01_SYSTEM_ARCHITECTURE.md`, como base obligatoria para el diseño de base de datos y de API que le sigue.*
