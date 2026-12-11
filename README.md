<div align="center">

# 🪽 Glowfold Studio

**Make a spark. Give it wings. Fold it into a cover.**
<br>**Crea una chispa con tus manos, dale alas y conviértela en portada 3D.**

[![Demo](https://img.shields.io/badge/▶_Live_demo-GitHub_Pages-ff3d81?style=for-the-badge)](https://juanogloja.github.io/glowfold-studio/) [![Instagram](https://img.shields.io/badge/@diegx__xd__gl-Follow-E4405F?style=for-the-badge&logo=instagram&logoColor=white)](https://www.instagram.com/diegx_xd_gl/) [![Stars](https://img.shields.io/github/stars/Juanogloja/glowfold-studio?style=for-the-badge&color=ffa53b)](https://github.com/Juanogloja/glowfold-studio/stargazers)

<a href="https://juanogloja.github.io/glowfold-studio/"><img src="docs/screenshot.jpg" alt="Glowfold Studio" width="820"></a>

### [👉 Try it free · Pruébalo gratis](https://juanogloja.github.io/glowfold-studio/)

</div>

Three tiny creative tools that work on their own or pass an image from one to the next:

- **Palm Spark:** control a fictional energy orb with your hands or use the pointer or touch demo. Your camera is optional.
- **Halo Portrait:** place your photo among animated wings and lilies. Reframe it, export a PNG, or pass it to the next tool.
- **Foldspace 3D:** open, rotate, and fold your own two-page brochure PDF or two images. You can place the Halo portrait onto the cover.

## Run it locally

Requires Python 3. The setup downloads pinned third-party browser assets and checks their SHA-256 hashes. No build step or API key.

```sh
python3 fetch-deps.py --pdf
python3 -m http.server 8080 -d dist
```

Open [http://localhost:8080](http://localhost:8080). On Windows you can use `py -3` in place of `python3`. Camera access requires localhost or HTTPS and explicit browser permission. A mouse, a finger, or the keyboard also works in the demo. On unsupported browsers, use the portrait PNG export rather than the optional video export.

Files stay in your browser. Moving an image between modes uses temporary local browser storage. The app doesn't upload camera frames, portraits, or brochure files. The one-time setup downloads software assets, not user content.

## Tech notes

- Canvas and local MediaPipe Hand Landmarker for the pointer and camera effects.
- Canvas layers and optional MediaRecorder for portrait export.
- CSS 3D hinges and local PDF.js rendering for the folding viewer.
- See [third-party dependencies](THIRD_PARTY.md) for pinned sources and notices.

The live site is deployed by [GitHub Actions](.github/workflows/pages.yml): every push to `main` fetches the pinned assets, verifies their hashes and publishes `dist/`.

## 💜 Support

- ⭐ **Star this repo**: it really helps people find it.
- 📸 **Follow [@diegx_xd_gl](https://www.instagram.com/diegx_xd_gl/) on Instagram**: a new experiment every day. Made something cool? Tag me and I'll share it.
- 🧪 More free tools at **[Juano Labs](https://juanogloja.github.io/juano/)**.
