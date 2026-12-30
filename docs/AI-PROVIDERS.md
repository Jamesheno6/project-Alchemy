# Adding an AI provider

No live provider exists yet. The app ships one offline provider, which returns text written in advance, and lists two disabled ones. The interface is `AiProvider` in `src/ai/provider.ts`, with three separate operations: `hint`, `review` and `candidates`.

## Rules

1. **A model never grades.** No operation returns a pass or fail. The deterministic checks decide what is correct and what unlocks.
2. **Ask first, and show everything.** Set `live: true`. Before each request the interface must show the exact output of `describeRequest()` and get consent.
3. **No keys in the page.** Do not put a key in the build, IndexedDB or any browser storage. A cloud model needs a small server that holds the key.
4. **Generated code is untrusted.** `Proposal.trusted` is always `false`. Run it only through the same sandboxed checks as learner code.
5. **Label it.** `origin` is `'live model'` or `'pre-written'`, and the interface shows it.

## Steps

1. Implement `AiProvider` in a new file in `src/ai/`.
2. Add a consent screen. **It does not exist yet**, and a live provider must not be enabled without it.
3. Extend `connect-src` in the security policy in `vite.config.ts` with the one address you need. The built page can currently reach only its own origin.
4. Run the provider contract tests in `tests/engine.test.ts` against the new class, including a cancelled request and a malformed reply.
5. Leave it off by default.
