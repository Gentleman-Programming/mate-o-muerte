# MATE O MUERTE — Gentleman Game Jam run & gun
Objective: original 2D browser run & gun, 10 levels, 3 lives, all art generated through Codex CLI. Branch: `feat/game`. Delivery: local commits, `ask-on-risk`; push/deploy are the user's decision.
Stack: vanilla ES modules + Canvas 2D + WebAudio, no build step, no runtime dependency. Tests: `npm test` (node --test). Run: `npm start`.

## Specs
- S1 Style: "Videojuego 2D de desplazamiento lateral (Run & Gun)." "Estética retro, pixel art de 8 o 16 bits." "Ambientación, personajes y universo originales." "Jugable desde el navegador."
- S2 Characters: "Mínimo **3 personajes seleccionables**." "Cada personaje debe tener habilidades, atributos y apariencia diferentes." "Animaciones de movimiento, salto, disparo, daño y muerte."
- S3 Mechanics: "Correr, saltar y agacharse." "Disparar en múltiples direcciones." "Plataformas y obstáculos." "Sistema de colisiones." "Tres vidas por partida." "Invulnerabilidad temporal al recibir daño." "Checkpoints."
- S4 Weapons, at least five: "Disparo convencional." "Disparo múltiple." "Láser." "Lanzallamas." "Lanzacohetes." "Además, deberán existir potenciadores de velocidad, protección y vidas adicionales."
- S5 Levels: "Cada nivel debe tener una ambientación diferente y agregar alguna dificultad o mecánica nueva." 1 Selva "Introducción y combate básico"; 2 Ciudad destruida "Enemigos desde edificios"; 3 Cavernas "Plataformas móviles"; 4 Base militar "Trampas y torretas"; 5 Desierto "Vehículos enemigos"; 6 Montaña nevada "Superficies resbaladizas"; 7 Fábrica "Cintas transportadoras"; 8 Laboratorio "Enemigos mutantes"; 9 Nave espacial "Gravedad reducida"; 10 Fortaleza final "Combate definitivo". "Las ambientaciones son orientativas. ¡Sean creativos!"
- S6 Enemies: "Mínimo 8 tipos de enemigos con comportamientos diferentes." "Enemigos terrestres, voladores y a distancia." "**Un jefe al final de cada nivel.**" "Cada jefe debe tener un patrón de ataque diferente." "El jefe final debe tener al menos tres fases."
- S7 UI: "Pantalla de inicio." "Selector de personajes." "Instrucciones y controles." "HUD con vidas, arma, puntuación y nivel." "Menú de pausa." "Pantalla de Game Over." "Pantalla de victoria." "Ranking local de puntuaciones."
- S8 Sound: "Música de estilo retro." "Efectos de sonido para disparos, explosiones, saltos y daño." "Música especial para los jefes." "Posibilidad de silenciar el juego."
- S9 Rules: "No se permite descargar un juego terminado y modificarlo." "No se permite copiar personajes, mapas, música ni recursos originales de otros videojuegos." "El juego debe ser completamente funcional y poder terminarse."
- S10 Extras: "Multijugador cooperativo local." "Compatibilidad con joystick." "Compatibilidad con dispositivos móviles." "Escenarios destructibles." "Secretos y niveles ocultos." "Sistema de logros." "Cinemáticas e historia." "Código Konami con alguna sorpresa original. 👀"
- S11 Delivery sheet: "Nombre del videojuego." "Enlace para jugar directamente desde el navegador." "Repositorio de GitHub." "Tecnologías utilizadas." "Herramientas de IA utilizadas." "Tiempo de desarrollo."
- S12 Art: "vamos a crear los personajes, backgrounds, assets y demsa utilizando codex cli, quiero que los backgrounds sean parallax estilo hollow knight para poder brindar profundidad"
- S13 Poses: "pide a cada personaje una postura diferente para cada accion que tenga que emitir, ademas de eso para cada jefe lo mismo"
- S14 Jump: "para el salto vamos a hacerlo exactamente como el contra de super family que uno giraba y mientras estaba en el giro podia elegir las direcciones para disparar"
- S15 Alan: "uno de los personajes tiene que ser... yo, fijate la imagen de referencia" — dark swept hair, big handlebar moustache, stubble, pale blue eyes, dangling earring, black over-ear headphones around the neck, black T-shirt with a white chest band.
- S16 Replay: "Si lo juego, pierdo las tres vidas y quiero volver a empezar, hicieron las cosas bien."

## Tasks
- T1 (S12, S13, S15) Codex art pipeline: manifest, generator, slicer. inline — done, 59af849
- T2 (S3, S4, S14) Engine, player, weapons, collisions + tests. inline — done, b21e2b0
- T3 (S5, S6) Enemies, bosses, 10 levels + secret level. inline — done, b21e2b0
- T4 (S7, S10, S16) Screens, HUD, story, ranking, achievements, Konami, co-op, gamepad, touch. inline — done, f1bafec + the readability commit after it
- T5 (S8) Chiptune music + SFX synth. inline — done, b21e2b0, levels and limiter in f1bafec
- T6 (S9) Completability bot test, browser playtest, balance. inline — done, b21e2b0 (bot), f1bafec (balance)
- T7 (S11) README and delivery sheet. inline — done, the README commit; public links in the README

## Log
- L1 2026-12-21 User request, verbatim: "gentle hermoso de mi vida, vamos a hacer una locura!!!" + the "Gentleman Game Jam: 10 niveles, 3 vidas" brief (its requirements are quoted verbatim in S1–S11) + "para esto te voy a explicar como lo vamos a hacer, vamos a crear los personajes, backgrounds, assets y demsa utilizando codex cli, quiero que los backgrounds sean parallax estilo hollow knight para poder brindar profundidad. Para poder hacer los movimientos pide a cada personaje una postura diferente para cada accion que tenga que emitir, ademas de eso para cada jefe lo mismo. Y para el salto vamos a hacerlo exactamente como el contra de super family que uno giraba y mientras estaba en el giro podia elegir las direcciones para disparar". Judging: gameplay 30, compliance 20, creativity 15, visuals 15, technical 10, audio 10.
- L2 2026-12-21 User: "uno de los personajes tiene que ser... yo, fijate la imagen de referencia" (photo attached in chat).
- L3 Decision (assumption): original name MATE O MUERTE instead of anything using the Contra trademark; universe: an alien AI empire steals the last yerba mate of the galaxy.
- L4 2026-12-21 User, about Alan's tucked jump ball: "este esta raro, tiene tres piernas". Fix: dedicated `hero_*_spin` sheets (3 variants, explicit two-leg anatomy); the jump uses them instead of cell 12 of `_a`.
- L5 Context backstop fired: T5 (audio) and the slicer half of T1 go to two parallel workers; engine, levels and render stay inline.
- L6 2026-12-21 User, about spin variant 2 (upside down): "aca lo mismo la pierna". The game uses only variant 1 of each `hero_*_spin`, rotated by the engine.
- L7 2026-12-21 User, about the middle column of the spin sheets: "en todsa estas estan mal". Slicer exports only variant 1.
- L8 2026-12-21 User: "fijate que las imagenes no entran en cuadro, ej: cuando muestras el personaje y su frase al iniciio de cada nivel no entra , lo mismo en las animaciones de entrada y demas, llega un momento como cuando aparece le personaje villano que ni se ve". Fix: whole portraits and pictures (drawFit, 3:2 slides), boss banner moved off the boss, title art recomposed.
- L9 2026-12-21 User, about the victory screen: "aca no se ve bien la letra con el fondo". Fix: solid panels behind victory/game over text, full font outline, HUD plates.
- L10 Evidence: `npm test` 83/83; the browser starts all 11 levels and their boss intros with no runtime errors; the bot finishes 11/11 levels on 6 seeds; offline audio render peaks at 0.94. Gamepad and touch were checked with simulated events only, not on real hardware; difficulty was measured with a bot, not with people.
- L11 Slices: every commit is past the ~400-line slice (new game from scratch); the delivery shape is chosen when publishing.
- L12 2026-12-21 User: "lo unico para corregirte, el gaucho en sus assets no tiene bigote jaja". Cause: the Facon prompt never named the moustache, so only the portrait and the pictures had it. Fix: prompt corrected and `hero_facon_a`, `_b` and `_spin` generated again.
- L13 2026-12-21 User: "subilo a un repo publico en la org de gentleman programming y hace la mejor documentacion posible". Delivery: `feat/game` fast-forwarded into `main`, public repo `Gentleman-Programming/mate-o-muerte`, GitHub Pages from `main`.
- L14 2026-12-21 User: "agregale los tags para que aparezcan en el gentle hub de gentlemanprogramming.com". Evidence: the hub's "Bring your work" section asks for the `gentle-hub-project` topic on community projects; `gentle-shell-package` is only for Shell resources.
- L15 (user): "ok, genera un video trailer para el juego y quiero que hagas un post para cada red promocionando el juego con link al mismo en comentarios, adjuntando el vidoe trailer"; "y metele mit"; "las letras no se leen bien sobre las imagenes"; "genial ! vamos con eso". Outcome: MIT license; 53 s trailer (horizontal and vertical); published on X, YouTube, LinkedIn, Instagram and TikTok with the game link in a comment.
