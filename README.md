# Project Alchemy

*The Journey to Mastery.* A course that teaches Python, Rust and AArch64 by computing the same thing in all three, aimed at machine learning and 3D graphics. Guest lessons work offline. Invited team members can also sign in to sync work across devices.

**This is a partial release.** 56 of 128 lessons are written: chapters 1 to 7, ending with floating-point numbers and normalising vectors. Chapters 8 to 16 and both capstone projects are outlined and not built. The exact state is in [docs/PROGRESS.md](docs/PROGRESS.md).

## Run it

You need Node 22.18 or later.

```sh
npm ci
npm run dev        # development, without offline support
```

To try the real thing, including offline use, this builds the app and opens it in your browser:

```sh
npm start
```

Press Ctrl+C to stop it. Offline use and installation need `localhost` or HTTPS. A phone opening your computer's plain `http://` address will not get them.

## Check it

```sh
npm test           # answer keys, simulator, placement, storage
npm run build      # type check, then build into dist/
npm run e2e        # drives the built app in Chromium
```

The browser checks need Playwright, which is not a project dependency. Install it once with `npm i --no-save playwright && npx playwright install chromium`. Run one check with `npm run e2e -- offline`, or save screenshots to `e2e/shots` with `SHOTS=1 npm run e2e`.

These are only needed after changing recorded content:

| Command | Needs | Does |
| --- | --- | --- |
| `npm run rust:record` | Rust, with the `wasm32-unknown-unknown` target | Compiles and runs every Rust edit combination, and builds `public/candidates.wasm` |
| `npm run rust:workbook` | Rust | Checks that workbook solutions pass and starters fail |
| `npm run arm:record` | `gcc-aarch64-linux-gnu`, `qemu-user` | Records what a real assembler and QEMU do, for comparison with the simulator |
| `npm run coverage` | nothing else | Rewrites `docs/coverage.json` |

## Put it on GitHub Pages

Nothing publishes on its own. When you want to:

1. In the repository, open **Settings > Pages** and set **Source** to **GitHub Actions**.
2. The workflow has to be on the default branch before GitHub will offer it.
3. Open **Actions > Publish to GitHub Pages > Run workflow**.

A Pages site can be visible to anyone, even when the repository is private. Every path in the build is relative, so it works under `/<repository>/` without configuration. You can also copy `dist/` to any static host.

## Where things are

| Path | Contents |
| --- | --- |
| `src/content/` | Lessons, reviews, skills check and Prompt Labs. No interface code |
| `src/engine/` | Grading, simulator, Python runtime, mastery, placement, storage |
| `src/ui/` | Screens |
| `src/ai/provider.ts` | The interface for future AI models |
| `rust/` | Workbook crates, their solutions, and the Prompt Lab patches |
| `docs/` | [Limits](docs/LIMITS.md), [adding a lesson](docs/AUTHORING.md), [adding an AI provider](docs/AI-PROVIDERS.md), [progress](docs/PROGRESS.md), [original specification](docs/MASTER-PROMPT.md) |

The build includes Pyodide (MPL-2.0).

Use the Vite workflow above for Pages. Running Jekyll on the repository root serves an uncompiled TypeScript entry point. See [the Pages review](docs/PROGRESS.md#pages-review-of-ac0c665) for measurements and licence details. The built app lists third-party notices in Settings.

## Licensing

Choose the terms that apply to the material you reuse. A copy of the whole
app includes several kinds of material.

| Material | Terms |
| --- | --- |
| Software, technical documentation, examples, solutions and Rust workbook crates | [MIT](LICENSE). Commercial use is allowed. Retain the copyright and licence notice. |
| Curriculum, lesson text, questions, hints, explanations and instructional illustrations | [CC BY-NC-SA 4.0](LICENSE-CONTENT.md). Credit the creators, indicate changes and share adaptations under the applicable ShareAlike terms. Commercial use requires separate permission unless an exception applies. |
| Name, logo and icons | [Branding policy](TRADEMARKS.md). All rights reserved where protected. |
| Bundled libraries and runtimes | [Third-party notices](THIRD-PARTY-NOTICES.md). Each component keeps its own licence. |

For example, you can use a Python solution from `src/content/` in a commercial
app under MIT. Copying the accompanying lesson into a paid course requires
separate permission unless an exception applies. See the [attribution example](LICENSE-CONTENT.md#reusing-the-material)
and [full Creative Commons terms](public/licences/CC-BY-NC-SA-4.0.txt).
The deployed app includes these notices in **Settings** for offline reading.

## Accounts and privacy

[Sign in](https://jamesheno6.github.io/project-Alchemy/#/account) with email and password.
Accounts are limited to invited team members who confirm they are 18 or older.
We ask for a checkbox, never an age or date of birth. See the
[Terms and Conditions](https://jamesheno6.github.io/project-Alchemy/#/terms) and
[Privacy Policy](https://jamesheno6.github.io/project-Alchemy/#/privacy).

Guest work stays in IndexedDB. To move it, export from Settings before signing
in, then import the file into the signed-in profile. Wait for **Saved** before
leaving a tab. Signing in loads the latest cloud copy. On a device already
signed in, use **Account → Sync now** before continuing. If two devices edit
the same version, export the conflicting work, sign in again and import it.
Account deletion removes the login and its cloud snapshot. Local exports and
guest work are separate.

### Operator notes

The client uses a Supabase publishable key. Never put an admin key in a Pages
build. Forks should use a dedicated Supabase project, change the endpoint and
publishable key in `src/engine/profile.ts`, update the CSP in `vite.config.ts`
and apply the SQL migration in `supabase/migrations/`. The SQL checks in
`supabase/tests/` run in a rolled-back transaction on a test instance.

Keep email confirmation enabled. Set the [Supabase Site URL and approved redirects](https://supabase.com/docs/guides/auth/redirect-urls)
to the exact deployment URL including the trailing slash. Add lower-case team
email addresses to `private.team_registration` only through an authorised
database session. Keep that list out of source control. The server checks
the list when creating accounts. Removing an invitation does not revoke
an existing account. The [default mailer](https://supabase.com/docs/guides/auth/auth-smtp)
only reaches project team members. Configuring SMTP alone does not lift the
database restriction. Review eligibility, terms and privacy arrangements
before any wider release.
