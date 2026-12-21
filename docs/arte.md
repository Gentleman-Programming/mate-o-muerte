# Arte: del prompt al sprite

Las 108 imágenes se generaron con Codex CLI. Ningún sprite se dibujó a mano ni salió de otro juego.

```mermaid
flowchart LR
  M[manifest.mjs<br/>un prompt por imagen] --> G[generate.mjs<br/>8 en paralelo]
  G --> C[Codex CLI]
  C --> R[art/raw/*.png]
  R --> S[slice.py<br/>recorta, alinea, escala]
  S --> A[assets/img/*.webp<br/>assets/atlas.json]
```

## Qué hay

| Grupo | Imágenes | Contenido |
|---|:-:|---|
| Personajes | 15 | Tres hojas para cada uno de los 5: movimiento, acciones y voltereta |
| Enemigos | 13 | 8 poses cada uno |
| Jefes | 13 | 6 poses cada uno; YERMA-9000 usa tres hojas |
| Lugares | 55 | 4 capas de parallax y terreno para 11 niveles |
| Interfaz e historia | 12 | Portada, logo, retratos, íconos, efectos, proyectiles, cinco escenas y game over |

## Cambiar una imagen

1. Editá su descripción en [`tools/art/manifest.mjs`](../tools/art/manifest.mjs).
2. Borrá `art/raw/<id>.png`, si lo tenés. Esa carpeta no está en el repositorio porque pesa mucho.
3. Generá y recortá:

```bash
node tools/art/generate.mjs hero_facon     # todo lo que empiece con ese nombre
python3 tools/art/slice.py hero_facon
```

Hace falta Codex CLI con sesión iniciada, Python 3, Pillow y NumPy. Generar consume cuota de tu cuenta. Las hojas `_b` y `_spin` usan la `_a` como referencia: en un clon nuevo, regenerá las tres juntas.

> [!WARNING]
> Sin prefijo, `generate.mjs` crea **todas** las imágenes que falten en `art/raw/`. En un clon nuevo son las 108.

## Lo que aprendimos

| Problema | Solución |
|---|---|
| Un personaje cambiaba entre hojas | La primera hoja se adjunta como referencia de las otras |
| La voltereta salía con tres piernas | Hoja aparte, con la anatomía explicada; se usa una sola pose y la rota el motor |
| Facón tenía bigote en el retrato y no en el juego | El prompt no lo mencionaba. Lo que no se escribe, el modelo lo inventa distinto cada vez |
| Las poses invadían la celda vecina | El recorte busca el camino más vacío entre celdas en vez de cortar derecho |
| Los fondos mostraban la costura al repetirse | Los bordes se funden entre sí al procesarlos |
| Los fondos tapaban la acción | Capas con poco contraste, niebla entre medio y velo en la más cercana |

## Cómo recorta `slice.py`

- Separa cada hoja en celdas y limpia el polvo suelto.
- Escala según una pose de referencia, para que el personaje mida igual en todas.
- Ancla cada cuadro a los pies. La voltereta se ancla al centro, porque gira.
- Guarda sprites y terreno sin pérdida; fondos y escenas con pérdida, para que la descarga no se dispare.
