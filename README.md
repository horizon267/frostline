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

This writes a static site to `dist/`. You can host it on GitHub Pages, Netlify, Vercel or any static host.

## Where things live

- `index.html`: page sections and text
- `src/style.css`: typography, header, progress bar, reveal animations
- `src/main.js`: the 3D scene
  - `camPath` / `lookPath`: the camera's flight path, one point per section
  - `SKY_LIGHT` / `SKY_DEEP` / `SKY_END`: how the colors change as you scroll
  - The crystal, shards, terrain and snow are each in their own block
