# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

Nothing yet.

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

[Unreleased]: https://github.com/luowen-669/dsh-archive-cleaner/compare/v1.0.0...HEAD
[1.0.0]: https://github.com/luowen-669/dsh-archive-cleaner/releases/tag/v1.0.0
