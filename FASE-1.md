# Fase 1 · Motor y presentación para PC

El motor heredado usaba Canvas 2D. Cada cuadro proyectaba los vértices en CPU, ordenaba caras y creaba listas temporales. La simulación copiaba el cuerpo entero en cada movimiento y filtraba obstáculos y reconstruía textos incluso sin cambios.

La versión 0.5 selecciona WebGL 2 cuando está disponible. Usa una malla de 36 vértices y un búfer de instancias preasignado para suelo, marco, serpiente, objetos y partículas. Una llamada dibuja la escena con profundidad y otra dibuja el triángulo de pantalla completa. La geometría fija se prepara al iniciar. La ocupación usa 729 bytes para consultar las nueve capas del tablero desde el shader.

Las sombras suaves y la oclusión son aproximaciones sobre el suelo. El shader consulta las celdas ocupadas hacia la luz y las celdas vecinas. El orbe ilumina las caras cercanas. El pase final aplica bloom de dieciséis muestras, viñeta y corrección de color sobre un destino RGBA8. Los efectos al comer y morir comparten un depósito de 96 partículas. La escena se reconstruye con coordenadas interpoladas, pero las colisiones se deciden por celda entera en cada paso de simulación.

El renderizador WebGL reutiliza sus arreglos y búferes por cuadro. La simulación recicla la cola y conserva las posiciones anteriores en memoria reservada. La creación de eventos, las actualizaciones del texto, el audio y la ruta Canvas heredada todavía pueden asignar memoria. No se ha medido la recolección de basura de la aplicación completa.

Verificación: 13 pruebas del motor con Node, incluyendo crecimiento, cola libre u ocupada, pared y vida extra. Chromium abrió la edición autónoma desde disco con SwiftShader, compiló y enlazó ambos programas, entró en la partida y renderizó el pase final sin error WebGL. No hay medición de FPS en GPU física. Para repetir las pruebas de lógica, ejecutar node --test tests/engine.test.cjs. Para reconstruir el HTML y el ZIP offline, ejecutar python build_standalone.py.
