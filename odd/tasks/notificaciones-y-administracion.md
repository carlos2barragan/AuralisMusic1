# Notificaciones + Administración (Auralis Music)
Objetivo: página /notificaciones con menú de campana y panel de administración /admin/*. Rama: main (sin commits hasta que el usuario los pida). Runner: Karma/Jasmine (front), Jest (back).

## Specs
S1 Campana: panel flotante de 380 px, 5 más recientes, "Marcar todo como leído", "Ver todas" -> /notificaciones; punto rojo con número de no leídas (máx. "9+").
S2 /notificaciones: encabezado "Notificaciones", contador, "Marcar todo como leído"; pestañas Todas, Lanzamientos, Artistas, Mis canciones, Sistema (+ "Administración" solo admin); agrupado Hoy, Ayer, Esta semana, Antes; fila de 72 px; punto violeta si no leída; "Marcar como leída" y "Eliminar" al hover.
S3 Tipos: lanzamiento (Escuchar), canción aprobada/publicada (Ver canción), logro 1.000 reproducciones (tarjeta especial + confeti suave), nuevo seguidor (Ver perfil), playlist (Ver playlist), solicitud de artista para admin (Aprobar/Rechazar en la fila), sistema/plan.
S4 Detalles: estado vacío con rana dormida "Todo tranquilo por aquí" + "Descubrir música"; skeletons; animaciones de leída/eliminar; toast abajo a la derecha; "Preferencias de notificaciones" -> Configuración con interruptores por tipo y correo.
S5 Admin: solo rol administrador, verificado también en el backend. Menú: Panel general (/admin), Solicitudes (badge), Usuarios, Canciones, Reportes, Géneros.
S6 /admin: 8 tarjetas con número, etiqueta, cambio vs semana pasada y mini gráfica; gráfica 7/30/90 días; "Sonando ahora mismo"; top 10 canciones y top 5 artistas; géneros en barras; actividad reciente.
S7 Solicitudes: foto, nombre artístico, correo, género, fecha, enlaces, muestra de audio; Aprobar/Rechazar (motivo opcional); filtros y búsqueda; notificación al usuario y rol Artista.
S8 Usuarios: buscador, filtros rol/plan/estado/fecha, ver perfil, cambiar rol, suspender/reactivar con confirmación, CSV. S9 Canciones: tabla, escuchar, editar, ocultar, eliminar con confirmación, CSV. S10 Reportes: Descartar, Ocultar contenido, Suspender usuario. S11 Géneros: crear, editar, borrar (quitar los de prueba "123123132").
S12 Tablas ordenables, paginadas, scroll horizontal en pantallas pequeñas; skeletons; números animados; estados vacíos con la rana; teclado y contraste.

## Tasks
T1 [x] Backend modelos + servicios (notificaciones, presencia, suspensión) — inline
T2 [x] Backend endpoints notificaciones + ganchos — inline
T3 [x] Backend admin (resumen, en vivo, actividad, usuarios, canciones, reportes, géneros) — inline
T4 [x] Front servicios + componentes base (rana, gráficas, count-up, toast, campana) — inline
T5 [x] Front /notificaciones — inline
T6 [x] Front admin (6 páginas + menú) — inline
T7 [x] Tests, build, verificación visual — inline

## Log
L1 (2026-12-11): pegado del usuario: "Crea la página de Notificaciones de Auralis Music (ruta /notificaciones)…" y "Rediseña y amplía la sección de Administración de Auralis Music…" (texto completo arriba en S1–S12).

L2 (2026-12-11): Hecho y verificado en navegador con datos temporales de QA (ya borrados). Backend: 96 tests (Jest). Frontend: 197 tests, 16 fallos = los mismos preexistentes (14 "should create" + 2 de AppComponent). Build de producción OK (solo avisos de presupuesto).
Decisiones: notificaciones y presencia por consulta cada 15-20 s (no WebSocket); seguidores sincronizados con el servidor (modelo Seguimiento); estadísticas desde la colección Reproduccion (empieza vacía); muestra de audio de solicitudes = enlace (no subida de archivo); el rol de admin se verifica contra la base en cada ruta /Api/admin.
