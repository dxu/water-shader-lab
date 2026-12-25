# Water Shader Lab

[Try the interactive Three.js pond](https://dxu.github.io/water-shader-lab/). **Play breakdown** starts with a flat blue surface and adds eleven effects to the running scene. Pause the tour to study a layer while the ball and water keep moving. Switching a layer by hand leaves the tour at that point. **Show all** restores the complete pond.

## Run locally

From the repository root, start a local HTTP server with Python 3.

```sh
python3 -m http.server 8000 --bind 127.0.0.1 --directory docs
```

Open [localhost:8000](http://127.0.0.1:8000/) in a WebGL 2 browser with support for floating-point render targets. The demo uses plain JavaScript, Three.js and GLSL shaders. There is no build step or dependency install. The environment includes about 111 MiB of scans, textures and lighting data.

Drag the ball, tap the pond, drag elsewhere to orbit, and pinch or scroll to zoom. With the canvas focused, the arrow keys orbit and Space splashes. The camera buttons return to guided views. Escape exits the breakdown or closes the panel. With reduced motion enabled the camera starts stationary and the layers switch without fades.

## Explore the layers

- **Transparency and absorption**. The first reveals the bed. The second attenuates red more strongly than green or blue with distance through water. Try looking straight down.
- **Reflections and Fresnel**. A mirrored camera draws the forest and ball into a texture. Fresnel gives that texture more weight near grazing angles. Compare Shoreline with Overhead.
- **Waves and refraction**. Moving vertices give crests a silhouette. The slopes distort the reflection and shift the sample of the underwater scene. Switch off refraction while tapping the pond.
- **Caustics**. The bright paths on the rocks follow the warped edges of moving Voronoi cells. This approximates focused light without tracing rays through every wave.
- **Fine ripples and sunlight**. Surface angles vary at a smaller scale than the wave grid. The fine detail includes the curved waterline around the ball. Sunlight adds glints and shafts through the trees.
- **Foam and spray**. Foam follows aerated water. Spray includes both the rising sheet and the droplets that separate from it. Tap again after switching each layer.

Fresnel affects reflections. Absorption, refraction and caustics affect the view through the surface. Hiding a parent disables its associated switches and remembers their settings. The simulation still advances when its visible layers are hidden.

## Where to start

| File | Role |
| --- | --- |
| [breakdown.mjs](docs/breakdown.mjs) | Labels, switches, transitions and tour order |
| [main.mjs](docs/main.mjs) | Scene, camera, floating ball, controls and simulation clock |
| [pond.mjs](docs/pond.mjs) | Water geometry, reflection camera, color, depth, surface lighting and composition |
| [waves.js](docs/waves.js), [wave-grid.mjs](docs/wave-grid.mjs) | Height grid, moving contacts and GPU simulation |
| [sheets.mjs](docs/sheets.mjs), [spray.mjs](docs/spray.mjs) | Breaking sheet geometry, droplet motion and impacts |
| [land.mjs](docs/land.mjs), [trees.mjs](docs/trees.mjs), [undergrowth.mjs](docs/undergrowth.mjs) | Scanned and procedurally placed scenery |

## How the water moves

The pond uses a 481 × 481 grid of water heights. A splash pushes some cells down and lifts their neighbours. Each cell keeps moving according to its previous velocity and the height difference with its eight neighbours. The simulation takes two wave steps per tick at 60 ticks per second.

On supported hardware, Three.js runs the wave calculation on the GPU. JavaScript updates a matching grid around the pond so the ball and spray can sample the water height without waiting for a GPU readback. To run the full simulation in JavaScript, open [the CPU version](https://dxu.github.io/water-shader-lab/?solver=cpu) or append `?solver=cpu` locally.

To change wave speed, edit `waveSpeed` in [waves.js](docs/waves.js). It feeds both calculations. To change how the surface catches light, edit the water shaders in [pond.mjs](docs/pond.mjs). The layer switches control the image, so hiding an effect can leave its simulation running.

## GitHub Pages

GitHub Pages serves the [docs](docs/) directory from `main`. All model files, textures, shaders and scripts load relative to the page so it works under the repository path.

## Credits

The example bundles [Three.js and its addons](docs/vendor/THREE-LICENSE.txt). The scanned models were simplified ahead of time with [meshoptimizer](https://github.com/zeux/meshoptimizer). The water shader's random numbers come from [Hash without Sine](https://www.shadertoy.com/view/4djSRW) by David Hoskins ([MIT](docs/vendor/HASH-LICENSE.txt)). The layers, arrow and source icons are from [Feather](https://feathericons.com/) by Cole Bemis ([MIT](docs/vendor/FEATHER-LICENSE.txt)).

The forest lighting is [Mossy Forest by Greg Zaal](https://polyhaven.com/a/mossy_forest). Close trees use parts of [Fir Tree 01](https://polyhaven.com/a/fir_tree_01), [Bark Brown 02](https://polyhaven.com/a/bark_brown_02) and an [Island Tree 01](https://polyhaven.com/a/island_tree_01) leaf atlas. The remaining [Poly Haven](https://polyhaven.com/) terrain, foliage and stone scans are named by asset ID in `docs/assets/`. The striped ball is drawn at runtime.

## License

[MIT](LICENSE)
