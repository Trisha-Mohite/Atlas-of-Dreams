# Pinterest Thing

This is a small React/Vite practice project for turning a dream-content dataset into a generated, interactive SVG visualization inspired by the reference poster.

![Reference image: rounded colorful connected outline shapes](docs/reference-image.png)

## What The App Does

- Each shape represents a dream-content theme.
- Shape area is based on how often that theme appears in the source norms.
- Shape color is based on dream category.
- The layout is generated from a 2D grid.
- Borders are rounded, pink-to-purple, and softly glowing.
- Hovering inside a shape shows a tooltip with theme, category, prevalence, sleep window, REM estimate, and recall benchmark.

## Tech

- React
- Vite
- D3
- SVG
- A custom grid-growth layout algorithm

## Data Notes

The dream-content themes are based on the Hall/Van de Castle dream-content norms archived by UCSC DreamBank. Sleep-stage and recall-context fields are included as compact study-style context inspired by dream-recall research and the DREAM sleep-mentation database.

## Run It In VS Code

1. Open VS Code.
2. Choose `File > Open Folder`.
3. Open this folder:

   ```text
   C:\Users\trish\Documents\Codex\2026-05-27\hi
   ```

4. Open the VS Code terminal with `Terminal > New Terminal`.
5. Install the packages:

   ```sh
   npm install
   ```

   If PowerShell says running scripts is disabled, use this instead:

   ```sh
   npm.cmd install
   ```

6. Start the local dev server:

   ```sh
   npm run dev
   ```

   Or, if PowerShell blocked `npm`, run:

   ```sh
   npm.cmd run dev
   ```

7. Open the local URL Vite prints, usually:

   ```text
   http://localhost:5173
   ```

## Optional pnpm Version

If you want to use `pnpm`, install it first:

```sh
npm install -g pnpm
```

Then run:

```sh
pnpm install
pnpm dev
```

## Build

```sh
npm run build
```

## How The Code Works

The main code is in `src/main.jsx`.

1. The fake book rows are grouped with D3.
2. Each book type gets a target number of grid cells.
3. A 2D grid starts with one seed cell per book type.
4. Each region grows into nearby empty cells until its target size is reached.
5. The renderer traces the outside edge of every connected region.
6. Corners are rounded with SVG quadratic curves.
7. SVG draws a soft halo path, a visible outline path, and an invisible hover path.

The styling lives in `src/styles.css`.

## Practice Changes To Try

- Change prevalence values in `dreamRows` and watch the shapes resize.
- Change `categoryColors` to make a new pink-purple palette.
- Change `cols`, `rows`, or `cell` to alter the grid density.
- Change `cornerRadius`, `halo`, or `outline` styles to tune the poster look.
