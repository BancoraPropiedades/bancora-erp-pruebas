# 00.5 · Filosofía del Producto

| | |
|---|---|
| **Documento** | 00_5_PRODUCT_PHILOSOPHY.md |
| **Tipo** | Visión de diseño y experiencia de usuario (no técnico) |
| **Estado** | Borrador para revisión |
| **Producto** | ERP/CRM Inmobiliario — Bancora Propiedades |
| **Depende de** | `00_PROJECT_VISION.md` |
| **Audiencia** | Equipo de producto, diseño, arquitectura y desarrollo |

> Este documento no describe tecnologías, arquitectura ni código. Define **cómo debe pensarse y sentirse el producto** en cada decisión de diseño que se tome de acá en adelante. Toda especificación de UI, todo componente y todo flujo que se diseñe después debe poder justificarse contra este documento. Si una decisión de diseño no encaja con estos principios, el principio no se ignora: se discute y, si corresponde, se actualiza este documento primero.

---

## 1. Filosofía general del producto

Este sistema no es un panel de administración genérico al que se le puso el logo de Bancora Propiedades. Es una **herramienta de trabajo con identidad propia**, construida para que el equipo la use varias horas por día, todos los días, y quiera seguir usándola.

Tres ideas gobiernan todo lo demás:

1. **La información es la protagonista.** El sistema existe para que las personas vean, entiendan y actúen sobre datos reales (propiedades, contratos, cobros, clientes) con la menor fricción posible. El cromo visual, la navegación y los componentes están al servicio de esa información — nunca al revés.
2. **Un producto, no un conjunto de pantallas CRUD.** Cada módulo se diseña como parte de un mismo producto coherente, con las mismas reglas de interacción, el mismo lenguaje visual y la misma lógica de navegación. Nada se diseña "aislado".
3. **Carácter propio, calidad de referencia.** El nivel de cuidado de la experiencia debe ser comparable al de productos como Linear, Notion, Attio o Raycast — velocidad, precisión, buen gusto tipográfico, motion con propósito — pero la identidad visual y de voz es **propia de Bancora Propiedades**, no una copia de ninguno de ellos. Se toman prestados los *valores* de esos productos (rapidez, foco, respeto por el usuario), nunca su piel visual.

El sistema se evalúa, en cualquier etapa, con una pregunta simple: **¿esto ayuda a alguien del equipo a resolver su trabajo más rápido y con más confianza que antes?** Si la respuesta no es clara, la funcionalidad o el diseño no está terminado.

---

## 2. Principios de UX

1. **Jerarquía antes que decoración.** Lo más importante en cada pantalla debe ser lo más fácil de ver, sin necesidad de leer todo para encontrarlo.
2. **Feedback inmediato.** Toda acción del usuario (guardar, eliminar, cambiar un estado) debe confirmarse de forma visible e instantánea. Nunca dejar al usuario preguntándose si algo pasó.
3. **Estado siempre visible.** En cualquier pantalla, el usuario debe poder responder sin esfuerzo: ¿dónde estoy?, ¿qué estoy viendo?, ¿qué puedo hacer acá?
4. **Predictibilidad entre módulos.** Si una persona aprendió a crear un cliente, debe poder anticipar cómo se crea un propietario o un contrato sin volver a aprender nada.
5. **Menor carga cognitiva posible.** No se le pide al usuario que recuerde información que el sistema ya tiene, ni que repita un dato que ya cargó en otro lugar.
6. **Diseño para el uso frecuente, no para el caso excepcional.** Las tareas que se hacen todos los días deben ser las más simples; los casos raros pueden requerir más pasos.
7. **Errores tratados con respeto.** Los mensajes de error explican qué pasó y cómo resolverlo, nunca culpan al usuario ni muestran errores técnicos crudos.
8. **Confirmar solo lo que es realmente riesgoso.** Pedir confirmación únicamente ante acciones destructivas o irreversibles (eliminar, rescindir). Todo lo demás debe poder hacerse y deshacerse sin fricción.

---

## 3. Principios de UI

1. **La tipografía es la primera herramienta de jerarquía.** Antes de recurrir a color, tamaño de caja o iconografía para diferenciar importancia, se usa peso y escala tipográfica.
2. **Espacio con propósito, no espacio decorativo.** El espaciado se usa para agrupar lo relacionado y separar lo distinto — no para "que se vea más premium".
3. **Separadores livianos por sobre cajas pesadas.** Se prefieren líneas finas y cambios sutiles de fondo para delimitar contenido antes que recuadros con sombra y borde grueso en cada elemento. Las sombras se reservan para lo que realmente está elevado por encima del contenido (menús, modales, superposiciones).
4. **Paleta acotada y con significado.** Cada color tiene un rol semántico definido (éxito, alerta, información, estado neutro) y se reutiliza siempre con el mismo significado. No se introducen colores nuevos por preferencia estética puntual.
5. **Iconografía consistente.** Un único estilo de ícono (mismo grosor de trazo, misma lógica geométrica) en todo el sistema. Un ícono siempre representa el mismo concepto en cualquier lugar donde aparezca.
6. **Motion con propósito, nunca decorativo.** Las transiciones existen para comunicar relación de causa-efecto (esto se abrió desde acá, esto reemplazó a aquello) o para dar sensación de fluidez, nunca para "llamar la atención" porque sí.
7. **Cada pantalla se diseña, ninguna se genera.** No se aceptan estructuras por defecto de "listado + formulario genérico" sin pensar la jerarquía específica de esa información.

---

## 4. Cómo debe sentirse el sistema al utilizarlo

El sistema debe sentirse como un **instrumento de precisión**, no como una oficina de trámites digital.

- **Rápido**: las pantallas responden de inmediato; nada obliga a esperar para poder seguir trabajando.
- **Silencioso**: no compite por atención con animaciones innecesarias, notificaciones ruidosas ni "gamificación". La herramienta se nota por lo bien que funciona, no por lo mucho que se hace notar.
- **Preciso**: los números financieros (cobranzas, liquidaciones, comisiones) se muestran con exactitud y claridad absoluta — este es el terreno donde la confianza del usuario en el sistema se gana o se pierde.
- **Con carácter propio**: tipografía cuidada, un acento editorial reconocible, un tono visual cálido y profesional que se identifica con Bancora Propiedades y no con "un SaaS más".
- **Cómodo de usar todo el día**: nada de fatiga visual, nada de saturación de información; el sistema se puede tener abierto una jornada completa sin cansar.

Si en algún momento el sistema se siente "genérico", "lento" o "ruidoso", algo se apartó de esta filosofía y debe corregirse antes de sumar funcionalidad nueva.

---

## 5. Principios de navegación

1. **Navegación por objetos de negocio, no por menús profundos.** El usuario piensa en "un cliente", "una propiedad", "un contrato" — la navegación debe organizarse alrededor de esas entidades, no de una jerarquía de menús y submenús artificial.
2. **Un punto de acceso persistente y liviano.** Debe existir una vía de navegación siempre disponible, que no le robe espacio de trabajo a la información cuando no se está usando activamente.
3. **La búsqueda y la navegación son el mismo gesto.** Encontrar algo y llegar a algo deben ser la misma acción (ver sección 11 — Command Palette), no dos sistemas separados.
4. **Contexto siempre explícito.** El usuario debe poder ver en todo momento en qué módulo está y, si corresponde, sobre qué registro específico está trabajando (equivalente funcional a una miga de pan).
5. **Volver nunca pierde contexto.** Si el usuario entra al detalle de un registro desde una lista filtrada, volver debe devolverlo a esa misma lista, con esos mismos filtros — no a un estado por defecto.
6. **Profundidad limitada.** Ninguna tarea habitual debería requerir más de dos o tres niveles de navegación para completarse.

---

## 6. Principios de productividad

1. **Todo lo frecuente debe poder hacerse desde el teclado.** Atajos de teclado para las acciones más comunes (crear, buscar, guardar, navegar) son parte central de la experiencia, no un extra.
2. **Valores por defecto inteligentes.** El sistema propone la fecha de hoy, el usuario actual como responsable, la moneda habitual, etc., en lugar de dejar todo en blanco.
3. **No repetir lo que el sistema ya sabe.** Si un dato existe en otra entidad relacionada (por ejemplo, los datos de un propietario al crear un contrato sobre su propiedad), se reutiliza, no se vuelve a tipear.
4. **Acciones en lote donde el trabajo real lo pide.** Cuando una tarea implica repetir la misma acción sobre varios registros (por ejemplo, marcar varias notificaciones como leídas), debe poder hacerse de una sola vez.
5. **"Guardar y continuar" como patrón habitual.** Los formularios de alta frecuente deben permitir crear un registro y quedar listos para crear el siguiente sin pasos adicionales, cuando el flujo de trabajo lo justifica (por ejemplo, cargar varias cobranzas seguidas).
6. **El sistema se adapta al ritmo del trabajo real de la inmobiliaria** (visitas, cobros de fin de mes, vencimientos), no al revés.

---

## 7. Cómo reducir la cantidad de clics

1. **Editar en contexto siempre que sea posible.** Cambiar el estado de un cliente o marcar un pago como recibido no debería requerir salir de la lista donde se lo está viendo.
2. **Creación rápida desde cualquier lugar.** Debe ser posible iniciar la creación de un registro habitual (cliente, evento de agenda, cobranza) sin tener que navegar primero al módulo correspondiente.
3. **Acciones contextuales visibles donde se necesitan**, no escondidas detrás de menús adicionales cuando se trata de la acción más probable sobre ese registro.
4. **Formularios cortos por defecto, con detalle opcional.** Se pide primero lo imprescindible; los campos secundarios quedan disponibles pero no obligan a completarse para avanzar.
5. **Nunca un asistente de varios pasos para una tarea simple.** Los flujos tipo *wizard* se reservan para procesos genuinamente complejos y multi-etapa (por ejemplo, cerrar una liquidación), no para altas simples.
6. **Confirmaciones dobles solo cuando hay riesgo real** (ver sección 2.8) — cada clic de confirmación innecesario es fricción que el usuario paga todos los días.

---

## 8. Cómo mostrar información compleja sin saturar al usuario

1. **Resumen antes que detalle.** Toda pantalla con muchos datos comienza con una síntesis (métricas clave, estado general) antes de exponer el detalle completo.
2. **Revelación progresiva.** La información secundaria se mantiene disponible pero oculta hasta que el usuario la pide (expandir una fila, abrir un panel de detalle), en lugar de mostrar todo de entrada.
3. **Agrupar por relevancia para la tarea, no por existencia del dato.** No todo campo que existe en el modelo de datos merece estar visible en la pantalla principal; se muestra lo que la tarea actual necesita.
4. **Densidad configurable en listados extensos.** El usuario debe poder elegir ver más información compacta o menos información más espaciada, según la tarea.
5. **Un dato, una forma de mostrarlo.** Los montos, fechas y estados se presentan siempre con el mismo formato y ubicación relativa en todo el sistema, para que reconocerlos no requiera esfuerzo de lectura.
6. **Nunca más de lo que cabe en una mirada.** Si una pantalla obliga a "buscar" la información dentro de sí misma, está sobrecargada y debe reorganizarse.

---

## 9. Uso de paneles laterales, drawers y vistas contextuales

1. **El nivel de superposición depende de la profundidad de la tarea:**
   - **Modal** — para confirmaciones y formularios cortos y autocontenidos (crear/editar un registro simple). Interrumpe intencionalmente el flujo porque la tarea es breve.
   - **Panel lateral / drawer** — para ver o editar el detalle de un registro sin perder de vista el listado o el contexto desde el que se llegó. Es el patrón preferido cuando el usuario probablemente quiera volver rápido a lo que estaba mirando.
   - **Vista de página completa** — reservada para entidades con profundidad real de información y múltiples secciones (una propiedad, un contrato, un cliente con todo su historial). Se navega a ella porque amerita dedicarle la pantalla entera, no porque sea la opción por defecto.
2. **Nunca más de un nivel de superposición a la vez.** No se abre un modal sobre un drawer, ni un drawer sobre otro drawer. Si una tarea necesita eso, la tarea está mal descompuesta y debe rediseñarse.
3. **Todo overlay debe poder cerrarse de forma obvia** (acción explícita, tecla de escape, clic fuera) y nunca debe dejar al usuario sin saber cómo volver.
4. **El contenido detrás de un overlay permanece reconocible** (contexto visualmente presente aunque atenuado), para que el usuario no pierda la sensación de dónde está.

---

## 10. Filosofía Mobile First y Responsive

1. **El celular no es una versión recortada del sistema — es un contexto de uso legítimo y frecuente**, especialmente para el equipo comercial en el campo (visitas, carga de datos en el momento, agenda).
2. **La información prioritaria se identifica primero, no se descubre por descarte.** En una pantalla angosta, lo primero que se ve debe ser lo más importante para esa tarea, no lo primero que "entraba" en el layout de escritorio achicado.
3. **Controles con área táctil suficiente.** Ningún elemento interactivo depende de precisión de mouse para poder usarse cómodo con el dedo.
4. **Las tablas no se reducen: se transforman.** En pantallas angostas, un listado denso se reorganiza en tarjetas o filas simplificadas con la información esencial, no en una tabla horizontal con scroll forzado como única alternativa.
5. **Los formularios extensos se dividen quirúrgicamente en mobile**, solo cuando el largo de una sola pantalla afecta la usabilidad — nunca como regla general si el formulario ya es breve.
6. **Toda funcionalidad core debe estar disponible en mobile.** No existen funciones "solo de escritorio" para las tareas centrales del negocio; como mucho, cambia la forma de presentarlas.
7. **El diseño se piensa desde el caso más restringido hacia el más amplio**, no al revés — así se garantiza que nada esencial dependa de espacio de pantalla abundante.

---

## 11. Uso de Command Palette (Ctrl+K)

1. **Es el centro de gravedad del sistema, no un buscador secundario.** Debe percibirse como la forma más rápida de hacer cualquier cosa, no como una alternativa a la navegación normal.
2. **Busca y ejecuta, no solo busca.** Además de encontrar un registro (un cliente, una propiedad, un contrato), permite ejecutar acciones directamente (crear un registro, cambiar de módulo, cambiar de tema) sin salir de ese mismo cuadro.
3. **Accesible desde cualquier pantalla, sin excepción**, con el mismo atajo de teclado en todo el sistema.
4. **Resultados agrupados y priorizados por relevancia**, mostrando primero lo más probable de ser lo que el usuario busca (coincidencia exacta, uso reciente, tipo de entidad más consultado), no un listado plano sin criterio.
5. **Respuesta instantánea.** No debe sentirse como "abrir una pantalla de búsqueda"; debe sentirse como una extensión inmediata de escribir lo que se piensa.
6. **Totalmente navegable por teclado**, de principio a fin, sin necesidad de tocar el mouse.
7. **Es una superficie que crece con el producto.** A medida que se agregan módulos, el mismo mecanismo debe poder incorporar nuevas entidades y comandos sin rediseñarse.

---

## 12. Diseño basado en tareas y no en pantallas

1. **La unidad de diseño es la tarea del usuario, no la tabla de una entidad.** No se diseña "la pantalla de Cobranzas"; se diseña "cómo un administrativo registra que un inquilino pagó el alquiler de este mes", que puede involucrar una tabla, pero no se limita a ella.
2. **Se parte siempre de una pregunta concreta:** ¿qué necesita lograr esta persona en este momento? — y se diseña la solución más directa a esa pregunta.
3. **Los flujos de trabajo reales cruzan entidades**, y el diseño debe acompañar eso (por ejemplo, liquidar a un propietario involucra sus propiedades, los contratos activos y las cobranzas del período — el flujo debe sentirse como una sola tarea, no como saltar entre tres módulos desconectados).
4. **Cada módulo existe porque resuelve una responsabilidad real del negocio** (definida en la visión funcional), no porque "toda entidad necesita su pantalla de administración".
5. **El punto de partida del diseño es siempre un caso de uso real del equipo de Bancora Propiedades**, no una estructura de datos abstracta.

---

## 13. Sistema de notificaciones y alertas

1. **Jerarquía de urgencia explícita:**
   - **Informativo** — confirma que algo pasó (se guardó, se envió). No requiere acción.
   - **Atención** — algo requiere seguimiento en un plazo razonable (un contrato por vencer, un cliente sin contacto reciente).
   - **Crítico** — algo requiere acción pronta (un pago vencido hace tiempo, un error que bloquea una operación).
2. **No interrumpir el flujo salvo que sea genuinamente crítico.** La mayoría de las notificaciones se comunican sin sacar al usuario de lo que está haciendo.
3. **Confirmaciones efímeras para acciones puntuales** (se guardó, se eliminó), que aparecen y desaparecen solas sin exigir interacción.
4. **Centro de notificaciones persistente** para todo lo que amerita revisión posterior y no debe perderse aunque el usuario no lo haya visto en el momento.
5. **Alertas proactivas del propio sistema**, no solo reactivas a acciones del usuario: vencimientos próximos, pagos atrasados, contratos por renovar deben poder notificarse sin que nadie las tenga que ir a buscar.
6. **Evitar fatiga de notificación.** Se agrupan eventos similares en lugar de repetir avisos individuales; no se notifica lo mismo más de una vez sin necesidad.

---

## 14. Uso consistente de colores, iconografía y tipografía

1. **El color comunica significado, no decora.** Cada color usado para estado (éxito, alerta, información, neutral) tiene un único significado en todo el sistema y se respeta siempre, sin excepciones puntuales.
2. **Paleta acotada, ampliable solo con justificación.** No se agregan colores nuevos porque "quedan bien"; se agregan cuando representan un significado que la paleta actual no cubre.
3. **Una sola familia de iconografía**, coherente en trazo y estilo, usada siempre con el mismo significado por ícono.
4. **La tipografía tiene roles fijos**: una jerarquía para títulos y estructura, una para contenido y datos de trabajo diario, y un acento distintivo reservado para la voz de marca (textos secundarios, momentos editoriales) — cada uno se usa siempre en el mismo tipo de lugar, nunca de forma intercambiable.
5. **Los datos numéricos y financieros se presentan con tratamiento tipográfico consistente** en todo el sistema, para que un monto siempre "se lea" igual de rápido sin importar en qué módulo aparece.
6. **La identidad de marca de Bancora Propiedades es la base de todo el sistema cromático y tipográfico** — no una capa de color aplicada sobre un sistema neutro genérico.

---

## 15. Principios para tablas, formularios y dashboards

### Tablas
- Densidad ajustable según la tarea (revisar rápido vs. leer en detalle).
- Ordenamiento y filtrado siempre accesibles sin salir de la vista.
- Acciones relevantes visibles al interactuar con una fila, sin saturar el estado por defecto.
- Paginación o carga progresiva clara, nunca listas interminables sin control.
- Las columnas muestran lo que la tarea necesita, no todo lo que el registro tiene disponible.
- **Implementación (2026-10-07):** todo listado usa `shared/ui/DataTable` — tarjeta con borde redondeado y sombra suave, encabezado con fondo sutil, celdas con aire, hover por fila, acciones con ícono (`IconButton size="sm"`, `tone="danger"` para lo destructivo) y scroll horizontal por debajo de un ancho mínimo. No se copian estilos de tabla en el CSS de cada módulo.

### Formularios
- Agrupación lógica de campos relacionados, con jerarquía visual clara entre lo obligatorio y lo opcional.
- Validación en el momento, con mensajes claros junto al campo correspondiente — nunca solo al intentar guardar.
- El mínimo de campos obligatorios que garantice un registro útil; todo lo demás es progresivamente opcional.
- Los formularios de edición se sienten iguales a los de creación, con los datos existentes ya presentes.
- **Creación en línea (regla del sistema, 2026-10-07):** ningún formulario obliga a salir de él para crear una entidad relacionada. Todo campo que elige una relación (Contacto, Propiedad, …) es un `shared/ui/ComboboxConAlta`: búsqueda + opción final "+ Crear nuevo …" que abre un diálogo secundario encima del formulario principal (sin perder lo cargado) y, al guardar, cierra el diálogo y deja elegido lo recién creado. Cada entidad expone su selector y su formulario de alta: Contacto (`features/contacto-selector`: `ContactoSelector` + `ContactoForm`, el mismo de su pantalla propia) y Propiedad (`features/propiedad-selector`: `PropiedadSelector` + `PropiedadAltaRapidaForm`, alta rápida con tipo y dirección; el resto se completa en la ficha). Donde una entidad nueva no sirve (p. ej. Cobranza, que necesita un Contrato existente) el selector se usa con `permitirAlta={false}`. La opción de alta solo se muestra si el usuario tiene permiso para crear esa entidad. Excepciones: Usuarios (alta solo por el administrador), Contratos (flujo propio) y valores de catálogo.

### Dashboards
- Responden preguntas de negocio concretas, no son una colección de widgets porque "un dashboard debe tener widgets".
- El orden de lectura es: métricas clave primero, tendencias/gráficos después, detalle tabular al final — de lo más sintetizado a lo más crudo.
- Cada elemento visible debe poder explicarse en una frase de por qué está ahí y para quién.
- Se diseñan pensando en el rol que los usa (un administrador necesita una vista distinta a la de un agente), no como una única pantalla universal.

---

## 16. Accesibilidad

1. **Contraste suficiente en ambos temas** (claro y oscuro), verificado, no asumido.
2. **Navegación completa por teclado** en cualquier flujo del sistema, incluidos formularios, tablas, modales y la Command Palette.
3. **Estados de foco siempre visibles**, para que cualquier persona que navegue sin mouse sepa en todo momento dónde está.
4. **El color nunca es el único portador de significado.** Todo estado comunicado por color se refuerza con texto o ícono (por ejemplo, un estado "atrasado" no depende solo de que la fila sea roja).
5. **Tamaños de texto legibles** en toda la interfaz, sin depender de zoom del navegador para uso normal.
6. **Componentes interactivos compatibles con tecnologías de asistencia**, con roles y etiquetas adecuadas para cada tipo de control.
7. **La accesibilidad no es una capa posterior.** Se considera en el diseño de cada componente desde el principio, no se agrega al final como corrección.

---

## 17. Consistencia visual

1. **Un mismo problema de interfaz se resuelve siempre con el mismo patrón** en todo el sistema. Si ya existe una forma de mostrar un estado, una forma de confirmar una eliminación o una forma de filtrar una lista, esa es la forma — no se inventa una nueva por módulo.
2. **Los tokens de diseño (color, tipografía, espaciado, iconografía, movimiento) son la única fuente de verdad visual.** Ninguna pantalla define su propia excepción de estilo sin que esa excepción se incorpore antes a la base común.
3. **Toda desviación visual debe justificarse por una necesidad funcional real** de esa pantalla en particular, nunca por preferencia estética momentánea de quien la construye.
4. **La consistencia se revisa activamente**, no se da por hecha: cada nuevo módulo se compara contra los ya existentes antes de darse por terminado.
5. **Coherencia entre densidad de información y propósito del módulo**: los módulos operativos de uso diario (por ejemplo, Cobranzas) priorizan densidad y velocidad; los módulos de consulta estratégica (por ejemplo, Reportes) priorizan claridad de lectura — ambos dentro del mismo lenguaje visual.

---

## 18. Preparación para futuras funciones con IA

> La incorporación de funcionalidades de inteligencia artificial de alcance general está fuera del alcance inicial del producto (ver `00_PROJECT_VISION.md`, sección 4.2 — que excluye puntualmente, por ejemplo, la tasación asistida por IA), pero el diseño actual debe dejar espacio conceptual para que esas funciones se integren con naturalidad el día que se incorporen. La única excepción puntual ya aprobada es la extracción asistida de información comercial estructurada dentro del módulo de CRM (`00_PROJECT_VISION.md` v1.3, `01_5_DOMAIN_MODEL.md` v1.4) — sujeta, sin excepción, a los principios de este apartado y en particular al punto 6.

1. **La IA potencia tareas existentes, no crea una interfaz paralela.** Cualquier asistencia inteligente futura (resúmenes, sugerencias, redacción asistida) debe vivir dentro del mismo lenguaje visual y los mismos patrones de interacción del sistema — nunca como un chatbot ajeno superpuesto.
2. **Los lugares naturales de asistencia ya están identificados por el diseño de tareas** (sección 12): sugerir la próxima acción sobre un cliente en el CRM, resumir la actividad de una propiedad, redactar un recordatorio de vencimiento — se apoyan sobre flujos que el producto ya contempla, no sobre pantallas nuevas creadas solo para "tener IA".
3. **La confianza no se sacrifica por conveniencia.** Cualquier sugerencia o contenido generado debe distinguirse claramente de los datos ingresados o verificados por una persona, especialmente en contextos financieros o contractuales.
4. **El usuario mantiene siempre el control final.** La IA propone, resume o acelera — nunca ejecuta de forma autónoma una acción con impacto financiero, contractual o irreversible sin confirmación explícita de una persona.
5. **La estructura de datos y de navegación ya orientada por entidades y tareas** (secciones 5 y 12) es, en sí misma, la preparación más importante para IA futura: un sistema bien organizado alrededor de tareas reales es un sistema sobre el que es natural razonar y asistir.
6. **La proveniencia de un dato se comunica visualmente, no solo se registra.** Cuando un dato tenga distintos niveles de confianza u origen (por ejemplo, en una Consulta comercial: confirmado por una persona, importado tal cual, extraído o inferido por una automatización, o pendiente de definir — ver `00_6_DATA_PHILOSOPHY.md` §18), la interfaz debe comunicar esa diferencia de forma visible en el lugar exacto donde el dato se muestra — nunca de forma indistinguible de un dato confirmado por una persona, y nunca relegada a una pantalla secundaria que el usuario deba ir a buscar.

---

*Fin del documento 00_5_PRODUCT_PHILOSOPHY.md — pendiente de revisión y aprobación. Este documento rige junto con `00_PROJECT_VISION.md` como base obligatoria antes de avanzar a la documentación de arquitectura técnica.*
