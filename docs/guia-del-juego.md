# Guía del juego

Todo lo que el juego no te explica. **Desde acá hay spoilers.** Los números salen de [`src/sim/data.js`](../src/sim/data.js).

[Reglas](#reglas) · [Personajes](#personajes) · [Armas](#armas) · [Potenciadores](#potenciadores) · [Niveles](#niveles) · [Enemigos](#enemigos) · [Jefes](#jefes) · [Secretos](#secretos) · [Logros](#logros)

## Reglas

- Empezás con **3 vidas**. Cada vida tiene los corazones de tu personaje.
- Un golpe saca un corazón y te deja casi 2 segundos invulnerable. Caer a un pozo también saca uno y te devuelve al último piso firme.
- Al perder una vida volvés al último checkpoint, sin el arma que tenías en la mano.
- El **combo** sube con cada enemigo y se corta si te golpean o pasás casi 3 segundos sin eliminar a nadie. Cada 6 enemigos suma un multiplicador, hasta x5.
- La barra de **especial** se carga eliminando enemigos y golpeando al jefe.
- Terminar el juego sin usar revanchas suma 50.000 puntos.
- En cooperativo, los jefes tienen 50 % más de vida. Quien queda afuera vuelve con una vida en el nivel siguiente.

## Personajes

| | Corazones | Velocidad | Salto | Saltos | Particularidad |
|---|:-:|:-:|:-:|:-:|---|
| Alan | 3 | 3,8 | 12,4 | 1 | Dispara 18 % más seguido |
| Malena | 2 | 4,7 | 11,8 | 2 | La más rápida |
| El Tano | 5 | 3,5 | 12,4 | 1 | 25 % más de daño; los golpes no lo empujan |
| Facón | 3 | 4,0 | 13,6 | 1 | Carga el especial 50 % más rápido |
| Mateo (secreto) | 4 | 4,3 | 12,6 | 2 | Dispara 10 % más seguido |

| Especial | Efecto |
|---|---|
| Refactor (Alan) | Borra las balas, que dan puntos, y daña todo lo que está en pantalla |
| 2x4 (Malena) | 5 segundos de cámara lenta para todos menos para vos |
| Parrilla (El Tano) | 5,5 segundos de escudo que devuelve las balas |
| Boleadoras (Facón) | 10 proyectiles que buscan enemigos, con 3 de daño cada uno |
| Bien cebado (Mateo) | Cura todo y acelera el disparo durante 6 segundos |

## Armas

Llevás dos. Repetir la misma la mejora hasta el nivel 3, con 22 % más de daño por nivel.

| Arma | Daño | Cuadros entre tiros | Para qué sirve |
|---|:-:|:-:|---|
| Plasma | 1 | 9 | La inicial, con munición infinita como todas |
| Abanico | 0,8 × 5 | 17 | Grupos. Suma un proyectil por nivel, hasta 7 |
| Láser | 2,6 | 19 | Atraviesa enemigos y escudos |
| Lanzallamas | 0,62 | 4 | Corto alcance, atraviesa todo |
| Lanzacohetes | 4 | 34 | Explota en área e ignora blindajes |
| Teledirigido | 1,05 | 14 | Busca solo. Desde el nivel 2 dispara de a dos |

## Potenciadores

| Potenciador | Efecto |
|---|---|
| Velocidad | 35 % más rápido durante 15 segundos |
| Escudo | Absorbe un golpe; dura 20 segundos |
| Energía | Recupera 2 corazones |
| Vida extra | Una vida más |
| Medalla | 500 puntos |

Las cápsulas con alas pasan volando: disparales para que suelten el arma. Las cajas también esconden cosas, y los barriles explotan.

## Niveles

| # | Nivel | Lo nuevo | Jefe |
|:-:|---|---|---|
| 1 | Selva Misionera | Combate básico; el terreno te enseña los controles | Yaguareté-Tek |
| 2 | Ciudad Caída | Francotiradores que se asoman a las ventanas | El Colectivo 666 |
| 3 | Cavernas de la Luz Mala | Plataformas móviles y poca luz | La Luz Mala |
| 4 | Base Yerma | Láseres con ritmo, pinchos retráctiles, torretas | Sargento Topadora |
| 5 | Desierto del Zonda | Buggies que embisten y ráfagas de viento | El Zonda |
| 6 | Cordillera Blanca | Hielo y estalactitas | Abominable Aconcagua |
| 7 | Fábrica de Polvillo | Cintas, prensas y sierras | La Prensa 3000 |
| 8 | Laboratorio Gualicho | Mutantes que se parten en bombas y piletas de ácido | Gualicho |
| 9 | Nave Nodriza | Gravedad reducida | La Reina Medusa |
| 10 | Fortaleza YERMA-9000 | Todo junto | YERMA-9000, en tres fases |
| ? | El Quincho Oculto | Corto, generoso y ridículo | Choripán Supremo |

## Enemigos

| Enemigo | Tipo | Qué hace | Cómo ganarle |
|---|---|---|---|
| Soldado | Terrestre | Corre, salta pozos y a veces frena para disparar | Cuerpo a tierra |
| Francotirador | A distancia | Marca la línea de tiro antes de disparar | Movete cuando veas la línea |
| Dron | Volador | Te sobrevuela y suelta bombas o dispara | Apuntá hacia arriba |
| Murciélago | Volador | Duerme en el techo y cae en picada | Disparale mientras duerme |
| Torreta | Fija | Cerrada recibe un cuarto del daño | Esperá que se abra, o usá láser o cohetes |
| Escudero | Terrestre | Frena los tiros de frente; embiste de cerca | Atacalo por atrás, desde arriba o con láser |
| Buggy | Vehículo | Embiste, frena, gira y dispara | Subite a una plataforma |
| Yeti | Terrestre | Salta encima y tira bolas de nieve | Alejate cuando se agacha |
| Obrero | A distancia | Mantiene distancia y tira granadas | Acercate, pero ojo con el martillo |
| Mutante | Terrestre | Escupe ácido y al morir suelta dos bombas | Eliminalo de lejos |
| Medusa | Voladora | Flota y suelta anillos de chispas | Tiene un aviso largo antes de cada anillo |
| Élite | Volador | Ráfagas y embestida con espada | Saltá cuando retrocede: ahí viene la embestida |
| Mina | Terrestre | Duerme hasta que te acercás, corre y explota | Un tiro alcanza |

## Jefes

Casi todos se enojan al bajar de la mitad de la vida: atacan más seguido o suman algo. Ninguno repite el mismo ataque dos veces seguidas al elegirlo.

| Jefe | Vida | Ataques | Consejo |
|---|:-:|---|---|
| **Yaguareté-Tek** | 135 | Salto con onda de choque, rugido en abanico, mortero de cola | Saltá la onda al aterrizar |
| **El Colectivo 666** | 175 | Carga de pared a pared, bolas de fuego que rebotan, misiles | Subite a una plataforma cuando toca bocina |
| **La Luz Mala** | 170 | Se desvanece, espiral de faroles, zarpazo, derrumbe | No la persigas: aparece lejos |
| **Sargento Topadora** | 190 | Morteros marcados, ametralladora alta y baja, embestida | Alterná agacharte y saltar |
| **El Zonda** | 170 | Sale de abajo tuyo, escupe piedras, muerde, tormenta | La arena hierve donde va a salir |
| **Abominable Aconcagua** | 250 | Puños, rocas de hielo, aliento helado | Con el aliento, arriba de una plataforma |
| **La Prensa 3000** | 270 | Pistones, metal fundido, piso electrificado | No te quedes quieto; saltá a una plataforma con el rayo |
| **Gualicho** | 210 | Saltos con ácido, vómito, estallido; pare mutantes | Se achica al perder vida |
| **La Reina Medusa** | 200 | Anillos, rayos a tres alturas, tentáculos | Mirá el orden en que avisan los rayos |
| **YERMA-9000: el trono** | 150 | Cañones, caída, drones, barrera | Con la barrera recibe 30 % del daño |
| **YERMA-9000: Desatada** | 160 | Embestida, tajos altos y bajos, salto, pilares | Es un duelo: leé la pose |
| **YERMA-9000: Núcleo** | 220 | Rayo gigante, tentáculos, espirales, núcleo abierto | Guardá el especial para cuando se abre |
| **Choripán Supremo** | 230 | Rueda y rebota, lluvia de chimichurri, pinzas | Saltalo cuando rebota contra la pared |

## Secretos

<details>
<summary><b>El personaje secreto</b></summary>

En la pantalla de inicio: ↑ ↑ ↓ ↓ ← → ← → B A. Se suma **Mateo**, el último mate vivo.

</details>

<details>
<summary><b>El nivel oculto</b></summary>

En cada uno de los diez niveles hay un **mate de oro** encerrado en un escondite con pared rompible, casi siempre arriba. Se guarda al terminar el nivel. Con cinco se abre **El Quincho Oculto**, entre los niveles 9 y 10.

</details>

## Logros

| Logro | Cómo |
|---|---|
| Primer amargo | Vencé a tu primer jefe |
| Ni un rasguño | Terminá un nivel sin recibir daño |
| En llamas | Llegá a un combo de 25 |
| Arsenal completo | Usá las seis armas |
| Brilla, brilla | Encontrá un mate de oro |
| La llave del quincho | Juntá cinco mates de oro |
| Con chimichurri | Derrotá al Choripán Supremo |
| Sin pausa | Terminá un nivel en menos de 90 segundos |
| Mate compartido | Terminá un nivel de a dos |
| Rompe todo | Destruí 60 cajas |
| Me lo contó un primo | Un secreto de otra época |
| Mate ganado | Derrotá a YERMA-9000 |

El progreso, el ranking y los logros se guardan solo en tu navegador.
