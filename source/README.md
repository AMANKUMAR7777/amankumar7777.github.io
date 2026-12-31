# Portfolio source

The live site is served from the repository root. This folder holds the source, and the build writes the pages and `assets/` back to the root.

```sh
cd source
npm install
npm run build
python3 -m http.server 4173 --directory ..   # then open http://localhost:4173
```

- `content.js`: every project, link and sentence. Edit this to add or change a project.
- `pages.js`: turns the content into HTML, structured data, the sitemap and the project pages.
- `src/main.js`: starts everything and connects the text widgets to the 3D objects.
- `src/director.js`: follows the scroll and decides which object is on screen, where, and how far it has melted into the next one.
- `src/ui.js`: staggered text, magnetic buttons, the cursor, the theme switch and other small interactions.
- `src/gl/core.js`: the ray marcher and the studio lighting, in GLSL.
- `src/gl/scenes.js`: the shape of each object, as a distance field.
- `src/gl/objects.js`: how each object moves by itself, under the cursor and when pressed.
- `src/gl/metal.js`: the liquid lettering. Glyphs are in `G`; every stroke is a set of springs.
- `src/gl/stage.js`: the canvas. It compiles shaders without blocking and lowers the resolution on slow graphics cards.

There is no 3D library: the whole script is about 17 KB compressed.

Add `?flat` to the address to see the version shown on devices without a graphics card. Those pictures are in `img/flat/`. The larger ones in `img/` are for search results and link previews.

An older site is kept in `archive/film/`, including its source, and the circuit-board version is in the git history at `be54f2d`. The Hard Shoulder game is in `realistic-game/` and is not touched by the build.
