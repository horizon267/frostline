# Frostline

A scroll-driven WebGL demo site: a glass crystal with a glowing core sits in a frozen landscape, and the camera flies around it as you scroll, going from pale daylight down into the dark.

Built with [three.js](https://threejs.org) and [Vite](https://vite.dev). There are no other dependencies.

## Run it

```bash
npm install
npm run dev
```

## Build for deployment

```bash
npm run build
```

This writes a static site to `dist/`. You can host it on any static host.

## Live site

Every push to `main` is deployed to GitHub Pages by `.github/workflows/deploy.yml`, at https://horizon267.github.io/frostline/. Pages must be set to deploy from **GitHub Actions** (Settings → Pages → Source).

## Where things live

- `index.html`: page sections and text
- `src/style.css`: typography, header, progress bar, reveal animations
- `src/main.js`: the 3D scene
  - `camPath` / `lookPath`: the camera's flight path, one point per section
  - `SKY_LIGHT` / `SKY_DEEP` / `SKY_END`: how the colors change as you scroll
  - The crystal, shards, terrain and snow are each in their own block
