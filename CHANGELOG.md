# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.9.2] - 2026-12-31

### Changed

- Finalized the Chinese and English plugin-page overview. It now states the
  available backup, restore, backup-package deletion, and direct permanent
  deletion choices; lists backup contents including file aliases and original
  workspace membership; explains file-by-file verification, tracked-handle
  release before backup, and non-overwriting restore; describes the precise
  scope of permanent deletion; identifies the plugin as the actor that tries to
  stop and release busy archived sessions; and states the calling-session
  exemption for agent-initiated deletion, irreversibility, disabled-plugin
  behavior, and built-in npm update guidance.
- Revised the Chinese and English README and architecture notes: aligned the
  deletion warning and update guidance with the finalized overview, corrected
  the English deletion boundary for Host-stopped running sessions, clarified
  the backup option and the calling-session exemption, added `delete_backup` to
  the documented agent tool actions, and documented the desktop/web profile
  commands and the `application/json*` parameter syntax. Updated the
  plugin-page and README contract tests to match the finalized wording.
- Corrected attribution to `dsh-archives-manager contributors` in `LICENSE` and
  both READMEs, updated the contributor heading, and removed stale references
  to the previous DSH baseline and an unrelated updater comparison from
  current-facing documentation.
- Updated the security policy's agent-release wording to match the tracked
  handle behavior used by deletion and backup: tracked agents may be cancelled
  and released, while untracked live holders remain refused.
- Version and diagnostics report `1.9.2`.

## [1.9.1] - 2026-12-31

### Fixed

- Backing up an archived session that is still resident in memory (for example
  immediately after archiving or after opening it from the archive view) no
  longer skips it with `session-resident`. The backup path now releases every
  resident member through the same tracked owner AgentHandle teardown used by
  permanent deletion, including cancelling and releasing a running tracked
  Agent, before reading the session log into the backup package.
- If a resident session cannot be released, the backup fails explicitly with
  `session-busy` before any package is written and leaves the original session
  untouched. An untracked live holder still cannot be forced and remains
  skipped as `session-live`.
- Backup results and text now report `releasedResident` when the root Agent was
  released first.
- Version and diagnostics report `1.9.1`.

## [1.9.0] - 2026-12-31

### Added

- Backup packages can now be deleted from the **Manage archived → Backups** tab.
  Each backup row has a **Delete** action with a second confirmation page that
  warns the backup is the remaining copy after the original session was removed.
  Only directories with a valid backup manifest are eligible; other backups and
  non-backup files in the chosen folder are untouched.
- `POST /archive-cleaner/delete-backup` and the `archived_sessions` tool action
  `delete_backup` expose the same package deletion through the Host.

### Changed

- Restoring a backup now returns the session directly to the normal usable
  workspace list instead of re-archiving it. Any stale archive entry for the
  restored root is cleared through `unarchiveSession()` (with a registry-state
  fallback), the session is reattached at its original workspace position, and
  `api-session/added` notifies the open session list.
- Restore and backup-dialog copy now states that restored sessions are
  immediately usable in the workspace, and that deleting a backup is permanent.
- Version and diagnostics report `1.9.0`.

## [1.8.1] - 2026-12-31

### Fixed

- Saving or browsing the backup location keeps keyboard focus inside the
  dialog: when the focused input/button becomes disabled during the operation,
  focus returns to the location field (or the dialog) instead of falling to the
  page behind the modal.
- Returning from restore results switches back to the **Archived** tab so the
  restored row is immediately visible.
- Backup-location validation errors are localized in Chinese and English
  instead of showing raw Host messages.
- The dialog tabs now expose a complete ARIA tab relationship
  (`tablist`/`tab`/`tabpanel`, `aria-controls`, roving `tabIndex`, Left/Right
  arrow navigation), and the Archived tab uses the archive-box icon rather than
  a trash can.
- Version and diagnostics report `1.8.1`.

## [1.8.0] - 2026-12-31

### Added

- The archive dialog is now **Manage archived** and has **Archived** and
  **Backups** tabs. Selected sessions can be backed up to a user-chosen folder
  instead of being permanently deleted. The backup folder can be typed, saved,
  or picked with the operating system's native folder picker, and the choice is
  persisted in `$DSH_HOME/archive-manager/settings.json`.
- Backup packages contain the session log directories, subagent and
  side-conversation descendants, referenced managed attachment objects and file
  aliases, original workspace membership and session order. Every copied file is
  hashed with SHA-256 while writing and verified again after the manifest is
  written; originals are removed through the existing deletion path only after
  the complete backup verifies.
- Backups can be listed and restored from the same **Manage archived** window.
  Restore verifies every file before touching DSH, stages session files, refuses
  to overwrite an existing session, restores missing attachments, reattaches
  sessions to their original workspace position, and returns the root session
  to the archived list.
- `archived_sessions` agent tool gained `backup`, `list_backups`, and `restore`
  actions with the same backup folder semantics as the UI.
- New same-origin routes: `POST /archive-cleaner/backup`,
  `POST /archive-cleaner/restore`, `POST /archive-cleaner/settings`, and
  `POST /archive-cleaner/pick-directory`; `GET /archive-cleaner/state` now also
  returns the saved backup location and valid backups in that folder.

### Changed

- Sidebar footer and window title are now **管理已归档** / **Manage archived**;
  the permanent-delete confirmation remains explicit and destructive.
- Backing up a session that is still live is skipped without touching files;
  a backup that succeeds while its original cannot be removed is reported as
  **backup-only** and kept for later restore.
- Version and diagnostics report `1.8.0`.

## [1.7.0] - 2026-12-31

### Changed

- The npm package and GitHub repository are renamed from
  `dsh-archive-cleaner-luowen` to `dsh-archives-manager`
  (`https://github.com/luowen-669/dsh-archives-manager`). Package metadata,
  plugin and client module ids, bundle patch, locale descriptions, documentation,
  tests, release verification, and CI/release artifact names use the new
  identity. The previous npm package keeps its published 1.6.6 release.
- Version and diagnostics report `1.7.0`.

## [1.6.6] - 2026-12-30

### Changed

- Refined the Chinese and English plugin-page overview for clarity and
  precision: deletion **reclaims** the space the session occupies; after the
  user confirms, archived sessions that are still running or holding open files
  are stopped and released when possible, unreleasable sessions are skipped,
  and the session running the deletion is never removed. The built-in update
  guidance now uses direct wording for the upgrade button and version recheck.
- Aligned the README introductions in both languages with the revised overview.
- Version and diagnostics report `1.6.6`.

## [1.6.5] - 2026-12-30

### Changed

- Rewrote the Chinese and English plugin-page overview in plain language:
  removed the internal “cold agent” note, corrected how occupied archived
  sessions are handled, and explained where the built-in upgrade button and
  version recheck appear.
- Simplified the README for users. The npm section now names the complete
  package and uses **Plugins** in the main sidebar; maintainer publishing
  instructions and the separate update section were removed.
- Replaced the duplicated source-install and update instructions with one
  concise **Install from GitHub** procedure. Removed the accessibility feature
  bullet and retained accessibility behavior in contributor documentation.
- Removed the two resident-agent deep dives and the development/testing section
  from the README overview. Their technical material remains in
  [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and
  [CONTRIBUTING.md](CONTRIBUTING.md).
- Version and diagnostics report `1.6.5`.

## [1.6.4] - 2026-12-30

### Changed

- Removed the unrelated product comparison from the Chinese and English plugin
  descriptions shown on the DSH plugin page. The descriptions still state that
  DSH checks and updates the plugin through npm.
- Version and diagnostics report `1.6.4`.

## [1.6.3] - 2026-12-30

### Removed

- Removed the legacy standalone updater and its companion bundle now that
  installing from npm gives DSH's built-in registry update path (the same
  mechanism as the QQ bot). Deleted: the `updater/` companion bundle,
  `scripts/update-standalone.mjs`, `lib/updater.js`, the `updater` and
  `scripts/update-standalone.mjs` package entries, the `update:standalone`
  script, `test/updater.test.mjs`, `test/standalone-updater.test.mjs`,
  `test/updater-bundle.test.mjs`, their `npm test`/syntax entries, and the
  `updater/*` requirements in `verify-release.mjs`.
- The plugin keeps only the three cleanup routes (`state`, `delete`,
  `diagnostics`) and the three client slots (footer action, delete dialog,
  archived-row menu item). READMEs, locale descriptions, and architecture
  notes now describe only DSH's built-in npm update path; the standalone
  update HTTP route and card are gone.
- `test/registry-layout.test.mjs` now asserts the legacy updater files, card,
  route, and package entries stay absent. Test count is 36 (core 13, Host 6,
  Client 6, DSH 0.4 official deletion 9, registry layout 2).

### Changed

- Version and diagnostics report `1.6.3`.

## [1.6.2] - 2026-12-30

### Changed

- The GitHub repository is now `luowen-669/dsh-archives-manager`.
  Package metadata, documentation, locales, CI artifacts and the source-install
  updater use the new repository and package identity. GitHub keeps redirects
  from the former repository URL.
- The source-install updater now expects the renamed package
  `dsh-archive-cleaner-luowen` in staged release archives.
- npm trusted publishing is bound to the renamed repository and its
  `release.yml` workflow; release tags continue to publish without a stored npm
  token.

## [1.6.1] - 2026-12-30

### Changed

- Release tags now publish directly from `.github/workflows/release.yml` with
  npm trusted publishing (GitHub Actions OIDC). No long-lived npm token is
  stored in the repository or GitHub secrets. The workflow waits for npm's
  asynchronous registry processing to expose the new version before creating
  the GitHub Release.

## [1.6.0] - 2026-12-30

### Changed

- Public npm package name is now `dsh-archive-cleaner-luowen`. The client module
  id and bundle patch use the same name as the manifest. The GitHub repository
  path is unchanged.
- The existing companion update card recognises only the renamed npm package for
  source-install update checks. Registry copies use DSH's native version and
  update controls and need no companion bundle.
- `prepublishOnly` runs the release audit and test suite before an npm publish.

## [1.5.2] - 2026-12-30

### Removed

- The less convenient standalone Windows window entry was removed as
  requested: `Update-ArchiveCleaner.cmd` and `Update-ArchiveCleaner.ps1` are no
  longer shipped and no longer listed in the package files. The headless
  engine `scripts/update-standalone.mjs` and `lib/updater.js` stay, because
  the always-on companion bundle's card launches them.
- The two legacy wrapper names remain in the updater's managed-file list only
  so an update from an older installation deletes their stale copies.
- READMEs and architecture notes now document only the companion card flow;
  version and diagnostics report `1.5.2`; test count stays 48.

## [1.5.1] - 2026-12-30

### Fixed

- The update card failed with `GitHub returned HTTP 403 while reading the
  latest release` after the anonymous GitHub API quota (60 requests per hour
  per IP) was exhausted. `lib/updater.js` now retries an API 403/429 with a
  token from `GITHUB_TOKEN`, `GH_TOKEN`, or `gh auth token` when available,
  and without a token falls back to the web `/releases/latest` redirect and
  the releases Atom feed. A failed or rate-limited API tarball download falls
  back to the codeload tag archive URL. Release notes are empty only on the
  web-redirect path.
- Two updater tests cover the 403 check fallback and the codeload download
  fallback; test count is now 48 (updater 9).
- Version and diagnostics report `1.5.1`.

## [1.5.0] - 2026-12-30

### Added

- Companion bundle `dsh-archive-cleaner-updater` under `updater/`. It declares
  no `engines.dsh` and no DSH peer dependencies, so DSH accepts it on any
  version; it is installed and enabled separately from the main plugin and
  keeps running while `dsh-archive-cleaner` is disabled or refused after a
  major DSH upgrade. The companion owns three things only: the
  `plugins.detail.section` update card shown on the main plugin's detail page
  (also when the main plugin is off), the `POST /archive-cleaner/standalone-update`
  route, and the child-process launch of the main plugin's
  `scripts/update-standalone.mjs`. The standalone updater remains the only
  update implementation.
- The main plugin no longer registers an update card, update route, or update
  helper; its Host has the three session-cleanup routes and its Client has
  the three cleanup slots again. `updater/` is a managed directory, so
  updates delivered by the standalone updater keep the companion current too.
- New test file `test/updater-bundle.test.mjs` covers the companion's route
  validation and its client registration; test count is now 46.

### Changed

- Version and diagnostics report `1.5.0`. READMEs and architecture notes
  describe installing/enabling the companion bundle.

## [1.4.4] - 2026-12-30

### Added

- The standalone updater now has its own window and no longer depends on DSH
  or on the plugin being enabled. Double-clicking `Update-ArchiveCleaner.cmd`
  launches `Update-ArchiveCleaner.ps1 -Gui` (Windows Forms, Windows
  PowerShell 5.1): the window shows the installed version, checks the latest
  GitHub release automatically, and when a newer release exists shows the
  target version and release notes with the prompt "发现新版本 vX（当前
  vY）。是否更新？" and an enabled **立即更新到 vX** button. Clicking it runs
  `scripts/update-standalone.mjs` in a child process, then shows a completion
  dialog with the backup path and a restart/reload reminder. Errors are shown
  in the window. This works while DSH is closed and while the plugin is
  disabled or unloadable.
- Passing arguments to `Update-ArchiveCleaner.cmd` (for example `-Check -Json`)
  keeps the console mode unchanged; direct `powershell -File
  Update-ArchiveCleaner.ps1 -Check -Json` is unchanged as well. The script is
  stored as UTF-8 with BOM so Windows PowerShell 5.1 renders the Chinese UI
  correctly.
- Version and diagnostics report `1.4.4`; test count stays 45.

## [1.4.3] - 2026-12-30
## [1.4.3] - 2026-12-30

### Changed

- Simplified the plugin detail-page update card so it no longer exposes the
  standalone-updater tooling language: the title is now "Plugin update"
  instead of "Plugin update (standalone updater)", and the subtitle, confirm
  body, update button, progress, success, failure, and log labels no longer
  contain "standalone updater". The bottom hint paragraph that told users to
  run `Update-ArchiveCleaner.cmd` or `node scripts/update-standalone.mjs` from
  the card was removed together with its `detail.hint` key and CSS rule.
- The plugin locale descriptions in both languages now describe the card
  without the standalone-updater phrasing.
- Version and diagnostics report `1.4.3`; test count stays 45. This release
  was prepared in a separate tree so the local installation remains 1.4.2
  for testing the standalone updater from GitHub.

## [1.4.2] - 2026-12-30

### Added

- When **Check for updates / Check again** on the plugin detail page finds a
  newer release, the updater card now opens a modal confirmation dialog that
  shows the installed version, the target version, and the release notes.
  **Update now** starts the standalone updater; **Not now** or `Escape` closes
  the dialog and leaves the "available" badge and run button on the card.
  The card's own run button also starts the updater without another prompt.
- The plugin's locale description (shown in the Plugins page header) now
  describes this in-page flow instead of printing a command-line instruction.
  Version and diagnostics report `1.4.2`; test count stays 45.

## [1.4.1] - 2026-12-30

### Added

- Restored a visible entry point for the standalone updater without bringing
  back the in-plugin updater: the bundle detail page in **Settings → Plugins →
  dsh-archive-cleaner** contributes a `plugins.detail.section` card
  (`dsh-archive-cleaner-updater`, order 80). Its **Check for updates** and
  **Run standalone updater** actions call `POST /archive-cleaner/standalone-update`,
  which starts `scripts/update-standalone.mjs --dir <plugin dir> --json`
  (with `--check` for checks) as a child process and returns its JSON result,
  exit code, and log. The plugin contains no update logic, GitHub client, or
  file replacement for updates; it only launches the same script that the
  folder-level cmd/ps1/CLI entry runs. One run at a time in the Host (409)
  plus the CLI's cross-process lock.
- New Host validation test for the launcher route; test count is now 45
  (Host 7). Version and diagnostics report `1.4.1`.

## [1.4.0] - 2026-12-30

### Removed

- The in-plugin update entry points and their implementation are removed:
  the plugin detail-page update card (`plugins.detail.section` registration),
  the sidebar footer refresh button and update dialog, `createUpdateStore`,
  `UpdateSection`, `UpdateDialog`, their locale keys, CSS, `RefreshIcon`, the
  Host routes `GET /archive-cleaner/update/check` and
  `POST /archive-cleaner/update`, the HMR reload helper, and their tests and
  documentation. The Host registers only the three session-cleanup routes.
- The standalone updater (`Update-ArchiveCleaner.cmd`,
  `Update-ArchiveCleaner.ps1`, `scripts/update-standalone.mjs`) is the only
  update path. `lib/updater.js` remains solely as its engine, including the
  cross-process lock.

### Changed

- Version and diagnostics report `1.4.0`; test count is 44 (Host 6).

## [1.3.3] - 2026-12-30

### Fixed

- The in-DSH update entries (plugin detail page card, sidebar dialog) and the
  standalone updater could run at the same time: the in-plugin updater's
  `busy` flag is per process/instance, so the standalone CLI or a second
  standalone process did not see an update already in progress and could
  replace the installation concurrently. `lib/updater.js` now takes a lock
  file in the OS temp directory keyed by the resolved installation path
  before checking, downloading, or replacing anything. A second updater on
  the same installation fails with `update-in-progress` (HTTP 409 in the
  UI); a lock left by a dead process or older than 30 minutes is taken over,
  and the owner removes its own lock by token in `finally`.
- Because the lock lives in `createUpdater()`, every entry shares it: the
  detail-page card, the sidebar dialog, the HTTP routes, and the standalone
  Node CLI / PowerShell launcher. After one entry finishes, another entry
  checks the installed version and reports `up-to-date` without writing.
- New updater test covers a live foreign lock refusal and stale-lock
  takeover. Test count is now 45. Version and diagnostics report `1.3.3`.

## [1.3.2] - 2026-12-30

### Fixed

- "Check again" on the plugin detail page appeared to do nothing. The section
  called `/archive-cleaner/update/check` without a force flag, so the Host
  served its in-memory two-minute check cache and returned the same result in
  a few milliseconds, while the card showed no completion feedback. Manual
  re-check now requests `?force=1`, which bypasses the cache and reaches
  GitHub; the card also shows "Last checked: HH:MM:SS" after every check so
  the click has visible feedback. Opening the page still uses the cache.
- New Host test proves two plain checks perform one GitHub request while a
  `force=1` check performs a second one. Test count is now 44.
- Version and diagnostics report `1.3.2`.

## [1.3.1] - 2026-12-30

### Added

- Update controls on the bundle's own detail page in DSH **Settings → Plugins
  → dsh-archive-cleaner** (the plugin version-information page), registered
  through the `plugins.detail.section` slot (`id: dsh-archive-cleaner-update`,
  `order: 80`). The section appears only for the `dsh-archive-cleaner` bundle
  and shows the installed version, checks GitHub Releases on open, reports
  "up to date" or the available version, offers "Update to vX.Y.Z", shows
  progress and the reload/restart result, and exposes "Check again" and
  "Retry". It reuses the existing `/archive-cleaner/update/check` and
  `/archive-cleaner/update` Host routes.
- The section explains that when the plugin cannot load at all, the
  standalone updater (`Update-ArchiveCleaner.cmd` or
  `scripts/update-standalone.mjs`) remains available. A bundle refused by DSH
  before loading cannot render any of its own UI; the standalone updater is
  the fallback for that state.
- Version and diagnostics report `1.3.1`; client registration test covers the
  new slot. Test count stays 43.

## [1.3.0] - 2026-12-30

### Added

- Standalone updater that works without DSH running, without the plugin being
  enabled, and after a major client upgrade has made the bundle unloadable.
  - `scripts/update-standalone.mjs`: dependency-free Node CLI that reuses
    `lib/updater.js` for release lookup, package identity and file validation,
    tar.gz extraction, managed-file backup, replace, and rollback. Options:
    `--dir`, `--check`, `--json`, `--version`, `--backup-dir`, `--api-base`,
    `--help`. Default target is the directory above the script; default backup
    root is `$DSH_HOME/dsh-archive-cleaner/backups`.
  - `Update-ArchiveCleaner.ps1`: Windows PowerShell 5.1 launcher that finds a
    runtime (`DSH_NODE_EXECUTABLE`, then `node` on PATH, then the default
    DeepSeek Harness executable with `ELECTRON_RUN_AS_NODE=1`) and forwards
    `-Dir`, `-Version`, `-Check`, `-Json`, `-BackupDir`, `-ApiBase`.
  - `Update-ArchiveCleaner.cmd`: double-click wrapper for the PowerShell
    launcher.
- The standalone updater files are now managed files: the in-plugin updater
  replaces them as well, so either update path keeps the other present.
- Three standalone-updater tests: check without download, full
  check/download/verify/backup/apply plus up-to-date no-op, and corrupt-archive
  rejection that leaves the installation untouched. Test count is now 43.

### Changed

- Version and diagnostics report `1.3.0`; package description and both READMEs
  document the standalone update path.

## [1.2.2] - 2026-12-30

### Fixed

- Deleting an archived Session whose Agent was still resident failed with
  `SessionAlreadyOwnedError` (`already owned by an active write handle`) and
  was reported as skipped/`session-busy`. The Web Session controller resumes
  Agents and discards the returned `AgentHandle`, while the Host's built-in
  `workspace/session-stop` listeners only cancel running turns and dispose
  managed subagent descendants; an idle resident Agent therefore kept its
  persistence write handle open. The DSH 0.4 path now releases every resident
  member of the deletion set through the owning handle this plugin tracked
  (cancelling a running turn and waiting for quiescence) before calling
  `workspaceRegistry.deleteSession()`.
- A live holder with no tracked handle is now reported as
  `deletable: false` / `reason: session-live` in the listing and skipped with
  `session-live` before the Host is called, instead of failing later on the
  write lock.
- The tracked-handle map is shared per Agent registry across plugin reloads,
  so updating the plugin in place still releases Agents that were already
  resident before the update; entries whose Agent is gone are pruned on
  dispose.
- Version and diagnostics report `1.2.2`; test count is now 40.

## [1.2.1] - 2026-12-30

### Fixed

- After `workspaceRegistry.deleteSession()` removed a cold archived session,
  the renderer kept its summary and the sidebar showed the deleted session as
  an ungrouped row. The Host emits `api-session/removed` only when a live
  `session/disposed` occurs, which a cold archived session never reaches; the
  plugin now emits `api-session/removed` for every member reported gone by
  `deleteSession()`, so the Client removes the row immediately. Emission
  failures are reported as the non-fatal `renderer-notice-failed` warning.
- Version and diagnostics report `1.2.1`; `engines.dsh` remains `^0.4.0-rc.2`.

## [1.2.0] - 2026-12-30

DSH 0.4 compatibility release.

### Changed

- `engines.dsh` raised to `^0.4.0-rc.2`; version and diagnostics report `1.2.0`.
- On DSH 0.4 `lib/cleaner.js` now performs permanent deletion through the
  public `workspaceRegistry.deleteSession(sessionId)` API. The Host dispatches
  `workspace/session-stop` for the whole deletion set (root plus subagent and
  side-conversation descendants), waits up to `deleteReleaseTimeoutMs`, takes
  each member's write lock, removes stored history and every workspace,
  archive, pin, and header-index reference, and emits
  `workspace/session-deleted`. The plugin no longer stops Agents itself,
  removes session files, or commits registry state on this path.
- `deleteSession()` errors are mapped to per-row results:
  `WorkspaceUnknownSessionError` → `not-found`,
  `WorkspaceSessionReleaseTimeoutError` / `SessionAlreadyOwnedError` →
  `session-busy`, `WorkspaceSessionDeleteUnsupportedError` →
  `delete-unsupported`, `WorkspaceSessionDeleteOriginError` →
  `not-deletable`, anything else → `delete-failed`.
- A live or idle resident archived session is now listed as deletable on DSH
  0.4 because the Host stops and releases it; only the session executing the
  request (`DSH_SESSION_ID`) and backends without delete support are refused
  before the call.
- Attachment references are collected before deletion from every member of the
  deletion set, so attachments referenced only by subagent or side
  descendants are reclaimed as well. Projection-cache and query-cache sweeps
  remain best-effort hygiene after the Host deletion.
- The DSH 0.3 manual path (`detachSession`, `setState`, direct file removal,
  tracked `AgentHandle.dispose`) is retained as a fallback for hosts whose
  registry has no `deleteSession()`; its behavior is unchanged.

### Added

- `test/fake-host.mjs`: `FakeOfficialRegistry` and persistence deletion
  simulation for the 0.4 contract.
- `test/official-delete.test.mjs`: six tests covering Host delegation,
  descendant-only attachment reclamation, live-session delegation, current
  session refusal, release-timeout skipping, corrupt-log scanning, and
  `all=true` batch semantics. Test count is now 37.

### Documentation

- READMEs, SECURITY supported-version table, architecture note, and issue
  templates now name DSH `0.4.0-rc.2` as the supported baseline.

## [1.1.0] - 2026-12-24

One-click self-update from GitHub.

### Added

- A refresh button beside **Clean archived** opens a plugin update dialog. It
  checks the latest published GitHub Release and, when a newer version exists,
  offers one click to update to it.
- `lib/updater.js`: checks `https://api.github.com/repos/luowen-669/dsh-archives-manager/releases/latest`,
  downloads the source tarball for that tag from GitHub, extracts it with a
  dependency-free tar.gz reader, and validates package name, version,
  `engines.dsh`, required files, and the absence of absolute paths, `..`, or
  symbolic links before touching the installation.
- Safe apply step: managed runtime files (`index.js`, `client.js`,
  `cordis.patch.yml`, icon, README/CHANGELOG/LICENSE, `package.json`, `lib/`,
  `locale/`, `docs/`) are backed up under
  `~/.dsh/dsh-archive-cleaner/backups/<from>-to-<to>-<timestamp>/` and replaced
  in place; `.git`, tests, scripts, and workflows in a source checkout stay
  untouched. A failed apply restores the backup.
- Host routes `GET /archive-cleaner/update/check` and
  `POST /archive-cleaner/update`, both same-origin gated; the POST requires the
  existing `x-dsh-archive-cleaner: 1` protocol header and only targets the
  latest release of the fixed repository (no user-supplied URLs or downgrades).
- After a successful file replacement the plugin asks DSH HMR to recompose
  `include:archive-cleaner`; if HMR is unavailable the dialog tells the user to
  restart DSH.
- Six updater tests (semver ordering, cached release check, end-to-end apply
  with backup, version mismatch refusal, archive traversal/symlink refusal,
  already-current no-op).

### Changed

- Version bumped to `1.1.0`; diagnostics report `1.1.0`.
- READMEs, package description, and locale descriptions document the update
  button, update flow, backup location, and new HTTP routes.
- Test count is now 31 (core 13, updater 6, Host 6, Client 6).

## [1.0.1] - 2026-12-23

Compatibility and metadata release. No runtime behavior was changed.

### Changed

- Raised `engines.dsh` to `^0.3.0-rc.5` and moved the documented baseline to
  DeepSeek Harness `0.3.0-rc.5` after a live desktop pass on Windows: the bundle
  loads as `include:archive-cleaner` (`enabled: true`, `fiberPhase: active`),
  the `archived_sessions` tool is registered, all 25 repository tests pass, and
  real deletion through the plugin completed without errors.
- Updated version references in both READMEs, `SECURITY.md`, the architecture
  notes, the contributor guide, and the issue templates.
- Linked the source repository from the plugin introduction page: the README
  headers and both locale descriptions now point to
  https://github.com/luowen-669/dsh-archives-manager.

### Compatibility

- DSH `0.3.0-rc.5` on Windows desktop is the supported baseline. The Host
  internals the plugin probes (`detachSession`, `setState/enqueueOperation`,
  JSONL hot caches, SQLite `_deleteSession`) are still present in this release.
- Unchanged conflict surface versus other installed bundles: the tool name
  `archived_sessions`, the `/archive-cleaner/*` routes, and the
  `sidebar.footer.action` / `shell.overlay` /
  `sidebar.workspaces.session.menu.item` slots remain unique in this profile.

## [1.0.0] - 2026-12-21

First public release. Runtime baseline: DeepSeek Harness `0.3.0-rc.4`, Node.js
22.13 or newer, Windows desktop verified.

### Added

- Sidebar footer action with a live archived count and a modal cleanup flow:
  selectable rows, shared select-all state, clear busy/unreadable badges,
  irreversible warning, indeterminate progress, per-session results, and exact
  byte totals.
- Context-menu **Delete permanently…** action on archived sessions only, sharing
  the same dialog, confirmation, and Host core.
- `archived_sessions` agent tool with `list` and explicit-ID or `all` deletion,
  structured summary output, and readable text for the model.
- Same-origin Host routes for list state, deletion, and shape-only diagnostics.
- Cascade cleanup for JSONL session directories, empty project parents,
  projection cache records and files, persistence/query caches, workspace and
  archive registry entries, and renderer notifications.
- Conservative attachment garbage collection: digest references are read from
  structured events, surviving sessions are scanned, shared objects are kept,
  and reclamation is skipped when survivor state cannot be read. Derived
  request-image cache is cleared only after real orphan removal.
- Tracking of public `AgentHandle`s returned by `create`, `resume`, and
  `createFromData`. An archived idle resident agent is cleanly released through
  its owning handle immediately before deletion; running agents and untracked
  legacy residents are refused.
- Complete zh/en Client dictionaries and metadata locales, original archive-box
  icon, and a detailed Chinese implementation guide with an English summary.
- 25 dependency-free tests across core, Host boundary, and Client contracts.

### Fixed during pre-release review

- Result screen now distinguishes clean success, registry-only cleanup, partial
  failure, partial skip, total refusal, failure with partially freed bytes, and
  success with warnings instead of showing a green success for every case.
- Unknown inspection failures no longer masquerade as “in use”; warning entries
  name the actual unfinished cleanup instead of referring to a nonexistent log
  view; skipped attachment reasons are localized by code and count.
- Timeout/network loss is treated as an unknown outcome with a **Reload list**
  action rather than a confirmed failure that invites blind retries.
- Closing after a row-menu deletion falls back to the resident footer button
  when the original trigger was unmounted.
- Added persistent screen-reader status text, `aria-busy`, confirmation
  description linkage, `aria-disabled` reasoning on rows, and restored focus.
- Removed whole-row dimming for disabled entries and mixed status colors toward
  primary text for readable danger, warning, and success indicators.
- Unified selectable counts between the dialog header and footer; confirmation
  now defaults to the safe **Back** action.

### Security

- Archive-only authorization, strict `session-<uuid>` validation, rooted path
  checks, serialized destructive operations, same-origin/custom-header HTTP
  checks, bounded request bodies, and redacted diagnostics.

### Compatibility

- Specifically developed and exercised against DSH `0.3.0-rc.4` desktop. A
  restart is recommended after first installation so resident agents created
  before handle tracking become cold and deletable.

[Unreleased]: https://github.com/luowen-669/dsh-archives-manager/compare/v1.9.2...HEAD
[1.9.2]: https://github.com/luowen-669/dsh-archives-manager/releases/tag/v1.9.2
[1.9.1]: https://github.com/luowen-669/dsh-archives-manager/releases/tag/v1.9.1
[1.9.0]: https://github.com/luowen-669/dsh-archives-manager/releases/tag/v1.9.0
[1.8.1]: https://github.com/luowen-669/dsh-archives-manager/releases/tag/v1.8.1
[1.8.0]: https://github.com/luowen-669/dsh-archives-manager/releases/tag/v1.8.0
[1.7.0]: https://github.com/luowen-669/dsh-archives-manager/releases/tag/v1.7.0
[1.6.6]: https://github.com/luowen-669/dsh-archives-manager/releases/tag/v1.6.6
[1.6.5]: https://github.com/luowen-669/dsh-archives-manager/releases/tag/v1.6.5
[1.6.4]: https://github.com/luowen-669/dsh-archives-manager/releases/tag/v1.6.4
[1.6.3]: https://github.com/luowen-669/dsh-archives-manager/releases/tag/v1.6.3
[1.6.2]: https://github.com/luowen-669/dsh-archives-manager/releases/tag/v1.6.2
[1.6.1]: https://github.com/luowen-669/dsh-archives-manager/releases/tag/v1.6.1
[1.6.0]: https://github.com/luowen-669/dsh-archives-manager/releases/tag/v1.6.0
[1.5.2]: https://github.com/luowen-669/dsh-archives-manager/releases/tag/v1.5.2
[1.5.1]: https://github.com/luowen-669/dsh-archives-manager/releases/tag/v1.5.1
[1.5.0]: https://github.com/luowen-669/dsh-archives-manager/releases/tag/v1.5.0
[1.4.4]: https://github.com/luowen-669/dsh-archives-manager/releases/tag/v1.4.4
[1.4.3]: https://github.com/luowen-669/dsh-archives-manager/releases/tag/v1.4.3
[1.4.2]: https://github.com/luowen-669/dsh-archives-manager/releases/tag/v1.4.2
[1.4.1]: https://github.com/luowen-669/dsh-archives-manager/releases/tag/v1.4.1
[1.4.0]: https://github.com/luowen-669/dsh-archives-manager/releases/tag/v1.4.0
[1.3.3]: https://github.com/luowen-669/dsh-archives-manager/releases/tag/v1.3.3
[1.3.2]: https://github.com/luowen-669/dsh-archives-manager/releases/tag/v1.3.2
[1.3.1]: https://github.com/luowen-669/dsh-archives-manager/releases/tag/v1.3.1
[1.3.0]: https://github.com/luowen-669/dsh-archives-manager/releases/tag/v1.3.0
[1.2.2]: https://github.com/luowen-669/dsh-archives-manager/releases/tag/v1.2.2
[1.2.1]: https://github.com/luowen-669/dsh-archives-manager/releases/tag/v1.2.1
[1.2.0]: https://github.com/luowen-669/dsh-archives-manager/releases/tag/v1.2.0
[1.1.0]: https://github.com/luowen-669/dsh-archives-manager/releases/tag/v1.1.0
[1.0.1]: https://github.com/luowen-669/dsh-archives-manager/releases/tag/v1.0.1
[1.0.0]: https://github.com/luowen-669/dsh-archives-manager/releases/tag/v1.0.0
