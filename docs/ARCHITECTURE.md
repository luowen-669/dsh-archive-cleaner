# Architecture and security boundaries

This document describes the implementation in `dsh-archives-manager`
against DeepSeek Harness `0.4.0-rc.2`. It is intended for contributors, plugin
reviewers, and maintainers adapting the integration after a DSH upgrade.

## DSH 0.4 execution model

On DSH 0.4 the destructive sequence belongs to the Host. The plugin calls
`workspaceRegistry.deleteSession(rootId)`; the registry computes the deletion
set (root plus `parentSession` descendants from stored and live headers),
dispatches `workspace/session-stop` for all members, waits up to
`deleteReleaseTimeoutMs` for holders to release, takes each member's
persistence write lock, removes history descendants-first, removes the gone
members from the header index, workspace accounting, and archive/pin sets, and
announces `workspace/session-deleted`. The plugin's remaining work on this
path is read-only preflight (archive membership, title, storage size), a
pre-deletion scan of attachment references across the deletion set, and
best-effort post-deletion hygiene (projection-cache sweep, query cache
invalidation, orphan attachment reclamation). Sections below that describe
direct file removal, registry commits, and `AgentHandle` tracking document the
DSH 0.3 fallback, selected only when `workspaceRegistry.deleteSession` is
absent.

## 1. Design goals

1. **Permanent means complete for DSH's active stores.** A deleted session must
   not remain discoverable through logs, projection checkpoints, search hot
   caches, workspace rows, archive counts, or exclusive attachments.
2. **Deletion is narrower than archiving.** Only IDs already present in the
   archive set can be destroyed. Submitting an unarchived ID is a skipped no-op.
3. **Never race a user's live work.** A resident agent is released only through
   an owning handle observed by this plugin. After the user confirms deletion
   or backup, a tracked agent may be cancelled and released even if it is still
   running; a live holder without a tracked handle is refused.
4. **Uncertainty is reported as uncertainty.** A skipped target is not a
   success. A timeout is not proof of failure. A partially removed file tree is
   not described as a deleted session record.
5. **No runtime supply chain.** Host and core use only Node built-ins. The
   Client is a single module-loader bundle with no build step or network calls
   beyond same-origin DSH routes.

## 2. Component map

```mermaid
flowchart TB
  subgraph Renderer["DSH renderer (sandboxed Client bundle)"]
    Footer["sidebar.footer.action<br/>Manage archived + live count"]
    Menu["archived row menu item<br/>Delete permanently…"]
    Dialog["shell.overlay dialog<br/>store → confirm → progress → results"]
    Dict["zh / en dictionaries<br/>theme-token CSS"]
    Footer --> Dialog
    Menu --> Dialog
    Dialog --- Dict
  end

  subgraph Host["DSH Host plugin (index.js)"]
    Routes["webServer routes<br/>state · diagnostics · delete · backup · restore<br/>delete-backup · settings · pick-directory"]
    Tool["archived_sessions tool<br/>list · delete · backup · list_backups<br/>restore · delete_backup"]
  end

  subgraph Core["Single mutation core (lib/cleaner.js)"]
    Queue["Promise tail<br/>serialized mutations"]
    Guard["archive check · ID validation<br/>busy probe · owned-handle release"]
    Files["session directories<br/>JSONL log removal"]
    Caches["projection table + backups<br/>persistence/query hot caches"]
    Registry["workspace entity detach<br/>archive/pin setState"]
    GC["attachment reference inventory<br/>orphan-only deletion + derived cache"]
    Queue --> Guard --> Files --> Caches --> Registry --> GC
  end

  Dialog -->|"fetch JSON, same origin"| Routes --> Queue
  Tool --> Queue
  Core --- Services["DSH services<br/>workspaceRegistry · sessionPersistence<br/>sessionQuery · sessionProjectionCache<br/>sessions · agents"]
  GC --> Events["api-session/removed"]
```

The renderer never touches the filesystem or registries directly. The HTTP
handler and agent tool are adapters with no deletion logic of their own.

### Module responsibilities

| Module | Responsibility |
|---|---|
| `index.js` | Cordis injection, HTTP routing/validation, tool schema/renderer, registration cleanup |
| `lib/cleaner.js` | Read model, handle tracking, serialized deletion, cache invalidation, registry commit, attachment GC, redacted diagnostics |
| `client.js` | Slot registrations, dictionary/CSS bundle, observable dialog store, confirm/result classification, accessibility |
| `scripts/verify-release.mjs` | CI/release audit of package allowlist, docs, links, line endings, private-path residue |

## 3. Trust boundary and input validation

### HTTP

`ctx.inject(['webServer'], …)` registers exact paths only. Every handler is
wrapped by a same-origin check:

- `Sec-Fetch-Site: cross-site` is rejected; `Origin: null` is rejected;
- if `Origin` is present, its host must equal the request `Host`;
- the route remains behind DSH's own desktop session authentication.

`POST /archive-cleaner/delete` additionally requires:

- method `POST` (otherwise `405` with `Allow`);
- `x-dsh-archive-cleaner: 1` (otherwise `400 missing-protocol-header`);
- `Content-Type: application/json*` (otherwise `415`); `*` permits parameters
  such as `charset`, for example `application/json; charset=utf-8`;
- a body of at most 64 KiB (otherwise `413`);
- parseable JSON object (otherwise `400 invalid-json`);
- exactly a non-empty array of strings under `ids`, or boolean `all: true`;
  both together or neither is rejected as `400 invalid-request`.

Responses include `Cache-Control: no-store`. Exceptions are mapped to JSON
errors. Headers alone are not a CSRF replacement for DSH authentication; they
are defense in depth that also prevents a simple cross-site form/fetch from
triggering a destructive same-origin call.

### Agent tool

`archived_sessions` exposes the actions `list`, `delete`, `backup`,
`list_backups`, `restore`, and `delete_backup`, with optional `sessionIds` or
`all` for deletion and backup, optional `backupDir` for backup, listing,
restore, and backup deletion, and optional `backupIds` for restore and backup
deletion. It calls the same public functions as the HTTP adapters. Backup
folders are validated as absolute paths outside DSH's session and attachment
storage. The model cannot supply workspace IDs or arbitrary file operations.

### Session IDs and filesystem roots

`normalizeSessionId` accepts only canonical `session-<uuid>` text. The cleaner
never constructs a filesystem path from arbitrary request text before this
check. Session directories are discovered from trusted persistence metadata
and configured roots; each discovered directory must have a basename equal to
the validated ID and resolve inside the allowed persistence roots before
`fs.rm` is called. Symbolic-link aliases for attachments are unlinked as links,
never traversed as a directory tree.

## 4. Read model and busy reasons

`listArchived()` walks the registry's archive IDs in order. For each it reads
`persistence.stat(id)` and a title through `sessionQuery.readTitle(id)` and
returns a row without local paths:

`{id, index, title, createdAt, updatedAt, sizeBytes, status, deletable, reason?, needsEviction?}`.

Statuses:

- `ready`: files exist and the ID is not held;
- `missing`: only a registry ghost remains, still deletable;
- `unreadable`: files exist but stat/read reports corruption, still deletable;
- `idle-resident`: archived idle agent with a tracked owning handle; shown as
  deletable and released as part of deletion;
- `busy`: not deletable, with a machine reason;
- `error`: inspection itself failed (`inspection-failed`); the Client shows
  “无法检查 / Cannot inspect”, never “in use”.

`busyReason(id)` protects these holders in order:

1. `session-live`: current `DSH_SESSION_ID` or `ctx.sessions.get(id)`;
2. `agent-live`: `ctx.agents.get(id)`;
3. `pending-session`: persistence reports pending materialization;
4. `write-handle-open`: persistence tracker reports a writer;
5. `handle-open`: tracker reports an open handle for this ID.

An archived target whose live Agent has an owning handle in this plugin's
in-memory map is releasable on the DSH 0.4 path. The `idle-resident` status is
shown only when the tracked Agent reports `idle`; a tracked running Agent keeps
its busy display but deletion and backup still release it through the owner
handle after confirmation. A live holder without a tracked handle is refused.

## 5. Owning AgentHandle tracking

### Why

An idle agent remains in memory after archiving. Its log write handle can keep
the session “live” even though the user has no running task. DSH's owner
capability is `AgentHandle.dispose`; the Web controller discards it, while the
plugin context is not its owner. Directly disposing only `agent.scope` is not
enough: an experiment on a disposable fixture left both the registry entry and
the session live.

### Mechanism

At cleaner construction the plugin installs wrappers on the public methods of
the `agents` service:

```text
registry.create(...)        → await original → record returned handle.agent.id → handle
registry.resume(...)        → await original → record returned handle.agent.id → handle
registry.createFromData(...)→ await original → record returned handle.agent.id → handle
```

The map lives only in memory. An `agent/disposed` listener removes stale
entries. `cleaner.dispose()` is registered in a Cordis effect; on unload it
restores previous property descriptors and clears the map. It never disposes an
agent merely because the plugin is unloading.

### Release precondition and proof

`releaseIdleResident(id, allowRunning = false)` requires `agents.get(id)` to
exist and the tracked handle's `.agent` to be identical to that live object.
Without `allowRunning`, the Agent must report `status === 'idle'`. Deletion and
backup call `releaseIdleResident(id, true)`, so a tracked running Agent is
cancelled and waited for quiescence too. The function calls
`await handle.dispose()` and waits up to about four seconds for both
`agents.get(id)` and `sessions.get(id)` to stop referring to the target. Only a
successful release clears the busy reason and allows deletion or backup to
continue.

The tracked owner teardown cancels, waits for quiescence, closes persisted data,
detaches the live session and agent, unwinds scope effects, and removes the
teardown from the agent loop's ownership set.

### Limits

- A running agent without a tracked owning handle never reaches
  `handle.dispose`. A tracked running agent is cancelled through its handle only
  during a confirmed deletion or backup.
- Handles created before this plugin instance loaded are unknowable through
  public APIs. The plugin does not inspect private closure arrays or guess by
  insertion order. Those agents remain protected until DSH restarts and loads
  them cold on demand.
- HMR/plugin reload resets the map; this is why the install guide recommends a
  restart before judging resident-agent behavior.

## 6. Deletion pipeline

`deleteSessions(request)` normalizes targets and appends one operation to a
private Promise tail. Every mutation, including concurrent HTTP/tool calls,
runs to completion in order; a rejected tail is converted so later operations
still execute. `busy`/`deleting` is exposed to the UI for progress display.

For each valid ID, `deleteOne` performs:

1. **Recheck archive membership.** Not present → `skipped / not-archived`.
2. **Busy check and optional owned-handle release** as described above. Still
   held → `skipped` with the holder code.
3. **Read decoration and discover state.** Title read failure is non-fatal.
   Stat failure may mean corruption; directory discovery still locates logs.
4. **Collect attachment references before removing the log.** Only structured
   object fields are considered. The map is retained in memory and never
   returned from the public tool.
5. **Remove session directories.** Each candidate directory is validated as a
   direct child of an allowed persistence root, measured for freed bytes, and
   removed recursively with retries. Empty project parents are `rmdir`ed.
   Failure here returns `failed / filesystem-delete-failed` before registry
   mutation, leaving a retryable archive entry.
6. **Invalidate persistence hot state.** `coldLogMemo`,
   `migrationPreparations`, and matching `listedHeaders` entries are evicted;
   problems are warnings.
7. **Remove projection checkpoints.** `sessionProjectionCache.table.delete(id)`
   runs through the cache table so its own persistence/domain behavior is
   preserved. Same-ID `.json` and `.json.*` backups are swept; failures become
   `projection-cache*` warnings. Freed bytes include checkpoint files and, when
   the cache table actually rewrote one, the measured pre-delete usage.
8. **Invalidate query state.** `sessionQuery._observations.cache.delete(id)`,
   plus `_deleteSession('persisted', id)` and `('live', id)` when the SQLite
   engine is open. Failures become `query-*` warnings.
9. **Commit registry cleanup** in `workspaceRegistry.enqueueOperation`:
   - for every entity owning the ID, `await entity.detachSession(id)`; this
     removes the row from its workspace table and persists the change;
   - build the next registry state without the ID in `archivedSessionIds` or
     `pinnedSessionIds`, then `await reg.setState(next)` (or the `global.set`
     compatibility fallback);
   - drop `headers`, `sessionPaths`, `missingSessionPaths`, and
     `invalidSessionPaths` entries for the ID.
   Registry commit failure returns `failed / registry-update-failed`,
   `partial: true`, with actual removed-file and freed-byte facts. Because
   files are already gone, retry treats the entry as a ghost and completes the
   commit.
10. **Notify renderer.** `api-session/removed` is emitted after a successful
    registry commit; notification failure is only `renderer-notice-failed`.
11. **Return public row.** Internal attachment maps are stripped. A row is
    `deleted` only after registry commit succeeds.

This is not a multi-store ACID transaction. It is an ordered, retry-oriented
pipeline: the irreversible filesystem step cannot be rolled back, so the
registry entry is deliberately removed only after files are gone, and a
registry failure leaves an explicit ghost that retry can clear.

## 7. Attachment reclamation

### Candidate extraction

`attachmentRefsOf(id)` calls `sessionQuery.readSession(id)` and iteratively walks
every returned event value. A value contributes only when it is an object with
its own string `attachmentId` matching `sha256:<64 hex>`, optionally with a
basename `name`. Hashes appearing in message text, tool arguments, or tool
output are not references.

For each digest the plugin retains the set of basenames. Candidate maps from
several successfully deleted targets in one batch are merged by digest.

### Survivor inventory

After target logs are gone, `survivingAttachmentRefs(deletedIds)` calls
`sessionQuery.listSessions()`, skips deleted IDs and records that are neither
persisted nor live, then reads every remaining session. Any unreadable
survivor aborts the whole reclamation (`skipped / survivor-unreadable`). An
inventory failure aborts as `inventory-failed`. If any deleted target's log
could not be decoded, reclamation is also skipped
(`deleted-log-unreadable`) even if other targets produced candidates.

This conservative choice protects shared data at the cost of sometimes leaving
orphans for later manual cleanup. A skipped GC is never reported as complete.

### Removal

For each candidate absent from the survivor reference set:

- canonical objects: `attachments/v1/objects/<xx>/<hex>` and
  `attachments/v1/file-objects/<xx>/<hex>`;
- named aliases: `attachments/v1/files/<xx>/<hex>/<name>`, only for safe
  basenames (no separators, NUL, `.` or `..`) and still verified inside the
  attachment root.

Only regular files and symlinks are unlinked. Empty shard and per-digest alias
directories are removed best-effort. `lstat` or unlink errors other than
`ENOENT` produce `attachment-stat` / `attachment-delete` warnings and the
object is not counted as removed.

If at least one file was removed, entries in
`cache/attachments/request-images` are cleared and measured; these are derived
images regenerated on demand. No source attachment is cleared merely because a
request cache exists. `summary.freedBytes` includes objects, aliases, and
derived bytes actually removed.

## 8. Outcome classification and Client state

The Client keeps a small external store (`open`, `focusIds`, `phase`, `items`,
`selected`, `confirming`, `deleting`, `results`, `loadError`, `actionError`,
`unknownOutcome`). `useSyncExternalStore` subscribes React to it.

`outcomeOf(result)` is a pure classifier exported under `_internals` for tests.
It inspects actual row statuses, `wasMissingOnDisk`, warning arrays, attachment
skip state, and counts to choose one of:

- `success`, `registry-only`, `deleted-with-registry` (green);
- `partial-failed`, `partial-skipped`, `none-deleted`, `warnings` (amber);
- `failed` (red).

Title, icon, summary, details, and screen-reader announcement all derive from
that single outcome. This prevents contradictory combinations such as a green
check with “Permanently deleted 0”.

Network/HTTP handling:

- `api()` has explicit timeouts via `AbortController`.
- A thrown timeout/network code sets `unknownOutcome`. The Host may still be
  deleting. The only primary action is `reloadAfterUnknown()`, which returns to
  the list and calls `refresh()`.
- A definite HTTP error stays on the confirmation screen with `actionError`;
  the user may retry or go back.

### Accessibility contract

- The dialog has `role="dialog"`, `aria-modal`, `aria-labelledby`, optional
  `aria-describedby` pointing to the irreversible warning, and `aria-busy`
  while deleting.
- A visually hidden live node is rendered when the dialog opens. Its text is
  initially empty and is updated on confirmation, progress, and result; error
  outcomes switch to `role="alert"` / assertive.
- Focus enters the dialog, cycles inside it with `Tab`, stays contained while
  busy, and returns to the opener if still connected, otherwise to the footer
  trigger.
- Disabled rows use focusable checkboxes with `aria-disabled="true"`, ignore
  changes, and reference title/meta/reason via `aria-describedby`.
- Color comes from DSH semantic tokens. Foreground status text uses
  `color-mix()` toward `label-primary`; reduced-motion disables spinners and
  transitions.

## 9. DSH internal dependencies and degradation

| Contract | Kind | If absent / fails |
|---|---|---|
| `webServer` exact route registration | Public plugin API | No routes; tool/UI state fails visibly, no hidden direct filesystem path |
| `workspaceRegistry.archivedSessionIds` / `setState` / `enqueueOperation` | Registry instance surface; partially public semantics | Diagnostics report shape; commit may use `global.set` fallback or fail as `registry-update-failed` |
| `entity.detachSession(id)` | Workspace entity method | Registry commit throws rather than leaving workspace row while removing archive ID |
| `sessionPersistence.stat`, roots | Public-ish persistence surface | Corrupt stat falls back to rooted directory discovery; missing root yields ghost/error |
| `coldLogMemo`, `listedHeaders`, `migrationPreparations`, tracker fields | Persistence implementation details | Optional chaining / warnings; never required to locate arbitrary paths |
| `sessionProjectionCache.table.delete(id)` | Cache table contract | Warning plus same-ID file sweep; record may remain as warning |
| `sessionQuery.readTitle/listSessions/readSession` | Query service | Title optional; attachment GC skipped if inventory/survivors cannot be read |
| `_observations`, `_db`, `_deleteSession` | `sessionQuery` private members | Optional invalidation warnings; persisted search reconciles from missing log later |
| `AgentRegistry.create/resume/createFromData`, `agents.get`, `agent.status`, `handle.dispose` | Public agent contracts wrapped by plugin | Untracked/running agents refused; original descriptors restored on unload |

Diagnostics return only constructors/booleans/counts and tracked-handle totals.
They never return session IDs, titles, messages, roots with user names, or
attachment digests. Use them after upgrading DSH to see which optional
contracts are still present.

## 10. Test architecture

- `test/fake-host.mjs` creates a temporary home with real JSONL-ish files and
  fake registry/persistence/query/projection services plus a live-event log.
- `test/cleaner.test.mjs` exercises real filesystem mutations, shared/orphan
  attachments, corruption, ghosts, traversal IDs, serialization, and tracked
  idle-agent release.
- `test/host.test.mjs` registers the real plugin entry against a fake Cordis
  context and fake HTTP server, covering cleanup, methods, headers, origin,
  body limits, JSON shape, and tool parity.
- `test/client.test.mjs` loads the actual Client bundle in a Node `vm` with a
  fake loader, verifies registration/dictionaries, and tests the pure outcome
  classifier across nine result families.
- `test/registry-layout.test.mjs` verifies the npm package name, Client module
  id, bundle patch name, repository metadata, and the absence of legacy
  updater artifacts.
- `scripts/verify-release.mjs` audits metadata, exports, publish allowlist,
  community files, relative links, LF endings, and private-path residue.

CI runs these on Linux and Windows with Node 22 and 24. The release workflow
packs only after the same suite passes on a version tag.

## 11. Updates

Updates are provided by DSH's built-in plugin manager: the plugin is published
to npm as `dsh-archives-manager` and installed from a registry spec. DSH checks
the registry for newer versions and installs them from
**Settings → Plugins → dsh-archives-manager**. The
plugin itself contains no update-check, download, or file-replacement code, no
update HTTP route, no companion bundle, and no standalone updater.

Maintainer releases bump `package.json` and `CHANGELOG.md`, commit, and push a
matching `v*` tag. `.github/workflows/release.yml` runs the checks, packs the
tarball, publishes through npm trusted publishing (GitHub Actions OIDC), waits
for the registry to expose the new version, and then creates the GitHub
Release. No npm publishing token is stored in the repository or GitHub Secrets.

## 12. Backup and restore

The backup pipeline lives in `lib/backup.js` (filesystem and hashing helpers)
and the backup/restore methods of `lib/cleaner.js`. It shares the deletion
serialization slot, so backup, delete, and restore never overlap.

**Backup location.** `POST /archive-cleaner/settings` accepts only an absolute
folder path outside `sessionPersistence` roots and outside
`$DSH_HOME/attachments`; a drive/filesystem root is refused. The chosen path is
stored atomically in `$DSH_HOME/archive-manager/settings.json`. The default is
`$DSH_HOME/archived-backups`. `POST /archive-cleaner/pick-directory` opens the
HOST operating system's folder picker (Windows PowerShell FolderBrowserDialog,
macOS `osascript`, Linux `zenity`/`kdialog`); typing the path always remains
available when no picker is installed.

**Package format.** Each root session gets one directory below the backup root:
`<timestamp>-<short-id>-<nonce>/`. `manifest.json` records format
`dsh-archives-manager-backup` version 1, root id, title, archive position,
workspace snapshot (id, title, original `sessionIds` order), every member
(root, subagent and side-conversation descendants), each member's original
session-root-relative storage paths, all copied files with size and SHA-256,
and every copied attachment path with size and SHA-256. Session files live
under `sessions/<member-id>/<storage-index>/…`; attachment files keep their
`objects/`, `file-objects/`, or `files/` relative layout under `attachments/`.
Projection checkpoints, search indexes, and derived request-image caches are
derived data and are not backed up; DSH rebuilds them from the restored log.

**Resident sessions.** An archived root and its descendants are often still
resident in memory when archived or opened from the archive view. Before
copying any file, `buildBackupFor()` calls the same tracked-owner release used
by deletion (`releaseIdleResident(member, true)`) for every member present in
the Agent registry, which also cancels and waits for a running tracked Agent
and closes its write handle. If any member is still live afterwards, the
backup returns `session-busy` before allocating a package or removing the
original. A live holder without a tracked handle remains refused as
`session-live`.

**Write then remove.** `backupSessions()` copies and hashes every file, writes
the manifest last, re-reads every recorded file and checks its size and hash,
and only then calls the same `deleteTargets()` path used by permanent deletion.
If verification fails the incomplete package directory is removed and the
original session is untouched. If the original cannot be removed after a
verified backup, the row is reported as `backup-only` and the package remains
restorable.

**Restore.** `restoreBackups()` validates manifest shape and every relative path
(no absolute paths, backslashes, `.`/`..`, or paths escaping the package or
session root), verifies every recorded file hash before touching DSH, and
refuses to overwrite a session that already exists. Session files are copied
into sibling staging paths first; only after every member, attachment, and hash
check succeeds are they renamed into their original session-root-relative
locations. Missing attachments are restored; existing content-addressed
attachments are left as they are. Persistence and query caches for restored ids
are invalidated, the original workspace entity receives each restored session
through `attachSession()` and is reordered to the manifest's workspace order. The
root is explicitly removed from `archivedSessionIds` through
`unarchiveSession()` (with a direct registry-state fallback) so the restored
session returns to the normal usable workspace list rather than the archived
set. `api-session/added` is emitted for restored members so the open Web session
list can pick them up without a restart.

**Delete backup packages.** `deleteBackups()` accepts explicit backup ids and
the same validated backup folder. For each id it requires a directory whose
`manifest.json` passes `validateManifest()` before removing the package
recursively through `fs.rm`; invalid ids, missing packages, and directories
without a valid manifest are reported as failures and left untouched. The
operation shares the serialization slot with backup, restore, and deletion.
`POST /archive-cleaner/delete-backup` exposes it to the dialog's second-step
confirmation, and the `archived_sessions` tool exposes it as `delete_backup`.

**Agent tool parity.** `archived_sessions` exposes `backup`, `list_backups`,
`restore`, and `delete_backup` with the same folder validation, serialization,
and result objects as the dialog's HTTP routes.
