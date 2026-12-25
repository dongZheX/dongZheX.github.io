# dongZheX.github.io

Personal academic & open-source homepage for **Zhe Dong (董喆)**.

## Local Preview

```bash
python3 -m http.server 8080
```

Then open [http://localhost:8080](http://localhost:8080).

## Deploy to GitHub Pages

1. Create a public repository named `dongZheX.github.io` on GitHub.
2. Push this directory to `main`:

```bash
git init
git add .
git commit -m "Initial personal homepage"
git branch -M main
git remote add origin https://github.com/dongZheX/dongZheX.github.io.git
git push -u origin main
```

3. Your homepage will be live at `https://dongzhex.github.io`.

## Updating Content

All text, publications, projects, experience, and interests live in [`data.js`](./data.js) (bilingual `zh` / `en`).

## 3D Backdrops

- [`scene3d.js`](./scene3d.js): the engine (HDR rendering, bloom, grading, scene transitions, automatic quality).
- [`worlds/`](./worlds): one file per scene, loaded when it is first opened.
- Add `?debug` to the URL to log shader errors while editing a scene.
- After changing a script or stylesheet, raise the `?v=` number in `index.html` so returning visitors get the new files.

Image sources: Shanghai Bund and Ninomaru Teien panoramas from [Poly Haven](https://polyhaven.com) (CC0); Earth surface and city lights from NASA Blue Marble and Black Marble.
