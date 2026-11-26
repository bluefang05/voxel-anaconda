# Voxel Anaconda PC · edición 1.0

Base independiente para Steam, itch.io y GOG. Conserva el motor del proyecto Flutter y lo amplía con 66 niveles diseñados a mano, modo roguelite infinito, Ascensión, retos diarios, aspectos desbloqueables y logros. La versión móvil original permanece en flutter/voxel_anaconda.

## Abrir

Abrir web/index.html en un navegador de escritorio. También puede servirse con `python -m http.server 8080 --directory web` y entrar en http://localhost:8080. Usar servidor si el navegador restringe el acceso entre archivos locales.

## Windows

Ejecutar `npm install`, `npm start` para desarrollo y `npm run pack:win` para crear un ejecutable portable en dist. El paquete incluye todos los recursos y no incorpora anuncios ni exige cuentas. Electron y las dependencias de empaquetado requieren descarga inicial. La compilación de evaluación sin firma se distribuye como carpeta portable en `artifacts/Voxel-Anaconda-Windows-x64.zip`. Para reproducirla sin conexión, ejecuta `python build_review_windows.py <zip-oficial-de-electron-para-windows-x64>`. La muestra jugable de presentación se genera con `python build_standalone.py` y `python build_review_page.py`.

## Publicación

- itch.io: comprimir el contenido de web (index.html en la raíz) para la edición de navegador. Para vender una descarga de PC, adjuntar el ejecutable portable cuando esté validado.
- GOG: presentar el juego y, si lo aceptan, preparar la entrega de escritorio según sus requisitos. Esta carpeta no supone aprobación ni certificación de GOG.

## Edición 1.0

Abre `JUGAR.html` y elige Campaña (36 niveles en 6 sectores), Torre infinita, Mutaciones (con Ascensión 0–5), Expedición diaria, Puzles por turnos (30 salas en 6 capítulos), Supervivencia o Práctica. La pausa guarda una partida local y **Perfil y logros** muestra tus estadísticas, 8 escamas desbloqueables y 28 logros.

Las medallas reconocen extracciones sin consumir un rescate y soluciones de puzles dentro del límite de pasos. Supervivencia concede un bono al extraer después de recoger tres orbes, y la racha por recogidas rápidas multiplica la puntuación hasta ×8. Esta versión conserva los récords anteriores y lleva su propia clasificación.

Ejecuta `node --test tests/*.test.cjs` para comprobar el motor y la navegación. Ejecuta `python build_standalone.py` para regenerar el HTML y los paquetes. El de itch.io es `artifacts/voxel-anaconda-browser-itch-1.0.zip`.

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
