# El celular como joystick

Alguien escanea un QR y juega con su teléfono, al lado de quien usa el teclado o el joystick. También pueden jugar dos celulares, o uno solo. Usa el [SDK de Controller+](https://github.com/controller-plus/sdk/tree/v0.34.7) y es **opcional**: sin instalarlo, el juego es el de siempre.

## Usarlo

```bash
npm run celular   # una sola vez: baja el SDK y verifica cada archivo
npm start
```

Elegí **CELULAR COMO JOYSTICK** en el menú, o **DOS JUGADORES** y la tecla **C**. Después, en el teléfono:

1. Escaneá el QR con la cámara.
2. Tocá **Join in your browser**. No hace falta ninguna app.
3. Poné tu nombre y tocá **Play**.

Si no tenés cámara, entrá a controller.plus, tocá **ENTER CODE** y escribí los seis caracteres que están abajo del QR.

| En el celular | En la partida |
|---|---|
| Stick | Moverse y apuntar |
| FUEGO, o R | Disparar |
| SALTO | Saltar |
| ESPECIAL | Especial |
| ARMA, o SELECT | Cambiar de arma |
| FIJAR (L) | Apuntar sin moverse |
| START | Pausa |

En los menús aparece otro control, con una cruceta y los botones que sirven en esa pantalla.

## Quién juega con quién

| Situación | Qué pasa |
|---|---|
| Entra el primer celular | Es P2. P1 queda para el teclado, o para el joystick si hay uno solo |
| Entra otro, con el QR en pantalla | Es P1 |
| Entra uno más | Espera. Se le da un lugar desde **PAUSA**, **CELULARES** |
| La partida es de a uno | La juega quien la empezó, con teclado o con celular. Los demás celulares esperan la próxima de a dos |
| Se corta la señal | Los botones se sueltan y el juego se pausa. El lugar queda guardado cinco minutos: al volver, sigue con el mismo personaje, los mismos puntos y las mismas vidas |
| Cerró la pestaña y escanea de nuevo | Para el juego es otro celular, así que espera hasta que alguien le dé el lugar |
| Se quiere ir | **MENU** y **Disconnect** en el teléfono, o **SACAR A...** en el juego |

Nadie ocupa un lugar ajeno por su cuenta: solo lo entrega una persona desde el juego. El teclado de P2 anda siempre, con celular o sin él.

## Qué se conecta y con quién

| Cuándo | Qué pasa en la red |
|---|---|
| Al abrir el juego | No sale nada hacia otros sitios. Si no es `localhost`, la página le pregunta a su propio servidor si está el SDK. Cuando no está, eso deja un 404 en la consola |
| Al entrar a la pantalla del QR | Abre una sala en controller.plus, o en el servidor más cercano de los que publica |
| Mientras se juega | Los botones van directo del teléfono a la compu cuando se puede (WebRTC, que consulta un servidor STUN de Cloudflare). Si no, pasan por esa sala |
| Al cerrar la sala o la página | La sala se termina para todos |

Viajan los botones, el nombre que escribió cada uno y lo que muestra su control. En el navegador del juego quedan guardados la lista de servidores y el que se usó. No hay cuentas, y este juego no mide nada. El control que se abre en el teléfono es la página de controller.plus, que cuenta usos con un número al azar, sin nombres ni botones ([su política de privacidad](https://controller.plus/privacy)).

El servicio es gratis con un uso razonable y no promete estar siempre disponible. Por red permite 24 salas abiertas y 30 nuevas cada diez minutos, y cada sala dura hasta seis horas. Si no responde, el juego lo dice y ofrece reintentar. Todo lo demás sigue andando.

## Apagarlo

- **En una partida:** **CELULARES**, **CERRAR LA SALA**.
- **En tu copia:** `npm run celular -- --quitar`.
- **En un sitio publicado:** ya está apagado. La opción aparece solo donde está el SDK.

## Decisiones

| Decisión | Por qué | Costo |
|---|---|---|
| El SDK no viene en el repositorio | El juego sigue sin dependencias, y quien no lo usa no baja nada | Hay que correr un comando antes de la primera vez |
| Un commit fijo y un SHA-256 por archivo | El código que corre en tu página es el que se revisó. Si algo no coincide, no se instala nada | Actualizarlo es a mano |
| No se importa desde controller.plus | Esa copia cambia con cada versión | Si lo publicás, son unos 290 KB más |
| La sala la pone un servicio ajeno | No hay que mantener un servidor, y anda aunque el teléfono esté en otra red | Sin internet o sin controller.plus no hay celulares |
| El teléfono abre el control desde controller.plus | No se instala nada | Esa parte no queda fija: siempre es la última versión, y sus carteles están en inglés |

## Publicarlo con el juego

`vendor/controller-plus/` está en `.gitignore`. Para que tu sitio ofrezca celulares, subí también esa carpeta, con su `LICENSE.md`:

```bash
npm run celular
git add -f vendor/controller-plus
```

**Licencia:** el SDK no es MIT. Es de All Blue LLC, con la *Controller+ SDK Integration License 0.1*. Deja usarlo, modificarlo y distribuirlo dentro de juegos, también comerciales, sin pagar y conservando la licencia y los avisos. No da derechos sobre el servicio ni sobre la marca, y no tiene garantía. El juego sigue siendo MIT.

## Cambiar la versión

1. Revisá qué cambió en el SDK y bajá esa versión a una carpeta, por ejemplo `../sdk`.
2. Cambiá `VERSION` y `COMMIT` en [`tools/celular.mjs`](../tools/celular.mjs).
3. Rehacé las huellas de la misma lista de archivos: la licencia, `relay-host.mjs` y lo que importa.

   ```bash
   cut -c67- tools/celular.sha256 | (cd ../sdk && xargs sha256sum) > celular.tmp && mv celular.tmp tools/celular.sha256
   ```

4. Instalalo sin internet con `npm run celular -- --desde ../sdk` y corré `npm test`: con el SDK instalado, una sesión real de teléfono juega contra la simulación.
