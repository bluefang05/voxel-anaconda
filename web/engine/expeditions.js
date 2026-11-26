// Designed for the nine-cell arena. Coordinates are x, height, z.
(function () {
  const sectors = [
    'I · El dosel',
    'II · Bosque mineral',
    'III · Raíces profundas',
    'IV · El vivero',
    'V · Núcleo del cubo',
    'VI · Abismo astral'
  ];
  const puzzleChapters = [
    'I · Primeros pliegues',
    'II · Escaleras y puentes',
    'III · Columnas y simetría',
    'IV · Maestría espacial',
    'V · Esclusas de piedra',
    'VI · Santuario maestro'
  ];

  const chambers = [
    // I · El dosel (0..5)
    ['El primer claro', [[6,4,4],[6,4,6],[2,4,6],[2,4,3]], 'Recoge los 4 frutos ámbar en tu mismo piso y entra en el portal verde de salida.'],
    ['Dosel', [[6,4,4],[6,6,4],[3,6,6],[3,2,6],[5,2,3],[4,4,3]], 'Usa J para subir y K para bajar entre tres pisos de frutos ámbar.'],
    ['El nudo', [[6,4,4],[4,4,6],[2,4,4],[4,5,2]], 'Rodea las dos columnas de piedra para recoger los 4 frutos ámbar.', {pillars:[[3,3],[5,5]]}],
    ['Las esclusas', [[1,4,4],[4,4,3],[7,4,4]], 'Cruza las ventanas 3×3 de cada pared cuando su marco esté en verde.', {gates:'dual'}],
    ['Espiral del toldo', [[4,2,2],[7,3,4],[4,5,6],[1,6,4],[4,4,3]], 'Asciende en espiral alrededor de los cuatro pilares exteriores.', {pillars:[[2,2],[2,6],[6,2],[6,6]]}],
    ['Paso del viento', [[1,5,4],[4,6,3],[7,4,4],[4,3,5],[4,4,3]], 'Cruza la esclusa occidental y sortea los pilares orientales a distinta altura.', {gates:'left', pillars:[[5,3],[5,5]]}],

    // II · Bosque mineral (6..11)
    ['Umbral', [[6,4,4],[2,4,4],[4,4,4]], 'Pisa la placa violeta para volver verde el portal y entra sin soltarla.', {plates:[[4,4,6]]}],
    ['Contrapeso', [[6,4,4],[2,4,4],[4,4,3]], 'Tras los 3 frutos, avanza en fila sobre las 2 placas violetas para abrir el portal.', {plates:[[4,4,6],[4,4,5]]}],
    ['Bosque mineral', [[6,4,4],[6,6,6],[2,6,6],[2,2,2],[4,4,2]], 'Sube y baja entre las cuatro columnas minerales para recoger los 5 frutos.', {pillars:[[3,3],[5,5],[3,5],[5,3]]}],
    ['Balanza alta', [[6,4,4],[6,6,4],[2,6,4],[4,6,3]], 'Sube al piso superior y cruza el puente de 2 placas elevadas hacia el portal.', {pillars:[[3,4],[5,4]], plates:[[4,6,6],[4,6,5]], exit:[4,6,7]}],
    ['El pacto', [[2,4,5],[6,5,5],[2,5,2],[4,4,3]], 'Recoge 4 frutos ámbar. El cristal rojo lateral es opcional (+300 pts, 8 s sin guías); el celeste purifica.', {pillars:[[3,3],[5,5]], pact:{curse:[6,4,3], blessing:[2,5,4]}}],
    ['Triple sello', [[6,4,3],[6,5,6],[2,5,6],[2,4,3],[4,4,2]], 'Crece con los 5 frutos y cubre las 3 placas del pasillo central al mismo tiempo.', {pillars:[[3,4],[5,4]], plates:[[4,4,6],[4,4,5],[4,4,4]]}],

    // III · Raíces profundas (12..17)
    ['Raíces', [[1,5,4],[4,3,4],[7,5,4],[4,4,3]], 'Cruza los huecos 3×3 entre las paredes de raíces cuando su marco brille en verde.', {gates:'dual', roots:true}],
    ['Esclusas partidas', [[1,5,4],[4,5,3],[7,3,4],[4,3,5]], 'La ventana izquierda está en lo alto y la derecha abajo. Ajusta tu altura antes de cruzar.', {gates:'highLow', roots:true}],
    ['Eclipse', [[6,4,4],[6,6,6],[2,4,6],[4,4,3]], 'Al comer un fruto tienes 2.5 s para ver el siguiente antes de que el eclipse oculte las guías.', {eclipse:true}],
    ['Sombra mineral', [[6,4,4],[4,6,6],[2,4,4],[4,2,3],[4,4,3]], 'Observa cada fruto antes del eclipse sin perder de vista las dos columnas de piedra.', {pillars:[[3,3],[5,5]], eclipse:true}],
    ['Raíces selladas', [[1,4,4],[7,4,4],[4,5,3],[4,4,3]], 'Recoge los frutos tras las raíces y vuelve al centro para cubrir las 2 placas violetas.', {gates:'dual', roots:true, plates:[[4,4,6],[4,4,5]]}],
    ['Penumbra', [[6,4,4],[2,5,5],[6,5,3],[4,4,3]], 'Supera los eclipses, decide si tomas el cristal opcional y alinea tu cuerpo sobre las 2 placas.', {eclipse:true, pact:{curse:[2,4,2], blessing:[4,5,5]}, plates:[[4,4,6],[4,4,5]]}],

    // IV · El vivero (18..23)
    ['Primera muda', [[6,4,4],[6,4,6],[2,4,6],[2,4,3],[4,4,3]], 'Dos frutos tienen membrana roja: crúzalos (o pulsa M cerca) a cambio de 1 segmento.', {membranes:[1,3]}],
    ['El vivero', [[6,4,4],[6,4,6],[2,4,6],[2,4,3],[2,5,3],[3,5,3],[4,5,3],[5,5,3],[6,5,3],[6,4,3]], 'Crece hasta 8+ segmentos. Cubre ambas placas con tu cuerpo o suelta piel con Y.', {nursery:true, membranes:[1,3], plates:[[4,4,6],[4,4,4]], approach:[[4,4,4],[4,4,5],[4,4,6]]}],
    ['Crisálida', [[6,4,4],[6,6,5],[2,6,5],[2,3,4],[4,4,4]], 'Rompe las membranas entre columnas y cubre la placa violeta al salir.', {membranes:[1,3], pillars:[[3,3],[5,5]], plates:[[4,4,6]]}],
    ['Piel de puente', [[5,4,4],[6,4,4],[6,5,4],[6,5,3],[5,5,3],[3,5,3],[2,5,3],[4,5,2]], 'Alcanza 8+ segmentos en el piso superior y usa tu cuerpo o una Gran muda (Y) sobre las 2 placas.', {nursery:true, plates:[[4,5,6],[4,5,4]], approach:[[4,5,4],[4,5,5],[4,5,6]], exit:[4,5,7]}],
    ['Membrana y esclusa', [[2,4,5],[2,5,3],[7,4,4],[5,4,3],[4,4,4]], 'Gestiona tu longitud con las membranas y cruza la esclusa oriental.', {gates:'right', membranes:[1,3], plates:[[4,4,6]]}],
    ['Nido ámbar', [[6,4,4],[6,4,6],[2,4,6],[2,4,4],[3,5,3],[4,5,3],[5,5,3],[5,4,3],[4,4,2]], 'Domina la muda y la Gran muda (Y) entre pilares para abrir el portal del vivero.', {nursery:true, membranes:[1,3], pillars:[[2,2],[6,2]], plates:[[4,4,6],[4,4,4]], approach:[[4,4,4],[4,4,5],[4,4,6]]}],

    // V · Núcleo del cubo (24..29)
    ['El retorno', [[1,4,4],[7,4,4],[4,6,4],[4,4,3]], 'Cruza ambas esclusas para recoger los 4 frutos y cubre las 2 placas centrales.', {gates:'dual', plates:[[4,4,6],[4,4,5]]}],
    ['Pulso ciego', [[1,5,4],[4,5,5],[7,3,4],[4,4,3]], 'Localiza cada fruto antes del eclipse y cruza las ventanas alta y baja.', {gates:'highLow', eclipse:true}],
    ['Cámara de sacrificio', [[6,4,4],[6,5,6],[2,5,6],[2,4,4],[4,4,2]], 'Rompe 2 membranas sin quedarte corto de cuerpo para cubrir las 2 placas finales.', {membranes:[1,3], pillars:[[3,3],[5,5]], pact:{curse:[6,4,2], blessing:[2,5,3]}, plates:[[4,4,6],[4,4,5]]}],
    ['Esclusas gemelas', [[1,4,4],[4,6,3],[7,4,4],[4,2,5],[4,4,2]], 'Reúne los 5 frutos entre las dos esclusas y forma un puente sobre las 3 placas.', {gates:'dual', plates:[[4,4,6],[4,4,5],[4,4,4]]}],
    ['Antesala del núcleo', [[6,4,3],[6,6,5],[2,6,5],[2,4,3],[4,5,3]], 'Supera los eclipses y la membrana para activar el puente elevado de la antesala.', {membranes:[2], pillars:[[3,4],[5,4]], eclipse:true, plates:[[4,5,6],[4,5,5]], exit:[4,5,7]}],
    ['Corazón del cubo', [[1,4,4],[4,6,4],[7,4,4],[4,2,4],[4,4,2]], 'Activa los 5 frutos del núcleo mientras las esclusas aceleran y abre el portal final sobre las 2 placas.', {gates:'dual', eclipse:true, final:true, plates:[[4,4,6],[4,4,5]]}],

    // VI · Abismo astral (30..35)
    ['Órbita exterior', [[1,4,4],[4,6,2],[7,4,4],[4,2,6],[4,4,3]], 'Cruza la esclusa astral, orbita los cuatro monolitos y activa las 2 placas.', {gates:'left', pillars:[[2,2],[2,6],[6,2],[6,6]], plates:[[4,4,6],[4,4,5]]}],
    ['Velo estelar', [[1,5,4],[4,6,3],[7,3,4],[4,4,3]], 'Cruza las ventanas alta y baja bajo el eclipse y alinea las 2 placas centrales.', {gates:'highLow', eclipse:true, plates:[[4,4,6],[4,4,5]]}],
    ['Doble sacrificio', [[1,4,4],[4,5,3],[7,4,4],[4,3,5],[4,4,3]], 'Cruza ambas esclusas y supera 2 membranas conservando cuerpo para las 2 placas.', {gates:'dual', membranes:[1,3], plates:[[4,4,6],[4,4,5]]}],
    ['Cuádruple ancla', [[6,4,4],[6,6,6],[2,6,6],[2,2,2],[6,2,2],[4,4,1]], 'Reúne 6 frutos entre los monolitos y cubre las 4 placas del cañón central.', {pillars:[[3,3],[5,3],[3,5],[5,5]], plates:[[4,4,6],[4,4,5],[4,4,4],[4,4,3]]}],
    ['Vivero astral', [[6,4,4],[6,4,6],[2,4,6],[2,4,3],[2,5,3],[4,5,3],[6,5,3],[6,5,2],[4,5,2]], 'Crece entre eclipses y membranas hasta activar el puente superior con tu cuerpo o con Y.', {nursery:true, eclipse:true, membranes:[1,3], pillars:[[3,3],[5,5]], plates:[[4,5,6],[4,5,4]], approach:[[4,5,4],[4,5,5],[4,5,6]], exit:[4,5,7]}],
    ['Trono de ámbar', [[1,5,4],[4,6,5],[7,3,4],[4,2,3],[4,4,2]], 'Supera las esclusas desniveladas aceleradas y sella las 3 placas del Trono de Ámbar.', {gates:'highLow', eclipse:true, final:true, pact:{curse:[4,6,2], blessing:[4,2,6]}, plates:[[4,4,6],[4,4,5],[4,4,4]]}]
  ];

  const puzzles = [
    // I · Primeros pliegues (0..4)
    ['Bisagra', [[5,4,4],[6,4,5]], 'Avanza paso a paso (Z deshace). Cubre la placa violeta al entrar en el portal.', {plates:[[6,4,5]], exit:[6,4,6], par:8}],
    ['Escalera', [[5,4,4],[5,5,4],[4,5,5]], 'Sube un piso con J, recoge los 3 frutos y pasa en fila sobre las 2 placas.', {plates:[[6,5,5],[5,5,5]], exit:[6,5,6], par:10}],
    ['Horquilla', [[3,4,4],[3,4,3]], 'Gira en horquilla para encarar las 2 placas en línea recta hacia la salida.', {plates:[[4,4,6],[4,4,5]], exit:[4,4,7], par:10}],
    ['Balcón', [[5,4,4],[6,4,4],[5,4,5]], 'Pisa la placa inferior, sube con J a la placa superior y entra al portal.', {plates:[[5,5,6],[5,4,6]], exit:[5,5,7], par:10}],
    ['Puente largo', [[5,4,4],[6,4,4],[5,4,2],[4,4,2]], 'Crece hasta 6 segmentos y estira tu cuerpo sobre las 3 placas centrales.', {plates:[[4,4,6],[4,4,5],[4,4,4]], exit:[4,4,7], par:14}],

    // II · Escaleras y puentes (5..9)
    ['Doble vuelta', [[4,4,5],[3,4,5],[3,5,6],[4,5,6]], 'Rodea la columna, sube un piso y cose las 2 placas hacia el portal.', {pillars:[[3,3],[5,5]], plates:[[5,5,6],[4,5,6]], exit:[5,5,7], par:12}],
    ['Descenso', [[3,4,4],[3,3,4],[3,3,5]], 'Baja con K al piso inferior y alinea tu cuerpo sobre las 2 placas bajas.', {plates:[[5,3,6],[4,3,6]], exit:[6,3,6], par:11}],
    ['Torre de tres pisos', [[5,4,4],[5,3,4],[6,3,5],[6,3,6]], 'Baja a tomar espacio y trepa en vertical con J cubriendo las 2 placas hacia el techo.', {plates:[[6,5,6],[6,4,6]], exit:[6,6,6], par:12}],
    ['Arco sobre el muro', [[3,4,4],[3,5,4],[5,5,5],[3,4,6]], 'Salta con J por encima del muro de piedra y baja al otro lado para cubrir las placas.', {blocks:[[3,4,5],[4,4,5],[5,4,5],[6,4,5]], plates:[[5,4,6],[4,4,6]], exit:[6,4,6], par:16}],
    ['Peldaños', [[5,4,4],[6,4,4],[6,4,5],[3,4,5]], 'Recorre los tres ejes (plano, subida y giro) sin soltar las 3 placas.', {plates:[[5,5,6],[4,5,6],[4,4,6]], exit:[5,5,7], par:15}],

    // III · Columnas y simetría (10..14)
    ['Aguja central', [[5,4,5],[3,4,5],[3,5,5]], 'Rodea la aguja central y usa la altura para dejar pasar tu propia cola.', {pillars:[[4,5]], plates:[[5,4,6],[4,4,6]], exit:[6,4,6], par:16}],
    ['Cuatro columnas', [[5,4,3],[6,5,4],[4,5,6],[3,4,5]], 'Serpentea entre las cuatro columnas para enlazar los frutos y el puente de salida.', {pillars:[[3,3],[3,6],[6,3],[6,6]], plates:[[5,4,6],[4,4,6]], exit:[5,4,7], par:18}],
    ['Techo bajo', [[4,3,5],[5,6,5],[3,5,6]], 'Pasa bajo el bloque central con K y remonta hasta el techo con J.', {blocks:[[4,4,5],[5,4,5],[4,5,5],[5,5,5]], plates:[[5,5,6],[4,5,6]], exit:[6,5,6], par:18}],
    ['Costura', [[3,4,6],[6,5,4],[3,5,6]], 'Atraviesa los dos huecos del tabique central como una aguja y abre el portal.', {blocks:[[4,4,5],[5,4,5],[4,5,5],[5,5,5],[3,5,5],[6,4,5]], plates:[[5,5,6],[4,5,6]], exit:[5,5,7], par:22}],
    ['Cerradura triple', [[5,4,4],[6,5,5],[3,5,5],[3,4,6]], 'Rodea los pilares por arriba y estira tu cuerpo sobre las 3 placas finales.', {pillars:[[5,5],[3,4]], plates:[[6,4,6],[5,4,6],[4,4,6]], exit:[6,4,7], par:19}],

    // IV · Maestría espacial (15..19)
    ['Caracol', [[6,4,4],[6,5,6],[3,5,5],[3,4,6]], 'Asciende dos pisos por el frente manteniendo las 3 placas verticales activas.', {pillars:[[4,5],[5,4]], plates:[[4,6,6],[4,5,6],[4,4,6]], exit:[5,6,6], par:23}],
    ['Puente colgante', [[6,4,4],[6,5,3],[2,5,3],[2,6,5],[3,6,5]], 'Alcanza la cornisa superior y tiende tu cuerpo a lo largo de las 3 placas aéreas.', {pillars:[[3,3],[5,4],[4,6]], plates:[[6,6,5],[5,6,5],[4,6,5]], exit:[6,6,6], par:25}],
    ['Nudo ciego', [[4,6,4],[6,6,5],[6,3,5],[3,3,6],[3,4,6]], 'El paso horizontal inicial está cerrado: escapa en vertical y desenreda la ruta.', {blocks:[[5,4,4],[3,4,4],[4,4,5],[4,5,5],[5,5,5]], plates:[[5,4,6],[4,4,6]], exit:[6,4,6], par:20}],
    ['Cuatro sellos', [[5,4,3],[6,4,5],[5,6,5],[2,6,4],[2,5,6]], 'Crece hasta 7 segmentos y cubre las 4 placas violetas a la vez para abrir la salida.', {pillars:[[3,3],[6,3],[4,5],[5,4]], plates:[[6,5,6],[5,5,6],[4,5,6],[3,5,6]], exit:[6,5,7], par:30}],
    ['Arquitectura del cubo', [[6,4,4],[4,6,2],[2,6,4],[2,2,4],[2,4,6]], 'Recorre las tres dimensiones del santuario y enlaza las 4 placas en escalera hacia el portal final.', {bounds:[[1,2,1],[7,6,7]], pillars:[[3,3],[3,5],[5,3],[5,5]], plates:[[5,5,6],[4,5,6],[4,4,6],[3,4,6]], exit:[6,5,6], par:30}],

    // V · Esclusas de piedra (20..24)
    ['Cerrojo', [[5,4,4],[4,3,5],[3,4,6],[3,5,6]], 'Agáchate con K para cruzar el único ojo de cerradura bajo el muro.', {blocks:[[3,4,5],[4,4,5],[5,4,5],[6,4,5],[4,5,5],[5,5,5]], plates:[[5,5,6],[4,5,6]], exit:[6,5,6], par:16}],
    ['Zigzag vertical', [[5,4,4],[5,5,5],[3,5,5],[3,4,6]], 'Rodea las dos columnas por el frente y pliega tu cuerpo en tres direcciones.', {pillars:[[4,5],[6,5]], plates:[[5,5,6],[5,4,6],[4,4,6]], exit:[5,5,7], par:20}],
    ['Dos pisos', [[4,5,4],[4,5,6],[6,3,5],[3,3,6]], 'Cruza primero por la terraza alta y desciende al sótano para activar la salida.', {blocks:[[3,4,4],[3,4,5],[4,4,5],[5,4,5],[5,4,4]], plates:[[5,3,6],[4,3,6]], exit:[6,3,6], par:21}],
    ['Balcón invertido', [[6,4,4],[6,5,6],[3,5,6],[4,4,6]], 'Desciende con K desde la placa media hasta la placa baja para abrir el portal inferior.', {pillars:[[3,4],[5,5]], plates:[[5,3,6],[5,4,6]], exit:[5,3,7], par:18}],
    ['Pórtico', [[5,4,4],[6,4,5],[5,5,4],[3,5,4],[2,4,6]], 'Forma un arco con tu cuerpo por encima del pedestal de piedra cubriendo las 4 placas.', {blocks:[[4,4,6],[4,3,6]], plates:[[5,5,6],[4,5,6],[3,5,6],[3,4,6]], exit:[5,4,6], par:22}],

    // VI · Santuario maestro (25..29)
    ['Laberinto de cristal', [[6,4,4],[6,6,2],[2,6,2],[2,2,6],[2,4,6]], 'Cruza las cinco columnas del laberinto y alinea las 4 placas frontales.', {bounds:[[1,2,1],[7,6,7]], pillars:[[3,3],[5,3],[3,5],[5,5],[4,2]], plates:[[6,4,6],[5,4,6],[4,4,6],[3,4,6]], exit:[6,4,7], par:30}],
    ['Hélice', [[5,4,3],[6,3,3],[2,3,3],[2,3,5],[3,3,6]], 'Toma impulso en la base del cubo y asciende tres pisos por la columna de 4 placas.', {bounds:[[1,2,1],[7,6,7]], pillars:[[4,5],[6,5],[3,4]], plates:[[5,5,6],[5,4,6],[5,3,6],[4,3,6]], exit:[5,6,6], par:24}],
    ['Jaula abierta', [[4,4,1],[6,5,3],[6,2,5],[2,2,5],[2,5,6]], 'Cinco caras de la celda inicial están selladas. Encuentra la única salida y resuelve el cubo.', {bounds:[[1,2,1],[7,6,7]], blocks:[[4,5,4],[4,3,4],[5,4,4],[3,4,4],[4,4,5]], plates:[[5,5,6],[4,5,6],[3,5,6]], exit:[6,5,6], par:32}],
    ['Cinco sellos', [[6,4,3],[4,6,3],[2,6,5],[1,4,4],[1,4,6]], 'Alcanza 7 segmentos y tiende todo tu cuerpo sobre las 5 placas violetas a la vez.', {bounds:[[1,2,1],[7,6,7]], pillars:[[3,3],[5,3],[4,5],[6,5]], plates:[[6,4,6],[5,4,6],[4,4,6],[3,4,6],[2,4,6]], exit:[6,4,7], par:36}],
    ['Corona del santuario', [[6,4,4],[4,6,2],[2,6,4],[2,2,4],[2,4,6],[3,4,6]], 'El desafío definitivo: reúne 6 frutos y asciende la escalinata imperial de 5 placas.', {bounds:[[1,2,1],[7,6,7]], pillars:[[3,3],[5,3],[3,5],[5,5]], plates:[[6,6,6],[5,6,6],[5,5,6],[4,5,6],[4,4,6]], exit:[6,6,7], par:36}]
  ];

  const traits={
    shell:'Escama · un rescate por sala, cuesta un segmento si tienes más de dos. Frutos −15 %',
    slow:'Sangre fría · 20 % menos velocidad, crecimiento extra cada tres frutos si puedes crecer. Frutos −20 %',
    lean:'Metabolismo · sin crecimiento por fruto, frutos valen 25 % menos',
    amber:'Escamas de ámbar · +50 puntos por fruto, 15 % más velocidad',
    combo:'Instinto voraz · ventana de racha +3 s y +25 % extra por nivel de racha',
    shedder:'Muda táctica · Gran muda pide 4 segmentos menos y da +250 puntos',
    alchemist:'Alquimia astral · los cristales rojos dan +300 pts sin efectos negativos; celestes +100 pts',
    magnet:'Sentido térmico · con racha activa (×2+), cada fruto suma +25 pts por segmento de cuerpo',
    phase:'Paso etéreo · cruza compuertas cerradas u obstáculos sacrificando 2 segmentos (longitud ≥ 4)',
    fortune:'Nido pródigo · cada cámara inicia con una bendición celeste garantizada',
    titan:'Coloso · +1 crecimiento extra por fruto y +55 % puntos por fruto',
    sprint:'Impulso eléctrico · +18 % velocidad y bono de extracción (+150 pts + 20 por segmento)'
  };
  const UNIQUE_TRAITS=new Set(['lean','shedder','alchemist','phase']);

  function offers(seed,index,owned){
    const options=Object.keys(traits).filter(t=>!UNIQUE_TRAITS.has(t)||!owned.includes(t));
    let random=(seed^Math.imul(index+1,2654435761))>>>0;
    for(let i=options.length-1;i>0;i--){
      random=(Math.imul(random,1664525)+1013904223)>>>0;
      const j=random%(i+1);[options[i],options[j]]=[options[j],options[i]];
    }
    return options.slice(0,3).map(key=>[key,traits[key]]);
  }

  function sameCell(a,b){return a[0]===b[0]&&a[1]===b[1]&&a[2]===b[2];}

  function dailyInfo(dateStr){
    const now=new Date();
    const date=dateStr||(now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0')+'-'+String(now.getDate()).padStart(2,'0'));
    let h=2166136261>>>0;
    for(let i=0;i<date.length;i++){
      h^=date.charCodeAt(i);
      h=Math.imul(h,16777619)>>>0;
    }
    return {date,seed:(h||1)>>>0};
  }

  const TIER_LABELS=[
    'I · Calma',
    'II · Tensión',
    'III · Peligro',
    'IV · Crítico',
    'V · Abismo'
  ];

  // Stratified chamber pools (all 32 non-nursery chambers across Sectors I–VI)
  const TIER_POOLS=[
    [0,1,2,4,6],
    [3,5,7,8,10,12],
    [9,11,13,14,16,18,20],
    [15,17,22,24,25,26,27],
    [28,29,30,31,32,33,35]
  ];

  function clampNum(v,lo,hi){return Math.max(lo,Math.min(hi,v));}

  function makeRng(seed,index,route,salt=0){
    let s=((Number(seed)>>>0)^Math.imul((index+1)|0,2246822519)^Math.imul((route+1)|0,3266489917)^Math.imul((salt+1)|0,668265263))>>>0;
    if(!s)s=0x9e3779b9;
    return function(){
      s=(s+0x6d2b79f5)>>>0;
      let t=Math.imul(s^(s>>>15),1|s);
      t=(t+Math.imul(t^(t>>>7),61|t))^t;
      return ((t^(t>>>14))>>>0)/4294967296;
    };
  }

  function difficulty(kind,index=0,route=0,ascension=0){
    const idx=Math.max(0,Math.floor(Number(index)||0));
    const asc=Math.max(0,Math.floor(Number(ascension)||0));
    if(kind==='puzzle'){
      const tier=clampNum(Math.floor(idx/6)+1,1,5);
      const intensity=Number(clampNum(idx/29,0,1).toFixed(3));
      return {
        level:idx+1,tier,poolTier:tier,tierLabel:TIER_LABELS[tier-1],intensity,
        speedScale:1,gatePeriod:2.5,eclipseSight:2.5,eclipseBlind:3.5,
        scoreScale:Number((1+intensity*0.5).toFixed(2)),
        extraFruits:0,extraPillars:0,targetPlates:0,addMembranes:0,
        forceEclipse:false,spawnPact:false
      };
    }
    if(kind==='rogue'||kind==='daily'){
      const tier=clampNum(idx+1,1,5);
      const riskBump=(route===1&&idx>0)?0.08:0;
      const poolTier=clampNum(tier+(route===1&&idx>=1&&idx<4?1:0),1,5);
      const intensity=Number(clampNum(idx*0.24+riskBump+asc*0.05,0,1.25).toFixed(3));
      return {
        level:idx+1,tier,poolTier,tierLabel:TIER_LABELS[tier-1],intensity,
        speedScale:Number((0.96+intensity*0.28).toFixed(3)),
        gatePeriod:Number(clampNum(2.55-intensity*0.62,1.55,2.6).toFixed(2)),
        eclipseSight:Number(clampNum(2.55-intensity*0.62,1.65,2.6).toFixed(2)),
        eclipseBlind:Number((3.4+intensity*0.85).toFixed(2)),
        scoreScale:Number((1+idx*0.15+(route===1&&idx>0?0.1:0)).toFixed(2)),
        extraFruits:idx>=4?2:idx>=2?1:0,
        extraPillars:idx>=3?2:idx>=1?1:0,
        targetPlates:idx>=4?3:idx>=2?2:(idx===1&&route===1?1:0),
        addMembranes:idx>=4?2:idx>=3?1:0,
        forceEclipse:idx===4||(idx===3&&route===1),
        spawnPact:idx>=2
      };
    }
    if(kind==='tower'){
      const guardian=(idx+1)%5===0;
      const risky=!guardian&&route===1;
      const base=1-Math.exp(-idx/11);
      const tier=idx<=1?1:idx<=4?2:idx<=8?3:idx<=13?4:5;
      const poolTier=clampNum(tier+(guardian?1:0)+(risky&&idx>=2?1:0),1,5);
      const intensity=Number((base+(guardian?0.12:risky?0.07:0)+asc*0.04).toFixed(3));
      return {
        level:idx+1,tier,poolTier,tierLabel:TIER_LABELS[tier-1],intensity,
        speedScale:Number(clampNum(0.95+base*0.45+(guardian?0.05:risky?0.03:0),0.9,1.48).toFixed(3)),
        gatePeriod:Number(clampNum(2.60-base*0.95-(guardian?0.10:0),1.45,2.65).toFixed(2)),
        eclipseSight:Number(clampNum(2.60-base*1.05,1.45,2.65).toFixed(2)),
        eclipseBlind:Number((3.3+base*1.4).toFixed(2)),
        scoreScale:Number((1+idx*0.08).toFixed(2)),
        extraFruits:Math.min(4,Math.floor(idx/4)+(guardian&&idx>=4?1:0)),
        extraPillars:Math.min(4,Math.floor(idx/3)),
        targetPlates:Math.min(4,idx<2?0:idx<5?(risky||guardian?2:1):idx<11?2:idx<18?3:4),
        addMembranes:idx<5?0:idx<11?1:2,
        forceEclipse:(guardian&&idx>=9)||(risky&&idx>=7)||idx>=16,
        spawnPact:idx>=3
      };
    }
    // Campaign (36 chambers across 6 sectors, sawtooth sector relief + macro escalation)
    const sector=Math.min(5,Math.floor(idx/6));
    const withinSector=idx%6;
    const intensity=Number(clampNum(sector*0.16+withinSector*0.036,0,1).toFixed(3));
    const tier=clampNum(Math.floor(idx/7)+1,1,5);
    return {
      level:idx+1,tier,poolTier:tier,tierLabel:TIER_LABELS[tier-1],intensity,
      speedScale:Number((0.94+intensity*0.34).toFixed(3)),
      gatePeriod:idx<6?2.5:Number(clampNum(2.5-(idx-5)*0.02,1.85,2.5).toFixed(2)),
      eclipseSight:idx<=14?2.5:Number(clampNum(2.5-(idx-14)*0.03,1.75,2.5).toFixed(2)),
      eclipseBlind:Number((3.5+Math.max(0,idx-14)*0.04).toFixed(2)),
      scoreScale:Number((1+idx*0.02).toFixed(2)),
      extraFruits:0,extraPillars:0,targetPlates:0,addMembranes:0,
      forceEclipse:false,spawnPact:false
    };
  }

  function gatePeriodAt(roomObj,cursor=0,ascension=0){
    const base=roomObj?.difficulty?.gatePeriod??2.5;
    const asc=Math.max(0,Number(ascension)||0);
    if(roomObj?.final){
      return Math.max(1.0,(base+0.5)-cursor*0.45)*(asc>=3?0.85:1);
    }
    return Math.max(1.2,base*(asc>=3?0.8:1));
  }

  function pickProceduralChamber(diff,index,route,seed){
    const primary=TIER_POOLS[diff.poolTier-1];
    const adjTier=route===1?Math.min(5,diff.poolTier+1):Math.max(1,diff.poolTier-1);
    const secondary=adjTier!==diff.poolTier?TIER_POOLS[adjTier-1]:[];
    const pool=secondary.length?[...primary,...primary,...secondary]:primary;
    const rng=makeRng(seed,index,route,11);
    return pool[Math.floor(rng()*pool.length)];
  }

  function isRoomConnected(walls,targets){
    const blocked=new Uint8Array(729);
    for(const w of walls){
      if(w[0]>=0&&w[0]<9&&w[1]>=0&&w[1]<9&&w[2]>=0&&w[2]<9)blocked[w[0]+9*w[1]+81*w[2]]=1;
    }
    const start=4+9*4+81*4;
    if(blocked[start])return false;
    const seen=new Uint8Array(729),queue=new Uint16Array(729);
    seen[start]=1;queue[0]=start;
    let head=0,tail=1;
    const strides=[1,9,81];
    while(head<tail){
      const cur=queue[head++];
      for(let axis=0;axis<3;axis++){
        const st=strides[axis],c=Math.floor(cur/st)%9;
        for(let s=-1;s<=1;s+=2){
          if(c+s<0||c+s>8)continue;
          const nxt=cur+s*st;
          if(!blocked[nxt]&&!seen[nxt]){seen[nxt]=1;queue[tail++]=nxt;}
        }
      }
    }
    return targets.every(p=>seen[p[0]+9*p[1]+81*p[2]]===1);
  }

  function room(kind,index,route,seed,activeTraits=[],ascension=0){
    const rogue=kind==='rogue', puzzle=kind==='puzzle', tower=kind==='tower', daily=kind==='daily';
    const rogueLike=rogue||tower||daily;
    const diff=difficulty(kind,index,route,ascension);
    let id=index;
    if(rogueLike){
      id=pickProceduralChamber(diff,index,route,seed);
      if(route===1){
        const altDiff=difficulty(kind,index,0,ascension);
        const id0=pickProceduralChamber(altDiff,index,0,seed);
        if(id===id0){
          const pool=TIER_POOLS[diff.poolTier-1];
          id=pool.find(cand=>cand!==id0)??pool[0];
        }
      }
    }
    const [baseName,baseFruit,brief,opts={}]=(puzzle?puzzles:chambers)[id];
    const guardian=tower&&(index+1)%5===0;
    const risky=tower&&!guardian&&route===1;
    const leanActive=activeTraits.includes('lean');
    let name=baseName;
    if(guardian)name='Guardián P'+(index+1)+' · '+baseName;
    else if(risky)name='Riesgo +50 % · '+baseName;

    const rng=makeRng(seed,index,route,29);
    const nursery=!rogueLike&&!!opts.nursery;
    const exitBase=(opts.exit||(puzzle?[6,4,6]:[4,4,7])).slice();
    const mirrorX=rogueLike&&((seed+index+route)%2===1);
    const mirrorY=rogueLike&&exitBase[1]===4&&(Math.floor((seed>>>1)+index*3+route)%2===1);
    const point=p=>[mirrorX?8-p[0]:p[0],mirrorY?8-p[1]:p[1],p[2]];

    const fruit=baseFruit.map(p=>p.slice());
    const bounds=puzzle?(opts.bounds||[[2,3,2],[7,6,7]]):null;
    const pillars=(opts.pillars||[]).map(p=>p.slice());
    let plateBase=(opts.plates||[]).map(p=>p.slice());

    // 1. Dynamic Pillar Escalation in procedural modes
    if(rogueLike&&diff.extraPillars>pillars.length){
      const candidates=[[2,2],[6,6],[2,6],[6,2],[3,2],[5,2],[3,6],[5,6],[3,3],[5,5],[3,5],[5,3]];
      for(let i=candidates.length-1;i>0;i--){
        const j=Math.floor(rng()*(i+1));[candidates[i],candidates[j]]=[candidates[j],candidates[i]];
      }
      const protectedCols=[
        [4,4],[4,3],[5,4],[3,4],[exitBase[0],exitBase[2]],
        ...fruit.map(f=>[f[0],f[2]]),
        ...plateBase.map(p=>[p[0],p[2]])
      ];
      if(opts.pact){
        protectedCols.push([opts.pact.curse[0],opts.pact.curse[2]],[opts.pact.blessing[0],opts.pact.blessing[2]]);
      }
      for(const [cx,cz] of candidates){
        if(pillars.length>=diff.extraPillars)break;
        if(opts.gates&&(cx===2||cx===6))continue;
        if(cx===4&&cz>=3)continue;
        if(pillars.some(([px,pz])=>px===cx&&pz===cz))continue;
        if(protectedCols.some(([px,pz])=>px===cx&&pz===cz))continue;
        pillars.push([cx,cz]);
      }
    }

    // 2. Dynamic Fruit / Waypoint Escalation in procedural modes
    if(rogueLike&&diff.extraFruits>0){
      const targetFruitCount=Math.min(8,fruit.length+diff.extraFruits);
      const blockedCols=new Set(pillars.map(([px,pz])=>px+','+pz));
      const usedCells=[
        [4,4,4],[4,4,3],[5,4,4],[3,4,4],exitBase,...plateBase,...fruit,
        ...(opts.blocks||[]),
        ...(opts.pact?[opts.pact.curse,opts.pact.blessing]:[])
      ];
      const candidatePool=[];
      for(let x=1;x<=7;x++){
        if(opts.gates&&(x===2||x===6))continue;
        for(let y=2;y<=6;y++){
          for(let z=1;z<=6;z++){
            if(blockedCols.has(x+','+z))continue;
            if(x===4&&z>=4)continue; // Keep central plate/exit lane unobstructed
            const cell=[x,y,z];
            if(usedCells.some(q=>sameCell(q,cell)))continue;
            candidatePool.push(cell);
          }
        }
      }
      while(fruit.length<targetFruitCount&&candidatePool.length){
        const prev=fruit[fruit.length-1]||[4,4,4];
        const scored=candidatePool.filter(c=>!fruit.some(f=>sameCell(f,c)));
        if(!scored.length)break;
        // Prefer 3D height changes and medium spacing (Manhattan 3..8) for engaging flow
        const preferred=scored.filter(c=>{
          const dist=Math.abs(c[0]-prev[0])+Math.abs(c[1]-prev[1])+Math.abs(c[2]-prev[2]);
          return dist>=3&&dist<=8&&(diff.tier<3||c[1]!==prev[1]);
        });
        const bucket=preferred.length?preferred:scored;
        const pick=bucket[Math.floor(rng()*bucket.length)];
        fruit.push(pick);
      }
    }

    // 3. Dynamic Pressure Plate Escalation & Lean Mutation Adaptation
    let extraEclipse=false;
    if(leanActive&&rogueLike){
      plateBase=plateBase.slice(0,1);
      if(risky&&index>=2)extraEclipse=true;
    }else if(rogueLike){
      const maxSafePlates=Math.min(4,Math.max(0,fruit.length-1));
      const wantedPlates=Math.min(maxSafePlates,Math.max(plateBase.length,diff.targetPlates));
      if(wantedPlates>plateBase.length&&exitBase[0]===4&&exitBase[2]===7){
        const corridor=[];
        for(let k=0;k<wantedPlates;k++)corridor.push([4,exitBase[1],6-k]);
        const corridorClear=corridor.every(c=>
          !pillars.some(([px,pz])=>px===c[0]&&pz===c[2])&&
          !(opts.blocks||[]).some(b=>sameCell(b,c))&&
          !sameCell(c,[4,4,4])&&!sameCell(c,[4,4,3])
        );
        if(corridorClear)plateBase=corridor;
      }
    }

    // 4. Build Walls & Gates
    const walls=[], gates=[];
    if(!puzzle&&opts.gates){
      const xs=opts.gates==='left'?[2]:opts.gates==='right'?[6]:[2,6];
      for(const x of xs)for(let y=0;y<9;y++)for(let z=0;z<9;z++){
        const yMin=opts.gates==='highLow'?(x===2?4:2):3;
        const yMax=opts.gates==='highLow'?(x===2?6:4):5;
        if(y>=yMin&&y<=yMax&&z>=3&&z<=5)gates.push(point([x,y,z]));
        else walls.push(point([x,y,z]));
      }
    }

    const reserved=[[4,4,4],[4,4,3],exitBase,...fruit,...plateBase];
    const yLo=bounds?bounds[0][1]:1, yHi=bounds?bounds[1][1]:7;
    const baseWallCount=walls.length;
    for(const [x,z] of pillars)for(let y=yLo;y<=yHi;y++){
      const cell=[x,y,z];
      if(!reserved.some(q=>sameCell(q,cell)))walls.push(point(cell));
    }
    for(const b of opts.blocks||[])walls.push(point(b));

    const mappedFruit=fruit.map(point);
    const mappedExit=point(exitBase);
    const plates=plateBase.map(point);
    if(rogueLike&&!isRoomConnected(walls,[mappedExit,...mappedFruit,...plates])){
      // Safety net: revert procedural pillars if connectivity was ever compromised
      walls.length=baseWallCount;
      for(const [x,z] of opts.pillars||[])for(let y=yLo;y<=yHi;y++){
        const cell=[x,y,z];
        if(!reserved.some(q=>sameCell(q,cell)))walls.push(point(cell));
      }
      for(const b of opts.blocks||[])walls.push(point(b));
    }

    // 5. Dynamic Membrane Escalation (verified for step-by-step and extraction length invariants)
    let membraneIndices=[];
    if(!puzzle&&!leanActive){
      if(!rogueLike){
        membraneIndices=(opts.membranes||[]).slice();
      }else if(diff.tier>=3||diff.addMembranes>0){
        const maxMembranes=Math.max(0,fruit.length-plateBase.length-1);
        const baseMems=(opts.membranes||[]).filter(i=>i>=1&&i<fruit.length);
        for(const i of baseMems){
          if(membraneIndices.length<maxMembranes)membraneIndices.push(i);
        }
        const targetMems=Math.min(maxMembranes,Math.max(membraneIndices.length,diff.addMembranes));
        if(targetMems>membraneIndices.length){
          const candIndices=[];
          for(let i=1;i<fruit.length;i++){
            const f=fruit[i];
            const behindGate=opts.gates&&((opts.gates!=='right'&&f[0]<=2)||(opts.gates!=='left'&&f[0]>=6));
            if(!behindGate&&!membraneIndices.includes(i)&&!plateBase.some(p=>sameCell(p,f)))candIndices.push(i);
          }
          for(let i=candIndices.length-1;i>0;i--){
            const j=Math.floor(rng()*(i+1));[candIndices[i],candIndices[j]]=[candIndices[j],candIndices[i]];
          }
          for(const idxCand of candIndices){
            if(membraneIndices.length>=targetMems)break;
            membraneIndices.push(idxCand);
          }
        }
        membraneIndices.sort((a,b)=>a-b);
      }
    }
    const barriers=membraneIndices.map(i=>mappedFruit[i]);

    // 6. Optional Risk/Reward Pact Crystals
    let pact=null;
    if(!puzzle){
      if(opts.pact&&(!rogueLike||diff.spawnPact)){
        const cPos=point(opts.pact.curse),bPos=point(opts.pact.blessing);
        const clash=pos=>walls.some(w=>sameCell(w,pos))||gates.some(g=>sameCell(g,pos))||
          mappedFruit.some(f=>sameCell(f,pos))||plates.some(p=>sameCell(p,pos))||sameCell(mappedExit,pos);
        if(!clash(cPos)&&!clash(bPos))pact={curse:cPos,blessing:bPos};
      }else if(rogueLike&&diff.spawnPact&&rng()<0.4){
        const freePact=[];
        for(const pos of [[2,4,2],[6,4,2],[2,5,5],[6,5,5],[2,3,5],[6,3,5]]){
          const mp=point(pos);
          if(!walls.some(w=>sameCell(w,mp))&&!gates.some(g=>sameCell(g,mp))&&
             !mappedFruit.some(f=>sameCell(f,mp))&&!plates.some(p=>sameCell(p,mp))&&
             !sameCell(mp,mappedExit)&&!sameCell(mp,[4,4,4])&&!sameCell(mp,[4,4,3])){
            freePact.push(mp);
          }
        }
        if(freePact.length>=2)pact={curse:freePact[0],blessing:freePact[freePact.length-1]};
      }
    }

    const approach=(opts.approach&&opts.plates&&opts.plates.length===plateBase.length
      ? opts.approach
      : plateBase.slice().reverse()).map(point);

    const edges=[];
    if(bounds){
      for(let axis=0;axis<3;axis++)for(const a of [0,1])for(const b of [0,1]){
        const lo=bounds[0].map(n=>n-.5),hi=bounds[1].map(n=>n+.5);
        const start=lo.slice(),i=(axis+1)%3,j=(axis+2)%3;
        start[i]=a?hi[i]:lo[i];start[j]=b?hi[j]:lo[j];
        const end=start.slice();end[axis]=hi[axis];edges.push([start,end]);
      }
    }
    const riskBonus=guardian?2:risky?1.5:1;
    const eclipseActive=!puzzle&&(!!opts.eclipse||extraEclipse||(rogueLike&&diff.forceEclipse));
    const finalActive=!puzzle&&(!!opts.final||guardian||(rogue&&index===4));
    return {
      name,brief,nursery,par:opts.par||0,bounds,edges,
      roots:!puzzle&&!!opts.roots,
      fruit:mappedFruit,
      exit:mappedExit,
      walls,gates,plates,approach,barriers,
      eclipse:eclipseActive,
      pact,
      final:finalActive,
      guardian,riskBonus,
      difficulty:diff
    };
  }

  function countMedals(prefs,prefix){
    const medals=prefs?.medals||{};
    let n=0;
    for(const k of Object.keys(medals))if(medals[k]&&k.startsWith(prefix+'-'))n++;
    return n;
  }

  const skins=[
    ['jade','Jade imperial','Disponible desde el inicio',
      {jade:[.12,.46,.32],deep:[.045,.19,.17],gold:[.90,.56,.17],ivory:[.94,.82,.55],iris:[1,.71,.13],coral:[.96,.24,.33],c2d:['#b56b32','#d18a42']},
      ()=>true],
    ['amber','Ámbar solar','Completa el Sector I (nivel 6) o suma 5 000 pts totales',
      {jade:[.88,.54,.14],deep:[.36,.18,.04],gold:[1,.86,.38],ivory:[1,.92,.68],iris:[1,.36,.12],coral:[.98,.42,.18],c2d:['#b86812','#e89b2d']},
      (s,p)=>(p.campaignUnlocked||0)>=6||(s.totalScore||0)>=5000],
    ['amethyst','Amatista abisal','Resuelve 10 puzles o alcanza el Piso 5 en Torre infinita',
      {jade:[.46,.22,.72],deep:[.16,.06,.30],gold:[.56,.90,.96],ivory:[.85,.74,.98],iris:[.34,.96,.92],coral:[.94,.36,.82],c2d:['#5b2c91','#894ec9']},
      (s,p)=>(p.puzzleUnlocked||0)>=10||(s.bestTowerFloor||0)>=5],
    ['crimson','Coral volcánico','Completa Mutaciones o logra Racha ×5',
      {jade:[.78,.16,.22],deep:[.22,.05,.08],gold:[.98,.74,.24],ivory:[.96,.80,.66],iris:[1,.84,.26],coral:[1,.48,.16],c2d:['#961e2a','#d63c48']},
      s=>(s.rogueWins||0)>=1||(s.bestCombo||0)>=5],
    ['frost','Escarcha polar','Recoge 20 orbes en Supervivencia o completa el Sector III',
      {jade:[.28,.66,.86],deep:[.08,.22,.38],gold:[.88,.96,1],ivory:[.94,.98,1],iris:[.22,.96,.98],coral:[.48,.82,1],c2d:['#2f7ba8','#5cb6e5']},
      (s,p)=>(s.bestSurvivalOrbs||0)>=20||(p.campaignUnlocked||0)>=18],
    ['emerald','Víbora bioluminiscente','Consigue 15 medallas ★ en Puzles o gana en Ascensión 1+',
      {jade:[.12,.76,.48],deep:[.03,.24,.18],gold:[.64,1,.44],ivory:[.76,.98,.82],iris:[.94,1,.24],coral:[.24,1,.78],c2d:['#11945c','#29d187']},
      (s,p)=>countMedals(p,'puzzle')>=15||(s.maxAscensionWon||0)>=1],
    ['obsidian','Obsidiana real','Completa los 36 niveles de Campaña o alcanza el Piso 12 en Torre',
      {jade:[.13,.15,.19],deep:[.04,.05,.07],gold:[.98,.78,.28],ivory:[.72,.66,.54],iris:[1,.64,.16],coral:[.98,.32,.28],c2d:['#1e232c','#3a4252']},
      (s,p)=>(p.campaignCompleted||0)>=1||(s.bestTowerFloor||0)>=12],
    ['astral','Serpiente astral','Desbloquea 20 logros o alcanza el Piso 20 en Torre infinita',
      {jade:[.28,.34,.82],deep:[.08,.10,.32],gold:[.98,.66,.96],ivory:[.88,.92,1],iris:[1,.92,.44],coral:[.98,.38,.78],c2d:['#3a46b5','#6a5ee8']},
      (s,p)=>Object.keys(p.achievements||{}).length>=20||(s.bestTowerFloor||0)>=20]
  ];

  const achievements=[
    ['sector1','Explorador del dosel','Completa el Sector I de la Campaña (nivel 6)',(s,p)=>(p.campaignUnlocked||0)>=6],
    ['sector3','Entre raíces y eclipses','Completa el Sector III de la Campaña (nivel 18)',(s,p)=>(p.campaignUnlocked||0)>=18],
    ['sector5','Corazón del cubo','Completa el Sector V de la Campaña (nivel 30)',(s,p)=>(p.campaignUnlocked||0)>=30],
    ['campaign_clear','Señor del Trono de Ámbar','Completa los 36 niveles de la Campaña',(s,p)=>(p.campaignCompleted||0)>=1],
    ['campaign_medals_15','Sangre fría','Consigue 15 medallas ★ en Campaña (sin rescate)',(s,p)=>countMedals(p,'campaign')>=15],
    ['campaign_medals_36','Escama intocable','Consigue las 36 medallas ★ de la Campaña',(s,p)=>countMedals(p,'campaign')>=36],
    ['puzzle_5','Aprendiz espacial','Resuelve 5 puzles por turnos',(s,p)=>(p.puzzleUnlocked||0)>=5],
    ['puzzle_15','Geómetra del cubo','Resuelve 15 puzles por turnos',(s,p)=>(p.puzzleUnlocked||0)>=15],
    ['puzzle_30','Arquitecto supremo','Resuelve los 30 puzles por turnos',(s,p)=>(p.puzzleCompleted||0)>=1],
    ['puzzle_medals_10','Paso medido','Consigue 10 medallas ★ de ruta eficiente en Puzles',(s,p)=>countMedals(p,'puzzle')>=10],
    ['puzzle_medals_30','Perfección cúbica','Consigue las 30 medallas ★ de Puzles',(s,p)=>countMedals(p,'puzzle')>=30],
    ['rogue_win','Mutante victorioso','Completa las 5 salas de Las mutaciones',s=>(s.rogueWins||0)>=1],
    ['ascension_1','Prueba de Ascensión','Gana Las mutaciones en Ascensión 1 o superior',s=>(s.maxAscensionWon||0)>=1],
    ['ascension_3','Cazador del abismo','Gana Las mutaciones en Ascensión 3 o superior',s=>(s.maxAscensionWon||0)>=3],
    ['ascension_5','Leyenda de Ascensión V','Gana Las mutaciones en Ascensión 5',s=>(s.maxAscensionWon||0)>=5],
    ['tower_5','Primer guardián','Supera el Piso 5 en Torre infinita',s=>(s.bestTowerFloor||0)>=5],
    ['tower_10','Ascenso imparable','Supera el Piso 10 en Torre infinita',s=>(s.bestTowerFloor||0)>=10],
    ['tower_20','Cima eterna','Supera el Piso 20 en Torre infinita',s=>(s.bestTowerFloor||0)>=20],
    ['survival_15','Cosecha profunda','Recoge 15 orbes en una partida de Supervivencia',s=>(s.bestSurvivalOrbs||0)>=15],
    ['survival_35','Coloso del laberinto','Recoge 35 orbes en una partida de Supervivencia',s=>(s.bestSurvivalOrbs||0)>=35],
    ['extract_run','Retirada táctica','Extrae una partida de Supervivencia desde Pausa',s=>(s.extractions||0)>=1],
    ['combo_4','Ritmo voraz','Alcanza una Racha ×4 recogiendo orbes seguidos',s=>(s.bestCombo||0)>=4],
    ['combo_8','Frenesí perfecto','Alcanza la Racha máxima ×8',s=>(s.bestCombo||0)>=8],
    ['molt_5','Piel renovada','Usa la Gran muda (Y) 5 veces en total',s=>(s.totalMolts||0)>=5],
    ['daily_1','Expedicionario del día','Completa 1 Expedición diaria',s=>(s.dailiesCompleted||0)>=1],
    ['daily_3','Hábito estelar','Completa 3 Expediciones diarias',s=>(s.dailiesCompleted||0)>=3],
    ['orbs_250','Devorador de ámbar','Recoge 250 orbes en total entre todos los modos',s=>(s.totalOrbs||0)>=250],
    ['skins_5','Coleccionista de escamas','Desbloquea 5 aspectos distintos de serpiente',(s,p)=>Object.keys(p.unlockedSkins||{}).length>=5]
  ];

  function evaluateUnlocks(stats={},prefs={}){
    prefs.achievements=prefs.achievements||{};
    prefs.unlockedSkins=prefs.unlockedSkins||{jade:true};
    const newAchievements=[], newSkins=[];
    for(let pass=0;pass<2;pass++){
      for(const [id,name,desc,,check] of skins){
        if(!prefs.unlockedSkins[id]&&check(stats,prefs)){
          prefs.unlockedSkins[id]=true;
          newSkins.push([id,name,desc]);
        }
      }
      for(const [id,title,desc,check] of achievements){
        if(!prefs.achievements[id]&&check(stats,prefs)){
          prefs.achievements[id]=Date.now();
          newAchievements.push([id,title,desc]);
        }
      }
    }
    return {newAchievements,newSkins};
  }

  window.Expeditions={
    sectors,puzzleChapters,chambers,puzzles,traits,offers,room,
    difficulty,gatePeriodAt,dailyInfo,skins,achievements,evaluateUnlocks,countMedals
  };
})();
