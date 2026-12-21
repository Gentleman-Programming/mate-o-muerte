# 🧉 MATE O MUERTE

Run & gun retro para el navegador, hecho para la **Gentleman Game Jam: 10 niveles, 3 vidas**.

> Año 2126. YERMA-9000, una IA que nunca entendió el amargo, se robó toda la yerba del universo.
> Alan levantó el mate en pleno stream y estaba vacío. Eso ya era personal.

![Portada](assets/img/ui_title.webp)

## Jugar

```bash
npm start        # http://localhost:8080 (no hay dependencias que instalar)
npm test         # reglas del juego, audio y un bot que termina los 11 niveles
```

Es un sitio estático con rutas relativas: se publica tal cual en GitHub Pages o en cualquier hosting.

## Controles

| Acción | Teclado | Joystick | Táctil |
|---|---|---|---|
| Moverse / apuntar | WASD o flechas | Stick o cruceta | Stick |
| Disparar | X / J | X / RT | FUEGO |
| Saltar | Z / K / Espacio | A | SALTO |
| Especial | C / L | Y | ESP |
| Cambiar de arma | V / I | B / LB | ARMA |
| Apuntar sin moverse | Shift / U | RB | |
| Pausa / silenciar | Esc, P / M | Start | II |

**De a dos:** P1 usa WASD + F, G, H, R, T. P2 usa flechas + K, L, O, I, U, o un joystick.

El salto es una voltereta: mientras girás disparás en las ocho direcciones. Abajo es cuerpo a tierra; abajo + salto te baja de la plataforma.

## Qué tiene

- **5 personajes** con vida, velocidad, salto, rasgo y especial propios: Alan, Malena, El Tano, Facón y uno secreto.
- **10 niveles y uno oculto**, cada uno con su mecánica: ventanas con francotiradores, plataformas móviles a oscuras, láseres con ritmo, buggies y viento, hielo, cintas y prensas, mutantes, gravedad reducida.
- **11 jefes** con patrones distintos. El final tiene tres fases.
- **13 tipos de enemigos**, 6 armas en dos ranuras con mejoras, y potenciadores de velocidad, escudo, energía, vida y bomba.
- Parallax de cuatro capas con niebla, haces de luz, partículas y primer plano desenfocado.
- 18 temas chiptune originales y casi 50 efectos, sintetizados en vivo con WebAudio. No hay archivos de audio.
- Cooperativo local, joystick, táctil, escenario destructible, historia, 12 logros, ranking local y código Konami. 👀
- En cada nivel hay un **mate de oro** escondido. Con cinco se abre El Quincho.

## Ficha de entrega

| | |
|---|---|
| **Nombre** | MATE O MUERTE |
| **Enlace para jugar** | _pendiente de publicar_ |
| **Repositorio** | _pendiente de publicar_ |
| **Tecnologías** | JavaScript (ES modules), Canvas 2D, WebAudio, Gamepad API. Sin framework, sin build, sin dependencias. Python + Pillow para recortar sprites. |
| **Herramientas de IA** | Gentle Shell con Claude Opus 5.6 (código, diseño, música) y Codex CLI con su generador de imágenes (todo el arte). |
| **Tiempo de desarrollo** | Alrededor de una hora y cuarto. |

## Cómo está hecho

| Carpeta | Qué hay |
|---|---|
| `src/sim/` | La simulación completa, sin nada del navegador: física, jugadores, enemigos, jefes y niveles. |
| `src/` | Render, pantallas, entrada, guardado, fuente y audio. |
| `tools/art/manifest.mjs` | El prompt de cada una de las 108 imágenes. |
| `tools/art/generate.mjs` | Genera con Codex CLI las que falten en `art/raw/`. |
| `tools/art/slice.py` | Recorta, alinea y escala todo a `assets/`. |
| `tests/` | Reglas, audio y el bot de completabilidad. |

Para rehacer un sprite: borrá su PNG de `art/raw/`, corré `node tools/art/generate.mjs <id>` y después `python3 tools/art/slice.py <id>`.
