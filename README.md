# Offline knowledge workspace

[**Launch interactive workbench**](https://smriti2303.github.io/smriti-portfolio/demos/lab/?project=offline) · [Original code](https://github.com/Smriti2303/offline-pdf-chatbot/tree/main) · [Portfolio](https://smriti2303.github.io/smriti-portfolio/)

## What it does

On-device text search, line-level evidence, local file import and CSV export.

**Scope:** TXT/Markdown retrieval only in browser; backend requires Ollama/Chroma and authorized configuration.

## Visual preview

[![Actual tested application interface](https://raw.githubusercontent.com/Smriti2303/smriti-portfolio/main/demos/lab/screenshots/offline.jpg)](https://smriti2303.github.io/smriti-portfolio/demos/lab/?project=offline)

Screenshot captured by the portfolio browser test workflow. Select it to launch the workbench.

## Run locally

No installation is needed for the browser workbench. From the repository root, run:

```bash
python -m http.server 8080
```

Open `http://localhost:8080/workbench/`. Reset sample restores the original fixtures. Toggle Theme to switch light/dark appearance. CSV exports neutralize spreadsheet formula prefixes.

```bash
node --test workbench/test.cjs
```

The tests cover shared data-processing functions. Responsive, interactive checks run in the [portfolio repository](https://github.com/Smriti2303/smriti-portfolio/actions).

## Local backend authentication

Set a fresh `ADMIN_TOKEN` environment variable before starting the backend. Upload authorization fails closed when unset. Rotate any previous token; removing it from current source does not remove it from Git history. Do not expose this development service publicly.

