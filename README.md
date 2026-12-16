# IS1256 — SQL and Relational Algebra (interactive lessons)

Two course tracks in one static site, bilingual English and Arabic, with a real SQLite
database running in the browser.

## What is here

| Path | What it is |
| --- | --- |
| `index.html` | Home: the two tracks, how a lesson works, Oracle vs SQLite |
| `s01` … `s07` | Track 1, SQL: what SQL is, CREATE TABLE, constraints, ALTER/DROP, INSERT, UPDATE/DELETE, transactions |
| `r01` … `r07` | Track 2, relational algebra: overview, σ π ρ, set operations, joins, division, aggregates and outer joins, worked queries |
| `sandbox.html` | The SQL sandbox: schema browser, editor, example queries |
| `reference.html` | Notation, algebra-to-SQL map, Oracle/SQLite differences, syntax cards, 15 exam-style questions |
| `style.css`, `extra.css` | Design (matches zyad246.github.io/java-arrays), plus notation, relation tables and sandbox styles |
| `app.js` | Language toggle, sidebar, and the SQL engine (sql.js) that runs every panel |
| `assets/sql-wasm.js`, `assets/sql-wasm.wasm` | SQLite compiled to WebAssembly, vendored so the site works offline |
| `data/company.sql`, `data/hr.sql` | The seed databases (COMPANY and HR), loaded in the browser |
| `src/parts/*.body.html` | The authored page bodies |
| `build.js` | Wraps each body in the page shell and **runs every SQL panel against the seed**, writing the real result into the page |

## Build

```
npm install          # sql.js only
node build.js        # writes the 17 html pages into the repo root
```

`build.js` prints how many statements it executed and how many errors were shown on
purpose. A clean build ends with `all statements ran clean`. If a statement fails
unexpectedly it is listed with its file and panel name, and the page shows the error.

Every result table on the site is the output of a real run: nothing is typed by hand.
Each page is built against a fresh copy of the seed, so pressing Run on a page's panels
in order reproduces exactly what is printed.

## Publish (when he decides)

1. Create the repository, default **private** until he says otherwise.
2. Push the site files (everything except `node_modules/`).
3. Settings → Pages → Deploy from a branch → `main` / `root`.
4. The site is plain static files; no server, no build step at runtime.

The sandbox needs `assets/sql-wasm.wasm` and `data/*.sql` served over http(s). Opening
`index.html` from the file system will block those fetches, so use Pages or any static
server (`python3 -m http.server`).
