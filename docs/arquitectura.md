# Arquitectura

La decisión central: **la simulación no sabe que existe un navegador.** `src/sim/` recibe botones y avanza un cuadro. Todo lo demás la dibuja, la hace sonar o le pasa la entrada. Por eso un bot puede jugar el juego completo en Node en segundos.

```mermaid
flowchart LR
  I[input.js<br/>teclado, joystick, táctil] -->|botones por jugador| G[game.js<br/>pantallas y bucle]
  P[phones.js<br/>celulares, opcional] -->|botones y menú| I
  G -->|"world.step(inputs)"| W[sim/world.js<br/>simulación]
  W -->|eventos| G
  G -->|efectos y música| A[audio.js]
  G -->|mundo| R[render.js]
  G <-->|progreso| S[save.js<br/>localStorage]
  B[tests/bot.js] -->|botones| W
```

## Mapa del código

| Archivo | Responsabilidad |
|---|---|
| [`src/sim/data.js`](../src/sim/data.js) | Números: personajes, armas, enemigos, jefes |
| [`src/sim/physics.js`](../src/sim/physics.js) | Colisiones, plataformas y generador aleatorio con semilla |
| [`src/sim/player.js`](../src/sim/player.js) | Movimiento, salto giratorio, puntería, armas, especiales, muerte |
| [`src/sim/enemies.js`](../src/sim/enemies.js) | Una máquina de estados por enemigo |
| [`src/sim/bosses.js`](../src/sim/bosses.js) | Una máquina de estados por jefe |
| [`src/sim/levels.js`](../src/sim/levels.js) | Los 11 niveles, escritos con un constructor encadenado |
| [`src/sim/world.js`](../src/sim/world.js) | Une todo: proyectiles, trampas, emboscadas, cámara, fases del jefe |
| [`src/game.js`](../src/game.js) | Pantallas, HUD, historia, ranking y bucle principal |
| [`src/render.js`](../src/render.js) | Dibujo del mundo y atmósfera |
| [`src/assets.js`](../src/assets.js) | Carga del atlas y de las imágenes por nivel |
| [`src/input.js`](../src/input.js) | Teclado, joystick, táctil y celulares en un solo estado |
| [`src/phones.js`](../src/phones.js) | Sala de [celulares](celular.md): quién ocupa cada lugar, qué muestra cada teléfono y qué aprieta |
| [`src/audio.js`](../src/audio.js), [`src/songs.js`](../src/songs.js) | Sintetizador y partituras |
| [`src/font.js`](../src/font.js), [`src/save.js`](../src/save.js) | Tipografía de píxeles y guardado |

## Un cuadro

1. `requestAnimationFrame` acumula tiempo y ejecuta pasos fijos de 1/60 s. El juego corre a la misma velocidad en un monitor de 60 o de 144 Hz.
2. La pantalla activa lee la entrada. En partida, llama a `world.step(inputs)`.
3. El mundo mueve plataformas, jugadores, enemigos, proyectiles y trampas, y deja en `events` lo que pasó.
4. `game.js` convierte los eventos en sonido, carteles o cambios de pantalla.
5. `render.js` dibuja el estado. No lo modifica.

Si la pestaña se atrasa, se recuperan cinco pasos como máximo: el juego se ralentiza en lugar de dar un salto.

## Fases de un nivel

```mermaid
stateDiagram-v2
  [*] --> play
  play --> intro: el jugador entra a la arena
  intro --> boss: 2,5 segundos de presentación
  boss --> dying: vida del jefe en cero
  dying --> boss: hay otra fase
  dying --> clear: era la última
  clear --> [*]
```

## Decisiones

| Decisión | Por qué | Costo |
|---|---|---|
| Sin framework ni build | Se abre, se lee y se publica tal cual | Hay que escribir a mano lo que un motor regala |
| Simulación separada del dibujo | Se puede probar que el juego se termina | El render depende de la forma de los objetos del mundo |
| Azar con semilla | Una corrida del bot se repite igual | Dentro de la simulación nunca se usa `Math.random` |
| Cuerpos anclados a los pies | Apoyar sprites de distinto alto es trivial | Hay que recordarlo al calcular centros |
| Audio sintetizado | Pesa casi nada y es original | Componer es más artesanal |
| Imágenes por nivel | La memoria no crece con el juego | Cada carta de nivel espera su carga |

## El dibujo

De atrás hacia adelante: capa lejana, clima, niebla, capa media, haces de luz, niebla, capa cercana, mundo, personajes, proyectiles, oscuridad, primer plano y viñeta.

| Capa | Velocidad respecto de la cámara |
|---|:-:|
| Lejana | 0,10 |
| Media | 0,32 |
| Cercana | 0,62 |
| Mundo | 1,00 |
| Primer plano | 1,45 |

La capa cercana lleva un velo de color y los personajes un halo tenue. Sin eso, el fondo competía con las balas.

## Pruebas

`npm test` corre 100 pruebas con el ejecutor de Node:

| Archivo | Qué garantiza |
|---|---|
| [`completable.test.js`](../tests/completable.test.js) | Los 11 niveles se terminan con los 5 personajes |
| [`rules.test.js`](../tests/rules.test.js) | Mínimos de la consigna, ocho direcciones al girar, vidas, checkpoints, armas, escudos, hielo, cooperativo |
| [`audio.test.js`](../tests/audio.test.js) | Canciones bien formadas y audio seguro sin WebAudio |
| [`phones.test.js`](../tests/phones.test.js) | Celulares: lugares, cortes, regresos y botones a la vez. Tres de sus pruebas usan el SDK real y se saltean si no está instalado |

**Lo que no prueban:** el bot es invulnerable. Demuestra que hay camino y que cada jefe cae, no que la dificultad sea justa. El dibujo tampoco tiene pruebas automáticas.

Para probar a mano, abrí `http://localhost:8080/?debug` y usá la consola:

```js
mate.start(4, ['malena'])        // nivel 5, contando desde cero
mate.screen.world.god = true     // sin daño
```
