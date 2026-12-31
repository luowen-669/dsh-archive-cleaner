# Security Policy

`dsh-archives-manager` permanently deletes local session data. Bugs in its
guardrails, path validation, attachment accounting, or host integration can
cause data loss, so reports about those boundaries are treated as security
issues even when they are not remote-code-execution vulnerabilities.

## Supported versions

| Version | Supported | Runtime baseline |
|---|---|---|
| 1.9.2 | Yes | DSH `0.4.0-rc.2`, Node.js 22.13+ |
| 1.9.1 | No | DSH `0.4.0-rc.2`, Node.js 22.13+ (superseded: finalized overview, documentation, and attribution corrections in 1.9.2) |
| 1.9.0 | No | DSH `0.4.0-rc.2`, Node.js 22.13+ (superseded: resident-session backup fix in 1.9.1) |
| 1.8.1 | No | DSH `0.4.0-rc.2`, Node.js 22.13+ (superseded: backup deletion and restore-to-workspace behavior in 1.9.0) |
| 1.8.0 | No | DSH `0.4.0-rc.2`, Node.js 22.13+ (superseded: dialog focus and accessibility fixes in 1.8.1) |
| 1.7.0 | No | DSH `0.4.0-rc.2`, Node.js 22.13+ (superseded: backup/restore management added in 1.8.0) |
| 1.6.6 | No | DSH `0.4.0-rc.2`, Node.js 22.13+ (superseded: package renamed to `dsh-archives-manager` in 1.7.0) |
| 1.6.5 | No | DSH `0.4.0-rc.2`, Node.js 22.13+ (superseded: overview wording refined in 1.6.6) |
| 1.6.4 | No | DSH `0.4.0-rc.2`, Node.js 22.13+ (superseded: plugin overview and user documentation were revised in 1.6.5) |
| 1.6.3 | No | DSH `0.4.0-rc.2`, Node.js 22.13+ (superseded: plugin-page descriptions contained an unrelated product comparison) |
| 1.6.2 | No | DSH `0.4.0-rc.2`, Node.js 22.13+ (superseded: legacy standalone updater and companion removed in 1.6.3) |
| 1.6.1 | No | DSH `0.4.0-rc.2`, Node.js 22.13+ (superseded: repository and source-updater renamed in 1.6.2) |
| 1.6.0 | No | DSH `0.4.0-rc.2`, Node.js 22.13+ (superseded: initial npm bootstrap; release publishing moved to OIDC) |
| 1.5.2 | No | DSH `0.4.0-rc.2`, Node.js 22.13+ (superseded: original npm package name; original source archive still uses `dsh-archive-cleaner`) |
| 1.5.1 | No | DSH `0.4.0-rc.2`, Node.js 22.13+ (superseded: standalone window wrappers removed in 1.5.2) |
| 1.5.0 | No | DSH `0.4.0-rc.2`, Node.js 22.13+ (superseded: anonymous GitHub API rate limit broke updates) |
| 1.4.4 | No | DSH `0.4.0-rc.2`, Node.js 22.13+ (superseded: updater card lived inside the main plugin) |
| 1.4.3 | No | DSH `0.4.0-rc.2`, Node.js 22.13+ (superseded: standalone updater had no own window) |
| 1.4.2 | No | DSH `0.4.0-rc.2`, Node.js 22.13+ (superseded: card wording) |
| 1.4.1 | No | DSH `0.4.0-rc.2`, Node.js 22.13+ (superseded: no update confirmation dialog) |
| 1.4.0 | No | DSH `0.4.0-rc.2`, Node.js 22.13+ (superseded: no visible updater entry) |
| 1.3.3 | No | DSH `0.4.0-rc.2`, Node.js 22.13+ (superseded; in-plugin updater removed in 1.4.0) |
| 1.3.2 | No | DSH `0.4.0-rc.2`, Node.js 22.13+ (superseded) |
| 1.3.1 | No | DSH `0.4.0-rc.2`, Node.js 22.13+ (superseded) |
| 1.3.0 | No | DSH `0.4.0-rc.2`, Node.js 22.13+ (superseded) |
| 1.2.2 | No | DSH `0.4.0-rc.2`, Node.js 22.13+ (superseded) |
| 1.2.1 | No | DSH `0.4.0-rc.2`, Node.js 22.13+ (superseded: resident Agent write handle) |
| 1.2.0 | No | DSH `0.4.0-rc.2`, Node.js 22.13+ (superseded: sidebar ghost row) |
| 1.0.1 | No | DSH `0.3.0-rc.5`, Node.js 22.13+ (superseded) |
| 1.0.0 | No | DSH `0.3.0-rc.4`, Node.js 22.13+ (superseded) |
| < 1.0.0 | No | Unreleased development builds |

DSH release candidates change internal contracts. A report that a newer DSH
version refuses to load the plugin or exposes a new destructive edge is in
scope for this policy even if the table above has not been updated yet.

## Reporting a vulnerability

Prefer GitHub's private vulnerability reporting: open this repository's
**Security** tab and choose **Report a vulnerability**. That creates a private
advisory visible only to you and the maintainers. If private reporting is not
enabled, open a minimal issue asking the maintainer for a private channel and
do not include exploit details or personal data in that issue.

Please include:

- plugin version, DSH version and build channel, operating system, and Node.js
  version;
- the affected operation (`list`, UI delete, HTTP delete, tool delete, install,
  or unload);
- a minimal reproduction using synthetic sessions under a temporary `DSH_HOME`;
- which invariant failed: an unarchived session was touched, a running agent
  was interrupted, a shared attachment was removed, a path escaped the
  persistence root, an unauthenticated/cross-origin request could delete, or a
  registry/file state was left unsafe;
- redacted logs or screenshots. Never send real session titles, prompts,
  credentials, access tokens, or attachment contents.

Maintainers will confirm receipt, reproduce against a disposable fixture, and
coordinate disclosure through the private advisory. Please leave reasonable
time for a fix and release before publishing details.

## What is not a vulnerability

- The target user can delete their own archived sessions by design. The plugin
  has no undo; the confirmation dialog and runtime guardrails are the safety
  boundary, not a claim that deletion is reversible.
- A live agent without a tracked owning handle, or a resident agent whose handle
  predates plugin load, is refused. Refusal is an intentional guardrail;
  reports that it should silently kill such an agent are feature requests.
- Files outside DSH's active stores (manual backups, disk snapshots, exports)
  are out of scope and are never promised to be deleted.
- Vulnerabilities in DSH itself should be reported to the DSH maintainers.
  Report integration-relevant behavior here only if this plugin makes the
  impact worse.

## Security design

The trust boundary, input validation, same-origin HTTP rules, cascade ordering,
and conservative attachment policy are documented in
[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). The short version:

- only IDs already in `workspaceRegistry.archivedSessionIds` are accepted;
- IDs must match `session-<uuid>` and discovered paths must stay inside the
  configured persistence roots;
- the renderer endpoint requires same-origin browser metadata plus a custom
  protocol header and JSON media type; it does not bypass DSH authentication;
- an agent without a tracked owning handle is never cancelled or force-released
  for deletion or backup; only an agent whose owning handle this plugin tracked
  can be cancelled and released;
- attachments shared with any surviving session are retained; unreadable
  survivor state aborts reclamation for the whole batch.
