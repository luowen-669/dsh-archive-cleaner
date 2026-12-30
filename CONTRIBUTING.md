# Contributing to dsh-archive-cleaner

Thanks for helping make archived-session cleanup safer and more useful. Issues
and pull requests are welcome in Chinese or English.

## Before you start

- For a bug, include the DSH version, plugin version, operating system, theme,
  exact entry point used (footer dialog, archived-row menu, HTTP route, or
  `archived_sessions` tool), expected result, and actual result.
- For a security or data-loss report, follow [SECURITY.md](SECURITY.md) instead
  of posting details publicly.
- For a new behavior, open a short feature request first so compatibility and
  deletion semantics can be agreed before implementation.
- Never attach real `.dsh` profiles, session logs, titles, attachments, tokens,
  or unredacted screenshots. Reproduce with synthetic sessions in a temporary
  `DSH_HOME`.

## Development setup

Requirements: Node.js 22.13 or newer. The plugin has no runtime or development
dependencies; tests use only Node built-ins and real temporary files.

```sh
git clone https://github.com/luowen-669/dsh-archive-cleaner-luowen.git
cd dsh-archive-cleaner-luowen
npm run check
npm test
```

`npm run check` performs syntax checks, the release-manifest/community-doc
audit, and the full test suite. To try the plugin in a running DSH profile,
install your checkout through the plugin manager as described in
[README.md](README.md). Restart DSH after loading a changed version before
judging resident-agent behavior.

## Project layout

| Path | Purpose |
|---|---|
| `index.js` | Host entry: same-origin HTTP routes, tool definition, cleanup |
| `lib/cleaner.js` | Single deletion core and diagnostics |
| `client.js` | Client bundle, theme CSS, zh/en dictionaries, UI |
| `test/cleaner.test.mjs` | Core behavior on a real temporary filesystem |
| `test/host.test.mjs` | HTTP/tool boundary and plugin cleanup |
| `test/client.test.mjs` | Bundle/locale contracts and pure result classification |
| `scripts/verify-release.mjs` | Dependency-free release and privacy audit |
| `docs/ARCHITECTURE.md` | Trust boundary, invariants, sequence, compatibility |

Read [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) before changing deletion,
attachment GC, or registry synchronization.

## Coding guidelines

- Stay ESM, two-space indentation, LF line endings, no semicolons, single
  quotes in JavaScript. No build step and no runtime dependencies.
- Keep the Host core (`lib/cleaner.js`) the only place that mutates disk or
  registries. HTTP and the agent tool are thin adapters over it.
- Keep Client code renderable by DSH's module loader without JSX or a bundler.
  User-visible strings belong in both `zh` and `en`; placeholders must match.
- DSH rc.5 internals are accessed defensively. Add an existence check and a
  graceful refusal/warning path for every new private member you rely on.
- Preserve ordering: validate and inspect, release only an owned idle handle,
  remove files, invalidate caches, commit registry changes, notify renderer.
  Never report a failed or partial operation as a clean success.
- UI changes must preserve initial focus on the safe action, keyboard trapping,
  live-region announcements, and AA-oriented text contrast in both themes.

## Tests and fixtures

- Every behavior change needs a regression test. Result-state changes belong in
  `test/client.test.mjs`; filesystem/registry behavior belongs in
  `test/cleaner.test.mjs`; boundary/auth behavior belongs in
  `test/host.test.mjs`.
- Tests may create only synthetic sessions under an OS temp directory. Never
  point a test or a manual debug command at a real DSH home.
- If you add a new warning/reason code, update the core, Client dictionary in
  both languages, and the matching test in the same pull request.
- If UI is changed, describe what was verified in the real DSH desktop UI and
  what remains static-only. Do not include private content in screenshots.

## Pull requests

Keep commits focused and explain the user-visible effect, safety implications,
and verification commands. Update [CHANGELOG.md](CHANGELOG.md) under
`Unreleased` for user-visible changes. By contributing, you agree that your
contribution is licensed under the [MIT License](LICENSE) and that you will
follow the [Code of Conduct](CODE_OF_CONDUCT.md).
