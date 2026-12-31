# dsh-archives-manager

**Back up, restore, or permanently delete archived DeepSeek Harness (DSH) sessions.**

[简体中文](README.md) · English · [Source repository](https://github.com/luowen-669/dsh-archives-manager) · [Architecture & security boundaries](docs/ARCHITECTURE.md) · [Contributing](CONTRIBUTING.md) · [Security policy](SECURITY.md) · [Changelog](CHANGELOG.md)

Repository: <https://github.com/luowen-669/dsh-archives-manager>

`DSH 0.4.0-rc.2` · `Node.js ≥ 22.13` · `zero runtime dependencies` · `MIT`

---

Archiving in DSH only hides a session from the main list; its logs, attachments, and records still occupy disk space. The plugin's **Manage archived** window brings three choices together: back selected sessions up to a folder you choose and remove them from DSH, restore those backups from the same window later, or permanently delete sessions and reclaim their disk space. Entry points are the sidebar footer button, the archived session's “…” menu, and the `archived_sessions` agent tool.

> All deletions performed through this plugin are irreversible, and nothing is written before you confirm on the red confirmation screen, whose initial focus is on **Back**. Once the deletion is confirmed, the plugin first tries to stop archived sessions that are still running or still hold files open and release their file handles; any session that cannot be stopped or released is skipped. If an agent initiates deletion through the `archived_sessions` tool, the calling session itself is always skipped and never deleted.

## Features

- **Manage archived window:** the sidebar footer button shows a live archived count. The window has **Archived** and **Backups** tabs, lists title, short ID, update time, log size, and availability, and supports select-all, per-row toggles, a keyboard focus trap, `Esc` to go back or close, and focus restoration.
- **Back up to a folder you choose, then remove:** select sessions under Archived and choose **Back up selected…**. Type an absolute folder path or choose **Browse…** to open the operating system's folder picker; the location is remembered. An archived session still resident in memory (just archived, opened from the archive view, or running under an AgentHandle tracked by this plugin) is first stopped and its write handle closed through the same release path used by deletion, then its log is backed up instead of skipping it. A backup contains session logs, subagent and side-conversation sessions, referenced managed attachments (including file aliases), original workspace membership, and workspace order. Every file is hashed with SHA-256 while copying and verified again after writing; originals are removed from DSH only when the whole backup succeeds.
- **Restore or delete backups in the same window:** the Backups tab lists valid backups in the chosen folder with title, time, size, session count, and attachment count. **Restore** verifies the package and puts the session back into its original workspace position, directly in the normal workspace list and immediately usable rather than still archived. **Delete** removes a backup package after a second confirmation, so no manual folder cleanup is needed. Existing DSH sessions are never overwritten; damaged, truncated, or modified backups are refused before any DSH file is touched.
- **Per-session cleanup:** archived rows gain **Delete permanently…** in their context menu; unarchived rows do not. It reuses the same single-session dialog, warning, and result flow.
- **Agent tool:** `archived_sessions` supports `list`, `delete`, `backup`, `list_backups`, `restore`, and `delete_backup`. It returns readable text plus a structured `summary`.
- **Plugin updates:** after installation from npm, DSH's built-in plugin manager checks for and installs updates through npm; no separate updater or companion bundle is included.
- **Cascade cleanup:** the session directory, projection checkpoint, persistence/query hot caches, workspace accounting, archive/pin sets, attachments used only by deleted sessions, and the corresponding derived image cache.
- **Conservative retention:** unarchived sessions, shared attachments, and backups outside DSH's active stores are not touched.
- **Truthful results:** clean success, registry-only cleanup, partial failure, partial skip, total refusal, failure with partially freed bytes, and success with residual warnings are distinct states. A timeout/network loss is an **unknown outcome** that asks you to reload the list, not a confirmed failure.

## Installation

### Install from npm

```sh
dsh plugin --profile desktop add dsh-archives-manager
```

The command above targets the desktop profile (`--profile desktop`). For the web profile, replace `desktop` with `web`.

Install using the full package name `dsh-archives-manager`. After installing from npm, no separate updater is required: open **Plugins** in DSH's sidebar and select **Archived sessions manager**. DSH's built-in plugin manager checks for and installs updates through npm. When a newer version is available, an update button appears on the plugin page; if it does not appear, switch to the **Version information** tab and check again.

### Install from GitHub

1. Clone the repository:

   ```sh
   git clone https://github.com/luowen-669/dsh-archives-manager.git
   ```

2. Note the absolute path of the cloned directory, for example `D:/src/dsh-archives-manager`.
3. Open **Plugins → Add plugin** in DSH's sidebar and select that directory, or ask the agent to run:

   ```text
   plugin_manager action=install_bundle target=D:/src/dsh-archives-manager
   ```

4. After installation, **Manage archived** appears at the bottom of the sidebar and `archived_sessions` appears in the model's tool list.

## Usage

### Batch cleanup

1. Click **Manage archived** in the sidebar footer.
2. Choose rows. Badges such as **In use**, **Unavailable**, or **Cannot inspect** explain disabled rows. Deletable rows start selected; use the header checkbox or toggle rows individually.
3. Click **Delete N permanently…**. The confirmation screen names the selected sessions and explains that logs, titles, registry entries, projection caches, and exclusive attachments will be erased without undo.
4. Click the red **Permanently delete N** button. While deletion runs, an indeterminate progress bar and “Deleting permanently…” appear and the dialog cannot be dismissed.
5. Review the result screen: actual outcome, bytes reclaimed, remaining archived count, per-row reasons, and attachment statistics. Choose **Back to list** to continue or **Done** to close.

The footer number counts **all archived sessions**. The `selected / deletable` counts in the header and footer use **currently deletable rows** as the denominator; busy or uninspectable rows are excluded.

### Backup and restore

1. Under **Archived**, select the sessions you want to keep and click **Back up selected…**.
2. The confirmation page shows the backup location. Edit the path directly, click **Save location**, or click **Browse…** to choose any local or mapped folder. A backup folder cannot be inside DSH's session or attachment storage.
3. Click **Back up and remove N**. The plugin writes the backup and verifies every file before removing the originals from DSH. The result page shows the backup folder and each session's outcome. If a backup succeeds but an occupied original cannot be removed, it is reported as “Backup saved · original remains” and the backup is kept.
4. Switch to the **Backups** tab (available even when the archive is empty) to see backups in the chosen folder, then click **Restore** on one. Restored sessions return directly to the normal workspace session list and are immediately usable, with no unarchive step.
5. Click **Delete** on a backup and confirm to permanently remove that package and its log and attachment copies. The original is no longer in DSH, so once the backup is deleted it cannot be restored from it. Other backups and non-backup files in the folder are untouched.
6. Damaged, truncated, or modified backups are refused before any DSH file is touched. A session whose id already exists in DSH is never overwritten.

Each backup is a self-contained subdirectory of the chosen folder with `manifest.json`, `sessions/<session-id>/…` (the original JSONL directories), and `attachments/…` (managed attachment objects, file objects, and aliases referenced by those sessions). Copy the folder to another drive and point the same window at it to restore from there. Backup deletion only removes directories with a valid backup manifest; it never cleans other files.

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

`all` and `sessionIds` are mutually exclusive. Invalid IDs, unarchived sessions, and unreleasable targets are skipped individually without blocking other targets. On DSH 0.4, the Host stops a running archived target's agent before deleting it; the calling session itself is always skipped. Structured output includes `deletedCount`, `failedCount`, `skippedCount`, `freedBytes`, `remainingArchived`, full `results`, and attachment statistics.

Back up selected sessions to a chosen folder and remove them from the archive:

```json
{
  "action": "backup",
  "sessionIds": ["session-xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx"],
  "backupDir": "D:/DSH backups"
}
```

List backups and restore one:

```json
{"action":"list_backups","backupDir":"D:/DSH backups"}
```

```json
{"action":"restore","backupIds":["20261231T103000Z-xxxxxxxx-abcd"],"backupDir":"D:/DSH backups"}
```

Delete backup packages:

```json
{"action":"delete_backup","backupIds":["20261231T103000Z-xxxxxxxx-abcd"],"backupDir":"D:/DSH backups"}
```

For `backup`, `summary` includes `backedUpCount`, `backupOnlyCount`, `failedCount`, `skippedCount`, `backupDir`, `remainingArchived`, and per-session results. For `restore`, it includes `restoredCount`, `skippedCount`, `failedCount`, and per-backup results; restored sessions leave the archived set and become usable in the workspace. `delete_backup` includes `deletedCount`, `failedCount`, `freedBytes`, and per-backup results. All actions also return readable text.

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
| Unarchived sessions, pending sessions, or targets still held by a write/open handle | Unarchived rows are skipped; write-lock conflicts are refused by the Host before any write on DSH 0.4 |
| The session that invoked the deletion via the `archived_sessions` tool | Always skipped as `session-live`; the current Agent is not interrupted |
| Backups, snapshots, and exports outside DSH's active stores | Never touched |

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

Three routes are registered on DSH `webServer`, removed when the plugin unloads, and remain behind the host's session authentication; the deletion route additionally requires same-origin browser metadata and a custom protocol header.

| Method and path | Purpose / constraints |
|---|---|
| `GET /archive-cleaner/state` | Returns `{ok,version,count,items,deleting}`; no local paths or session bodies |
| `POST /archive-cleaner/delete` | Requires `Content-Type: application/json*` and `x-dsh-archive-cleaner: 1`; body ≤ 64 KiB; `{"ids":[...]}` or `{"all":true}` |
| `GET /archive-cleaner/diagnostics` | Service shape, counts, and handle-tracker status only; no titles, IDs, or content |

`*` means the `Content-Type` may include parameters such as `charset`, for example `application/json; charset=utf-8`.

`Sec-Fetch-Site: cross-site` is refused; `Origin: null` is refused; a present `Origin` must match `Host`. Rejections include `400 missing-protocol-header`, `400 invalid-json`, `400 invalid-request`, `403 forbidden`, `405` with `Allow`, `413 body-too-large`, and `415 unsupported-media-type`. Exceptions become JSON errors. Desktop users never need to call these routes manually; they exist for the Client, maintainers, and upgrade diagnostics.

## Compatibility

- Compatibility baseline: **DSH `0.4.0-rc.2`**. `engines.dsh` is `^0.4.0-rc.2`; `engines.node` is `>=22.13.0`.
- The DSH 0.4 primary path relies only on public contracts: `workspaceRegistry.deleteSession()`, `sessionPersistence.capabilities()/stat()`, `sessionQuery.listSessions()/readSession()/readTitle()`, `workspace/session-deleted`, `webServer.register()`, and `tools.register()`. Projection-cache sweeping and query hot-cache invalidation remain best-effort probes (`sessionProjectionCache.table`, `sessionQuery._observations/_db`); their absence degrades to a warning and never undoes the Host's deletion. The 0.3 `detachSession`, `setState/enqueueOperation`, and `AgentHandle.dispose` probes live only on the fallback path.
- The DSH desktop app has not been exercised on macOS/Linux. Core, Host fake, and Client contract tests run on Linux and Windows with Node 22/24 in CI. Light theme has not been screenshot-reviewed screen by screen, but CSS is token-based plus `color-mix()`, with no fixed palette except the original icon.
- After a DSH upgrade, run `npm run check`, inspect `/archive-cleaner/diagnostics` in the live profile, and verify the Host deletion flow, stop listeners, and attachment GC with one temporary archived session. Avoid batch-deleting important archives on an unverified release candidate.

## License

[MIT License](LICENSE) © 2026 dsh-archives-manager contributors. Original 36×36 SVG icon. Code of Conduct: [Contributor Covenant 2.1](CODE_OF_CONDUCT.md). DeepSeek Harness and its marks belong to their respective owners; this is an independent third-party plugin, not an official DeepSeek release.
