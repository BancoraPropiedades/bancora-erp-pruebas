# 01 · Arquitectura General del Sistema

| | |
|---|---|
| **Documento** | 01_SYSTEM_ARCHITECTURE.md |
| **Tipo** | Arquitectura general (no técnico de implementación) |
| **Estado** | Ready for Database Design |
| **Producto** | ERP/CRM Inmobiliario — Bancora Propiedades |
| **Depende de** | `00_PROJECT_VISION.md`, `00_5_PRODUCT_PHILOSOPHY.md`, `00_6_DATA_PHILOSOPHY.md` |
| **Audiencia** | Equipo de arquitectura y desarrollo |
| **Revisión** | v1.4 — ver historial de versiones |

### Historial de versiones

| Versión | Motivo del cambio |
|---|---|
| v1.0 | Versión inicial. Sección 5 (Dominios principales) organizada en ocho dominios (Identidad y Relaciones, Inmobiliario, Contractual, Financiero, Documental, Operativo, Plataforma, Analítico), como síntesis arquitectónica de los módulos definidos en `00_PROJECT_VISION.md` §8.1. |
| v1.1 | Se actualiza la sección 5 y toda referencia cruzada a nombres de dominio, para reflejar la decisión de arquitectura aprobada que reorganiza el sistema en **cinco dominios principales: Comercial, Operación Inmobiliaria, Financiero, Productividad y Plataforma**. Motivo: mantener coherencia con la decisión de arquitectura más reciente y con `01_5_DOMAIN_MODEL.md`, que ya adopta esta estructura de cinco dominios. No se modifica ningún otro principio del documento. |
| v1.2 | Se reformula por completo la sección 7 (antes "Reglas de comunicación entre módulos", ahora "Ownership, dependencias y comunicación entre dominios"). Motivo: la regla anterior ("el dominio Comercial no depende de ningún otro módulo") se interpretaba como prohibición absoluta de que un dominio consultara información de otro, lo cual entró en conflicto con una decisión de `01_5_DOMAIN_MODEL.md` v1.1 (Reserva). Se distingue ahora explícitamente entre **ownership de entidades**, **dependencia de dominio**, **consulta/referencia entre dominios** y **dependencia circular** — las consultas entre dominios están permitidas cuando responden a una necesidad funcional legítima y pasan por las abstracciones apropiadas; las dependencias circulares siguen absolutamente prohibidas. No se modifica ningún otro principio del documento; el contenido previo de la sección 7 se conserva íntegro, reorganizado en subsecciones. |
| v1.3 | Se amplía la responsabilidad del dominio **Financiero** (secciones 5 y 6) para incluir el nuevo módulo **Tesorería**, aprobado en `00_PROJECT_VISION.md` v1.2 (carteras/ámbitos financieros, movimientos, categorías, centros de gasto, vencimientos/obligaciones, para la operación de la inmobiliaria y las finanzas personales de los propietarios). Se mantienen los cinco dominios ya aprobados — no se crea un sexto dominio ni un dominio separado de "Finanzas Personales"; la separación personal/empresarial es una clasificación interna del dominio Financiero, no una partición arquitectónica. No se modifica ninguna otra sección ni ninguna regla de ownership/dependencia ya aprobada. |
| v1.4 | Incorpora el módulo de **CRM (Leads, Consultas, Conversaciones, Mensajes)** al dominio **Comercial** y **Oferta** al dominio **Operación Inmobiliaria** (síntesis arquitectónica de `01_5_DOMAIN_MODEL.md` v1.4), y un módulo genérico de **Importaciones** al dominio **Plataforma** (secciones 5-6). Reformula puntualmente la sección 7.3-7.4: se distingue explícitamente la **referencia de lectura/asociación** (sin ownership ni dependencia existencial) de la **dependencia de dominio** (7.2) — la prohibición absoluta de circularidad (7.4) se acota a esta última. Esto habilita que Comercial (una Consulta) referencie opcionalmente una Oferta de Operación Inmobiliaria, sin invertir ni contradecir la dirección de dependencia existencial ya aprobada (Operación Inmobiliaria depende de Comercial, nunca al revés) — son dos categorías de relación distintas, no una excepción a la regla de circularidad ya vigente. Se agrega una fila a la tabla de integraciones externas (sección 11) para el historial de comunicaciones como fuente de importación. No se modifica ninguna otra sección, dominio ni regla de ownership/dependencia ya aprobada; en particular, no se reabre la sección 7.1 ni 7.2. |

> Este documento describe la arquitectura **general** del sistema: cómo se organiza, cómo se comunican sus partes y qué decisiones estructurales lo gobiernan. No contiene modelos de datos, tablas, endpoints ni estructura de carpetas — esas definiciones pertenecen a documentos posteriores y deberán respetar estrictamente lo establecido acá. Toda decisión de este documento debe ser trazable a un principio ya aprobado en `00_PROJECT_VISION.md`, `00_5_PRODUCT_PHILOSOPHY.md` o `00_6_DATA_PHILOSOPHY.md`; donde este documento propone una estructura nueva (por ejemplo, la agrupación en dominios de la sección 5), lo hace **como síntesis arquitectónica de decisiones ya tomadas**, no como una decisión de negocio nueva.

---

## 1. Objetivos de la arquitectura

1. **Materializar sin ambigüedad** los principios ya definidos en la visión, la filosofía de producto y la filosofía de datos — la arquitectura es el "cómo" de un "qué", "por qué" y "con qué reglas" ya decididos, no un espacio para reabrirlos.
2. **Sostener un monolito modular** (sección 3) que permita velocidad de desarrollo hoy sin comprometer la posibilidad de separar componentes en el futuro.
3. **Garantizar que el dominio Contacto** —con su unicidad, integridad y roles— sea el cimiento técnico de todo el sistema desde el primer módulo que se construya, no una corrección posterior.
4. **Permitir que los Workspaces se implementen como composición**, nunca como propietarios de datos, traduciendo en términos técnicos la decisión aprobada en `00_PROJECT_VISION.md`, sección 8.2.
5. **Sostener trazabilidad, auditoría e inmutabilidad histórica** como capacidades transversales de la plataforma, disponibles a todo módulo por igual — no como responsabilidad que cada módulo deba reimplementar.
6. **Habilitar el uso móvil y PWA como ciudadano de primera clase** de la arquitectura, no como una adaptación posterior de una experiencia pensada solo para escritorio.
7. **Preparar el sistema para crecer** en volumen de datos, usuarios y funcionalidad sin rediseños disruptivos.
8. **Minimizar el costo de cambio.** Cada decisión estructural debe poder evolucionar o revertirse de forma acotada, sin arrastrar al resto del sistema.

---

## 2. Principios arquitectónicos

1. **Dominio primero.** El modelo de dominio (entidades de negocio, reglas, invariantes) es independiente de cualquier framework y no se diseña en función de una tabla de base de datos ni de un endpoint particular.
2. **Separación estricta entre Dominio, Aplicación e Infraestructura** (sección 4), sin excepciones "por practicidad".
3. **Un único dominio de identidad para Contacto.** Toda referencia a una persona, empresa u organismo en cualquier módulo apunta a esa única fuente — nunca se modela una identidad paralela.
4. **Los Workspaces son composición, no propiedad de datos** — reflejo arquitectónico directo de la decisión aprobada en `00_PROJECT_VISION.md` §8.2.
5. **Explicitud sobre "magia".** Ningún comportamiento se resuelve por convención de nombres, efectos colaterales ocultos o acoplamiento implícito entre módulos.
6. **Auditoría y trazabilidad como capacidades de plataforma**, no reimplementadas módulo por módulo.
7. **Evolución incremental sobre reescritura.** Cada capa se diseña para poder extraerse o reemplazarse sin arrastrar al resto del sistema, en particular procesos en segundo plano, almacenamiento de archivos e integraciones externas.
8. **La API es el contrato**, no un detalle de implementación (sección 8).
9. **Ningún módulo confía ciegamente en datos que no validó.** La integridad referencial y las reglas de negocio se hacen cumplir en el límite de cada módulo dueño, nunca se asumen desde quien lo invoca.

---

## 3. Monolito modular y justificación

El sistema se construye como un **monolito modular**: una única aplicación de backend desplegable, organizada internamente en módulos con límites explícitos y estrictos (los mismos módulos definidos como dominios de datos en `00_PROJECT_VISION.md` §8.1) — en lugar de microservicios distribuidos desde el día uno.

**Justificación:**

- **Etapa del producto.** El sistema sirve hoy a una operación (Bancora Propiedades) con un equipo de desarrollo acotado. La complejidad operativa de microservicios (orquestación, latencia de red entre servicios, consistencia distribuida) no está justificada por el problema actual.
- **Consistencia transaccional real.** Operaciones de negocio críticas —una liquidación que involucra cobranzas, comisión y propiedad; un contrato que vincula un Contacto y una Propiedad— requieren consistencia fuerte e inmediata. Es más simple y más seguro resolverlas dentro de un mismo proceso que coordinando servicios distribuidos con consistencia eventual.
- **El riesgo del proyecto es de dominio, no de infraestructura.** En esta etapa, lo que más puede salir mal es que el modelo de Contacto, de liquidación o de contrato no represente bien la realidad del negocio — no que el sistema no escale. Un monolito modular permite iterar rápido sobre el dominio sin pagar el costo de coordinación de servicios separados.
- **Camino de salida preservado.** "Modular" significa que los límites entre dominios ya son explícitos en el diseño, no solo en la documentación. Si en el futuro se justifica extraer un módulo a un servicio independiente (por ejemplo, ante una evolución hacia multi-agencia, `00_PROJECT_VISION.md` §10.4), esa extracción es localizada, no un rediseño completo del sistema.
- **Menor complejidad operativa**, coherente con un equipo pequeño operando el sistema: un solo despliegue, una sola superficie de observabilidad (sección 14), un solo ciclo de release.

**Monolito modular no significa "todo mezclado".** Los límites entre módulos se respetan con el mismo rigor que si fueran a separarse mañana. La única diferencia frente a microservicios es el mecanismo de comunicación (llamadas dentro del mismo proceso en vez de red) y el despliegue (uno solo en vez de varios) — no el rigor de las fronteras entre dominios.

---

## 4. Separación entre Dominio, Aplicación e Infraestructura

El sistema se organiza internamente en tres capas conceptuales, con una regla de dependencia estricta: **las dependencias solo miran hacia adentro.**

- **Dominio** — el corazón del sistema. Contiene las entidades de negocio (Contacto, Propiedad, Contrato, Alquiler, Cobranza, Liquidación, Documento, etc.), sus invariantes y las reglas ya definidas en `00_6_DATA_PHILOSOPHY.md` (identidad, versionado, inmutabilidad histórica, integridad referencial). El Dominio no sabe nada de HTTP, de un motor de base de datos concreto ni de la interfaz de usuario. Es el único lugar donde vive la respuesta a preguntas como "¿es válido este cambio de estado de un contrato?" — nunca en la capa de presentación ni en la de acceso a datos.
- **Aplicación** — orquesta casos de uso del negocio (por ejemplo, "generar la liquidación mensual de un propietario" o "registrar una cobranza y actualizar el estado del alquiler") coordinando entidades de Dominio, sin contener ella misma las reglas de negocio — las invoca. Acá viven también las políticas que dependen del caso de uso concreto: quién puede ejecutar qué acción, y qué eventos de auditoría se generan.
- **Infraestructura** — todo lo que conecta el sistema con el mundo exterior y con detalles técnicos concretos: persistencia en base de datos, almacenamiento de archivos, procesos en segundo plano, notificaciones, integraciones externas. La Infraestructura implementa contratos definidos por el Dominio y la Aplicación, nunca al revés — el Dominio no se adapta a la base de datos; la base de datos se adapta al Dominio.

**Regla de dependencia:** Infraestructura depende de Aplicación y de Dominio; Aplicación depende de Dominio; Dominio no depende de ninguna de las otras dos capas. Esta regla es lo que permite, por ejemplo, cambiar el proveedor de almacenamiento de archivos o el motor de base de datos sin tocar una sola regla de negocio.

Esta separación es la garantía técnica concreta de reglas ya aprobadas en `00_6_DATA_PHILOSOPHY.md` — por ejemplo, que la inmutabilidad histórica o el versionado no dependan de que cada desarrollador se acuerde de aplicarlos en cada caso, sino que estén garantizados en el Dominio mismo, de forma que sea imposible saltárselos por accidente.

---

## 5. Dominios principales del sistema

Un **Dominio** agrupa uno o más módulos (`00_PROJECT_VISION.md` §8.1) que comparten un mismo lenguaje de negocio y un mismo conjunto de reglas. Esta agrupación es la síntesis arquitectónica de los módulos ya aprobados — no introduce ningún módulo nuevo. La arquitectura se organiza alrededor de **cinco dominios principales**, decisión de arquitectura aprobada:

| Dominio | Módulos que agrupa | Responsabilidad central |
|---|---|---|
| **Comercial** | Contactos, CRM (Leads, Consultas, Conversaciones, Mensajes) | Cimiento de todo el sistema (`00_6_DATA_PHILOSOPHY.md` §2-3). Ningún otro dominio lo contiene; todos pueden depender de él. Desde v1.4 también es dueño de la oportunidad comercial (Lead), la necesidad concreta expresada por un Contacto (Consulta) y su historial de comunicaciones (Conversación/Mensaje) — ver sección 7.5 sobre cómo Comercial puede referenciar opcionalmente una Oferta de Operación Inmobiliaria sin que eso invierta esta jerarquía de dependencia. |
| **Operación Inmobiliaria** | Propiedades, Contratos, Alquileres | Ciclo de vida comercial, jurídico y operativo de los inmuebles administrados y de las relaciones contractuales sobre ellos. Desde v1.4 incluye la **Oferta** — cómo se comercializa una Propiedad en un momento determinado (operación, precio, condiciones) — distinta de la identidad física de la Propiedad y del ciclo de vida ya cubierto por Reserva/Contrato/Alquiler. |
| **Financiero** | Cobranzas, Liquidaciones, Tesorería | Todo movimiento de dinero y su trazabilidad (`00_6_DATA_PHILOSOPHY.md` §7-8), incluyendo un único motor financiero común (carteras, movimientos, vencimientos) que representa tanto la operación de la inmobiliaria como las finanzas personales de los propietarios, separadas por clasificación y no por dominio o módulo distinto. |
| **Productividad** | Agenda, Documentos | Coordinación operativa (tareas, eventos) y respaldo documental que atraviesan a los demás dominios. |
| **Plataforma** | Usuarios y Roles, Configuración, Importaciones | Soporte transversal — identidades de acceso, catálogos, parámetros y, desde v1.4, la ejecución técnica genérica de importaciones masivas — para que el resto de los dominios operen con seguridad y consistencia. |

**Dashboard y Reportes no tienen dominio propio.** Son capacidades de solo lectura que agregan y consolidan información de los cinco dominios anteriores (sección 6) — no poseen entidades de negocio propias y, por lo tanto, no requieren un dominio dueño.

**El Workspace no es un dominio ni un módulo.** Es una composición de aplicación/presentación sobre uno o más dominios, filtrada por rol de Contacto, etiqueta o relación (`00_PROJECT_VISION.md` §8.2) — no introduce persistencia propia ni un dominio nuevo.

> La columna "Responsabilidad central" de la tabla anterior describe el **ownership** de cada dominio sobre sus propios módulos, no una restricción sobre qué otros dominios puede consultar. La sección 7 distingue explícitamente ownership de entidades, dependencia de dominio, consulta/referencia entre dominios y dependencia circular — por ejemplo, que Comercial sea "el dominio del que todos dependen" describe una jerarquía de dependencia de ownership (7.2), no una prohibición de que Comercial consulte información de otro dominio si en el futuro surgiera una necesidad funcional legítima para hacerlo (7.3); lo único que nunca se permite, en cualquier dirección, es una dependencia circular (7.4).

---

## 6. Módulos funcionales y sus responsabilidades

Cada módulo tiene un dueño exclusivo de sus datos. Cualquier otro módulo que necesite esa información la referencia — nunca la duplica (`00_6_DATA_PHILOSOPHY.md` §20).

- **Dashboard** — agregación de lectura sobre los demás módulos; no posee datos propios; expone vistas resumidas según el rol de acceso de quien consulta.
- **Contactos** — dueño exclusivo de la identidad de personas, empresas y organismos, y de sus roles de negocio; responsable de garantizar unicidad e integridad de identidad (`00_6_DATA_PHILOSOPHY.md` §2-3, §20); único módulo autorizado a crear una nueva identidad de Contacto.
- **CRM (Leads, Consultas, Conversaciones, Mensajes)** — dueño de Lead (oportunidad comercial), Consulta (necesidad concreta expresada por un Contacto), Conversación y Mensaje (historial de comunicaciones); referencia Contactos (nunca los duplica) y, opcionalmente, Ofertas de Operación Inmobiliaria (referencia de lectura, sección 7.5) y Usuarios de Plataforma (agente asignado/responsable).
- **Propiedades** — dueño de la entidad Propiedad, de su historial de estado y titularidad, y de la **Oferta** (cómo se comercializa una Propiedad en un momento determinado — operación, precio, condiciones, distinta de su identidad física) (`00_6_DATA_PHILOSOPHY.md` §4); referencia Contactos, nunca los duplica.
- **Contratos** — dueño del ciclo de vida contractual (`00_6_DATA_PHILOSOPHY.md` §5); referencia Contactos y Propiedades.
- **Alquileres** — dueño de la operación activa de locación derivada de un Contrato (`00_6_DATA_PHILOSOPHY.md` §6); no existe de forma independiente a un Contrato.
- **Cobranzas** — dueño de los movimientos de cobro (`00_6_DATA_PHILOSOPHY.md` §8); referencia Alquileres y Contratos.
- **Liquidaciones** — dueño del cálculo de rendición a propietarios (`00_6_DATA_PHILOSOPHY.md` §7); depende de Cobranzas pero no las modifica.
- **Tesorería** — dueño de las Carteras/ámbitos financieros, los Movimientos Financieros (ingresos, egresos, transferencias, ajustes) y las Obligaciones Financieras (vencimientos), tanto de la operación de la inmobiliaria como de las finanzas personales de los propietarios, dentro de un único motor financiero común — la separación personal/empresarial es una clasificación del dato (ámbito de la Cartera), no un módulo ni un dominio distinto; referencia Contactos (rol Proveedor u otros) y Propiedades cuando corresponde, nunca los duplica.
- **Agenda** — dueño de los eventos operativos (visitas, firmas, llamados, vencimientos, reuniones); referencia Contactos, Propiedades y Contratos según el tipo de evento, sin duplicar su información.
- **Documentos** — dueño de la relación entre Archivos y las entidades de negocio a las que respaldan (`00_6_DATA_PHILOSOPHY.md` §9-10).
- **Reportes** — solo lectura agregada sobre los demás módulos; no posee entidades de negocio propias.
- **Usuarios y Roles** — dueño de las identidades de acceso al sistema (roles de acceso, `00_PROJECT_VISION.md` §5.1) — deliberadamente distinto y desacoplado del dominio Contacto: un usuario interno puede o no estar vinculado a un Contacto, pero son conceptos distintos que no deben mezclarse.
- **Configuración** — dueño de los catálogos y parámetros generales del sistema (`00_6_DATA_PHILOSOPHY.md` §16).
- **Importaciones** — dueño de la ejecución técnica genérica de procesos de importación masiva (lotes, progreso, reintentos, errores, reporte de resultados, trazabilidad técnica); no interpreta el significado de negocio de los datos que procesa — esa interpretación vive siempre en el dominio dueño de la entidad resultante (por ejemplo, Comercial, al importar contactos y conversaciones de WhatsApp). No conoce el formato de ninguna fuente externa concreta más allá de lo que un adaptador de Infraestructura le entrega ya normalizado (sección 4) — coherente con "el Dominio no depende de ningún proveedor específico" (sección 11.1).

---

## 7. Ownership, dependencias y comunicación entre dominios

> Esta sección distingue explícitamente cinco nociones relacionadas pero distintas: **ownership de entidades** (7.1), **dependencia de dominio** (7.2), **consulta o referencia entre dominios** (7.3), **dependencia circular** (7.4) y, desde v1.4, **referencia de lectura/asociación** (7.5) — una relación más acotada que 7.3, que puede existir en ambos sentidos entre dos dominios sin constituir la dependencia circular que prohíbe 7.4. El principio fundamental que las gobierna a todas: cada entidad tiene un único dominio propietario, ningún dominio puede apropiarse de entidades de otro, las consultas y referencias entre dominios son válidas cuando responden a una necesidad funcional legítima y pasan por las abstracciones apropiadas, y las dependencias circulares de ownership o de dependencia existencial están prohibidas sin excepción.

### 7.1 Ownership de entidades

1. **Cada entidad tiene un único dominio propietario** (`01_5_DOMAIN_MODEL.md` sección 11). El dominio propietario es el único autorizado a crear, modificar o eliminar esa entidad; cualquier otro dominio que la necesite la referencia, nunca la duplica (`00_6_DATA_PHILOSOPHY.md` §20).
2. **Un dominio no puede apropiarse de entidades de otro dominio**, incluso si es el dominio desde el que habitualmente se inicia la acción de negocio que crea esa entidad. **El dominio que inicia una acción no necesariamente es el dominio propietario de la entidad que esa acción crea** — por ejemplo, una Reserva puede iniciarse desde un flujo de trabajo comercial (un agente registrando el interés de un Contacto sobre una Propiedad), pero su dueño conceptual es Operación Inmobiliaria, porque representa una operación concreta sobre una Propiedad con ciclo de vida propio ligado a la disponibilidad de esa Propiedad (`01_5_DOMAIN_MODEL.md` sección 11). El ownership se determina por la naturaleza de negocio y el ciclo de vida de la entidad, nunca por qué flujo de trabajo, rol de usuario o Workspace la originó.
3. **Ningún módulo modifica datos que no le pertenecen.** Si un caso de uso requiere cambios coordinados en más de un módulo (por ejemplo, cerrar una liquidación que también actualiza el estado de cobranzas asociadas), esa coordinación vive en la capa de Aplicación (sección 4), invocando a cada módulo dueño de su propio dato — nunca escribiendo un módulo directamente sobre el dominio de otro.

### 7.2 Dependencias de dominio

4. **Un dominio depende de otro cuando alguna de sus entidades no puede existir, definirse o tener sentido de negocio sin una entidad propiedad de ese otro dominio** (dependencia existencial, `01_5_DOMAIN_MODEL.md` sección 7). Por ejemplo, Operación Inmobiliaria depende de Comercial porque un Contrato no existe sin Contactos identificados.
5. **El dominio Comercial (Contactos) es el cimiento del sistema**: ninguna de sus entidades depende existencialmente de otro dominio, mientras que los demás dominios dependen de él (`01_5_DOMAIN_MODEL.md` sección 1; sección 5 de este documento). Esto describe una jerarquía de **dependencia de ownership**, no una prohibición absoluta de que Comercial consulte información de otros dominios (7.3) — en el modelo vigente ninguna entidad propiedad de Comercial necesita hacerlo, pero lo que la arquitectura prohíbe expresamente no es la consulta en sí, sino la dependencia circular (7.4).

### 7.3 Consultas y referencias entre dominios

6. **Un dominio puede consultar o referenciar información perteneciente a otro dominio cuando existe una necesidad funcional legítima**, sin que eso implique ownership compartido ni transferencia de responsabilidad sobre el dato consultado.
7. **Toda consulta o referencia entre dominios se resuelve exclusivamente a través de contratos explícitos** (casos de uso de la capa de Aplicación) — nunca accediendo directamente a los datos internos de otro módulo. **No se permite resolver un acoplamiento entre dominios mediante una referencia directa a la infraestructura o la persistencia de otro dominio**: solo a través de las abstracciones que ese dominio expone.
8. **No existen atajos "por conveniencia".** Un módulo que necesita datos de Contactos los solicita a través del contrato público de Contactos — nunca leyendo su almacenamiento interno de forma directa.
9. **La comunicación es, por defecto, síncrona y dentro del mismo proceso**, coherente con el monolito modular (sección 3). Se reserva comunicación asíncrona (eventos internos) para los casos en que quien origina la acción no necesita ni debe esperar el resultado — por ejemplo, disparar una notificación tras registrar una cobranza.

### 7.4 Dependencias circulares

10. **No deben existir dependencias circulares de ownership o de dependencia existencial (7.1-7.2) entre dominios, sin excepción.** Si el Dominio A depende existencialmente (7.2) del Dominio B, el Dominio B no puede a su vez depender existencialmente de vuelta del Dominio A. Esta regla es absoluta y no se relaja por necesidad funcional: si una necesidad funcional pareciera requerir una dependencia circular, eso indica que alguna entidad tiene mal asignado su ownership (7.1) y debe reasignarse — no que la circularidad deba tolerarse. **(v1.4)** Esta prohibición no alcanza a la referencia de lectura/asociación definida en 7.5, que puede existir en ambos sentidos entre dos dominios bajo las condiciones explícitas de esa sección.
11. **Todo cambio de datos que cruza dominios queda sujeto a las mismas reglas de auditoría y trazabilidad** (`00_6_DATA_PHILOSOPHY.md` §13-14), sin importar cuántos módulos intervinieron en la operación.

### 7.5 Referencia de lectura / asociación (nueva distinción, v1.4)

> Esta subsección responde a un caso concreto detectado al incorporar el módulo de CRM: Comercial necesita, desde una Consulta, referenciar opcionalmente una Oferta de Operación Inmobiliaria — pero la única dirección de relación aprobada hasta v1.3 entre ambos dominios era la contraria (Operación Inmobiliaria depende de Comercial). Leído literalmente, el punto 10 de 7.4 (antes de esta revisión) habría prohibido esa referencia por considerarla circular. Esta subsección resuelve la tensión distinguiendo con precisión qué tipo de relación es, en lugar de forzar la entidad a un dominio que no le corresponde (como si se tratara de un caso análogo al de Reserva en `01_5_DOMAIN_MODEL.md` v1.1-v1.2) o de relajar la regla de circularidad en general.

12. Existe una tercera categoría de relación entre dominios, distinta de la dependencia existencial (7.2) y más acotada que la consulta general de 7.3: la **referencia de lectura/asociación** — una referencia opcional que un dominio guarda hacia una entidad de otro dominio únicamente con fines de búsqueda, presentación o trazabilidad, sin que ninguno de los dos dominios dependa existencialmente del otro para poder existir o tener sentido de negocio.
13. Una referencia de lectura/asociación es válida en cualquier dirección entre dos dominios, incluso si ya existe una dependencia existencial aprobada en la dirección contraria, siempre que:
    - no transfiera ownership de la entidad referenciada (7.1);
    - ninguna de las dos entidades involucradas deje de tener sentido de negocio o de poder existir si la referencia no está resuelta (si eso ocurriera, es en realidad una dependencia existencial encubierta — 7.2 — y la entidad tiene mal asignado su ownership, no una excepción a tolerar);
    - no obligue al dominio referenciado a conocer la implementación interna del dominio que referencia;
    - se resuelva exclusivamente a través del contrato público del dominio referenciado (7.3, puntos 7-8) — nunca accediendo a su almacenamiento interno.
14. **Caso concreto aprobado:** una Consulta (Comercial) puede referenciar opcionalmente una Oferta (Operación Inmobiliaria) cuando la necesidad de un Contacto apunta a una propiedad publicada puntual. Esto no invierte ni contradice la dependencia existencial ya aprobada en sentido contrario (Operación Inmobiliaria depende de Comercial vía Titularidad/Reserva/Contrato — 7.2, punto 5) porque son dos categorías de relación distintas: Operación Inmobiliaria depende existencialmente de Comercial (un Contrato no existe sin Contactos); Comercial, en cambio, no depende existencialmente de Operación Inmobiliaria — una Consulta existe y tiene sentido de negocio completo aunque nunca se le asocie una Oferta, y una Oferta existe con total independencia de que exista o no una Consulta que la referencie.
15. Del mismo modo, la trazabilidad de conversión de un Lead hacia una Reserva o un Contrato (cuando corresponda) se resuelve como una referencia de lectura/asociación — nunca como una dependencia existencial en ninguna dirección: un Lead no requiere que exista una Reserva o un Contrato para existir, y una Reserva o un Contrato tampoco requieren que exista un Lead. El diseño de base de datos (`02_DATABASE_DESIGN.md`, pendiente de actualización) deberá elegir el mecanismo técnico concreto que preserve esta trazabilidad sin crear una referencia obligatoria en ambas direcciones sobre el mismo par de entidades.
16. Esta categoría es deliberadamente estrecha y no habilita, por sí sola, ningún otro caso de referencia cruzada entre dominios sin la misma justificación explícita — el mismo principio de excepción documentada que ya rige el snapshot de Liquidación (`01_5_DOMAIN_MODEL.md` sección 12, principio 2).

---

## 8. Filosofía API First

1. Toda funcionalidad del sistema se diseña primero como una capacidad expuesta a través de una API bien definida, y solo después se construye la interfaz que la consume. La interfaz web (incluida su capa PWA) es **un cliente más de la API**, no una extensión con acceso privilegiado.
2. La API es el único punto de entrada a la lógica de negocio. No existen atajos donde una interfaz accede a datos sin pasar por ella.
3. Esto es lo que garantiza, en términos concretos, que un futuro portal externo, una futura app nativa, una integración con un portal inmobiliario o una automatización asistida por IA (`00_PROJECT_VISION.md` §4.2, `00_5_PRODUCT_PHILOSOPHY.md` §18, `00_6_DATA_PHILOSOPHY.md` §18) puedan construirse consumiendo la misma API ya existente, sin rediseñar el sistema.
4. Los contratos de la API son un compromiso estable, no un detalle interno que pueda romperse libremente. Cambiarlos de forma incompatible es una decisión consciente y documentada, nunca un efecto colateral de una refactorización interna.
5. La API refleja el lenguaje del dominio (Contacto, rol de Contacto, Workspace como filtro y no como entidad) — no expone estructuras de almacenamiento internas ni atajos técnicos sin significado de negocio.

---

## 9. Preparación para PWA y dispositivos móviles

1. Al ser la API el único punto de entrada (sección 8), la aplicación web —incluido su comportamiento como PWA— es un cliente entre otros posibles. Esto permite que la misma lógica de negocio sirva por igual a escritorio, tablet y celular, sin duplicar reglas entre plataformas.
2. El diseño de cada capacidad debe considerar, desde el caso de uso, qué información es indispensable para operar desde el campo (agenda del día, alta rápida de un Contacto o un evento) — coherente con la filosofía mobile-first (`00_5_PRODUCT_PHILOSOPHY.md` §10).
3. La arquitectura debe permitir que información ya consultada quede disponible para su lectura aun con conectividad intermitente (tolerancia ya establecida en `00_PROJECT_VISION.md` §4.1 y §12). Esto es una capacidad de la capa cliente/aplicación — nunca una excepción a las reglas de integridad del Dominio: ninguna escritura se confirma como exitosa sin haber llegado efectivamente al sistema.
4. Toda acción realizada sin conectividad plena debe distinguirse siempre, de forma visible, entre **"guardado localmente, pendiente de confirmar"** y **"confirmado por el sistema"** — nunca presentarse como equivalentes, para no comprometer la confianza en los datos financieros (`00_5_PRODUCT_PHILOSOPHY.md` §4).
5. La instalabilidad y el comportamiento de aplicación (PWA) es una capacidad transversal de la interfaz, no un modo especial de una parte del sistema: todo módulo accesible desde la web debe ser igualmente accesible desde la experiencia instalada.

---

## 10. Estrategia de escalabilidad

1. **Escalabilidad de datos.** El sistema se diseña para sostener años de historial (`00_PROJECT_VISION.md` §10.1, `00_6_DATA_PHILOSOPHY.md` §15) sin degradar el uso diario. Lo operativo/activo se mantiene arquitectónicamente distinguible de lo histórico/archivado en la forma de consultarlo, sin que el dato histórico se mueva nunca fuera del sistema ni pierda accesibilidad.
2. **Escalabilidad de carga.** El monolito modular (sección 3) puede escalar horizontalmente como múltiples instancias del mismo proceso, sin requerir separación en servicios independientes como primer paso — la vía de escalabilidad más simple y suficiente para el volumen previsto.
3. **Escalabilidad de equipo.** Los límites explícitos entre módulos (secciones 3-4) permiten que, si el equipo de desarrollo crece, distintas personas trabajen sobre distintos módulos con bajo riesgo de interferencia, incluso antes de separar la infraestructura de despliegue.
4. **Escalabilidad hacia multi-agencia** (`00_PROJECT_VISION.md` §10.4): no es un requisito de la v1 y la arquitectura no la implementa. Pero al mantener el dominio Comercial y los demás dominios sin acoplamientos ocultos a "una única agencia", no se cierra la puerta a introducir en el futuro un concepto de aislamiento organizacional sin reescribir el sistema.
5. Cualquier decisión de escalar mediante la extracción de un módulo a un servicio independiente se toma cuando exista evidencia real de esa necesidad (volumen, carga, equipo) — no de forma anticipada. La arquitectura modular (secciones 3-4) es precisamente lo que deja esa puerta abierta a bajo costo cuando llegue el momento.

---

## 11. Integraciones externas previstas

La v1 no depende de ninguna integración externa para funcionar de forma completa (`00_PROJECT_VISION.md` §12), pero la arquitectura deja preparado el lugar natural donde cada una se conectará cuando se apruebe:

| Integración futura | Módulo/Dominio de conexión natural |
|---|---|
| Portales inmobiliarios externos (Zonaprop, Argenprop, MercadoLibre) | Propiedades |
| Pasarela de pagos | Cobranzas (dominio Financiero) |
| Firma digital | Contratos / Documentos |
| Comunicación transaccional (email, WhatsApp) | Transversal, consumida desde la capa de Aplicación como notificación de un caso de uso |
| Historial de comunicaciones como fuente de importación histórica (WhatsApp u otro canal — distinto del envío transaccional de la fila anterior) | Módulo Importaciones (Plataforma) ejecuta el proceso; módulo CRM (Comercial) interpreta y crea Conversación/Mensaje/Consulta/Lead |

1. Toda integración externa futura se implementa como Infraestructura (sección 4): el Dominio nunca depende directamente de un proveedor específico, sino de un contrato que ese proveedor implementa. Esto permite cambiar de proveedor sin tocar reglas de negocio.
2. Ninguna integración externa puede saltarse las reglas de auditoría, trazabilidad o inmutabilidad histórica (`00_6_DATA_PHILOSOPHY.md` §13-15): un pago recibido por una pasarela externa, por ejemplo, se audita exactamente igual que uno cargado manualmente.

---

## 12. Estrategia de almacenamiento de archivos

1. Se mantiene la distinción ya aprobada en `00_6_DATA_PHILOSOPHY.md` §10 entre **Documento** (dominio, módulo Documentos) y **Archivo** (contenido binario, Infraestructura). El almacenamiento de archivos es responsabilidad de Infraestructura, invocada exclusivamente por el módulo Documentos — ningún otro módulo ni la interfaz acceden a él de forma directa.
2. El almacenamiento se diseña sobre una interfaz compatible con almacenamiento de objetos (restricción técnica ya establecida en `00_PROJECT_VISION.md` §12), tratada como un contrato de Infraestructura: el Dominio no conoce ni depende del proveedor concreto.
3. Todo acceso a un Archivo pasa por el módulo Documentos, que aplica sus reglas de contexto, metadatos obligatorios y versionado (`00_6_DATA_PHILOSOPHY.md` §9-11) antes de entregar o aceptar un archivo — nunca se expone una referencia de almacenamiento sin ese control de por medio.
4. La integridad verificable de cada Archivo (`00_6_DATA_PHILOSOPHY.md` §10.3) es una garantía técnica de la Infraestructura de almacenamiento, y un requisito no negociable que el módulo Documentos declara sobre ella.
5. El volumen creciente de archivos (fotos de propiedades, documentación de contratos, recibos) se gestiona como una preocupación de infraestructura escalable de forma independiente del resto del sistema, sin impactar el rendimiento de los demás módulos.

---

## 13. Arquitectura para procesos en segundo plano

1. Existen operaciones de negocio que no necesitan resolverse en el instante mismo en que se originan: generar liquidaciones periódicas, calcular y notificar vencimientos próximos, procesar una importación masiva de datos (`00_6_DATA_PHILOSOPHY.md` §17) — incluyendo la importación histórica de fuentes externas como WhatsApp, ejecutada técnicamente por el módulo Importaciones (Plataforma, sección 6) e interpretada por el dominio dueño de cada entidad resultante (Comercial, para contactos/conversaciones/consultas) —, generar reportes pesados, o enviar una notificación proactiva (`00_5_PRODUCT_PHILOSOPHY.md` §13).
2. Estas operaciones se ejecutan en segundo plano, desacopladas del tiempo de respuesta de la interacción del usuario, pero **siempre invocando los mismos casos de uso de la capa de Aplicación** que usaría una acción manual (sección 4) — nunca una lógica de negocio paralela y distinta.
3. Todo proceso en segundo plano queda sujeto a las mismas reglas de auditoría y trazabilidad que cualquier acción manual (`00_6_DATA_PHILOSOPHY.md` §13-14): un proceso automático que genera una liquidación deja el mismo rastro de qué, quién (el propio proceso, identificado como tal) y cuándo, que si lo hubiera hecho una persona.
4. Los procesos en segundo plano deben ser **reintentables sin duplicar ni corromper datos**, coherente con la regla de que los movimientos financieros no se destruyen ni se duplican (`00_6_DATA_PHILOSOPHY.md` §8.1). Su resultado debe quedar siempre visible para quien necesite confirmarlo.
5. Esta capa es, junto con el almacenamiento de archivos, una de las piezas de Infraestructura más claramente separables del resto del sistema si en el futuro el volumen justificara extraerla (coherente con el camino de salida preservado, sección 3).

---

## 14. Observabilidad (logs, métricas y auditoría)

Se distinguen tres capacidades relacionadas pero **no intercambiables**:

- **Auditoría de negocio** (`00_6_DATA_PHILOSOPHY.md` §13) — quién hizo qué cambio sobre qué dato de negocio y cuándo. Es un requisito de Dominio, visible e importante para el negocio mismo (un propietario puede necesitar ver cuándo se liquidó algo). Es inmutable y no se elimina.
- **Logs técnicos** — registro operativo interno del sistema (errores, tiempos de respuesta, eventos técnicos). Es una herramienta para el equipo que opera el sistema, no información de negocio, y puede rotarse o descartarse con el tiempo.
- **Métricas** — indicadores agregados de salud y uso del sistema (carga, tiempos de respuesta, errores por módulo) que permiten anticipar problemas antes de que afecten al negocio.

1. La auditoría de negocio es una **capacidad de plataforma** disponible a todos los módulos de forma uniforme (sección 2), no una implementación repetida módulo por módulo — esto garantiza que ningún módulo "se olvide" de auditar.
2. Los logs técnicos y las métricas no se mezclan ni se confunden con la auditoría de negocio, ni comparten su ciclo de vida.
3. La observabilidad técnica debe permitir detectar y diagnosticar fallas (por ejemplo, en un proceso en segundo plano, sección 13) antes de que se conviertan en un problema percibido por el usuario.
4. Ninguna capacidad de observabilidad puede exponer información sensible (datos personales, financieros) fuera de los canales y roles de acceso autorizados (sección 15).

---

## 15. Principios de seguridad de alto nivel

1. **Control de acceso diferenciado por rol desde el día uno** (`00_PROJECT_VISION.md` §5.1, §12) es un requisito no negociable de la arquitectura, no una funcionalidad a agregar después.
2. Autenticación y autorización se resuelven en un único lugar consistente de la plataforma (dominio de Plataforma, sección 5) — nunca reimplementadas de forma distinta por cada módulo.
3. **Principio de mínimo privilegio.** Cada rol de acceso obtiene solo la capacidad necesaria para su función; un acceso amplio (por ejemplo, Administrador) es una excepción explícita y justificada, no el punto de partida por defecto de ningún módulo nuevo.
4. Los datos sensibles (información financiera, datos personales de Contactos) reciben el mismo nivel de protección en tránsito y en reposo, sin importar desde qué módulo se acceda a ellos.
5. Ninguna acción destructiva o irreversible (`00_5_PRODUCT_PHILOSOPHY.md` §2.8) se ejecuta sin verificar tanto la autorización del usuario como las reglas de integridad del Dominio (`00_6_DATA_PHILOSOPHY.md` §12, §19) — ambas capas se validan siempre, ninguna se asume por confiar en la otra.
6. La seguridad técnica es responsabilidad de la Infraestructura y la Aplicación (sección 4); el Dominio expresa las reglas de negocio que deben protegerse, pero no implementa mecanismos de seguridad por sí mismo — separación que evita mezclar "qué es válido para el negocio" con "quién tiene permiso de hacerlo".
7. Toda superficie de la API (sección 8) es, por defecto, privada y autenticada; el acceso público o anónimo es una excepción explícita, nunca el estado inicial de un endpoint nuevo.

---

## 16. Preparación para automatizaciones e IA

Coherente con `00_PROJECT_VISION.md` §4.2 y `00_5_PRODUCT_PHILOSOPHY.md` §18: no se implementa IA en la v1, pero la arquitectura no le cierra la puerta.

1. La **API First** (sección 8) es, en sí misma, la preparación arquitectónica más importante: cualquier asistente o automatización futura consume las mismas capacidades ya expuestas a la interfaz, sin requerir accesos especiales ni una vía paralela al sistema.
2. La trazabilidad y la auditoría (sección 14, `00_6_DATA_PHILOSOPHY.md` §13-14) son el requisito de datos que hace posible razonar con IA sobre el sistema con confianza — nada puede automatizarse ni asistirse con sensatez sobre datos sin origen claro.
3. Toda futura sugerencia o acción generada por una automatización o IA se ejecuta, arquitectónicamente, como cualquier otro caso de uso de la capa de Aplicación (sección 4) — pasando por las mismas reglas de autorización, validación de Dominio y auditoría que una acción manual. El usuario mantiene siempre el control final (`00_5_PRODUCT_PHILOSOPHY.md` §18.4).
4. Los procesos en segundo plano (sección 13) son el lugar natural donde vivirán las automatizaciones que no requieren interacción directa del usuario, reutilizando la misma infraestructura ya prevista para liquidaciones y notificaciones.
5. Cualquier dato generado o sugerido por una automatización debe poder distinguirse siempre, a nivel de Dominio, de un dato ingresado por una persona (`00_6_DATA_PHILOSOPHY.md` §18.4) — es una propiedad que debe existir en el modelo desde que se diseñe, no agregarse después.

---

## 17. Estrategia de evolución del sistema

1. El sistema se versiona y evoluciona de forma continua (`00_PROJECT_VISION.md` §10.5), no como una entrega cerrada — la arquitectura debe soportar cambios frecuentes sin degradar lo ya construido.
2. Todo cambio de arquitectura sigue el mismo proceso que originó estos documentos: se documenta y se aprueba antes de implementarse. Ningún cambio estructural se introduce como efecto colateral de resolver una tarea puntual.
3. La evolución prioritaria ya conocida (`00_PROJECT_VISION.md` §4.2, §10) —portal externo para propietarios/inquilinos, pasarela de pagos, firma digital, integraciones con portales inmobiliarios, multi-agencia— debe poder incorporarse extendiendo un módulo o agregando uno nuevo, sin reescribir los dominios ya existentes, y en particular sin tocar la identidad de Contacto.
4. Las decisiones estructurales tomadas en este documento (monolito modular, separación de capas, Contacto único, Workspaces como composición) se revisan si la evidencia real del negocio lo justifica — no son permanentes por dogma, pero tampoco se abandonan sin una razón concreta y documentada.
5. Cada nueva capacidad se evalúa primero contra `00_PROJECT_VISION.md`, `00_5_PRODUCT_PHILOSOPHY.md` y `00_6_DATA_PHILOSOPHY.md` antes que contra la conveniencia técnica del momento — la arquitectura sirve al producto, no al revés.

---

## 18. Riesgos arquitectónicos conocidos y cómo mitigarlos

| Riesgo | Por qué importa | Mitigación arquitectónica |
|---|---|---|
| El dominio Contacto se vuelve un cuello de botella de cambios | Todo módulo nuevo depende de Contactos; un mal diseño ahí afecta a todo el sistema | Se modela primero y con el mayor cuidado (sección 5); su contrato público se diseña para ser estable y extensible por roles, no por estructura fija |
| El monolito modular degenera en un "monolito a secas" si los límites entre módulos no se respetan en la práctica | Se pierde la posibilidad futura de separar componentes y se reintroduce el acoplamiento oculto que la arquitectura busca evitar | Los límites de módulo son explícitos y se revisan activamente; ningún módulo accede a datos internos de otro sin pasar por su contrato (sección 7) |
| Los Workspaces terminan "poseyendo" datos por conveniencia de una pantalla | Rompe el principio aprobado de que los Workspaces no son dueños de información (`00_PROJECT_VISION.md` §8.2) y reintroduce duplicación | Todo dato que un Workspace muestra debe poder rastrearse a un módulo dueño concreto (sección 6); si ese dueño no existe, el dato no pertenece al Workspace — pertenece a un módulo que aún no se diseñó |
| La tolerancia a conectividad intermitente en PWA introduce estados ambiguos entre "guardado local" y "confirmado" | Puede comprometer la confianza en datos financieros, valor central del sistema (`00_5_PRODUCT_PHILOSOPHY.md` §4) | Distinción explícita y visible entre estado local pendiente y estado confirmado por el Dominio (sección 9); ninguna operación financiera se considera válida sin esa confirmación |
| Los procesos en segundo plano fallan o se ejecutan más de una vez | Puede duplicar liquidaciones, cobranzas o notificaciones, violando la integridad financiera (`00_6_DATA_PHILOSOPHY.md` §8) | Procesos reintentables sin duplicar efectos (sección 13), apoyados en las mismas reglas de integridad del Dominio que cualquier otra operación |
| La presión de plazos lleva a saltarse la auditoría o el versionado "por esta vez" | Es la forma más común en que un sistema termina violando sus propias reglas de datos | Auditoría y versionado son capacidades de plataforma aplicadas por diseño (secciones 2, 4, 14) — no una responsabilidad delegada a la disciplina de cada desarrollador en cada caso |
| La evolución hacia multi-agencia obliga a introducir un concepto de aislamiento que no existía | Podría requerir tocar todos los dominios si no se previó ningún límite | No se implementa en la v1, pero los dominios se diseñan sin acoplamientos ocultos a "una única agencia" (sección 10), sin sobre-diseñar hoy algo que todavía no es un requisito |

---

*Fin del documento 01_SYSTEM_ARCHITECTURE.md — pendiente de revisión y aprobación. Este documento rige, junto con `00_PROJECT_VISION.md`, `00_5_PRODUCT_PHILOSOPHY.md` y `00_6_DATA_PHILOSOPHY.md`, como base obligatoria antes de avanzar a cualquier diseño de modelo de datos, API o estructura de proyecto.*
