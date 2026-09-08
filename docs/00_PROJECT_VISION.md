# 00 · Visión del Proyecto

| | |
|---|---|
| **Documento** | 00_PROJECT_VISION.md |
| **Tipo** | Visión funcional y estratégica (no técnica) |
| **Estado** | Ready for Database Design |
| **Producto** | ERP/CRM Inmobiliario — Bancora Propiedades |
| **Audiencia** | Equipo de producto, arquitectura, dirección de negocio |
| **Revisión** | v1.3 — amplía el alcance funcional (secciones 4.1, 4.2, 8.1, 8.2, 13) para incorporar un módulo de CRM comercial (Leads, Consultas, historial de Conversaciones/Mensajes con un Contacto, incluyendo importación de historial desde canales externos como WhatsApp) y un motor genérico de importación de datos en Plataforma, manteniendo expresamente fuera de alcance el envío automatizado de comunicaciones. Revisión anterior (v1.2): incorporación de Tesorería — ver `01_5_DOMAIN_MODEL.md` v1.4 y `01_SYSTEM_ARCHITECTURE.md` v1.4 para el detalle conceptual y arquitectónico de este cambio |

> Este documento define **qué** se construye y **por qué**. No contiene decisiones de arquitectura técnica, modelo de datos, endpoints ni estructura de carpetas — esas definiciones se documentarán en piezas posteriores y deberán ser consistentes con lo establecido aquí.

---

## 1. Propósito del sistema

Bancora Propiedades necesita reemplazar el conjunto de planillas, mensajes sueltos y procesos manuales que hoy sostienen su operación por un **sistema único de gestión inmobiliaria (ERP/CRM)** que centralice todo el ciclo de vida del negocio: captación de propiedades, relación con clientes, administración de contratos, cobranzas, liquidaciones a propietarios y la coordinación operativa diaria del equipo (agentes, administración y contable).

El propósito del sistema es convertirse en la **fuente única de verdad** de la inmobiliaria: un lugar donde cualquier dato relevante de una propiedad, un contrato, un cliente o un cobro pueda ser consultado, auditado y actualizado sin depender de archivos dispersos, memoria individual o comunicación informal entre personas.

El sistema se diseña como un producto propio de la empresa, con vocación de evolucionar en el tiempo — no como un proyecto cerrado de alcance fijo.

---

## 2. Objetivos del negocio

1. **Centralizar la información** de propietarios, inquilinos, clientes, propiedades, contratos y movimientos financieros en un solo sistema.
2. **Reducir el error humano y el trabajo manual repetitivo**, especialmente en cobranzas, liquidaciones y seguimiento de vencimientos de contratos.
3. **Aumentar la trazabilidad y la auditoría** de toda operación con impacto financiero o contractual (quién hizo qué, cuándo y sobre qué registro).
4. **Mejorar la gestión comercial** (CRM) sobre los clientes/prospectos, evitando la pérdida de oportunidades por falta de seguimiento.
5. **Dar visibilidad gerencial** mediante reportes y métricas que hoy no existen de forma consolidada (cartera, cobranza, comisiones, actividad comercial).
6. **Escalar la operación sin escalar proporcionalmente el trabajo administrativo**, permitiendo crecer en cantidad de propiedades, contratos y agentes sin degradar el control.
7. **Habilitar trabajo remoto y en movimiento** del equipo comercial (visitas, agenda, carga de datos en el momento), no solo desde un escritorio.
8. **Dejar sentada una base de producto** que pueda evolucionar hacia funcionalidades adicionales (portales externos, integraciones, IA, multi-agencia) sin rehacerse desde cero.

---

## 3. Problemas que resuelve

| Problema actual | Consecuencia | Cómo lo aborda el sistema |
|---|---|---|
| Datos de propiedades, contratos y personas dispersos en planillas y chats | Información desactualizada, duplicada o perdida | Registro único y centralizado por entidad |
| Seguimiento manual de vencimientos de contratos y alquileres | Renovaciones o cobros que se olvidan | Agenda, alertas y estados de vencimiento explícitos |
| Cálculo manual de comisiones y liquidaciones a propietarios | Errores de cálculo, demoras, desconfianza del propietario | Proceso de liquidación estandarizado y trazable |
| Falta de seguimiento comercial de clientes/prospectos | Oportunidades de venta o alquiler que se pierden | Workspace Comercial sobre Contactos, con estados y responsables asignados |
| Ausencia de reportes consolidados | Decisiones de negocio basadas en percepción, no en datos | Módulo de reportes con métricas clave |
| Documentación de contratos, DNI, recibos dispersa en papel o carpetas locales | Dificultad para encontrar documentación cuando se la necesita | Repositorio documental centralizado, asociado a cada entidad |
| Falta de control de accesos y roles | Cualquier persona con acceso a las planillas puede ver o modificar todo | Roles y permisos diferenciados por función |
| Dependencia de estar físicamente en la oficina o en una PC específica | Pérdida de productividad del equipo comercial en el campo | Sistema web responsive, utilizable desde cualquier dispositivo, con capacidades PWA |

---

## 4. Alcance del proyecto

### 4.1 Incluido en el alcance inicial

- Gestión integral de **propiedades** (alta, edición, estados, publicación interna).
- Gestión unificada de personas, empresas y organismos (**Contactos**) con roles de negocio asignables — propietario, inquilino, cliente/prospecto, garante, proveedor, entre otros (ver sección 5.2) — administrados exclusivamente desde el módulo maestro Contactos.
- Gestión de **contratos** (venta y alquiler) y su ciclo de vida.
- Gestión de **alquileres activos**, sus condiciones y vencimientos.
- **Cobranzas**: registro y seguimiento de pagos recibidos.
- **Liquidaciones** periódicas a propietarios (cálculo de comisión y monto neto).
- **Tesorería y gestión financiera**: gestión de carteras/ámbitos financieros (cuentas bancarias, cajas y otras fuentes financieras), registro de ingresos, egresos, transferencias y ajustes, clasificados por categoría y centro de gasto, con seguimiento de vencimientos y obligaciones futuras (servicios, impuestos, seguros, proveedores, alquileres, tarjetas, entre otros) — tanto para la operación de la inmobiliaria como para las finanzas personales de los propietarios, manteniendo ambos ámbitos separados dentro de un único motor financiero común, con visión consolidada y separada según corresponda. Los proveedores de bienes o servicios se gestionan como un rol de Contacto (sección 5.2), no como una identidad separada.
- **Agenda** operativa (visitas, firmas, llamados, vencimientos, reuniones).
- **Documentos**: repositorio asociado a propiedades, personas y contratos.
- **Reportes y métricas** de gestión comercial y financiera.
- **CRM comercial**: gestión de **Leads** (oportunidades comerciales concretas, con ciclo de vida propio) y **Consultas** (necesidades o demandas concretas expresadas por un Contacto — operación buscada, presupuesto, ubicación, características deseadas), junto con el **historial de comunicaciones** de cada Contacto (Conversaciones y Mensajes), incluyendo la importación de historial proveniente de canales externos (por ejemplo, WhatsApp) como evidencia histórica. Sienta la base conceptual para un futuro motor de matching entre una Consulta y la oferta de propiedades disponible (ver `01_5_DOMAIN_MODEL.md` v1.4).
- **Usuarios, roles y permisos** internos del equipo.
- **Configuración** general de la empresa dentro del sistema (datos institucionales, preferencias).
- **Importaciones**: motor genérico de importación masiva de datos desde fuentes externas (por ejemplo, un historial de WhatsApp), con seguimiento de progreso, reintentos, errores y reporte de resultados — capacidad transversal de Plataforma, independiente de cualquier fuente de datos concreta.
- Acceso **web responsive** y comportamiento de **PWA** (instalable, usable en dispositivos móviles, con tolerancia razonable a conectividad intermitente para consulta de datos ya cargados).
- Sistema pensado y usado en español, con formato de moneda y fecha de Argentina.

### 4.2 Explícitamente fuera del alcance inicial

Estas capacidades son deseables a futuro pero **no forman parte de la primera versión funcional** del sistema. Se documentan para evitar ambigüedad, no para descartarlas:

- **Portal externo de autogestión** para propietarios e inquilinos (consulta de su propia información, pagos, documentos) fuera del equipo interno.
- **Pasarela de pagos online** integrada (cobro de alquileres por medios electrónicos dentro del propio sistema).
- **Firma digital / electrónica** de contratos con validez legal integrada.
- **Publicación automática** a portales inmobiliarios externos (Zonaprop, Argenprop, MercadoLibre, redes sociales).
- **Aplicaciones móviles nativas** (iOS/Android) — el alcance inicial cubre web responsive y PWA únicamente.
- **Multi-agencia / multi-tenant** (operar el sistema como producto para terceras inmobiliarias) — arquitecturalmente deseable a futuro (ver sección 10), pero no un requisito funcional de la v1.
- **Tasación asistida o recomendaciones automatizadas** basadas en inteligencia artificial.
- **Contabilidad formal e impositiva completa**: declaraciones fiscales, libros IVA, balances contables formales, o cualquier funcionalidad estrictamente contable/impositiva que exceda la gestión financiera y de tesorería descripta en la sección 4.1. El sistema gestiona carteras, movimientos, categorías, centros de gasto y vencimientos con fines de control y seguimiento financiero — no reemplaza un software contable profesional ni genera la información requerida para cumplimiento impositivo.
- **Comunicación integrada** (envío de WhatsApp/email transaccional automatizado) — puede simularse o quedar como interacción manual en la v1. **Aclaración (v1.3):** esta exclusión se refiere específicamente al *envío* automatizado de comunicaciones. La *importación y consulta* de comunicaciones ya ocurridas (por ejemplo, un historial de conversaciones de WhatsApp exportado) es una capacidad distinta, sí incluida en el alcance de esta versión a través del módulo de CRM (sección 4.1) — se trata de una fuente de información histórica de solo lectura, no de un canal activo de envío.

Cualquier incorporación de estos ítems al alcance deberá ser autorizada explícitamente antes de ser diseñada o implementada.

---

## 5. Tipos de usuarios

El sistema distingue dos conceptos que usan la palabra "rol" con significados distintos y que no deben confundirse entre sí:

- **Rol de acceso** (sección 5.1): define qué puede hacer una persona *dentro del sistema* — es propio de un usuario interno que inicia sesión.
- **Rol de Contacto** (sección 5.2): define qué *relación de negocio* tiene una persona, empresa u organismo con la inmobiliaria (propietario, inquilino, cliente, garante, etc.), independientemente de si esa persona tiene o no acceso al sistema.

### 5.1 Usuarios internos (con acceso al sistema)

| Rol de acceso | Descripción | Naturaleza del acceso |
|---|---|---|
| **Administrador** | Dirección o gerencia de la inmobiliaria. Visibilidad y control total. | Acceso completo a todos los módulos y configuración. |
| **Agente inmobiliario** | Personal comercial: gestiona contactos, propiedades, visitas y contratos. | Acceso operativo amplio; acceso restringido o nulo a información financiera sensible según definición de permisos. |
| **Administración / Contable** | Personal a cargo de cobranzas, liquidaciones y documentación. | Acceso amplio a módulos financieros y documentales; acceso limitado a configuración general. |

La cantidad y nombres exactos de roles de acceso, así como la matriz de permisos por módulo, se definirán en detalle en un documento de arquitectura funcional posterior. Este documento solo establece que **el sistema debe soportar control de acceso diferenciado por rol** desde el día uno.

### 5.2 Contactos y roles de negocio (no son usuarios del sistema en la v1)

> **Decisión de arquitectura aprobada:** toda persona física, empresa u organismo que se relaciona con la inmobiliaria es, en el sistema, una única entidad: un **Contacto**. No existen entidades de datos separadas para "propietario", "inquilino" o "cliente" — existe un Contacto, que puede tener uno o varios **roles de Contacto** de forma simultánea y a lo largo del tiempo, sin que eso implique crear un nuevo registro. Esta decisión rige como principio del sistema y se detalla en `00_6_DATA_PHILOSOPHY.md` (secciones 2 y 3).

Roles de Contacto de referencia para la v1:

| Rol de Contacto | Descripción |
|---|---|
| **Propietario** | Titular de una o más propiedades administradas por la inmobiliaria. |
| **Inquilino** | Persona o empresa que alquila una propiedad administrada. |
| **Cliente / Prospecto** | Persona interesada en comprar, alquilar o invertir; objeto del proceso comercial. |
| **Comprador / Vendedor** | Partes de una operación de venta, concretada o en curso. |
| **Garante** | Persona que respalda las obligaciones de un inquilino frente al locador. |
| **Proveedor** | Persona o empresa que presta un servicio a la inmobiliaria. |
| **Colega** | Profesional o inmobiliaria con quien se comparte o coordina una operación. |
| **Escribano** | Profesional que interviene en la formalización de una escritura. |
| **Arquitecto** | Profesional vinculado a tasaciones, planos u obra sobre una propiedad. |

> Este listado de roles de Contacto es de referencia y ampliable — se gobierna como un catálogo (`00_6_DATA_PHILOSOPHY.md`, sección 16), no como una lista cerrada. Un Contacto podrá convertirse en un usuario con acceso propio si en el futuro se incorpora un portal externo (fuera del alcance inicial, sección 4.2).

---

## 6. Principios de diseño del producto

1. **Una sola fuente de verdad.** Ningún dato relevante debe vivir "solo" en una planilla, un chat o la memoria de una persona una vez que el sistema esté en uso.
2. **Trazabilidad por defecto.** Toda operación con impacto financiero, contractual o comercial debe quedar registrada de forma auditable: qué cambió, quién lo hizo y cuándo.
3. **Rol primero, funcionalidad después.** Cada módulo se diseña pensando en quién lo va a usar y con qué nivel de acceso, no como una pantalla genérica de administración.
4. **Mobile-first en el uso, no solo en el diseño visual.** El equipo comercial trabaja fuera de la oficina (visitas, recorridas); el sistema debe ser plenamente operable desde un teléfono o tablet, no una versión reducida de la experiencia de escritorio.
5. **Identidad propia, no una plantilla genérica de "panel de administración".** El producto debe sentirse como una herramienta de trabajo con personalidad y cuidado de producto — coherente con la identidad de marca de Bancora Propiedades — no como un dashboard genérico intercambiable con cualquier otro SaaS.
6. **Fricción mínima en las tareas frecuentes.** Las operaciones que el equipo realiza todos los días (cargar un cliente, registrar un pago, agendar una visita) deben resolverse en pocos pasos.
7. **Datos correctos por diseño, no por disciplina.** El sistema debe guiar y validar la carga de información (por ejemplo, cálculos de comisión, estados de contrato) en lugar de depender de que la persona no se equivoque.
8. **Crecer sin romper.** Toda decisión de producto debe considerar que el sistema va a tener más usuarios, más propiedades y más historial en el futuro; no se diseñan soluciones que solo funcionen "mientras el volumen sea chico".

---

## 7. Visión funcional de alto nivel

El sistema acompaña el ciclo de vida completo de la actividad inmobiliaria de Bancora Propiedades, desde que una propiedad o un cliente entran en contacto con la agencia hasta que la relación comercial se liquida o se cierra:

- **Captación**: una propiedad se suma a la cartera (venta o alquiler) o un cliente/prospecto ingresa por algún canal (web, redes, referido, cartel).
- **Gestión comercial (CRM)**: los agentes hacen seguimiento del interesado, agendan visitas, registran el estado de la negociación.
- **Formalización**: la negociación se concreta en un contrato (venta o alquiler), vinculado a la propiedad, al propietario y a la contraparte (comprador o inquilino).
- **Operación continua** (para alquileres): cobranza periódica del canon locativo, seguimiento de mora, liquidación periódica al propietario descontando la comisión de la inmobiliaria.
- **Seguimiento del ciclo del contrato**: vencimientos, renovaciones, rescisiones.
- **Soporte transversal**: agenda operativa, documentación asociada a cada entidad, reportes de gestión y configuración del sistema.

Este flujo es el que da forma a los módulos listados en la sección 8 y debe ser el criterio rector para evaluar si una funcionalidad nueva pertenece o no al sistema.

---

## 8. Lista completa de módulos previstos

> **Decisión de arquitectura aprobada:** no existen módulos independientes de datos llamados Clientes, Propietarios o Inquilinos. Toda persona, empresa u organismo se crea y administra exclusivamente desde el módulo maestro **Contactos** (sección 5.2). La navegación cotidiana del producto se organiza por **Workspaces** — contextos de trabajo por proceso de negocio — y no por un menú plano de módulos.

### 8.1 Módulos (dominios de datos)

1. **Dashboard** — panorama general de la operación (estado de cartera, cobranzas, contratos, actividad).
2. **Contactos** — módulo maestro de personas, empresas y organismos, y de los roles de negocio que cada uno tiene. Único lugar donde se crea y administra la identidad de un Contacto.
3. **Propiedades** — cartera de inmuebles administrados (venta y alquiler).
4. **Contratos** — contratos de venta y de locación, y su ciclo de vida.
5. **Alquileres** — administración de locaciones activas y sus condiciones (monto, vencimientos, indexación).
6. **Cobranzas** — registro y seguimiento de pagos recibidos.
7. **Liquidaciones** — rendición periódica a propietarios (comisión, gastos, neto a pagar).
8. **Tesorería** — gestión de carteras/ámbitos financieros (cuentas, cajas y otras fuentes), movimientos financieros (ingresos, egresos, transferencias, ajustes), categorías, centros de gasto y vencimientos/obligaciones, tanto de la operación de la inmobiliaria como de las finanzas personales de los propietarios, sin mezclarlas.
9. **Agenda** — planificación y seguimiento de visitas, firmas, llamados, vencimientos y reuniones.
10. **Documentos** — repositorio documental asociado a propiedades, contactos y contratos.
11. **Reportes** — métricas e indicadores de gestión comercial y financiera.
12. **Usuarios y Roles** — administración de accesos y permisos internos.
13. **Configuración** — datos institucionales y preferencias generales del sistema.
14. **CRM (Leads, Consultas y Comunicaciones)** — gestión de oportunidades comerciales (Leads), de las necesidades concretas expresadas por un Contacto (Consultas) y del historial de comunicaciones con cada Contacto (Conversaciones y Mensajes), incluyendo la importación de historial proveniente de canales externos.
15. **Importaciones** — motor genérico de importación masiva de datos desde fuentes externas (histórico de WhatsApp u otras futuras), ejecutado como capacidad transversal de Plataforma; no interpreta el significado de negocio de los datos que procesa — esa interpretación pertenece siempre al módulo dueño del dato resultante.

Esta lista es la referencia oficial de módulos (dominios de datos) de la v1. Cualquier módulo adicional deberá incorporarse primero a este documento antes de ser diseñado técnicamente. Ningún módulo distinto de Contactos crea ni almacena identidades de personas, empresas u organismos — todos ellos referencian Contactos ya existentes; Tesorería en particular no crea una identidad de "Proveedor" separada, referencia al Contacto existente con ese rol (sección 5.2); CRM tampoco crea una identidad separada de "Cliente/Prospecto" — un Lead y una Consulta siempre referencian un Contacto ya existente o recién creado a través del módulo Contactos.

### 8.2 Workspaces (contextos de trabajo por proceso de negocio)

Un **Workspace** agrupa y filtra la información de uno o más módulos — especialmente Contactos — según lo que un proceso de negocio concreto necesita ver y hacer. Un Workspace **no es dueño de ningún dato**: es una forma de mirar y operar sobre los módulos ya definidos, recortada por rol de Contacto, etiqueta o relación. La misma información (por ejemplo, un Contacto con rol Inquilino) puede aparecer en más de un Workspace sin que eso implique duplicación (`00_6_DATA_PHILOSOPHY.md`, sección 20).

Workspaces de referencia para la v1:

| Workspace | Proceso de negocio que resuelve | Módulos que combina |
|---|---|---|
| **Comercial** | Captación y seguimiento de prospectos hasta la formalización de una operación. | Contactos (rol Cliente/Prospecto), Propiedades, Agenda, CRM (Leads, Consultas y Comunicaciones) |
| **Alquileres** | Operación continua de las locaciones vigentes: condiciones, vencimientos, cumplimiento. | Contactos (roles Propietario/Inquilino/Garante), Contratos, Alquileres |
| **Finanzas** | Cobranza y liquidación periódica a propietarios, y gestión de tesorería (carteras, movimientos, vencimientos) tanto de la inmobiliaria como personal de los propietarios. | Contactos (rol Propietario, rol Proveedor), Cobranzas, Liquidaciones, Tesorería |
| **Operación** | Agenda diaria del equipo y documentación asociada a cualquier proceso. | Agenda, Documentos |
| **Sistema** | Administración interna del producto. | Usuarios y Roles, Configuración |

Esta agrupación de Workspaces es funcional y podrá ajustarse a medida que se detalle el diseño de navegación (ver `01_SYSTEM_ARCHITECTURE.md`), pero el principio que la origina — **navegación por proceso de negocio, no por entidad duplicada** — es una decisión de arquitectura ya aprobada y no debe revertirse sin autorización explícita.

---

## 9. Flujo general de funcionamiento del sistema

```
 Captación                Gestión comercial           Formalización
 (propiedad o cliente) →  (CRM / Agenda)          →   (Contrato)
                                                            │
                                                            ▼
                                            ¿Contrato de alquiler?
                                              │                  │
                                             Sí                  No (venta)
                                              │                  │
                                              ▼                  ▼
                                   Operación continua       Cierre de la
                                   (Cobranza periódica  →   operación
                                    → Liquidación al        (venta concretada)
                                    propietario)
                                              │
                                              ▼
                                  Seguimiento del ciclo
                                  (vencimiento, renovación,
                                   rescisión)
```

En paralelo a este flujo principal, los módulos de **Documentos**, **Agenda**, **Reportes**, **Usuarios/Roles** y **Configuración** operan de forma transversal, dando soporte a cualquier etapa del proceso.

El sistema no impone un flujo rígido de pantallas: cada módulo debe poder consultarse y operarse de forma independiente (por ejemplo, registrar una cobranza sin tener que "pasar" primero por el contrato), manteniendo siempre la relación entre entidades para no perder trazabilidad.

---

## 10. Principios de escalabilidad y evolución

1. **Crecimiento en volumen de datos.** El sistema debe seguir siendo utilizable con un historial de varios años de contratos, cobranzas y documentos, no solo con el volumen inicial de carga.
2. **Crecimiento en cantidad de usuarios y roles.** La definición de roles de la v1 (sección 5.1) no debe asumirse como definitiva; el sistema debe poder incorporar nuevos roles o matices de permisos sin rediseñarse.
3. **Evolución hacia módulos hoy fuera de alcance.** Las funcionalidades listadas en la sección 4.2 (portal externo, pagos online, firma digital, integraciones con portales inmobiliarios) son evoluciones esperables del producto. El diseño funcional de la v1 no debe cerrar la puerta a incorporarlas.
4. **Posible evolución hacia multi-agencia.** Si bien la v1 se construye para Bancora Propiedades como operación única, el negocio contempla que el sistema pueda convertirse a futuro en un producto utilizable por otras inmobiliarias. Esto es una **consideración de evolución**, no un requisito funcional actual: no implica construir hoy funcionalidad multi-agencia, pero sí evitar decisiones de producto que la hagan imposible más adelante.
5. **Mejora continua de la experiencia**, no una entrega única y cerrada. El producto se piensa como algo que se va a seguir versionando.

---

## 11. Objetivos de experiencia de usuario (UX)

1. **Eficiencia por sobre estética vacía.** El diseño debe priorizar que las tareas frecuentes se resuelvan rápido y sin pasos innecesarios.
2. **Consistencia entre módulos.** Un usuario que aprendió a usar un módulo (por ejemplo, Clientes) debe poder anticipar cómo funcionan los demás módulos con estructura similar (Propietarios, Inquilinos, Contratos).
3. **Claridad de estado.** En todo momento el usuario debe poder entender en qué estado está una propiedad, un contrato o un cobro, sin ambigüedad.
4. **Uso cómodo en movimiento.** Las tareas de campo (agenda, alta rápida de un cliente o una visita) deben poder resolverse desde un celular con la misma calidad que desde una computadora.
5. **Confianza en los datos financieros.** Las pantallas de cobranzas y liquidaciones deben transmitir precisión y control (cifras claras, cálculos explícitos, sin lugar a ambigüedad).
6. **Identidad de marca coherente.** La experiencia visual debe reflejar la identidad de Bancora Propiedades, evitando la estética genérica de "panel de administración" intercambiable.
7. **Accesibilidad razonable.** Contraste adecuado, tamaños de texto legibles y soporte de tema claro/oscuro, para uso prolongado durante la jornada de trabajo.

---

## 12. Restricciones técnicas conocidas

> Se listan aquí únicamente como contexto de producto. El diseño técnico detallado de estas restricciones corresponde a la documentación de arquitectura, no a este documento.

- El sistema se construirá como una aplicación **web** con **backend en NestJS**, **frontend en Next.js**, base de datos **PostgreSQL** (con **Prisma** como capa de acceso a datos), **Redis** como componente de infraestructura de soporte, y almacenamiento de archivos **compatible con S3** para el módulo de Documentos.
- El sistema debe ser **responsive** (uso pleno en escritorio, tablet y celular) y comportarse como **PWA** (instalable, con tolerancia razonable a conectividad intermitente para la consulta de información ya cargada).
- El idioma principal del sistema es **español (Argentina)**, con formato de moneda y fecha local (ARS/USD según corresponda, fechas DD/MM/AAAA).
- El sistema debe operar bajo un modelo de **roles y permisos internos** desde la v1 (sección 5.1), sin asumir un único usuario con acceso total como caso de uso normal.
- No se asume disponibilidad de integraciones externas (pagos, firma digital, portales inmobiliarios) en la v1; el sistema debe funcionar de forma completa sin depender de ellas.

---

## 13. Glosario de términos del negocio inmobiliario

> Términos como Propietario, Inquilino/Locatario, Cliente/Prospecto o Garante/Fiador describen **roles de negocio que un Contacto puede tener** (sección 5.2), no entidades de datos independientes.

| Término | Definición |
|---|---|
| **Propiedad / Unidad** | Inmueble administrado por la inmobiliaria, en venta o en alquiler. |
| **Propietario** | Titular legal de una propiedad. |
| **Locador** | Término legal para el propietario en un contrato de alquiler (quien alquila el inmueble). |
| **Inquilino / Locatario** | Persona o empresa que ocupa una propiedad en alquiler, en virtud de un contrato de locación. |
| **Cliente / Prospecto** | Persona interesada en comprar, alquilar o invertir, en proceso comercial (CRM), previo a formalizar una operación. |
| **Contrato de locación** | Contrato de alquiler entre locador (propietario) y locatario (inquilino). |
| **Boleto de compraventa** | Documento preliminar que compromete a las partes en una operación de venta, previo a la escritura. |
| **Escritura** | Instrumento público que formaliza la transferencia de dominio de un inmueble en una venta. |
| **Canon locativo** | Monto periódico (habitualmente mensual) que el inquilino paga por el alquiler. |
| **Comisión inmobiliaria** | Porcentaje o monto que la inmobiliaria retiene por la intermediación en una operación (venta o alquiler). |
| **Liquidación** | Proceso de rendición de cuentas periódica a un propietario: monto bruto cobrado, comisión y gastos descontados, y monto neto a pagar. |
| **Cobranza** | Registro del cobro efectivo de un canon locativo, expensas u otro concepto asociado a un alquiler o contrato. |
| **Mora / Atraso** | Situación de incumplimiento en el pago en término de un canon locativo. |
| **Índice de actualización (ICL, IPC u otro)** | Mecanismo legal utilizado para ajustar periódicamente el monto de un alquiler durante la vigencia del contrato. |
| **Depósito en garantía** | Monto entregado por el inquilino al inicio del contrato como garantía frente a incumplimientos o daños. |
| **Garante / Fiador** | Persona que respalda las obligaciones del inquilino frente al locador. |
| **Seña / Reserva** | Monto entregado para reservar una propiedad y formalizar el inicio de una negociación de venta. |
| **Rescisión** | Finalización anticipada de un contrato antes de su vencimiento natural. |
| **Renovación** | Extensión de un contrato de locación vigente por un nuevo período. |
| **Vencimiento** | Fecha en la que finaliza un contrato, un alquiler o corresponde un pago. |
| **Cartera** | Conjunto de propiedades, contratos o clientes gestionados por la inmobiliaria en un momento dado. |
| **Expensas** | Gasto periódico de mantenimiento de un inmueble bajo régimen de propiedad horizontal, a cargo habitualmente del ocupante. |
| **Tasación** | Estimación del valor de mercado de una propiedad. |
| **Corretaje** | Actividad de intermediación inmobiliaria realizada por la agencia. |
| **Matrícula de corredor inmobiliario** | Habilitación profesional requerida para ejercer la actividad de corretaje inmobiliario en la jurisdicción correspondiente. |
| **m² cubiertos / m² totales** | Superficie construida de una propiedad frente a su superficie total de terreno. |
| **Barrio / Zona** | Subdivisión geográfica utilizada para clasificar y buscar propiedades. |
| **Lead** | Oportunidad comercial concreta y diferenciada asociada a un Contacto, con ciclo de vida propio (estados, agente asignado, conversión o pérdida). No es sinónimo de "Contacto con rol Cliente/Prospecto" ni de una Consulta puntual — ver `01_5_DOMAIN_MODEL.md` v1.4. |
| **Consulta** | Necesidad o demanda concreta y temporal expresada por un Contacto (qué busca, con qué condiciones), con o sin un Lead asociado. |
| **Conversación** | Hilo de comunicación con un Contacto a través de un canal determinado (WhatsApp, llamada, email, reunión, nota interna). |
| **Mensaje** | Cada comunicación puntual dentro de una Conversación; inmutable una vez creado, especialmente si proviene de una importación histórica. |
| **Oferta** | Cómo se comercializa una Propiedad en un momento determinado — operación (venta/alquiler), precio, condiciones — distinta e independiente de la identidad física del inmueble. Una misma Propiedad puede tener más de una Oferta vigente a la vez (por ejemplo, venta y alquiler simultáneos). |

---

*Fin del documento 00_PROJECT_VISION.md — pendiente de revisión y aprobación antes de avanzar a la documentación de arquitectura técnica.*
