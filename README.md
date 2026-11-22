# Voxel Anaconda PC · prototipo 0.2

Base independiente para itch.io y una futura candidatura a GOG. Conserva el motor del proyecto Flutter, sus reglas, sonidos y música. La versión móvil original permanece en flutter/voxel_anaconda.

## Abrir

Abrir web/index.html en un navegador de escritorio. También puede servirse con `python -m http.server 8080 --directory web` y entrar en http://localhost:8080. Usar servidor si el navegador restringe el acceso entre archivos locales.

## Windows

Ejecutar `npm install`, `npm start` para desarrollo y `npm run pack:win` para crear un ejecutable portable en dist. El paquete incluye todos los recursos y no incorpora anuncios ni exige cuentas. Electron y las dependencias de empaquetado requieren descarga inicial. El ejecutable todavía no está construido ni firmado.

## Publicación

- itch.io: comprimir el contenido de web (index.html en la raíz) para la edición de navegador. Para vender una descarga de PC, adjuntar el ejecutable portable cuando esté validado.
- GOG: presentar el juego y, si lo aceptan, preparar la entrega de escritorio según sus requisitos. Esta carpeta no supone aprobación ni certificación de GOG.

## Próximos hitos

1. Probar controles, audio, colisiones y rendimiento en PC real. Validar legibilidad en 1280×720 y 1920×1080.
2. Sustituir el renderizador Canvas por una escena 3D con iluminación, materiales, oclusión y sombras. Mantener las reglas en un módulo independiente antes de cambiar el renderizador.
3. Diseñar biomas, progresión, objetivos de partida y variedad de obstáculos. El menú actual presenta solo el modo original; no promete contenido inexistente.
4. Añadir reasignación de teclas, mando, opciones de contraste, volumen independiente y tutorial interactivo.
5. Auditar derechos de recursos heredados, crear icono de PC y capturas reales, probar el paquete offline y preparar ficha de tienda y tráiler.

Interfaz de PC inicial en español. El motor conserva sus traducciones heredadas, que necesitan revisión antes de exponer otros idiomas.


## Edición visual de PC

Abrir **JUGAR.html** con doble clic: contiene interfaz, motor y audio, sin servidor. Tras editar los archivos de web, ejecutar `python build_standalone.py` para regenerar ese archivo y el ZIP para navegador.

La primera revisión estética añade paleta jade/ámbar, tipografía editorial en títulos, paneles y HUD renovados, modelo de presentación en el menú, baldosas de profundidad, iluminación por cara de voxel y halos en consumibles. La presentación del menú no modifica la serpiente ni las reglas de la partida. Esta revisión pasó comprobaciones de sintaxis; queda pendiente la inspección visual y de rendimiento en equipos reales.


## Audio 0.4

- Orbe: sonido al recoger el objetivo (orb.mp3).
- Bendición: sonido al recibir vida/tiempo lento o salvarse con vida extra (blessing.mp3).
- Maldición: sonido al aplicar el riesgo (curse.mp3).
- Muerte definitiva: death.wav; no se dispara cuando una vida extra salva la partida.
- Nuevo récord: new_record.mp3 después de morir con récord nuevo.
- Botones de menú y selector: menu.wav, también con activación por teclado.
- Música: background.mp3 en bucle desde el primer movimiento; pausa en menús, pérdida de foco y muerte. Respeta el ajuste de música guardado.

Muerte y menú son tonos procedurales provisionales. No se pudieron descargar snake_sfx_pack.zip y snake_neon_loop.mp3 por un fallo DNS; no se han incorporado esos archivos nuevos. Los otros efectos y la música siguen siendo los recursos heredados del proyecto móvil.
