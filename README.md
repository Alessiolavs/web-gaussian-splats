# Gaussian splats on the web

![splat](preview/splat.gif)

From your photos to a 3D scene on your website.

1. **Photos → splat:** COLMAP finds where each photo was taken, then OpenSplat trains a Gaussian splat (`.ply`).
2. **Splat → web file:** splat-transform cleans it, reduces it to about 360,000 gaussians (120,000 for phones) and compresses it to `.sog` (a few MB).
3. **On the page:** `<project-splat>` shows the scene with mouse parallax and a lens that changes on hover: wide and slightly fisheye at rest, tele with dolly-zoom compensation when you point at it.

## Quick start

```bash
# 1. put 40–150 photos of one subject in photos/
scripts/photos-to-splat.sh photos my-scene          # → work/my-scene/my-scene.ply
scripts/optimize.sh work/my-scene/my-scene.ply my-scene   # → demo/scenes/my-scene.sog (+ -mobile.sog)
```

```html
<script type="importmap">
{ "imports": {
  "three": "https://cdn.jsdelivr.net/npm/three@0.181.2/build/three.module.js",
  "@sparkjsdev/spark": "https://cdn.jsdelivr.net/npm/@sparkjsdev/spark@2.4.0/dist/spark.module.js"
} }
</script>
<script type="module" src="src/project-splat.js"></script>

<div style="position:relative;aspect-ratio:3/4">
  <project-splat src="scenes/my-scene.sog" mobile-src="scenes/my-scene-mobile.sog"
                 style="position:absolute;inset:0;display:block"></project-splat>
</div>
```

The element gets the `ready` attribute when the scene is visible, so you can show an image until then.

## Taking the photos

- One subject, walk around it in a circle (or an arc), 40–150 photos, each overlapping the previous one by about two thirds.
- Steady light, no moving people, no reflective or transparent surfaces in the centre.
- Keep focus and exposure locked; avoid motion blur. A short video split into frames also works.

## Tools

| Tool | What for | Install |
|---|---|---|
| COLMAP | camera positions | `brew install colmap` (macOS) or colmap.github.io |
| OpenSplat | training | github.com/pierotofy/OpenSplat (Apple Silicon, CUDA or CPU) |
| splat-transform | cleaning and compression | runs with `npx`, needs Node.js 18+ |

Training takes from a few minutes to an hour depending on the computer. If you can't install COLMAP/OpenSplat, train the `.ply` with a desktop app such as Brush or Postshot, or export it from a capture app, then continue from `scripts/optimize.sh`.

## Libraries

This is the only one of my resources that uses libraries: [three.js](https://threejs.org) and [Spark](https://sparkjs.dev) are needed to render the splats.

## Font

The default font is **TeX Gyre Heros**, an open-source Helvetica clone, included in `demo/fonts/` with its licence (GUST Font License, free to use and embed on the web). No commercial font is used or shipped.

## Credit

MIT licensed. If you use it, please credit the creator in your legal pages (Privacy or Impressum) with a direct link to **https://alessiolavigna.com**, for example:

> 3D scenes by [Alessio Lavigna](https://alessiolavigna.com)
