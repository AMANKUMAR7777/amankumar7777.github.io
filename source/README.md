# Portfolio source

The live site is served from the repository root. This folder holds the source, and the build writes `index.html` and `assets/` back to the root.

```sh
cd source
npm install
npm run dev     # preview while editing
npm run build   # update the live files
```

- `src/projects.js`: project names, text, links and groups. Edit this to add or change a project.
- `src/forms.js`: the cube model for each section, and its position and angle.
- `src/scene.js`: the WebGL scene and shader.
- `src/main.js`: scroll motion, reveals and pointer effects.
- `src/style.css`: colors and layout. Change `--accent` and `--accent-side` to recolor everything, including the 3D scene.

The eight featured projects must stay in the same order as entries 2 to 9 of `FORMS` in `forms.js`.
