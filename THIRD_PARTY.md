# Third-party dependencies

From the repository root run `python3 fetch-deps.py --pdf` to install both asset sets. Use `--pdf --check` to verify without downloading or writing. The setup verifies each pinned download and extracted file before writing; it refuses to overwrite existing mismatched bytes.

- [MediaPipe Tasks Vision 0.10.32](https://www.npmjs.com/package/@mediapipe/tasks-vision/v/0.10.32) and [Hand Landmarker float16 revision 1](https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task). See the [MediaPipe Apache-2.0 license](https://github.com/google-ai-edge/mediapipe/blob/v0.10.32/LICENSE) and the copied notice in the vendor directory after setup.
- [PDF.js 5.6.205](https://www.npmjs.com/package/pdfjs-dist/v/5.6.205), legacy renderer and worker with standard fonts and accompanying license notices. See the vendor directory after setup.

The model and browser assets are fetched only when preparing the checkout. Host the populated `dist/` directory to avoid third-party browser requests at runtime.
