# dsh-archive-cleaner

**Real permanent deletion for archived DeepSeek Harness (DSH) sessions.**

[简体中文](README.md) · English · [Source repository](https://github.com/luowen-669/dsh-archive-cleaner) · [Architecture & security boundaries](docs/ARCHITECTURE.md) · [Contributing](CONTRIBUTING.md) · [Security policy](SECURITY.md) · [Changelog](CHANGELOG.md)

Repository: <https://github.com/luowen-669/dsh-archive-cleaner>

`DSH 0.4.0-rc.2` · `Node.js ≥ 22.13` · `zero runtime dependencies` · `MIT`

---

Archiving in DSH hides a session from the main list; its logs, attachment references, and registry entries remain on disk. This plugin adds a guarded permanent-delete path for **archived** sessions through three entrances that share one Host implementation:

1. a batch cleanup dialog opened from the sidebar footer;
2. a red **Delete permanently…** item on archived session context menus;
3. an `archived_sessions` agent tool with `list` and `delete` actions.

> Permanent deletion cannot be undone. Only archived sessions are accepted; on DSH 0.4 a resident or running archived session is first stopped and released by the Host's deletion flow before it is removed, except the session that is executing the request itself. The red confirmation screen puts initial focus on the safe **Back** action.

## Features

- **Batch cleanup:** the sidebar footer shows **Clean archived** with a live archived count. The dialog lists title, short ID, update time, log size, and availability. It supports select-all, clear-selection, per-row toggles, a keyboard focus trap, `Esc` to go back or close, and focus restoration.
- **Per-session cleanup:** archived rows gain **Delete permanently…** in their context menu; unarchived rows do not. It reuses the same single-session dialog, warning, and result flow.
- **Agent tool:** `archived_sessions` accepts `{"action":"list"}`, `{"action":"delete","sessionIds":["session-…"]}`, or `{"action":"delete","all":true}`. It returns readable text plus a structured `summary`.
- **One-click update:** the refresh icon beside **Clean archived** asks GitHub for the latest release. When a newer version exists, one click on **Update to vX.Y.Z** downloads the source from GitHub, verifies the package identity, replaces the installed files, and asks DSH to reload the plugin.
- **Update card on the plugin detail page:** DSH **Settings → Plugins → dsh-archive-cleaner** shows the installed version, the latest version, **Update to vX.Y.Z**, "Check again", and "Retry" at the bottom of the version-information page. This is the primary update entry and shares the same Host routes as the sidebar refresh button.
- **Update without starting the plugin:** the installation ships a standalone updater (`Update-ArchiveCleaner.cmd` / `Update-ArchiveCleaner.ps1` / `scripts/update-standalone.mjs`) that talks to GitHub directly, needs neither a running DSH nor an enabled plugin, and keeps working when a major client upgrade refuses to load the plugin.
- **Cascade cleanup:** the session directory, projection checkpoint, persistence/query hot caches, workspace accounting, archive/pin sets, attachments used only by deleted sessions, and the corresponding derived image cache.
- **Conservative retention:** unarchived sessions, shared attachments, and backups outside DSH's active stores are not touched.
- **Truthful results:** clean success, registry-only cleanup, partial failure, partial skip, total refusal, failure with partially freed bytes, and success with residual warnings are distinct states. A timeout/network loss is an **unknown outcome** that asks you to reload the list, not a confirmed failure.
- **Accessible interaction:** semantic dialog and checkboxes, `aria-disabled` rows with associated reasons, a persistent live region, `aria-busy`, indeterminate progress, focus restoration, reduced-motion support, and AA-oriented mixed status colors for both DSH themes.

## Installation

Requires the DSH desktop app `0.4.0-rc.2` and Node.js `22.13+`. Runtime code uses Node built-ins only: there are no npm dependencies to install and no build step.

### From a source checkout (verified in the live desktop app)

```sh
git clone https://github.com/luowen-669/dsh-archive-cleaner.git
```

Note the absolute checkout path, for example `D:/src/dsh-archive-cleaner`. Then either:

1. open **Plugins → Add plugin** in DSH and select that local directory; or
2. ask the agent to call the plugin-manager tool:

```text
plugin_manager action=install_bundle target=D:/src/dsh-archive-cleaner
```

A successful install reports `application: "applied"` and `enabled: true`. **Clean archived** appears at the bottom of the sidebar and `archived_sessions` appears in the model's tool list.

> **DSH 0.4 no longer needs a restart for deletion.** The Host's `workspaceRegistry.deleteSession()` dispatches `workspace/session-stop` for the whole deletion set, waits for holders to release, and takes the write locks itself; the legacy DSH 0.3 manual path retains the “restart once after first installing” limitation.

### From a GitHub Release

Every `v*` tag runs the [release workflow](.github/workflows/release.yml), which executes the tests and attaches `dsh-archive-cleaner-<version>.tgz` plus `SHA256SUMS`. The archive is a standard npm-pack artifact containing Host, Client, locales, icon, README, and LICENSE, without tests or repository automation. If your DSH version supports installing from a local archive or URL, use the release asset as the install target. Installing from a checked-out directory is the path exercised against the live desktop app.

### Reloading a linked development checkout

```text
plugin_manager action=set_plugin target=include:archive-cleaner enabled=true
```

The Host reloads and the Client receives new code over HMR. The owning-handle map is shared per Agent registry, so a reloaded instance still releases Agents that were resident before the reload.

### One-click update (source fetched from GitHub)

The primary entry is the **Plugin update** card at the bottom of the **Settings → Plugins → dsh-archive-cleaner** detail page: opening the page checks GitHub automatically, and a newer release offers **Update to vX.Y.Z** directly. The refresh icon beside **Clean archived** in the sidebar footer remains as a shortcut that opens the same update dialog.

**Check again** sends `force=1`, bypassing the two-minute check cache and reaching GitHub; after every check the card shows "Last checked: HH:MM:SS", so the click always has visible feedback.

The detail-page card, sidebar update dialog, HTTP routes, and standalone updater share one update implementation and now take a cross-process lock per installation directory: when triggered at the same time, the later caller gets `update-in-progress` (HTTP 409 in the UI) and no files are replaced concurrently; after the first caller finishes, the other reports "up to date".

1. Click the refresh icon to the right of **Clean archived** in the sidebar footer. The plugin asks the GitHub Releases API for the latest published release.
2. The dialog either reports **You are on the latest version, vX.Y.Z** or shows the new version, its release notes, and an **Update to vX.Y.Z** button.
3. The Host downloads the source archive for that tag from `https://api.github.com/repos/luowen-669/dsh-archive-cleaner/tarball/vX.Y.Z` (GitHub redirects to `codeload.github.com`), extracts it into a temporary directory, and verifies the package name (`dsh-archive-cleaner`), that the version equals the release tag, that `engines.dsh` and all required files are present, and that the archive has no absolute paths, `..`, or symbolic links.
4. Before replacing anything, the current managed files are backed up to `%USERPROFILE%\.dsh\dsh-archive-cleaner\backups\<from>-to-<to>-<timestamp>\`. The update then replaces `index.js`, `client.js`, `cordis.patch.yml`, `icon.svg`, README/CHANGELOG/LICENSE, the `lib/`, `locale/`, `docs/` directories, and the standalone updater files (`scripts/update-standalone.mjs`, `Update-ArchiveCleaner.ps1`, `Update-ArchiveCleaner.cmd`). A source checkout's `.git/`, `tests/`, `.github/`, and other files under `scripts/` are left untouched; a failed apply restores the backup automatically.
5. After writing the files the plugin asks DSH HMR to recompose `include:archive-cleaner`; the dialog reports that a reload was requested. Restart DSH if the interface does not change by itself.

The updater talks only to the fixed `luowen-669/dsh-archive-cleaner` GitHub API and archive URLs; it accepts no user-supplied URL or file path. Anonymous GitHub API calls are limited to 60 per hour, and check results are cached in memory for two minutes. Backups are not deleted automatically; remove them by hand when disk space matters.

```sh
# Check only (read-only: current version, latest version, availability)
curl --cookie "<your-dsh-session-cookie>" http://127.0.0.1:<port>/archive-cleaner/update/check

# Run the update (same endpoint the dialog uses)
curl --cookie "<your-dsh-session-cookie>" -X POST \
  -H "content-type: application/json" -H "x-dsh-archive-cleaner: 1" \
  -d "{}" http://127.0.0.1:<port>/archive-cleaner/update
```

### When the plugin cannot start: standalone update (no plugin activation)

After a major client upgrade, `engines.dsh` can make DSH refuse to load the plugin, which also hides the in-app update button. The standalone updater shipped in the installation directory bypasses DSH and loads no plugin code; it runs the same check, download, verification, backup, and replace sequence:

**Windows (double-click):** run `Update-ArchiveCleaner.cmd` in the installation or source directory.

**Windows (command line, with optional arguments):**

```powershell
powershell -ExecutionPolicy Bypass -File .\Update-ArchiveCleaner.ps1 -Check
powershell -ExecutionPolicy Bypass -File .\Update-ArchiveCleaner.ps1
powershell -ExecutionPolicy Bypass -File .\Update-ArchiveCleaner.ps1 -Dir D:\path\to\dsh-archive-cleaner
```

The PowerShell launcher looks for `DSH_NODE_EXECUTABLE`, then `node` on `PATH`, then the default `DeepSeek Harness.exe` (run with `ELECTRON_RUN_AS_NODE=1`).

**Any OS with Node.js:**

```sh
node scripts/update-standalone.mjs --check
node scripts/update-standalone.mjs
node scripts/update-standalone.mjs --dir /path/to/dsh-archive-cleaner --json
```

- The default target is the directory above the script; `--dir` / `-Dir` points at another installation. `--version x.y.z` / `-Version x.y.z` only accepts the latest GitHub release version.
- Backup location, package identity and required-file validation, and rollback on failure are identical to the in-plugin updater; backups stay under `~/.dsh/dsh-archive-cleaner/backups/`.
- The updater does not check the running DSH version and does not start the plugin. Restart or reload DSH afterwards to load the installed version. If the new release still declares incompatibility with the current DSH, the plugin stays skipped while the files are updated, and the updater can be run again at any time.

## Usage

### Batch cleanup

1. Click **Clean archived** in the sidebar footer.
2. Choose rows. Badges such as **In use**, **Unavailable**, or **Cannot inspect** explain disabled rows. Deletable rows start selected; use the header checkbox or toggle rows individually.
3. Click **Delete N session(s)…**. The confirmation screen names the selected sessions and explains that logs, titles, registry entries, projection caches, and exclusive attachments will be erased without undo.
4. Click the red **Permanently delete N** button. While deletion runs, an indeterminate progress bar and “Deleting permanently…” appear and the dialog cannot be dismissed.
5. Review the result screen: actual outcome, bytes reclaimed, remaining archived count, per-row reasons, and attachment statistics. Choose **Back to list** to continue or **Done** to close.

The footer number counts **all archived sessions**. The `selected / deletable` counts in the header and footer use **currently deletable rows** as the denominator; busy or uninspectable rows are excluded.

### Archived-row context menu

Archived rows have a red **Delete permanently…** item; unarchived rows do not. It opens a dialog scoped to that session and still requires confirmation. If a successful deletion removes the original menu trigger and row, focus falls back to the still-present footer button.

### `archived_sessions` tool

```json
{"action":"list"}
```

```json
{
  "action": "delete",
  "sessionIds": ["session-xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx"]
}
```

```json
{"action":"delete","all":true}
```

`all` and `sessionIds` are mutually exclusive. Invalid IDs, unarchived sessions, running sessions, and otherwise busy targets are skipped individually without blocking other targets. Even `all` never force-deletes a running session. Structured output includes `deletedCount`, `failedCount`, `skippedCount`, `freedBytes`, `remainingArchived`, full `results`, and attachment statistics.

## Deletion boundary

| Object | Behavior |
|---|---|
| `sessions/<project>/<session-id>/` | Recursively removed by `workspaceRegistry.deleteSession()` on DSH 0.4 (together with subagent and side-conversation descendants); removed by the plugin only on the DSH 0.3 fallback path |
| `sessions/<project>/` | Removed only when empty |
| Projection checkpoint `storages/session_projcache/sessions/<id>.json*` | Removed through the cache table's persistent delete plus cleanup of checkpoint backup files |
| JSONL persistence hot caches | Per-ID invalidation of `coldLogMemo`, `listedHeaders`, and `migrationPreparations` |
| `sessionQuery` observations | Invalidated; if the SQLite index is open, matching search rows are deleted too |
| `workspaces[].sessionIds` | Removed, persisted, and broadcast as `workspace/session-deleted` by the registry on DSH 0.4; `detachSession(id)` is used only on the 0.3 fallback path |
| `archivedSessionIds`, `pinnedSessionIds` | Removed from both sets by the registry after deletion on DSH 0.4; submitted by the plugin only on the 0.3 fallback path |
| Managed attachments | Only canonical objects, aliases, and empty parent directories referenced by deleted sessions and by **no** surviving session are removed |
| Derived request-image cache | Cleared only when orphan attachment objects were actually removed; rebuilt on demand |
| Ghost archive entries with no files | Registry is still cleaned and the row reports `wasMissingOnDisk` |
| Running archived agent | On DSH 0.4 the Host's `workspace/session-stop` listeners stop and release it before deletion; a timeout or a lock held by another process refuses the whole deletion before anything is written |
| Unarchived, pending, write-handle/open-handle owner | Unarchived rows are skipped; write-lock conflicts are refused by the Host before any write on DSH 0.4 |
| The session executing this delete request | Always skipped as `session-live`; the current Agent is not interrupted |
| Backups, snapshots, and exports outside DSH's active stores | Never touched |

### Archived agents that are still resident (DSH 0.4)

On DSH 0.4, `workspaceRegistry.deleteSession(id)` first dispatches `workspace/session-stop` for the whole deletion set (the root plus its subagent and side-conversation descendants), waits up to `deleteReleaseTimeoutMs`, then takes each member's persistence write lock, removes stored history, drops the members from workspace accounting, the archive/pin sets, and the header index, and announces `workspace/session-deleted`. The plugin's Agent and the built-in listeners respond to the stop request and release the handles they own.

- Running or idle archived agent → stopped and released by the Host, then deleted.
- Stop timeout or a member still held by another process → refused before any write and reported per row as `session-busy`; files and registry state stay intact.
- The session executing this request → skipped as `session-live` before the Host is called.
- Backend without delete support (`capabilities().delete === false`) → skipped as `delete-unsupported`.

### Archived agents that are still resident (DSH 0.3 fallback path)

When DSH archives a just-finished session it hides the session but does not necessarily destroy the idle resident agent, whose log write handle may still be open. The Web controller calls `ctx.agents.create/resume` but keeps only `handle.agent`; the owner-only `handle.dispose` is otherwise lost.

At activation this plugin wraps the public `AgentRegistry` methods `create`, `resume`, and `createFromData`, records each returned `AgentHandle`, and restores the original methods on unload. If the deletion target is archived, its agent reports `status === 'idle'`, and its owning handle is tracked, the plugin first awaits `handle.dispose()`. That is the owner's own teardown: cancel, wait for quiescence, close the write handle, detach from live Session/Agent registries, and release the scope. Disk deletion starts only after the references disappear.

- Running → always refused as `session-live`; the plugin does not preempt user work.
- Idle with a tracked handle → released automatically, then deleted; the row reports `releasedResident: true`.
- Idle legacy agent loaded before the plugin → no owned handle exists, so it is conservatively refused; one restart makes it cold.

### Why attachment reclamation is conservative

1. Before deletion the plugin decodes each target log and reads only structured `attachmentId: sha256:<64 hex>` fields on event objects, not hash-like text inside tool output.
2. After log removal it scans the union of references from **all surviving persisted sessions**. If any survivor cannot be read, all attachment reclamation for the batch is skipped with a reason rather than risking a shared object.
3. It removes only candidates outside that survivor set, covering `attachments/v1/objects/<xx>/<hex>`, `file-objects/<xx>/<hex>`, and named aliases under `files/<xx>/<hex>/<name>`.
4. An orphan shared by several deleted sessions is removed once. A corrupt log can still have its session and registry entry deleted, but attachment reclamation is marked skipped instead of guessing at its references.

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the state machine, sequence, trust boundary, and invariants.

## Results, warnings, and failures

The top-level report is `ok`, `deletedCount`, `failedCount`, `skippedCount`, `freedBytes`, `results[]`, `attachments`, and `remainingArchived[]`. Each row's `status` is `deleted`, `skipped`, or `failed`.

| Situation | UI treatment | What it communicates |
|---|---|---|
| Deleted records, no failure/skip/warning | Green **Deletion complete** | “Permanently deleted N session(s), reclaimed X” |
| Only `wasMissingOnDisk` ghosts were deleted | Green **Archive registry entries cleared** | Does not claim log files were erased |
| Real deletions plus cleaned ghosts | Green **Deletion complete** | Secondary line notes how many only cleared stale registry entries |
| Some failed and some deleted | Amber **Some sessions failed to delete** | Separate deleted/failed/skipped counts and reclaimed bytes |
| Nothing failed but some/all were skipped | Amber **Some sessions were not deleted / Nothing was deleted** | No green success icon and never “Permanently deleted 0” |
| Registry update failed after files were partly/fully removed | Red **Deletion failed** | Does not claim a deleted session record; states files/bytes and that retry is needed to clear registry |
| Session deleted with residual projection-cache/attachment/derived-cache warnings | Amber **Sessions deleted, but N related cleanup item(s) need attention** | Lists real warning codes with counts; does not point to a nonexistent log view |
| Attachment reclamation skipped | Counted as an unfinished item | Localized from `reasonCode + count`, never raw backend English |
| Request timeout/network loss | **Deletion result unknown** | Primary action **Reload list**; retry deletion is offered only after an explicit HTTP rejection |

Common per-row codes:

| Code | Meaning |
|---|---|
| `not-archived` / `invalid-id` | Outside archive set / not a valid `session-<uuid>`; nothing happened |
| `not-found` | DSH 0.4 Host reports the root session no longer exists |
| `session-busy` | DSH 0.4 Host timed out waiting for holders to stop, or another process holds a write lock; nothing was written |
| `delete-unsupported` | The persistence backend reports no delete support (`capabilities().delete === false`) |
| `not-deletable` | The target is a subagent whose creator still exists; it can only be deleted with its root |
| `delete-failed` | DSH 0.4 Host failed to remove history or update the registry after taking the locks; surviving members keep their registry state |
| `session-live` / `agent-live` | Still resident and not a releasable tracked idle agent |
| `pending-session` / `write-handle-open` / `handle-open` | Not materialized yet, or still owned by a writer/open handle |
| `filesystem-delete-failed` | Filesystem refused log removal; registry is left intact for retry |
| `registry-update-failed` | Files were removed but registry commit failed; entry remains archived and a retry clears it as a ghost |
| `internal-error` | An unexpected error occurred before destructive commit |

Deleted rows may include `filesRemoved`, `wasMissingOnDisk`, `freedBytes`, `projectionCacheRemoved`, `releasedResident`, and `warnings[]`. Warning codes and labels exist in both Client dictionaries, for example `projection-cache-file`, `attachment-delete`, and `request-image-cache`. Non-fatal warnings do not turn an actually deleted log into a failed row, but they change the result screen's tone, title, and screen-reader announcement.

### Definite rejection vs unknown outcome

- An **explicit HTTP rejection** (`400 invalid-request`, `500 internal-error`, etc.) means the request ended with an error and can be corrected or retried.
- On a **timeout or dropped connection**, stopping the browser wait does not stop the Host deletion already in progress. The UI neither claims failure nor success. The only primary action is **Reload list**, which reads the real archive state before any further attempt.

Unknown inspection failures are shown as “Cannot inspect” with the real reason instead of “in use”. Unknown busy codes show “Not deletable right now (reason code)”. Disabled rows are not dimmed as a whole: only the checkbox is softened, title switches to secondary text, and the opaque reason uses a contrast-oriented mix. Reasons and metadata are associated with the still-focusable `aria-disabled` checkbox through `aria-describedby`. Danger, warning, and success text mixes state colors toward `label-primary` rather than using saturated status colors as small foreground text directly.

## HTTP routes

Five routes live on DSH `webServer`, are removed when the plugin unloads, and remain behind the host's session authentication. The deletion and update routes additionally require same-origin browser metadata and a custom protocol header.

| Method and path | Purpose / constraints |
|---|---|
| `GET /archive-cleaner/state` | Returns `{ok,version,count,items,deleting}`; no local paths or session bodies |
| `POST /archive-cleaner/delete` | Requires `Content-Type: application/json*` and `x-dsh-archive-cleaner: 1`; body ≤ 64 KiB; `{"ids":[...]}` or `{"all":true}` |
| `GET /archive-cleaner/diagnostics` | Service shape, counts, and handle-tracker status only; no titles, IDs, or content |
| `GET /archive-cleaner/update/check` | Reads the latest GitHub Release and returns `{ok,repo,repoUrl,currentVersion,latestVersion,updateAvailable,releaseUrl,publishedAt,notes}`; read-only |
| `POST /archive-cleaner/update` | Requires `Content-Type: application/json*` and `x-dsh-archive-cleaner: 1`; body is `{}` or `{"version":"X.Y.Z"}` (must equal the latest release); downloads the source, backs up, replaces managed files, and returns `{ok,updated,fromVersion,toVersion,backupDir,reload}` |

`Sec-Fetch-Site: cross-site` is refused; `Origin: null` is refused; a present `Origin` must match `Host`. Rejections include `400 missing-protocol-header`, `400 invalid-json`, `400 invalid-request`, `403 forbidden`, `405` with `Allow`, `413 body-too-large`, and `415 unsupported-media-type`. Exceptions become JSON errors. Desktop users never need to call these routes manually; they exist for the Client, maintainers, and upgrade diagnostics.

## Compatibility

- Compatibility baseline: **DSH `0.4.0-rc.2`**. `engines.dsh` is `^0.4.0-rc.2`; `engines.node` is `>=22.13.0`. The previous 0.3.0-rc.5 live baseline remains recorded in older releases.
- The DSH 0.4 primary path relies only on public contracts: `workspaceRegistry.deleteSession()`, `sessionPersistence.capabilities()/stat()`, `sessionQuery.listSessions()/readSession()/readTitle()`, `workspace/session-deleted`, `webServer.register()`, and `tools.register()`. Projection-cache sweeping and query hot-cache invalidation remain best-effort probes (`sessionProjectionCache.table`, `sessionQuery._observations/_db`); their absence degrades to a warning and never undoes the Host's deletion. The 0.3 `detachSession`, `setState/enqueueOperation`, and `AgentHandle.dispose` probes live only on the fallback path.
- The DSH desktop app has not been exercised on macOS/Linux. Core, Host fake, and Client contract tests run on Linux and Windows with Node 22/24 in CI. Light theme has not been screenshot-reviewed screen by screen, but CSS is token-based plus `color-mix()`, with no fixed palette except the original icon.
- After a DSH upgrade, run `npm run check`, inspect `/archive-cleaner/diagnostics` in the live profile, and verify the Host deletion flow, stop listeners, and attachment GC with one temporary archived session. Avoid batch-deleting important archives on an unverified release candidate.

## Development and testing

```sh
git clone https://github.com/luowen-669/dsh-archive-cleaner.git
cd dsh-archive-cleaner
npm run check
```

| Command | Purpose |
|---|---|
| `npm run check:syntax` | Parse Host, core, and Client entries with Node |
| `npm run check:manifest` | Release audit: package metadata/exports, community files, relative Markdown links, LF endings, private-path residue |
| `npm test` | 45 tests: core 13, updater 7, Host 7, Client contracts/result classification 6, DSH 0.4 official deletion path 9, standalone updater 3 |
| `npm run check` | All of the above |
| `npm pack --dry-run` | Inspect publish artifact without publishing |

Tests use only Node built-ins and synthetic sessions under OS temp directories; they never connect to a real DSH home. Coverage includes cascade deletion and shared-attachment retention, exclusive file aliases, derived cache cleanup, five busy refusals, ghost entries, `all`, aborting GC when survivors are unreadable, corrupt-log registry cleanup, traversal-shaped IDs, serialized duplicate deletion, owned idle-agent release, refusal/restoration for running and untracked agents, plus the DSH 0.4 `deleteSession()` delegation, descendant-only attachment reclamation, delegating a running archived session to the Host, refusing the current session to delete itself, stop-timeout skipping, corrupt-log scanning, and `all` batch semantics. HTTP same-origin/method/protocol-header/media-type/size/shape rules, tool/core consistency, bilingual dictionary key/placeholder parity, focus/ARIA/color static constraints, and nine result-classification regressions are also covered.

The live acceptance record on DSH `0.3.0-rc.5` dark desktop covered opening and dismissing the dialog, select-all and partial selection, `Esc` back/close, focus restoration, archived-only context-menu item, scoped single-session dialog, and a real delete of a synthetic idle archived fixture: green success, directory/checkpoint/registry removed, footer count updated live, original archived logs unchanged. The DSH 0.4 path is covered by Host-double contract tests; live acceptance after loading must be run in the target profile.

Before contributing, read [CONTRIBUTING.md](CONTRIBUTING.md) and [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). Report vulnerabilities privately as described in [SECURITY.md](SECURITY.md).

## License

[MIT License](LICENSE) © 2026 dsh-archive-cleaner contributors. Original 36×36 SVG icon. Code of Conduct: [Contributor Covenant 2.1](CODE_OF_CONDUCT.md). DeepSeek Harness and its marks belong to their respective owners; this is an independent third-party plugin, not an official DeepSeek release.
