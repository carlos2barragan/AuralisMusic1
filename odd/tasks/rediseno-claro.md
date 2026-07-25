# Rediseño visual "Claro y aireado" — Auralis
Objetivo: rediseñar toda la UI (tema claro, limpio). Branch: main (sin commits). Runner: ng build / ng serve. Entrega: sin commit hasta que el usuario lo pida.

## Specs
S1. "quiero que cambie full el diseño de toda la pagina quiero algo nuevo clean" — cambiar el diseño de TODAS las pantallas.
S2. Dirección elegida por el usuario: "Claro y aireado": fondo blanco frío, mucho espacio, texto grafito, un solo acento azul cobalto, tipografía Instrument Sans.
S3. No romper funcionalidad: se conservan rutas, bindings, clases usadas por la lógica (.expanded, .show, .open, .visible, --i).
Tokens: bg #F7F8FA, surface #FFFFFF, line #E4E7EC, ink #181C27, muted #626B7C, faint #98A1B2, accent #2F4BFF, accent-hover #1E34C9, accent-soft #EDF0FF.

## Tasks
- [x] T1 tokens globales + fuente + SweetAlert (styles.css, index.html, alert.service.ts)
- [x] T2 header + sidebar
- [x] T3 reproductor
- [x] T4 login + registro (+ verificar-email, verificar, verificacion-exitosa)
- [x] T5 home + listas (random/recent/most-played/playlist*)
- [x] T6 artista + género
- [x] T7 perfil + subir canción + admin + playlists + spotify-*
- [x] T8 verificación (ng build dev, capturas)

## Log
L1 (2026-12-11): "quiero q eu cambie full el diseño de toda la pagina quiero algo nuevo clean algo no se cambia todoooo"
L2: Usuario eligió "Claro y aireado (Recommended)".

L3: Verificado con capturas (login, registro, home+reproductor, perfil, artista, género, subir, admin, sidebar, móvil). ng build dev OK. Fuera de alcance: spotify-import/search/callback (sin ruta) y verificar* (placeholders). Los 16 tests "should create" ya fallaban antes del rediseño.

L4 (2026-12-11): El usuario pegó un nuevo brief y REEMPLAZA la dirección "claro": "Rediseña Auralis Music con este estilo (tema oscuro, acentos morado neón)". Paleta: fondo #0B0B1A, paneles #15152A, acento #8B5CF6 → #A855F7, texto blanco / #A1A1B5, tipografía Inter. Secciones: sidebar ~200px (Inicio, Buscar, Tu Biblioteca, Crear Playlist, Favoritos, Playlists con "+", mascota rana), header (buscador píldora, campana con punto rojo, avatar), banner "La música que te mueve", Top Canciones + "Ver todas →", Tus Favoritos (4 tarjetas de color), reproductor fijo ancho completo. "Mantén la lógica actual (Howler, servicios, rutas); cambia solo estilos y estructura visual. Hazlo responsive."
Estado L4: implementado y verificado (ng build prod OK, capturas desktop/móvil). Desviaciones: sin datos de favoritos (no se inventó "245"); placeholder del buscador dice "álbumes" (no busca playlists); la campana es decorativa.

L5 (2026-12-11): Nuevo brief: "Integra la API de Audius (https://docs.audius.org) en Auralis Music: AudiusService (trending, búsqueda, stream URL); el music-player (Howler) reproduce la canción completa; buscador: primero Audius, luego Spotify/iTunes marcados 'Vista previa 30s'; Top Canciones con el trending de Audius; siempre nombre del artista + enlace a su perfil en Audius como crédito; no cambiar login ni playlists; agregar tests del servicio."
Estado L5: hecho. AudiusService + 14 tests; verificado en Chrome con la API real (trending, búsqueda, reproducción 0:04/1:54). Howler requiere format:['mp3'] porque /stream no tiene extensión. Spotify no verificado en vivo (backend sin credenciales de Spotify).

L6 (2026-12-11): "quitar esto [Spotify/iTunes sin verificar]... tomes skills de ui ux para verificar lo que no carga [Acceso rápido]" + brief de rediseño (fondo #0E0E14, acento #9C8CFF, Space Grotesk/Inter, sidebar 260/72, player 88px con onda, panel Reproduciendo ahora, Inicio con acceso rápido / Mezcla del día / fila Audius, atajos Espacio/Ctrl+flechas/Ctrl+K, portadas geométricas).
Estado L6: hecho salvo páginas secundarias (heredan tokens). Causa de Acceso rápido vacío: canciones sin `titulo` (solo `album`) -> songTitle() con respaldo + portada geométrica. Spotify/iTunes eliminado del buscador.

L7 (2026-12-11): Fase 2 (verbatim del brief resumido): arreglos (sidebar sin cortes, player 88px con onda, panel 340px, flechas circulares en filas en vez de scrollbar, etiqueta Audius solo en hover, Mezcla del día con 4-5 mini portadas + visualizador) + funciones (color ambiente, selector de ánimo, rana con ritmo/globo, vista previa 10s al hover con anillo, Artistas nuevos en Auralis con Seguir, Tu semana en sonido, karaoke a pantalla completa) + pulido (microanimaciones, skeletons, ecualizador 3 barras, borrar playlists de prueba). Y: "arregla o quita o mueve nuevas adiciones / explorar todo".
Estado L7: hecho. Playlists de prueba (asasa, saaaa) borradas de la BD local. Nuevas adiciones + Explorar todo reemplazadas por la fila "Nuevo en Auralis". Letras vía LRCLIB (solo título/artista). 182 tests, 16 fallos = los mismos "should create" preexistentes.
