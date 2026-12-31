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
- `src/layout.js`: where each stop sits on the board, and the route of the signal between them.
- `src/board.js`: routes the copper and places the small parts.
- `src/stations.js`: the working component for each project.
- `src/world.js`: lights, camera shots and quality levels.
- `src/fx.js`: depth of field and tone mapping.
- `src/masks.js`: the five board colors.

Add `?flat` to the address to see the version shown on devices without a graphics card. Those pictures are in `img/flat/`, and the project pages use the ones in `img/`.

The previous site is kept in `archive/film/`, including its source. The Hard Shoulder game is in `realistic-game/` and is not touched by the build.
