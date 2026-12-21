# Audio

No hay un solo archivo de sonido en el repositorio. [`src/audio.js`](../src/audio.js) es un sintetizador chico sobre WebAudio y [`src/songs.js`](../src/songs.js) son partituras en texto: 18 temas y 49 efectos.

## Una canción es texto

Cada carácter es una semicorchea. Los números son grados de la escala, relativos al acorde del compás:

| Símbolo | Significado |
|---|---|
| `1` a `9` | Grado de la escala; `8` es la octava |
| `a` | Décima |
| `-` | Sostiene la nota |
| `.` | Silencio |
| `X` / `x` | Golpe de percusión fuerte o suave |

Un tema se define así:

```js
score(150, 64, 'minor', 'milonga', 'reed', '1671 1645 3471 6475 …', `melodía…`)
//    bpm  tónica  escala   ritmo      timbre  acordes, uno por compás
```

El ritmo aporta bajo, arpegios y batería. Hay ocho: milonga, drive, chacarera, march, gallop, machine, orbit y cumbia. Por eso la selva suena a milonga, la caverna a chacarera y el quincho a cumbia.

## El camino de la señal

```mermaid
flowchart LR
  M[Música] --> V[Volumen general]
  M --> E[Eco] --> M
  F[Efectos] --> V
  V --> C[Compresor] --> L[Limitador] --> P[Parlantes]
```

- **Secuenciador con anticipación:** agenda las notas un poco antes de que suenen, así un tirón del juego no corta la música.
- **Limitador:** varias explosiones juntas pasaban del máximo y distorsionaban. Ahora el pico medido queda en 0,94 sobre 1.
- **Arranque con un gesto:** los navegadores bloquean el sonido hasta la primera tecla o toque.
- **Pestaña oculta:** el juego se pausa y la música se calla.

## Sumar un tema o un efecto

1. **Tema:** agregá una entrada en `songs` y usá su nombre en `song` o `bossSong` del nivel.
2. **Efecto:** agregá una entrada en `sounds` de `audio.js`. Cada capa es `[onda, desde, hasta, duración, volumen, retraso]`.
3. Desde la simulación se dispara con `w.sfx('nombre')`.
4. Corré `npm test`: revisa que cada tema tenga compases completos, canales alineados y notas válidas.
