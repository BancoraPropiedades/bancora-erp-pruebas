# 00.6 · Filosofía de Datos

| | |
|---|---|
| **Documento** | 00_6_DATA_PHILOSOPHY.md |
| **Tipo** | Constitución de datos del sistema (no técnico) |
| **Estado** | Borrador para revisión |
| **Producto** | ERP/CRM Inmobiliario — Bancora Propiedades |
| **Depende de** | `00_PROJECT_VISION.md`, `00_5_PRODUCT_PHILOSOPHY.md` |
| **Audiencia** | Equipo de producto, arquitectura, desarrollo y negocio |

> Este documento no define tecnologías, motores de base de datos, tablas ni modelos. Define **las reglas que todo dato del sistema debe cumplir durante toda su vida útil**, sin importar cómo se implemente técnicamente. Cualquier diseño de base de datos, API o lógica de negocio posterior debe poder justificarse contra estas reglas. Si un diseño futuro entra en conflicto con un principio de este documento, el principio no se ignora: se discute y, si corresponde, se actualiza este documento primero.

---

## 1. Principios generales de modelado de datos

1. **Los datos existen para reflejar la realidad del negocio**, no la conveniencia de una pantalla o de un módulo particular. Si un dato no representa algo real de la operación inmobiliaria, no pertenece al sistema.
2. **Cada dato tiene una única fuente de verdad.** Ningún dato se duplica "por comodidad" en distintos lugares del sistema; se referencia desde donde se necesita.
3. **El modelo refleja relaciones reales del negocio**, no estructuras aisladas por módulo. Una propiedad tiene un propietario, un contrato vincula partes concretas, una liquidación depende de cobranzas reales — estas relaciones son parte del significado del dato, no un detalle accesorio.
4. **Explicitud por sobre implicitud.** Los estados, las relaciones y las reglas de negocio deben quedar representados de forma clara y consultable, nunca inferidos por convención, por el nombre de un campo o por la memoria de quien diseñó el sistema.
5. **Todo dato debe ser explicable.** En cualquier momento debe poder rastrearse su origen, quién lo generó y cuándo.
6. **El modelo anticipa preguntas de negocio futuras** (auditoría, reportes, automatización) sin sacrificar claridad en el presente. No se optimiza para la pantalla de hoy a costa de imposibilitar la pregunta de mañana.
7. **El modelo de datos es un activo de la empresa**, no un detalle de implementación. Debe poder sobrevivir a cambios de tecnología, de proveedor o de interfaz sin perder su significado ni su historia.
8. **Simplicidad deliberada.** Se modela lo que el negocio necesita representar, ni más (complejidad especulativa) ni menos (atajos que luego generan ambigüedad).

---

## 2. Filosofía de identidad de entidades

1. **Toda entidad relevante del negocio tiene una identidad única, estable y permanente** durante toda su vida útil, independientemente de cómo cambien sus atributos con el tiempo.
2. **La identidad nunca se reutiliza ni se reasigna.** Una identidad que alguna vez representó a una entidad específica no vuelve a usarse para representar a otra distinta, incluso si la original fue eliminada lógicamente.
3. **La identidad no depende de atributos mutables.** El nombre, el email, la dirección o el estado comercial de una entidad pueden cambiar; su identidad, no. Los atributos describen a la entidad — no la constituyen.
4. **Dos registros que representan la misma realidad deben resolverse a una única identidad.** La coexistencia de dos identidades distintas para la misma persona o la misma propiedad es un defecto de integridad, no una situación normal a tolerar (ver sección 20).
5. **La identidad de una entidad es anterior e independiente de los roles que cumple en el negocio.** Una persona es, primero, una identidad única; luego, esa identidad puede cumplir uno o varios roles a lo largo del tiempo (ver sección 3).

---

## 3. Reglas para Contactos

1. **Toda persona física o jurídica que se relaciona con la inmobiliaria es, en su esencia, un Contacto único** — propietario, inquilino, cliente/prospecto, garante o cualquier otro rol es una condición que ese contacto tiene, no una categoría de identidad separada.
2. **Los roles son simultáneos y acumulables, no exclusivos.** Un mismo Contacto puede ser propietario de una propiedad y, al mismo tiempo o en otro momento, inquilino de otra, cliente interesado en una tercera, o garante de un tercero. El sistema debe reconocer siempre que se trata de la misma persona.
3. **Antes de crear un Contacto nuevo, se prioriza identificar si ya existe.** La creación de un contacto nuevo es la última alternativa, no la primera, para evitar identidades duplicadas de la misma persona.
4. **Un Contacto conserva su historial completo de roles y relaciones con la inmobiliaria**, incluso cuando en el presente no tiene ningún rol activo (por ejemplo, un inquilino cuyo contrato ya finalizó sigue siendo el mismo Contacto, con su historia intacta).
5. **Un Contacto puede representar tanto a una persona física como a una persona jurídica (empresa).** Esa naturaleza es un atributo del contacto, no un tipo de entidad distinto a nivel de identidad.
6. **Los datos de contacto (teléfono, email, dirección) pertenecen al Contacto, no a cada rol que cumple.** Si una misma persona es propietaria e inquilina a la vez, sus datos de contacto son los mismos datos, consultados desde cualquiera de sus roles.

---

## 4. Reglas para Propiedades

1. **Una Propiedad tiene identidad propia y permanente**, independiente de su estado comercial en un momento dado (disponible, reservada, alquilada, vendida).
2. **El estado comercial es información temporal.** El historial completo de cambios de estado de una propiedad se conserva; un cambio de estado no borra el estado anterior, lo sucede.
3. **Una Propiedad conserva relación con todos los propietarios que tuvo a lo largo del tiempo**, no solo con el actual — la propiedad "recuerda" su historia de titularidad.
4. **Una Propiedad conserva relación con todo su historial operativo** (contratos, alquileres, visitas, liquidaciones asociadas), incluso después de ser vendida o de dejar de estar en cartera activa.
5. **Una Propiedad nunca se elimina si tiene historial operativo asociado** (ver sección 12 — Soft Delete). Deja de estar activa, pero no deja de existir en el sistema.
6. **Los atributos físicos de una Propiedad pueden evolucionar** (ampliaciones, correcciones de carga, remodelaciones), pero ese cambio debe quedar registrado como una evolución sobre la historia de la propiedad, no como una sobreescritura silenciosa que borra lo anterior sin dejar rastro.

---

## 5. Reglas para Contratos

1. **Un Contrato es el documento formal que origina una relación jurídica y comercial** (venta o locación) sobre una Propiedad, entre partes identificadas. Su contenido no se modifica retroactivamente sin dejar constancia explícita del cambio.
2. **Un Contrato conserva de forma permanente el vínculo con las partes intervinientes** tal como eran al momento de su firma, incluso si esas entidades cambian sus propios datos después.
3. **Toda modificación posterior a la firma** (renovación, cambio de condiciones, rescisión) se registra como un evento nuevo sobre el contrato, nunca como una edición silenciosa de sus condiciones originales.
4. **El estado de un Contrato es una consecuencia calculable de su historia y sus fechas** (vigente, por vencer, finalizado, rescindido), no un valor librado exclusivamente a carga manual sin sustento verificable.
5. **Un Contrato firmado nunca se elimina.** Su ciclo de vida se cierra (finalización o rescisión), pero su existencia y su contenido histórico permanecen accesibles de forma indefinida.

---

## 6. Reglas para Alquileres

1. **Un Alquiler es la operación activa derivada de un Contrato de locación** y hereda de él su vínculo con propiedad, propietario e inquilino — no se administra como una entidad desconectada del contrato que le dio origen.
2. **Las condiciones económicas de un Alquiler pueden variar en el tiempo** (por indexación, renegociación) y cada variación queda registrada como parte de su historia, no como un valor único que se sobrescribe.
3. **El estado de cumplimiento de un Alquiler se deriva de sus cobranzas reales**, no se declara de forma independiente a ellas — "al día" o "atrasado" son consecuencias de los pagos efectivamente registrados.
4. **La finalización de un Alquiler no borra su historia.** El alquiler pasa a estado histórico, pero permanece consultable con el mismo nivel de detalle que tenía cuando estaba activo.

---

## 7. Reglas para Liquidaciones

1. **Una Liquidación es un cálculo formal y cerrado de rendición de cuentas** a un propietario para un período determinado. Una vez emitida o confirmada, su contenido numérico no se edita: se corrige mediante un nuevo movimiento o una liquidación complementaria, nunca reescribiendo la original.
2. **Toda Liquidación debe poder reconstruirse en su totalidad** a partir de los datos que le dieron origen (cobranzas del período, comisión aplicada, gastos descontados). Nunca existe como una cifra aislada sin respaldo trazable.
3. **El período cubierto por una Liquidación no se solapa de forma ambigua** con otra liquidación ya emitida para el mismo propietario y la misma propiedad, salvo que se trate explícitamente de una corrección declarada como tal.
4. **Una Liquidación conserva de forma permanente los parámetros con los que fue calculada** (porcentaje de comisión vigente al momento, gastos aplicados), incluso si esos parámetros cambian después en la configuración general del sistema (ver sección 16).

---

## 8. Reglas para Finanzas

1. **Todo movimiento financiero registrado no se destruye.** Se corrige mediante contra-movimientos o ajustes explícitos, nunca por edición o borrado directo del movimiento original.
2. **Todo monto se registra siempre junto con su moneda.** No existe un valor numérico financiero sin unidad monetaria explícita.
3. **Ninguna operación financiera queda completa sin fecha, origen y responsable identificados.**
4. **Los totales y saldos que se muestran al usuario son siempre el resultado de calcular sobre movimientos reales registrados**, nunca un valor guardado de forma independiente que pueda desincronizarse de su origen.
5. **La información financiera exige el mayor nivel de integridad y trazabilidad de todo el sistema**, sin excepciones ni atajos, sin importar la urgencia operativa del momento.

---

## 9. Reglas para Documentos

1. **Un Documento es cualquier instrumento formal** (contrato firmado, boleto, recibo, comprobante) asociado a una o más entidades del negocio. Su función es dar respaldo y evidencia a la información operativa — no reemplazarla. **Un mensaje de una Conversación no es un Documento** (ver sección 21) — un Documento es un instrumento formal, un Mensaje es una comunicación puntual; no se fuerza el concepto de Documento sobre historial de comunicaciones.
2. **Todo Documento debe quedar asociado explícitamente** a la entidad o entidades de negocio a las que corresponde (una propiedad, un contrato, un contacto). No existen documentos huérfanos o cargados de forma genérica sin contexto.
3. **Un Documento, una vez cargado, no se sobrescribe.** Una versión nueva se agrega como tal, conservando el acceso a las versiones anteriores (ver sección 11 — Versionado).
4. **Los metadatos de un Documento** (quién lo subió, cuándo, a qué corresponde, qué tipo de documento es) son tan obligatorios como el contenido mismo.

---

## 10. Reglas para Archivos

1. **Distinción de fondo entre Archivo y Documento**: un Archivo es el contenido almacenado en sí (el binario: PDF, imagen, planilla); un Documento es el registro de negocio que le da sentido, contexto y relación con el resto del sistema. Todo Archivo pertenece a un Documento — no existen archivos sueltos sin contexto de negocio.
2. **Un Archivo, una vez almacenado, es de solo lectura respecto de su contenido original.** Una corrección implica un archivo nuevo, nunca la modificación del contenido ya almacenado.
3. **Todo Archivo debe conservar integridad verificable**: debe poder confirmarse que su contenido no fue alterado desde que se cargó al sistema.
4. **El ciclo de vida de un Archivo está sujeto a las mismas reglas de auditoría** que cualquier otro dato del sistema (creación, acceso, eventual eliminación).

---

## 11. Versionado de información

1. **Toda información que pueda cambiar con el tiempo y cuyo valor anterior tenga valor de negocio, legal o de auditoría, se versiona en lugar de sobrescribirse silenciosamente.**
2. **Versionar no es duplicar sin criterio.** Significa conservar el valor anterior de forma accesible, junto con cuándo cambió y, cuando corresponda, por qué.
3. **La versión vigente de un dato debe ser siempre clara y accesible sin ambigüedad**, incluso cuando existen versiones anteriores conservadas junto a ella.
4. **El versionado aplica de forma especialmente estricta a**: condiciones contractuales, montos de alquiler y sus actualizaciones, comisiones aplicadas en liquidaciones, y documentos.

---

## 12. Soft Delete vs eliminación definitiva

1. **La eliminación por defecto en todo el sistema es lógica (soft delete).** Un registro "eliminado" se marca como inactivo pero permanece en el sistema, recuperable y consultable para fines de historial y auditoría.
2. **La eliminación definitiva es la excepción, no la regla.** Solo se contempla ante un requisito legal explícito (por ejemplo, un derecho de supresión de datos personales) o ante datos genuinamente erróneos que nunca debieron existir (una carga duplicada por error) — nunca sobre datos operativos reales.
3. **Ningún registro con historial operativo asociado** (movimientos financieros, contratos, documentos) puede eliminarse de forma definitiva mientras ese historial exista.
4. **Un registro eliminado lógicamente deja de aparecer en la operación normal del negocio**, pero permanece disponible para auditoría, reportes históricos y trazabilidad.

---

## 13. Auditoría obligatoria

1. **Toda creación, modificación o eliminación de un dato relevante del negocio queda registrada**: qué cambió, cuál era el valor anterior, quién lo hizo y cuándo.
2. **La auditoría no es una funcionalidad opcional de algunos módulos.** Es una propiedad transversal de todo el sistema, sin excepción de módulo o de tipo de dato.
3. **Ningún dato financiero, contractual o de identidad puede modificarse sin dejar rastro de auditoría**, sin importar el rol de quien lo modifique — un administrador no está exento de este principio.
4. **El registro de auditoría es en sí mismo inmutable.** Ningún usuario del sistema, sin importar su rol, puede editarlo ni eliminarlo.

---

## 14. Trazabilidad completa

1. **Todo dato debe poder responder, en cualquier momento**: de dónde vino, quién lo generó o lo cargó, y qué otros datos dependen de él o lo originaron.
2. **Toda operación de negocio compuesta debe poder trazarse hasta los datos atómicos que la componen** — por ejemplo, una liquidación debe poder desglosarse hasta las cobranzas puntuales que la conforman.
3. **La trazabilidad debe ser comprensible para una persona del negocio**, no solo reconstruible técnicamente — el objetivo es poder explicar o justificar un número ante un propietario, un cliente o una autoridad sin ambigüedad.
4. **Ninguna funcionalidad puede diseñarse de forma que rompa la cadena de trazabilidad** entre un resultado visible y los datos que lo originaron.

---

## 15. Datos históricos inmutables

1. **Un período, contrato, liquidación o ejercicio considerado cerrado no se modifica** — se lee tal como ocurrió.
2. **Un dato histórico puede complementarse con correcciones o ajustes posteriores**, pero el registro original permanece intacto y visible junto a esas correcciones, nunca reemplazado por ellas.
3. **Lo histórico existe para poder reconstruir con certeza qué se sabía y qué se decidió en un momento del pasado**, incluso si el conocimiento actual es distinto.
4. **La inmutabilidad histórica prevalece sobre la conveniencia de simplificar reportes o vistas actuales.** No se "limpia" el pasado para que el presente se vea más prolijo.

---

## 16. Reglas para catálogos y parámetros

1. **Todo valor que el negocio use de forma repetida y controlada** (tipos de propiedad, estados, roles, métodos de pago, índices de actualización) se gestiona como un catálogo, no como texto libre repetido en cada carga.
2. **Los catálogos tienen gobierno claro.** Cambian de forma controlada y deliberada, no por edición libre de cualquier usuario en cualquier momento.
3. **Un valor de catálogo en uso no se elimina; se desactiva.** Eliminar un valor referenciado por datos existentes invalidaría retroactivamente información histórica real.
4. **Los parámetros generales del sistema son configurables, pero su cambio nunca altera retroactivamente cálculos ya realizados** con el parámetro anterior (coherente con la sección 7 — Liquidaciones).

---

## 17. Reglas para importación y exportación de datos

1. **Toda importación masiva cumple el mismo nivel de validación e integridad que la carga manual.** Las reglas de negocio no se relajan por tratarse de una carga masiva.
2. **Toda importación queda registrada como un evento auditable**: origen, momento, cantidad de registros afectados y responsable.
3. **La importación previene la duplicación de entidades** (en especial Contactos y Propiedades), aplicando el mismo criterio de identidad que rige la carga manual (secciones 2 y 3).
4. **Toda exportación de datos, en especial la que incluye información personal o financiera, es una acción consciente, identificable y auditable**, nunca una operación silenciosa o anónima.
5. **El sistema debe poder exportar la información de una entidad de forma completa y coherente en cualquier momento** — el negocio no debe quedar "atrapado" por el sistema que administra sus propios datos.

---

## 18. Preparación para automatizaciones e IA

1. **Los datos se registran siempre con significado explícito**, no solo como valores sueltos, de forma que puedan ser interpretados correctamente por procesos automáticos o asistentes inteligentes futuros sin ambigüedad.
2. **La trazabilidad y la auditoría (secciones 13 y 14) son, en sí mismas, el requisito de datos más importante para cualquier automatización futura.** Nada puede automatizarse ni asistirse con confianza sobre datos sin origen claro.
3. **Ninguna automatización o proceso asistido por IA puede alterar datos históricos inmutables** (sección 15) ni saltarse las reglas de auditoría.
4. **Los datos generados o sugeridos por una automatización o por IA deben poder distinguirse siempre** de los datos ingresados o confirmados por una persona.
5. **La calidad y consistencia de los datos** (sin duplicación, con identidad clara, con catálogos gobernados) es una precondición para cualquier automatización futura, no algo que se resuelve después "cuando haga falta".
6. **Mecanismo de proveniencia por campo lógico.** Cuando el negocio lo requiera (por ejemplo, en una Consulta comercial derivada de una conversación importada — `01_5_DOMAIN_MODEL.md` v1.4), la proveniencia del dato se registra **a nivel de cada campo lógico, no como un estado único de todo el registro** — un mismo registro puede tener campos confirmados por una persona y campos todavía sugeridos por una automatización al mismo tiempo. Los estados de proveniencia reconocidos son: dato **confirmado por una persona**, dato **importado** tal cual desde una fuente externa, dato **extraído** por una automatización a partir de una fuente identificable (por ejemplo, el texto de un mensaje), dato **inferido** por una automatización sin una fuente textual explícita que lo respalde directamente, y dato **pendiente** de definir. Un dato con proveniencia distinta de "confirmado por una persona" nunca se presenta ni se trata, en ningún lugar del sistema, como equivalente a uno confirmado (punto 4). Este mecanismo se aplica donde exista una necesidad de negocio concreta y confirmada — no se generaliza de antemano a todos los campos de todas las entidades del sistema sin esa necesidad (sección 1, punto 8 — simplicidad deliberada).

---

## 19. Integridad referencial como principio del sistema

1. **Ninguna entidad puede hacer referencia a otra que no exista o que no sea del tipo esperado.** Las relaciones entre entidades del negocio deben ser siempre válidas y verificables.
2. **Una entidad con relaciones activas dependientes no puede eliminarse ni invalidarse** de una forma que rompa esas relaciones (por ejemplo, una propiedad con contratos vigentes).
3. **Cuando una entidad debe dejar de estar activa pero tiene relaciones históricas, la integridad se preserva mediante desactivación** (soft delete), nunca mediante una eliminación que deje relaciones huérfanas.
4. **La integridad referencial se considera violada tanto si una relación apunta a algo que no existe, como si el sistema permite un estado de negocio imposible** — por ejemplo, un contrato de alquiler sin inquilino, o una liquidación sin propietario.

---

## 20. Reglas para evitar duplicación de información

1. **Todo dato tiene una única fuente de verdad en el sistema.** Ningún otro lugar del sistema "copia" ese dato de forma independiente — lo referencia desde su origen.
2. **Antes de crear una nueva entidad, especialmente un Contacto o una Propiedad, el proceso de negocio prioriza la búsqueda y reutilización de una entidad existente** por sobre la creación de una nueva.
3. **La duplicación de identidad** (la misma persona o la misma propiedad representada por dos registros distintos) **se considera un defecto grave de integridad del sistema**, no un detalle menor de carga de datos.
4. **La información derivada o calculada** (totales, estados, saldos) **nunca se almacena como si fuera un dato primario independiente** cuando puede obtenerse de forma confiable a partir de los datos que la originan — evitando que ambas versiones puedan desincronizarse y contradecirse entre sí.

---

## 21. Reglas para Conversaciones y Mensajes

> Incorporado en la revisión que agrega el módulo de CRM (`00_PROJECT_VISION.md` v1.3, `01_5_DOMAIN_MODEL.md` v1.4). Sección agregada al final del documento, sin renumerar las anteriores, para no alterar ninguna referencia cruzada ya existente hacia estas secciones desde otros documentos.

1. **Una Conversación agrupa los Mensajes** intercambiados con un Contacto a través de un canal determinado (WhatsApp, llamada, email, reunión, nota interna, u otro que se incorpore en el futuro sin necesidad de rediseñar este principio).
2. **Un Mensaje, una vez creado, es inmutable.** No se edita ni se elimina — ni siquiera uno que resulte irrelevante o esté asociado incorrectamente. Si se detecta un error de asociación, se corrige la asociación o se dejan notas al respecto; el contenido original del Mensaje permanece intacto.
3. **Un Mensaje importado desde una fuente histórica (por ejemplo, un export de WhatsApp) es evidencia histórica, no un dato operativo definitivo.** Su sola existencia no genera automáticamente ninguna otra entidad de negocio (una Consulta, un Lead) — esa transformación requiere un paso explícito y trazable, con la proveniencia correspondiente (sección 18, punto 6) cuando intervenga una automatización.
4. **Toda importación histórica de comunicaciones debe conservar y exponer su procedencia y sus límites**: de qué fuente proviene, qué rango temporal cubre y qué no cubre. El sistema nunca debe presentar una importación parcial como si fuera "el historial completo" de la relación con un Contacto — coherente con el principio de explicitud sobre implicitud (sección 1, punto 4).
5. **El contenido de una Conversación es información personal y, en muchos casos, sensible.** Recibe como mínimo el mismo nivel de protección de acceso que la información financiera (`01_SYSTEM_ARCHITECTURE.md` §15.4), y su acceso de lectura debe poder auditarse cuando el negocio lo requiera — una capacidad distinta de la auditoría de creación/modificación ya definida en la sección 13, que registra cambios, no lecturas.
6. **No toda comunicación con un Contacto necesita convertirse en una entidad de negocio estructurada.** Una Conversación puede existir simplemente como historial, sin que eso obligue a generar una Consulta o un Lead a partir de ella.

---

*Fin del documento 00_6_DATA_PHILOSOPHY.md — pendiente de revisión y aprobación. Este documento rige, junto con `00_PROJECT_VISION.md` y `00_5_PRODUCT_PHILOSOPHY.md`, como base obligatoria antes de avanzar a cualquier diseño de modelo de datos, base de datos o arquitectura técnica.*
