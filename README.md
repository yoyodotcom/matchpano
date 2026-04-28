# Match Pano

Static gallery matching website built with plain HTML, CSS, and JavaScript.

## Run locally

```bash
npm run dev
```

Open <http://localhost:8000>.

## Update gallery data

The public site reads from `data/galleries-data.js`. Regenerate that file from `pano.xlsx` with:

```bash
npm run extract
```

This requires Python 3 and `openpyxl`.

## Build for GitHub Pages

```bash
npm run build
```

The build writes publishable files to `_site/`:

- `index.html`
- `styles.css`
- `app.js`
- `data/galleries-data.js`
- `.nojekyll`

The source spreadsheet and extraction scripts are intentionally excluded from `_site/`.

## Deploy to GitHub Pages

1. Create a GitHub repository and push this project to the `main` branch.
2. In GitHub, open `Settings` -> `Pages`.
3. Set `Source` to `GitHub Actions`.
4. Push to `main`, or run the `Deploy to GitHub Pages` workflow manually.

The workflow in `.github/workflows/pages.yml` builds `_site/` and deploys it to GitHub Pages.
