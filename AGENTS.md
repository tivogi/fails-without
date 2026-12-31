# For agents that work here

- `src/` is the tool, `study/` is what was measured with it, `web/` is the page. The page only reads `web/src/data.json`, which `study/page.ts` writes.
- Before saying that something is done: `node check.mjs`. In Windows without the browser of Playwright, point `CHROMIUM` to one.
- `dist/` is committed, because people run the tool straight from GitHub. Rebuild it with `npm run build`.
- Never run the code of a library of the study on this computer. That is what `.github/workflows/study.yml` is for.
- `study/data/` is evidence. Do not edit it by hand. `cases.json` is written once and closed.
- Rules of the study live in `docs/METHOD.md`. If one changes, say at the end of that page what changed, when, and what had been seen by then.
- No runtime dependencies in the tool.
