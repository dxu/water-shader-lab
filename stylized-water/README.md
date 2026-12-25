# Stylized water

[![One pond cut into nine stripes, each drawn in a different style](cover.jpg)](https://dxu.github.io/wobble-fx/stylized-water/)

**[Open the demo](https://dxu.github.io/wobble-fx/stylized-water/)** or [watch the video](https://x.com/wobsobby/status/2136602682790215971).

This interactive Three.js pond has nine looks: realistic, cel-shaded, ukiyo-e (Japanese woodblock prints), pixelated, bioluminescent, synthwave, lava, ice and swamp. They all run one water shader and one wave simulation. A look is only a list of settings. It builds on [realistic-water](https://github.com/dxu/wobble-fx/tree/main/realistic-water), which adds up the realistic pond one effect at a time.

## Try it

- **Pick a look.** Its settings slide to their new values while the ball and the waves keep moving.
- **Take over a look.** **Controls** opens on the same twelve sliders for every look, then the look's colors. The rest are in groups below. Pick the same look again to undo your changes.
- **Follow the caustics.** In the realistic pond they are sunlight focused on the bed. In **Cel-shaded** they rise to the surface and turn into foam. In **Synthwave** they straighten into a grid, in **Lava** they burn between slabs of rock, and in **Ice** they are cracks. Switch to **Overhead** to compare.
- **Switch layers.** The **Layers** tab turns effects on and off, so you can see which ones a look still uses. **Play breakdown** adds the realistic pond's eleven effects in order.
- Drag the ball, or tap the pond to make a splash. Drag anywhere else to orbit, and scroll or pinch to zoom.

On a keyboard, select the picture first. The arrow keys then orbit, and Space makes a splash. If your device asks for reduced motion, the camera starts still and the looks switch without a slide.

## What each slider does

| Slider | What it does | Turn it up for | Turn it down for |
| --- | --- | --- | --- |
| Transmission | How much of the bed shows through | Clear water | One flat color, like a cartoon or lava |
| Absorption | How fast the bed fades with depth | Deep or murky water | Seeing straight to the bottom |
| Reflection | How much of the sky and shore the water mirrors | Glassy water | Anything that should look drawn |
| Surface normals | How rough the water looks in the light, without moving it | Rough, realistic water | Smooth, clean shapes |
| Highlights | How bright the sparks of sunlight are | A sunny day | Flat or moody styles |
| Flow speed | How fast the swell, caustics and foam move | Restless water | Lava, or ice at zero |
| Surface caustics | Lifts the caustics from the bed to the surface | Cartoon foam, glowing cracks | Sunlight on the bottom |
| Caustic jitter | How unevenly the caustic cells are placed | Natural shapes | A straight grid |
| Floating cover | How much rock, snow or duckweed floats on top | Lava, snowy ice, a swamp | Open water |
| Contour lines | Draws a line at each step in wave height | Anything inked or printed | |
| Emission | Makes steep ripples give off light | Glowing plankton, neon | |
| Pixel size | Draws the picture in larger squares | Retro games | |

## The nine looks as recipes

Start from the realistic pond, then change the colors.

| Look | Turn up | Turn down |
| --- | --- | --- |
| Cel-shaded | Surface caustics | Transmission, reflection, surface normals, highlights |
| Ukiyo-e | Contour lines, absorption | Reflection, surface normals, highlights |
| Pixelated | Pixel size, surface caustics, absorption | Reflection, surface normals, highlights |
| Bioluminescent | Emission | Highlights |
| Synthwave | Surface caustics, emission | Caustic jitter, transmission, surface normals, highlights |
| Lava | Surface caustics, emission, floating cover | Transmission, reflection, flow speed, surface normals, highlights |
| Ice | Surface caustics, absorption, floating cover | Flow speed, reflection, surface normals |
| Swamp | Absorption, floating cover | Flow speed, surface normals, highlights |

These are the main moves. Every value of every look is in [looks.mjs](docs/looks.mjs), including the ones for the sky and the shore.

## Where to start in the code

| File | Role |
| --- | --- |
| [looks.mjs](docs/looks.mjs) | Each look: the settings it changes |
| [settings.mjs](docs/settings.mjs) | Every setting with its default, limits and hint |
| [tuning.mjs](docs/tuning.mjs) | Look buttons, settings panel and the slide between looks |
| [breakdown.mjs](docs/breakdown.mjs) | Layer switches, transitions and tour order |
| [main.mjs](docs/main.mjs) | Camera, controls and simulation clock |
| [scene.mjs](docs/scene.mjs) | The ball, light, sky, shore and water together, and how settings reach them |
| [pond.mjs](docs/pond.mjs) | Water geometry, reflection camera, color, depth, caustics and surface lighting |
| [surface.mjs](docs/surface.mjs) | What the styled looks add to the water: contour lines, sparks, plates of ice and rock, floating rock, snow and duckweed |
| [finish.mjs](docs/finish.mjs) | Lens blur, glow, film color, pixels, palette, outlines and paper |
| [waves.js](docs/waves.js), [wave-grid.mjs](docs/wave-grid.mjs) | Height grid, moving contacts and GPU simulation |
| [sheets.mjs](docs/sheets.mjs), [spray.mjs](docs/spray.mjs) | Breaking sheet geometry, droplet motion and impacts |
| [motes.mjs](docs/motes.mjs) | Embers, snow and fireflies in the air |
| [shore.mjs](docs/shore.mjs), [sky.mjs](docs/sky.mjs) | Sand, stones and reeds, and the procedural sky that lights them |
| [shared.mjs](docs/shared.mjs) | The ball's size, the sun's direction and repeatable random numbers |

To add a look, add an entry to [looks.mjs](docs/looks.mjs). List only what differs from the defaults. To add a setting, add it to [settings.mjs](docs/settings.mjs) and use its key by name in a shader. The panel, the slide and the uniforms pick it up from there.

## How the water moves

The pond uses a 481 × 481 grid of water heights. A splash pushes some cells down and lifts their neighbors. Each cell keeps moving according to its previous velocity and the height difference with its eight neighbors. The simulation takes two wave steps per tick at 60 ticks per second.

On supported hardware, Three.js runs the wave calculation on the GPU. JavaScript updates a matching grid around the pond so the ball and spray can sample the water height without waiting for a GPU readback. To run the full simulation in JavaScript, append `?solver=cpu` to the address.

**Flow speed** changes the drift of the swell, caustics and foam. Waves made by the ball and by taps keep their own speed, set by `waveSpeed` in [waves.js](docs/waves.js).

## Run it on your computer

You need Python 3 and a browser with WebGL 2 and support for floating-point render targets. Run this from the `stylized-water` folder:

```sh
python3 -m http.server 8000 --bind 127.0.0.1 --directory docs
```

Then open [127.0.0.1:8000](http://127.0.0.1:8000/). The demo is plain JavaScript and GLSL shaders, with nothing to build or install. It downloads about 4 MB, including Three.js and scans of gravel and stones.

## Credits

The example bundles [Three.js and its addons](docs/vendor/THREE-LICENSE.txt). The water and sky shaders' random numbers come from [Hash without Sine](https://www.shadertoy.com/view/4djSRW) by David Hoskins ([MIT](docs/vendor/HASH-LICENSE.txt)). The layers, arrow and source icons are from [Feather](https://feathericons.com/) by Cole Bemis ([MIT](docs/vendor/FEATHER-LICENSE.txt)).

The gravel and stone scans come from [Poly Haven](https://polyhaven.com/) and are named by asset ID in `docs/assets/`. They were simplified and packed ahead of time with [meshoptimizer](https://github.com/zeux/meshoptimizer) by Arseny Kapoulkine, and the page unpacks them with its decoder ([MIT](docs/vendor/MESHOPT-LICENSE.txt)). The sky, the reeds and the striped ball are drawn at runtime.

## License

[MIT](LICENSE)
