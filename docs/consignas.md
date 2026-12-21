# Consignas de la jam

Cada requisito y dónde está resuelto.

## Obligatorias

| Consigna | Cómo se cumple | Dónde |
|---|---|---|
| Run & gun 2D, retro, en el navegador | Pixel art en Canvas 2D, sin instalar nada | [`src/`](../src) |
| Universo original | Personajes, historia, arte y música propios | [Arte](arte.md), [Audio](audio.md) |
| 3 personajes o más, distintos | 4 y uno secreto, con vida, velocidad, salto, rasgo y especial propios | [`data.js`](../src/sim/data.js) |
| Animaciones de movimiento, salto, disparo, daño y muerte | 25 poses por personaje | [`assets/img/`](../assets/img) |
| Correr, saltar, agacharse, disparar en varias direcciones | Ocho direcciones, también girando en el aire | [`player.js`](../src/sim/player.js) |
| Tres vidas, invulnerabilidad y checkpoints | Las tres, con pruebas | [`rules.test.js`](../tests/rules.test.js) |
| 5 armas o más | 6, con mejoras | [Armas](guia-del-juego.md#armas) |
| Potenciadores de velocidad, protección y vida | Esos tres, más energía | [Potenciadores](guia-del-juego.md#potenciadores) |
| 10 niveles con ambientación y mecánica nueva | 10 y uno oculto | [Niveles](guia-del-juego.md#niveles) |
| 8 tipos de enemigos o más: terrestres, voladores y a distancia | 13 | [Enemigos](guia-del-juego.md#enemigos) |
| Un jefe por nivel, con patrón propio | 11 | [Jefes](guia-del-juego.md#jefes) |
| Jefe final con tres fases | Trono, duelo y núcleo | [`bosses.js`](../src/sim/bosses.js) |
| Inicio, selector, instrucciones, HUD, pausa, game over, victoria y ranking | Todas | [`game.js`](../src/game.js) |
| Música retro, música de jefes, efectos y silencio | 18 temas, dos de jefes; tecla M o menú Sonido | [Audio](audio.md) |
| Funciona completo y se puede terminar | Un bot termina los 11 niveles con los 5 personajes | [`completable.test.js`](../tests/completable.test.js) |

## Puntos extra

| Extra | Cómo |
|---|---|
| Cooperativo local | Dos en un teclado, o con joysticks |
| Joystick | Gamepad API, en menús y partida |
| Celulares | Stick y botones táctiles |
| Escenario destructible | Cajas, barriles y paredes de los escondites |
| Secretos y nivel oculto | Diez mates de oro y El Quincho |
| Logros | Doce |
| Historia y cinemáticas | Introducción y final ilustrados, con frases de cada personaje |
| Código Konami | Con sorpresa 👀 |

## Lo que falta probar

- **Joystick y táctil** se verificaron con eventos simulados, no con dispositivos físicos.
- **La dificultad** se midió con un bot, no con jugadores.

Si algo falla en tu control o tu teléfono, [abrí un issue](https://github.com/Gentleman-Programming/mate-o-muerte/issues) con el modelo y el navegador.
