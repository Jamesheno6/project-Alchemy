# Third-party notices

Each third-party component retains its own licence. Project Alchemy's MIT and
Creative Commons grants apply only to original project material.

| Component | Terms and source |
| --- | --- |
| Preact, CodeMirror, Lezer and bundled JavaScript dependencies | See the generated copyright and licence notices in licences/packages.txt in the build |
| IBM Plex Sans and IBM Plex Mono via Fontsource | SIL Open Font License 1.1, including the reserved name Plex. The build includes the notices in licences/packages.txt |
| Pyodide 314.0.8 | Unmodified runtime under MPL 2.0. [Source and build instructions](https://github.com/pyodide/pyodide/tree/314.0.8). See licences/Pyodide.txt |
| CPython 3.14.2 bundled with Pyodide | [Source](https://github.com/python/cpython/tree/v3.14.2). See licences/CPython.txt for the PSF licence and additional notices |

Run `npm ci` and `npm run build` to generate the distribution. Keep the
dist/licences directory with the app when redistributing it. Settings links to
the notices, including the [generated package list](https://jamesheno6.github.io/project-Alchemy/licences/packages.txt).
Check the versions and notices again when changing dependencies.
