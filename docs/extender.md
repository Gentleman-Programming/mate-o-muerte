# Extender el juego

Recetas para sumar contenido. En todas, el último paso es el mismo: `npm test`. Si el bot no puede terminar un nivel, es probable que tampoco se pueda jugar.

## Un nivel

Los niveles se escriben en [`src/sim/levels.js`](../src/sim/levels.js) caminando hacia la derecha. Un cursor apoya piso, y todo lo demás se ubica respecto del último tramo.

```js
() => new Builder({ id: 'l1', name: 'SELVA MISIONERA', hint: 'RECUPERÁ LA YERBA', boss: 'b1', weather: 'spores', song: 'l1' })
  .g(900).e('trooper', 860).c(700, 0, 'star')   // 900 px de piso, un soldado y una caja con medalla
  .gap(130)                                      // un pozo
  .g(700).cp(80).p(200, 105).e('sniper', 260, 105)   // checkpoint, plataforma y francotirador arriba
```

| Método | Qué pone |
|---|---|
| `g(ancho, y)` | Piso; con `y` cambia la altura desde ahí |
| `gap(ancho)`, `pool(ancho)` | Pozo, o pileta de ácido o fuego |
| `p`, `move`, `drop` | Plataforma fija, móvil o que se cae |
| `belt`, `laser`, `press`, `saw`, `spikes`, `icicle` | Cinta y trampas |
| `e(tipo, dx, alto)` | Enemigo |
| `wave(dx, grupo, …)` | Emboscada: traba la pantalla hasta vencer a todos |
| `stream(desde, hasta, tipo, …)` | Enemigos que siguen llegando |
| `c`, `barrel`, `k`, `pod` | Caja, barril, objeto suelto, cápsula voladora |
| `secret(dx, alto)` | Escondite con el mate de oro |
| `cp(dx)`, `sign(dx, texto)` | Checkpoint y cartel |

La arena del jefe se agrega sola al final. Un nivel nuevo también necesita sus cinco imágenes en `PLACES` del manifiesto, su atmósfera en `MOOD` de `render.js` y su música. Además, `LEVEL_COUNT` y `SECRET_LEVEL` asumen diez niveles y uno secreto: actualizalos.

**Medidas útiles:** un pozo de 130 px lo salta cualquiera; las plataformas van bien entre 100 y 120 px de alto.

## Un enemigo

1. **Números** en `ENEMIES` de [`data.js`](../src/sim/data.js): vida, tamaño y puntaje.
2. **Comportamiento** en `brains` de [`enemies.js`](../src/sim/enemies.js): una función `(mundo, enemigo, jugador)` que se llama en cada cuadro.
3. **Arte** en `ENEMIES` del [manifiesto](../tools/art/manifest.mjs): ocho poses en orden. La séptima es el golpe y la octava, la derrota. Sumá su altura en `slice.py`.

```js
// Avanza y dispara cada dos segundos.
guardia(w, e, p) {
  faceTo(e, p);
  e.vx = edgeAhead(w, e) ? 0 : e.face * 1.2;
  if (e.t % 120 === 0) fireAt(w, e.x, e.y - 40, angleTo(e, p), 4.5);
  fall(w, e);
},
```

## Un jefe

Igual que un enemigo, en `BOSSES` y [`bosses.js`](../src/sim/bosses.js), con seis poses: quieto, cuatro ataques y derrota.

- `pick(w, b, ['ataque1', 'ataque2'])` elige sin repetir el último.
- `w.zone({ warn, life, … })` marca una zona de peligro **antes** de que lastime. Todo golpe grande tiene que avisar.
- `rage(b)` es verdadero con menos de la mitad de la vida.
- `next: 'otroJefe'` en los datos encadena una fase más.

## Un arma o un personaje

| | Datos | Comportamiento | Arte |
|---|---|---|---|
| **Arma** | `WEAPONS` en `data.js` | `shoot()` en `player.js`, solo si no alcanza con los datos (`pierce`, `splash`, `home`) | Ícono en `ui_pickups`, proyectil en `ui_shots` y `SHOT_FRAME` en `render.js` |
| **Personaje** | `HEROES` en `data.js` | Su especial en `useSpecial()` de `player.js` | Tres hojas y un retrato; `PORTRAIT` en `game.js` y altura en `slice.py` |

## Reglas de la casa

- Dentro de `src/sim/` no se usa nada del navegador ni `Math.random`; el azar sale de `w.rng()`.
- El render lee el mundo y nunca lo cambia.
- Código y comentarios en inglés; textos del juego en español rioplatense.
- Recursos originales: nada copiado de otros juegos.
