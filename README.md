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
