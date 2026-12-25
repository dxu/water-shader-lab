# Realistic water

[![An orange and white ball floats in a forest pond next to a splash](cover.jpg)](https://dxu.github.io/wobble-labs/realistic-water/)

**[Open the demo](https://dxu.github.io/wobble-labs/realistic-water/)** or [watch the video](https://x.com/wobsobby/status/2135856472932368562).

This interactive Three.js pond starts as a flat blue surface and becomes realistic water, one effect at a time. Every effect has a switch, so you can see what it adds.

## Try it

- Press **Play breakdown** to add the eleven effects in order. Pause to study one while the ball and water keep moving. If you switch a layer by hand, the breakdown stays at that point.
- Open **Layers** to switch single effects. **Show all** brings the complete pond back.
- Drag the ball, or tap the pond to make a splash.
- Drag anywhere else to orbit, and scroll or pinch to zoom. The buttons at the bottom return to the guided views.

On a keyboard, select the picture first. The arrow keys then orbit, Space makes a splash, and Escape leaves the breakdown or closes the panel. If your device asks for reduced motion, the camera starts still and the layers switch without fades.

## What each layer does

- **Transparency and absorption**. The first reveals the bed. The second attenuates red more strongly than green or blue with distance through water. Try looking straight down.
- **Reflections and Fresnel**. A mirrored camera draws the forest and ball into a texture. Fresnel gives that texture more weight near grazing angles. Compare Shoreline with Overhead.
- **Waves and refraction**. Moving vertices give crests a silhouette. The slopes distort the reflection and shift the sample of the underwater scene. Switch off refraction while tapping the pond.
- **Caustics**. The bright paths on the rocks follow the warped edges of moving Voronoi cells. This approximates focused light without tracing rays through every wave.
- **Fine ripples and sunlight**. Surface angles vary at a smaller scale than the wave grid. The fine detail includes the curved waterline around the ball. Sunlight adds glints and shafts through the trees.
- **Foam and spray**. Foam follows aerated water. Spray includes both the rising sheet and the droplets that separate from it. Tap again after switching each layer.

Fresnel affects reflections. Absorption, refraction and caustics affect the view through the surface. Hiding a parent disables its associated switches and remembers their settings. The simulation still advances when its visible layers are hidden.

## How the water moves

The pond uses a 481 × 481 grid of water heights. A splash pushes some cells down and lifts their neighbors. Each cell keeps moving according to its previous velocity and the height difference with its eight neighbors. The simulation takes two wave steps per tick at 60 ticks per second.

On supported hardware, Three.js runs the wave calculation on the GPU. JavaScript updates a matching grid around the pond so the ball and spray can sample the water height without waiting for a GPU readback. To run the full simulation in JavaScript, open [the CPU version](https://dxu.github.io/wobble-labs/realistic-water/?solver=cpu) or append `?solver=cpu` locally.

## Where to start in the code

| File | Role |
| --- | --- |
| [breakdown.mjs](docs/breakdown.mjs) | Labels, switches, transitions and tour order |
| [main.mjs](docs/main.mjs) | Scene, camera, floating ball, controls and simulation clock |
| [pond.mjs](docs/pond.mjs) | Water geometry, reflection camera, color, depth, surface lighting and composition |
| [waves.js](docs/waves.js), [wave-grid.mjs](docs/wave-grid.mjs) | Height grid, moving contacts and GPU simulation |
| [sheets.mjs](docs/sheets.mjs), [spray.mjs](docs/spray.mjs) | Breaking sheet geometry, droplet motion and impacts |
| [land.mjs](docs/land.mjs), [trees.mjs](docs/trees.mjs), [undergrowth.mjs](docs/undergrowth.mjs) | Scanned and procedurally placed scenery |

To change the wave speed, edit `waveSpeed` in [waves.js](docs/waves.js). It feeds both calculations. To change how the surface catches light, edit the water shaders in [pond.mjs](docs/pond.mjs). The layer switches control the image, so hiding an effect can leave its simulation running.

## Run it on your computer

You need Python 3 and a browser with WebGL 2 and support for floating-point render targets. Run this from the `realistic-water` folder:

```sh
python3 -m http.server 8000 --bind 127.0.0.1 --directory docs
```

Then open [127.0.0.1:8000](http://127.0.0.1:8000/). The demo is plain JavaScript and GLSL shaders, with nothing to build or install. It loads about 46 MB of scans, textures and lighting data.

## Credits

The example bundles [Three.js and its addons](docs/vendor/THREE-LICENSE.txt). The scanned models were simplified and packed ahead of time with [meshoptimizer](https://github.com/zeux/meshoptimizer) by Arseny Kapoulkine, and the page unpacks them with its decoder ([MIT](docs/vendor/MESHOPT-LICENSE.txt)). The water shader's random numbers come from [Hash without Sine](https://www.shadertoy.com/view/4djSRW) by David Hoskins ([MIT](docs/vendor/HASH-LICENSE.txt)). The layers, arrow and source icons are from [Feather](https://feathericons.com/) by Cole Bemis ([MIT](docs/vendor/FEATHER-LICENSE.txt)).

The forest lighting is [Mossy Forest by Greg Zaal](https://polyhaven.com/a/mossy_forest). Close trees use parts of [Fir Tree 01](https://polyhaven.com/a/fir_tree_01), [Bark Brown 02](https://polyhaven.com/a/bark_brown_02) and an [Island Tree 01](https://polyhaven.com/a/island_tree_01) leaf atlas. The remaining [Poly Haven](https://polyhaven.com/) terrain, foliage and stone scans are named by asset ID in `docs/assets/`. The striped ball is drawn at runtime.

## License

[MIT](LICENSE)
