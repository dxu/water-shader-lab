# Wobble labs

Interactive breakdowns of game effects, by [@wobsobby](https://x.com/wobsobby). Each lab takes one effect apart in a scene you can play with. The source is here for you and your agents to use.

<!-- labs -->
<table>
<tr>
<td width="340"><a href="https://dxu.github.io/wobble-labs/realistic-water/"><img src="realistic-water/cover.jpg" width="320" alt="Realistic water"></a></td>
<td><b><a href="realistic-water">Realistic water</a></b><br>A flat blue surface becomes a forest pond<br><br><a href="https://dxu.github.io/wobble-labs/realistic-water/">Demo</a> · <a href="realistic-water">Source</a> · <a href="https://x.com/wobsobby/status/2135856472932368562">Post</a></td>
</tr>
</table>
<!-- /labs -->

This repo used to be called `water-shader-lab`. That lab is now [realistic-water](realistic-water).

## Run a lab on your computer

You need Git, Python 3 and a browser with WebGL 2. There is nothing to build or install.

```sh
git clone --depth 1 https://github.com/dxu/wobble-labs.git
cd wobble-labs
python3 -m http.server 8000 --bind 127.0.0.1 --directory realistic-water/docs
```

Then open [127.0.0.1:8000](http://127.0.0.1:8000/). For another lab, put its folder name in place of `realistic-water`.

## Find your way around

Each folder is one lab and works by itself, so you can copy one out and leave the rest.

- `README.md` explains the effect, says which file to read first, and credits the work it builds on.
- `docs/` is the demo, in plain JavaScript and GLSL shaders with [Three.js](https://threejs.org/).

## License

The code is [MIT](LICENSE). Some labs use models, textures or formulas by other people. Each lab's README names them and their licenses.
