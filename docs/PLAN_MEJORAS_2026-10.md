# Plan de mejoras — pedido del 2026-10-28

Cada punto se revisó contra el código actual antes de planificarlo. La columna **Hoy** dice lo que existe; **Qué hay que hacer**, el cambio propuesto. Tamaño: **S** (horas), **M** (1–2 días), **L** (varios días).

Forma de trabajo: una rama y un PR por bloque, tests de integración nuevos, prueba en la app local y merge solo con OK.

---

## Hallazgos que cambian el enfoque

1. **Los agentes no pueden crear tareas.** Desde el 2026-09-24 solo el administrador crea, edita y cancela; el agente solo avanza las suyas. Es muy probable que por eso usen Keep. Habilitar que cada usuario cree sus propias tareas resuelve buena parte del problema antes de cualquier integración.
2. **Las notificaciones al celular se pueden tener rápido con lo que ya existe.** La app ya sincroniza Agenda y Tareas con Google Calendar de cada usuario. Calendar avisa en el celular, pero hoy la app no define avisos propios (usa los del calendario de cada uno, que para eventos de día completo suelen estar apagados). Solo `administracion@` tiene Calendar conectado.
3. **Google Tasks no sirve para avisos a una hora.** Su API solo guarda la fecha, no la hora: una tarea creada desde la app nunca va a sonar a las 10:00. Sirve para tener la lista en el celular y tildarla desde ahí, no para recordatorios.
4. **La importación desde la web no actualiza nada de lo ya importado.** Solo crea propiedades nuevas y completa fotos u ofertas faltantes. Si en la web cambia un precio, o una propiedad se vende o se da de baja, la app no se entera. Además se corre a mano: no hay corrida automática.
5. **Las conversaciones son de solo lectura.** Hoy solo entran por la importación de WhatsApp; no hay forma de registrar una llamada o una visita a mano. Coincide con el punto 1d del plan original (historial de interacciones).
6. **En la Agenda, los bloques de la vista Semana ya recortan el texto.** El texto que se sale tiene que estar en otra vista (Mes, "todo el día" o las tareas). Primero hay que reproducirlo con eventos reales.

---

## Fase 1 — Arreglos rápidos (S cada uno)

| # | Pedido | Hoy | Qué hay que hacer |
|---|---|---|---|
| 1.1 | Colores de estado de propiedades | Disponible verde, Reservada amarilla, Alquilada azul, Vendida gris, Retirada rojo | Disponible **verde**, Reservada **amarillo**, Alquilada y Vendida **rojo**. Retirada pasa a **gris** (si no, se confunde con alquilada/vendida). |
| 1.2 | Estado de situación visible | El estado aparece como un badge en la ficha y en el listado | Barra arriba del listado: "28 disponibles · 3 reservadas · 14 alquiladas…", cada número filtra. Punto de color en cada fila y filtro por estado. |
| 1.3 | Cards de la Agenda | Texto fuera de la card (ver hallazgo 6) | Reproducir con eventos reales, corregir el recorte y los títulos largos en todas las vistas. |
| 1.4 | Leads: agente al crear | El formulario no pide agente; se asigna después | Selector de agente en "Nuevo Lead", **obligatorio**, con el usuario actual elegido de entrada. La API rechaza un alta manual sin agente. Filtro "Sin agente" en el listado para los viejos. |
| 1.5 | Leads: descripción en Contactos | La descripción ya existe (PR #28) pero no se ve desde el contacto | En la ficha del contacto, cada Lead muestra su "Qué busca" y su agente. |

## Fase 2 — Notificaciones (urgente)

| # | Qué | Detalle | Tamaño |
|---|---|---|---|
| 2.1 | Avisos por Google Calendar | Al sincronizar, la app fija avisos propios. Eventos: 30 min antes (configurable). Tareas con vencimiento: aviso a las 9:00 del día. Llegan al celular por la app Google Calendar y no generan correos. | S |
| 2.2 | Conexión de todos los usuarios | Cada usuario entra a Mi cuenta → "Conectar Google Calendar" y tiene la app Google Calendar con su cuenta corporativa. Aviso en Inicio a quien no esté conectado. | S |
| 2.3 | Resumen diario por correo (opcional por usuario) | **Un solo** correo a las 8:00: tareas que vencen hoy, vencidas y eventos del día. Se envía desde una cuenta de Workspace dedicada (p. ej. `notificaciones@`). Cada usuario puede apagarlo. | M |
| 2.4 | Campana de notificaciones en la app | La campana del encabezado hoy no hace nada: que muestre vencidas, asignaciones nuevas y recordatorios del día. | M |
| 2.5 | Push sin Google (más adelante) | Instalar la app en el celular (PWA) con notificaciones push propias. En iPhone exige agregarla a la pantalla de inicio. Solo si 2.1 no alcanza. | L |

## Fase 3 — Tareas

| # | Pedido | Qué hay que hacer | Tamaño |
|---|---|---|---|
| 3.1 | (hallazgo 1) | Cada usuario crea tareas **para sí mismo**; asignarle tareas a otro sigue siendo del administrador. | S |
| 3.2 | Archivar completadas | Botón "Archivar" en completadas y canceladas: salen de la lista pero no se borran. Vista "Archivo" con buscador. | M |
| 3.3 | Resumen por responsable | Pantalla de estadísticas: por usuario y por mes, cuántas creó, completó, completó a tiempo o con atraso, y cuántas tiene vencidas. Cuenta también las archivadas. | M |
| 3.4 | Filtro por estado y por usuario | Chips de estado (Pendiente / En progreso / Completada / Cancelada). Para el administrador, selector de usuario en lugar del interruptor "Mías / Todo el equipo". Se guarda en la URL. | S |
| 3.5 | Recordatorios y agenda | Al crear una tarea: "Recordarme" con fecha y **hora**. Eso crea el aviso en Calendar (2.1) y la muestra en la Agenda a esa hora. Botón "+ Recordatorio" visible en Tareas y en Agenda. | M |
| 3.6 | Google Tasks (solo plan, se construye con aprobación) | Lista "Bancora" en el Google Tasks de cada usuario, en los dos sentidos: título, nota, fecha y tildado. Se suma un permiso a la conexión con Google que ya existe. Limitación: sin hora (hallazgo 3). | M |

## Fase 4 — Contactos

| # | Pedido | Qué hay que hacer | Tamaño |
|---|---|---|---|
| 4.1 | Registrar conversaciones rápido | Botón "Registrar interacción" en la ficha del contacto y en el Lead: tipo (llamada, WhatsApp, correo, visita, reunión), fecha, resumen y, opcional, Lead y Propiedad. Línea de tiempo junto a las conversaciones importadas de WhatsApp. Es el punto 1d del plan original. | M |
| 4.2 | Acceso a propiedades vinculadas | Sección "Propiedades" en la ficha del contacto: de las que es dueño (titularidad), de sus contratos (inquilino o comprador) y por las que consultó. Cada una con link directo a su pestaña Documentos, así los archivos se suben una sola vez, en la propiedad. | S |
| 4.3 | Importación de contactos | Necesito el archivo de origen (ver preguntas). Plan: subir CSV/Excel, previsualizar, detectar duplicados por documento/teléfono/correo, importar y mostrar el informe. Reutiliza el modelo `Importacion` que ya existe. | M |

## Fase 5 — Edición con historial (transversal)

| # | Qué hay que hacer | Tamaño |
|---|---|---|
| 5.1 | Tabla común de versiones (`revisiones_texto`: qué se editó, texto anterior, quién y cuándo). El autor puede editar lo suyo, cada edición guarda la versión anterior, y se muestra "Editado" con "Ver versiones". Nadie edita lo de otro, ni el administrador. | M |
| 5.2 | Se aplica a: notas de la bitácora de propiedades (no a los cambios de estado), interacciones (4.1), descripción de Leads y notas personales. **No** se aplica a los mensajes importados de WhatsApp: son registros externos y se dejan tal cual llegaron. | S |

Va antes o junto con la Fase 4, para que las interacciones nazcan editables.

## Fase 6 — Propiedades

| # | Pedido | Qué hay que hacer | Tamaño |
|---|---|---|---|
| 6.1 | Archivar propiedades | "Archivar" (y "Desarchivar") desde la ficha: sale del listado, de los selectores y de la generación de liquidaciones, pero conserva todo su historial. Filtro "Ver archivadas". Solo administrador. Una propiedad importada de la web que se archiva no se vuelve a importar. | S |
| 6.2 | Revisión de la importación web | Primero una **corrida de diagnóstico** contra la web real que liste las diferencias sin tocar nada: precios distintos, propiedades que ya no están publicadas y nuevas. Después, según lo que aparezca: pantalla "Cambios en la web" donde el administrador aplica cada diferencia (no se pisan precios editados en Bancora a ciegas), más una corrida automática nocturna que solo detecta. | M |

## Fase 7 — Notas personales estilo Keep (M)

- Notas privadas de cada usuario: título, texto o lista con casillas, color, fijar, archivar y buscar.
- Se pueden vincular opcionalmente a un contacto o una propiedad.
- "Convertir en tarea": una nota (o cada ítem de una lista) pasa a ser una tarea propia.
- Editables por su autor, con historial (Fase 5).
- Más adelante, si las notas están en cuentas de Workspace: importación única desde Keep, de solo lectura.

---

## Orden propuesto

1. **Fase 1** (rápida, visible).
2. **Fase 2.1–2.2**, por la urgencia de las notificaciones.
3. **3.1 + 3.4 + 3.5.**
4. **Fase 5** junto con **4.1–4.2.**
5. **3.2–3.3.**
6. **Fase 6.**
7. **Fase 7.**
8. **2.3–2.4.**
9. **3.6 Google Tasks**, con aprobación.

La importación de contactos (4.3) entra en cuanto esté el archivo.

## Decisiones pendientes del usuario

1. Importación de contactos: ¿de dónde salen (Excel, CSV, exportación de Google Contacts, del celular) y qué columnas tienen?
2. ¿Los agentes pueden crear tareas propias (3.1)?
3. ¿Arrancamos notificaciones con Google Calendar (2.1) + resumen diario opcional (2.3)?
4. Estado "Retirada": ¿gris está bien?
