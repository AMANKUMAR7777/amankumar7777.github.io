# Portfolio source

The live site is served from the repository root. This folder holds the source, and the build writes `index.html` and `assets/` back to the root.

```sh
cd source
npm install
npm run dev     # preview while editing
npm run build   # update the live files
```

- `src/projects.js`: project names, text, subtitles, links and groups. Edit this to add or change a project.
- `src/forms.js`: the cube model for each scene, and the shot list (camera moves, lens, light angle, aperture).
- `src/scene.js`: the camera, light and render passes.
- `src/shaders.js`: cubes, wet floor, haze, depth of field, bloom and film grain.
- `src/main.js`: scroll motion, title reveals, the play button and pointer effects.
- `src/style.css`: layout and the three color grades. Each grade is one block at the top, and the 3D scene reads its colors from there.

The eight featured projects must stay in the same order as entries 2 to 9 of `FORMS` in `forms.js`.
