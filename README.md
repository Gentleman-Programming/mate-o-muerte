<div align="center">

![MATE O MUERTE](docs/img/portada.jpg)

# 🧉 MATE O MUERTE

**Run & gun retro para el navegador: 10 niveles, 3 vidas y una galaxia sin yerba.**

### [▶ JUGAR AHORA](https://gentleman-programming.github.io/mate-o-muerte/)

Sin instalar nada · Teclado, joystick o celular · De a uno o de a dos

</div>

> Año 2126. YERMA-9000, una IA que nunca entendió el amargo, se robó toda la yerba del universo.
> Alan levantó el mate en pleno stream y estaba vacío. **Eso ya era personal.**

![Partida: selva, desierto, nave y jefe final](docs/img/partida.gif)

Hecho para la **Gentleman Game Jam: 10 niveles, 3 vidas**. Código, arte, música y universo originales.

## Cómo se juega

| Acción | Teclado | Joystick | Táctil |
|---|---|---|---|
| Moverse y apuntar | Flechas o WASD | Stick o cruceta | Stick |
| Disparar | X / J | X / RT | FUEGO |
| Saltar | Z / K / Espacio | A | SALTO |
| Especial | C / L | Y | ESP |
| Cambiar de arma | V / I | B / LB | ARMA |
| Apuntar sin moverse | Shift / U | RB / LT | — |
| Pausa | Esc / P | Start | II |
| Silenciar | M | — | — |

**De a dos:** P1 usa WASD + F (tiro), G (salto), H (especial), R (arma). P2 usa flechas + K, L, O, I, o un joystick.

**Con el celular:** P2 también puede escanear un QR y jugar desde su teléfono. Es opcional y se instala con un comando: [cómo funciona](docs/celular.md).

Tres cosas que conviene saber:

1. **El salto es un ataque.** Mientras girás en el aire disparás en las ocho direcciones y sos un blanco más chico.
2. **Abajo es cuerpo a tierra.** Muchas balas pasan por arriba. Abajo + salto te baja de la plataforma.
3. **Repetir arma la mejora.** Juntá la misma dos veces y sube de nivel. Si perdés una vida, perdés solo la que tenés en la mano.

¿Perdiste las tres vidas? Un botón y estás de vuelta en el mismo nivel.

## Elegí quién ceba

![Selector de personajes](docs/img/personajes.jpg)

| Personaje | Vida | Rasgo | Especial |
|---|:-:|---|---|
| **Alan**, el Gentleman | 3 | Gatillo rápido | **Refactor**: borra las balas y golpea toda la pantalla |
| **Malena**, la Voltio | 2 | Doble salto, la más veloz | **2x4**: el mundo baila en cámara lenta |
| **El Tano**, el Yunque | 5 | Más daño, no retrocede | **Parrilla**: escudo que devuelve las balas |
| **Facón**, el Gaucho | 3 | Salto alto, especial más rápido | **Boleadoras**: diez que buscan enemigos |
| **???** | 4 | Secreto | Hay un código que conocés de memoria 👀 |

## Diez mundos y uno escondido

![Los diez niveles, el modo cooperativo y un lugar que tenés que encontrar](docs/img/niveles.jpg)

Cada nivel suma una mecánica: ventanas con francotiradores, plataformas a oscuras, láseres con ritmo, buggies y viento, hielo, cintas y prensas, mutantes, gravedad reducida. Todos terminan con un jefe distinto, y el último tiene tres fases.

![Nueve de los jefes](docs/img/jefes.jpg)

La [guía del juego](docs/guia-del-juego.md) tiene armas, enemigos y patrones de cada jefe. **Tiene spoilers.**

## Correrlo en tu máquina

Necesitás Node.js 20.11 o más nuevo. No hay dependencias ni build.

```bash
git clone https://github.com/Gentleman-Programming/mate-o-muerte.git
cd mate-o-muerte
npm start     # http://localhost:8080
npm test      # 100 pruebas, incluido un bot que termina los 11 niveles
```

Es un sitio estático con rutas relativas: para publicarlo alcanza con subir la carpeta.

## Por dentro

| | |
|---|---|
| **Juego** | JavaScript con ES modules, sin framework ni dependencias |
| **Gráficos** | Canvas 2D a 960×540, parallax de cuatro capas, niebla, luces y partículas |
| **Sonido** | WebAudio: 18 temas y 49 efectos sintetizados en vivo, sin archivos de audio |
| **Arte** | 108 imágenes generadas con Codex CLI y recortadas con Python |
| **Pruebas** | La simulación corre en Node sin navegador, y un bot la juega entera |

| Documento | Para qué |
|---|---|
| [Guía del juego](docs/guia-del-juego.md) | Armas, enemigos, jefes, secretos y logros |
| [El celular como joystick](docs/celular.md) | Instalarlo, quién juega con quién, qué se conecta y cómo apagarlo |
| [Arquitectura](docs/arquitectura.md) | Cómo está armado el código y por qué |
| [Arte](docs/arte.md) | Del prompt al sprite: cómo se generó cada imagen |
| [Audio](docs/audio.md) | Cómo se escribe una canción con texto |
| [Extender el juego](docs/extender.md) | Sumar niveles, enemigos, jefes, armas o personajes |
| [Consignas de la jam](docs/consignas.md) | Cada requisito y dónde está resuelto |

## Ficha de entrega

| | |
|---|---|
| **Nombre** | MATE O MUERTE |
| **Jugar** | <https://gentleman-programming.github.io/mate-o-muerte/> |
| **Repositorio** | <https://github.com/Gentleman-Programming/mate-o-muerte> |
| **Tecnologías** | JavaScript, Canvas 2D, WebAudio, Gamepad API. Python con Pillow y NumPy para recortar sprites |
| **Herramientas de IA** | Gentle Shell con Claude Opus 5.6 (código, diseño y música) y Codex CLI (todo el arte) |
| **Tiempo de desarrollo** | Alrededor de una hora y cuarto, sin contar esta documentación |

## Licencia

[MIT](LICENSE).

---

<div align="center">

Hecho por [Gentleman Programming](https://github.com/Gentleman-Programming). Ahora te toca cebar. 🧉

</div>
