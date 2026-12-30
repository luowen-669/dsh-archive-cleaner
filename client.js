window.__ModuleLoader__.load({
  id: 'dsh-archive-cleaner',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useCallback, useEffect, useRef, useState, useSyncExternalStore } = React
    const NS = 'archiveCleaner'
    const PROTOCOL_HEADER = 'x-dsh-archive-cleaner'
    const EMPTY_IDS = Object.freeze([])

    const DICT = {
      zh: {
        'footer.label': '清理已归档',
        'footer.aria': '清理已归档会话（{count} 个）',
        'menu.delete': '永久删除…',
        'menu.aria': '永久删除已归档会话',
        'dialog.title.all': '清理已归档会话',
        'dialog.title.one': '永久删除会话',
        'dialog.close': '关闭',
        'dialog.loading': '正在读取归档列表…',
        'dialog.loadError': '读取归档列表失败：{message}',
        'dialog.retry': '重试',
        'dialog.empty': '没有已归档的会话。',
        'dialog.emptyHint': '在会话菜单里选择“归档会话”后，它会出现在这里等待清理。',
        'dialog.focusGone': '该会话已不在归档列表中。',
        'dialog.untitled': '未命名会话',
        'dialog.selectAll': '全选',
        'dialog.clearSelection': '取消全选',
        'dialog.selection': '已选 {selected} / {total}',
        'dialog.deleteButton': '删除所选…',
        'dialog.deleteButtonCount': '删除 {count} 个会话…',
        'dialog.cancel': '取消',
        'dialog.badge.inUse': '使用中',
        'dialog.badge.registryOnly': '仅剩登记',
        'dialog.badge.unreadable': '日志不可读',
        'dialog.badge.inspectionFailed': '无法检查',
        'dialog.badge.unavailable': '暂不可删',
        'dialog.reason.session-live': '会话仍在使用中，暂时无法删除。',
        'dialog.reason.agent-live': '会话仍在使用中，暂时无法删除。',
        'dialog.reason.pending-session': '会话尚未落盘，暂时无法删除。',
        'dialog.reason.write-handle-open': '会话仍被写入句柄占用，暂时无法删除。',
        'dialog.reason.handle-open': '会话仍被打开，暂时无法删除。',
        'dialog.reason.inspection-failed': '无法读取该会话状态，暂时不能删除。',
        'dialog.reason.unavailable': '暂不可删除（原因：{reason}）。',
        'confirm.title': '确认永久删除',
        'confirm.titleUnknown': '删除结果未知',
        'confirm.body': '将永久删除 {count} 个已归档会话。会话日志、标题、工作区登记、投影缓存，以及仅供这些会话使用的附件都会被清除。',
        'confirm.irreversible': '此操作无法撤销，删除后无法恢复或取消归档。',
        'confirm.listMore': '以及另外 {count} 个会话',
        'confirm.back': '返回',
        'confirm.action': '永久删除 {count} 个',
        'deleting.title': '正在永久删除…',
        'deleting.body': '正在清理 {count} 个会话的日志与关联数据。请保持窗口开启。',
        'deleting.progress': '正在删除会话',
        'results.title': '删除完成',
        'results.titleRegistry': '归档登记已清理',
        'results.titleWarnings': '会话已删除，但有 {count} 项关联清理未完成',
        'results.titlePartialFailed': '部分会话删除失败',
        'results.titlePartialSkipped': '部分会话未删除',
        'results.titleFailed': '删除失败',
        'results.titleNoneDeleted': '未删除任何会话',
        'results.summary': '已永久删除 {count} 个会话，释放 {size}。',
        'results.summaryPlain': '已永久删除 {count} 个会话。',
        'results.summaryRegistryOnly': '已清除 {count} 个残留归档登记；对应文件此前已不存在。',
        'results.registryOnlyCount': '其中 {count} 个仅清理了残留登记，文件此前已不存在。',
        'results.summaryWithUndone': '已删除 {deleted} 个会话；{undone} 个未删除（失败 {failed}，跳过 {skipped}）。',
        'results.summaryNoneDeleted': '没有会话被删除（失败 {failed}，跳过 {skipped}）。',
        'results.freedAmount': '已释放 {size}。',
        'results.remaining': '归档列表中还剩 {count} 个会话。',
        'results.status.deleted': '已删除',
        'results.status.skipped': '已跳过',
        'results.status.failed': '失败',
        'results.registryOnly': '仅清除了残留登记',
        'results.attachments': '附件：回收 {objects} 个孤立对象、{files} 个文件（{size}），并清理 {cache} 个派生图片缓存。',
        'results.attachmentsSkipped': '附件回收已跳过：{reason}',
        'results.attachmentsSkipped.survivor-unreadable': '附件回收已跳过：{count} 个仍保留的会话无法读取，无法确认附件是否仍被引用。',
        'results.attachmentsSkipped.deleted-log-unreadable': '附件回收已跳过：{count} 个被删日志无法解码以识别其附件引用。',
        'results.attachmentsSkipped.inventory-failed': '附件回收已跳过：无法枚举仍保留的会话。',
        'results.attachmentsSkipped.reclamation-failed': '附件回收已跳过：{reason}',
        'results.warningHeading': '{count} 项关联清理未完成：',
        'results.warningItem': '{label} ×{count}',
        'results.done': '完成',
        'results.backToList': '返回列表',
        'results.detailList': '逐项结果',
        'confirm.reload': '重新读取列表',
        'error.deleteUnknown': '未收到删除结果；操作可能仍在 DSH 中执行。请先重新读取归档列表，确认实际状态后再决定是否重试。',
        'sr.deleting': '正在永久删除 {count} 个会话，请稍候。',
        'warning.persistence-cache': '持久化后端内存索引未完全释放',
        'warning.projection-cache': '投影缓存记录未能删除',
        'warning.projection-cache-file': '投影缓存文件残留',
        'warning.query-observation-cache': '查询观察缓存未能失效',
        'warning.query-search-index': '搜索索引记录未能清除',
        'warning.registry-update-failed': '工作区与归档登记未能更新',
        'warning.renderer-notice-failed': '界面移除通知未能发送',
        'warning.request-image-cache': '派生请求图片缓存未完全清空',
        'warning.attachment-stat': '附件对象状态读取失败',
        'warning.attachment-delete': '独占附件对象删除失败',
        'reason.not-archived': '已不在归档列表中，未执行删除。',
        'reason.invalid-id': '不是有效的会话 ID。',
        'reason.session-live': '会话仍在使用中，未执行删除。',
        'reason.agent-live': '会话仍在使用中，未执行删除。',
        'reason.pending-session': '会话尚未落盘，未执行删除。',
        'reason.write-handle-open': '写入句柄仍被占用，未执行删除。',
        'reason.handle-open': '会话仍被打开，未执行删除。',
        'reason.filesystem-delete-failed': '删除会话文件失败：{message}',
        'reason.registry-update-failed': '会话文件已删除，但工作区登记未能更新；请重试以清除残留记录。',
        'reason.internal-error': '内部错误：{message}',
        'error.timeout': '请求超时，请检查 DSH 是否仍在运行。',
        'error.network': '无法连接到 DSH 服务，请确认窗口仍在运行。',
        'error.generic': '操作失败：{message}',
        'update.button': '检查更新',
        'update.buttonAria': '检查插件更新',
        'update.title': '插件更新',
        'update.checking': '正在检查 GitHub 上的最新版本…',
        'update.current': '已是最新版本 v{version}',
        'update.available': '发现新版本 v{latest}（当前 v{current}）',
        'update.latest': '最新版本 v{version}',
        'update.notes': '发布说明',
        'update.install': '一键更新到 v{latest}',
        'update.installing': '正在从 GitHub 下载源码并更新…',
        'update.installingHint': '请保持窗口开启。更新完成后插件会自动重新加载。',
        'update.done': '已更新到 v{to}（原 v{from}）。',
        'update.doneReload': '插件已请求重新加载；如果界面没有变化，请重启 DSH。',
        'update.doneRestart': '更新已写入磁盘，请重启 DSH 后生效。',
        'update.upToDate': '当前已是最新版本，无需更新。',
        'update.error': '更新失败：{message}',
        'update.retry': '重试',
        'update.close': '关闭',
        'update.repo': '源码仓库',
        'update.progress': '正在更新插件',
        'detail.title': '插件更新',
        'detail.subtitle': '从 GitHub Release 检查并安装新版 dsh-archive-cleaner。',
        'detail.current': '当前版本 v{version}',
        'detail.available': '可更新到 v{latest}',
        'detail.upToDate': '已是最新',
        'detail.recheck': '重新检查',
        'detail.checking': '检查中…',
        'detail.unavailable': '更新服务不可用：插件宿主未运行或与当前 DSH 不匹配。',
        'detail.hint': '插件无法加载时，可在插件目录运行 Update-ArchiveCleaner.cmd（Windows）或 node scripts/update-standalone.mjs 完成更新。',
        'detail.checkedAt': '最近检查：{time}',
      },
      en: {
        'footer.label': 'Clean archived',
        'footer.aria': 'Clean archived sessions ({count})',
        'menu.delete': 'Delete permanently…',
        'menu.aria': 'Permanently delete archived session',
        'dialog.title.all': 'Clean archived sessions',
        'dialog.title.one': 'Delete session permanently',
        'dialog.close': 'Close',
        'dialog.loading': 'Reading archived sessions…',
        'dialog.loadError': 'Could not read archived sessions: {message}',
        'dialog.retry': 'Retry',
        'dialog.empty': 'No archived sessions.',
        'dialog.emptyHint': 'Archive a session from its menu and it will wait here to be cleaned.',
        'dialog.focusGone': 'This session is no longer archived.',
        'dialog.untitled': 'Untitled session',
        'dialog.selectAll': 'Select all',
        'dialog.clearSelection': 'Clear selection',
        'dialog.selection': '{selected} of {total} selected',
        'dialog.deleteButton': 'Delete selected…',
        'dialog.deleteButtonCount': 'Delete {count} session(s)…',
        'dialog.cancel': 'Cancel',
        'dialog.badge.inUse': 'In use',
        'dialog.badge.registryOnly': 'Registry only',
        'dialog.badge.unreadable': 'Unreadable log',
        'dialog.badge.inspectionFailed': 'Cannot inspect',
        'dialog.badge.unavailable': 'Unavailable',
        'dialog.reason.session-live': 'This session is still in use and cannot be deleted yet.',
        'dialog.reason.agent-live': 'This session is still in use and cannot be deleted yet.',
        'dialog.reason.pending-session': 'This session is not materialized on disk yet.',
        'dialog.reason.write-handle-open': 'A write handle still owns this session.',
        'dialog.reason.handle-open': 'This session is still open.',
        'dialog.reason.inspection-failed': 'The session state could not be read, so it cannot be deleted yet.',
        'dialog.reason.unavailable': 'Not deletable right now (reason: {reason}).',
        'confirm.title': 'Confirm permanent deletion',
        'confirm.titleUnknown': 'Deletion result unknown',
        'confirm.body': 'Permanently delete {count} archived session(s). Their logs, titles, workspace accounting, projection caches, and attachments used only by them will be erased.',
        'confirm.irreversible': 'This cannot be undone. Deleted sessions cannot be restored or unarchived.',
        'confirm.listMore': 'and {count} more session(s)',
        'confirm.back': 'Back',
        'confirm.action': 'Permanently delete {count}',
        'deleting.title': 'Deleting permanently…',
        'deleting.body': 'Cleaning the logs and related data of {count} session(s). Keep this window open.',
        'deleting.progress': 'Deleting sessions',
        'results.title': 'Deletion complete',
        'results.titleRegistry': 'Archive registry entries cleared',
        'results.titleWarnings': 'Sessions deleted, but {count} related cleanup item(s) need attention',
        'results.titlePartialFailed': 'Some sessions failed to delete',
        'results.titlePartialSkipped': 'Some sessions were not deleted',
        'results.titleFailed': 'Deletion failed',
        'results.titleNoneDeleted': 'Nothing was deleted',
        'results.summary': 'Permanently deleted {count} session(s) and reclaimed {size}.',
        'results.summaryPlain': 'Permanently deleted {count} session(s).',
        'results.summaryRegistryOnly': 'Cleared {count} stale archive registry entr(y/ies); the files were already absent.',
        'results.registryOnlyCount': '{count} of them only cleared a stale registry entry because the files were already absent.',
        'results.summaryWithUndone': 'Deleted {deleted} session(s); {undone} were not deleted ({failed} failed, {skipped} skipped).',
        'results.summaryNoneDeleted': 'No sessions were deleted ({failed} failed, {skipped} skipped).',
        'results.freedAmount': '{size} was reclaimed.',
        'results.remaining': '{count} session(s) remain archived.',
        'results.status.deleted': 'Deleted',
        'results.status.skipped': 'Skipped',
        'results.status.failed': 'Failed',
        'results.registryOnly': 'Stale registry entry cleared',
        'results.attachments': 'Attachments: reclaimed {objects} orphan object(s), {files} file(s) ({size}), and cleared {cache} derived image cache file(s).',
        'results.attachmentsSkipped': 'Attachment reclamation skipped: {reason}',
        'results.attachmentsSkipped.survivor-unreadable': 'Attachment reclamation skipped: {count} surviving session(s) could not be read, so shared references cannot be ruled out.',
        'results.attachmentsSkipped.deleted-log-unreadable': 'Attachment reclamation skipped: {count} deleted log(s) could not be decoded to identify their attachment references.',
        'results.attachmentsSkipped.inventory-failed': 'Attachment reclamation skipped: surviving sessions could not be listed.',
        'results.attachmentsSkipped.reclamation-failed': 'Attachment reclamation skipped: {reason}',
        'results.warningHeading': '{count} related cleanup item(s) did not finish:',
        'results.warningItem': '{label} ×{count}',
        'results.done': 'Done',
        'results.backToList': 'Back to list',
        'results.detailList': 'Per-session results',
        'confirm.reload': 'Reload list',
        'error.deleteUnknown': 'No deletion result was received; the operation may still be running in DSH. Reload the archive list to confirm what actually happened before retrying.',
        'sr.deleting': 'Permanently deleting {count} session(s). Please wait.',
        'warning.persistence-cache': 'Persistence in-memory index was not fully released',
        'warning.projection-cache': 'Projection cache record could not be deleted',
        'warning.projection-cache-file': 'Projection cache file remains',
        'warning.query-observation-cache': 'Query observation cache could not be invalidated',
        'warning.query-search-index': 'Search index rows could not be cleared',
        'warning.registry-update-failed': 'Workspace and archive registry could not be updated',
        'warning.renderer-notice-failed': 'The UI removal notice could not be sent',
        'warning.request-image-cache': 'Derived request-image cache was not fully cleared',
        'warning.attachment-stat': 'An attachment object could not be inspected',
        'warning.attachment-delete': 'An exclusive attachment object could not be deleted',
        'reason.not-archived': 'No longer archived; nothing was deleted.',
        'reason.invalid-id': 'Not a valid session id.',
        'reason.session-live': 'The session is still in use; nothing was deleted.',
        'reason.agent-live': 'The session is still in use; nothing was deleted.',
        'reason.pending-session': 'The session is not materialized yet; nothing was deleted.',
        'reason.write-handle-open': 'A write handle is still open; nothing was deleted.',
        'reason.handle-open': 'The session is still open; nothing was deleted.',
        'reason.filesystem-delete-failed': 'Could not remove the session files: {message}',
        'reason.registry-update-failed': 'Files were removed, but the workspace registry could not be updated. Retry to clear the stale entry.',
        'reason.internal-error': 'Internal error: {message}',
        'error.timeout': 'The request timed out. Check that DSH is still running.',
        'error.network': 'Could not reach the DSH host. Check that the window is still running.',
        'error.generic': 'Operation failed: {message}',
        'update.button': 'Check for updates',
        'update.buttonAria': 'Check for plugin updates',
        'update.title': 'Plugin update',
        'update.checking': 'Checking GitHub for the latest release…',
        'update.current': 'You are on the latest version, v{version}.',
        'update.available': 'Version v{latest} is available (you have v{current}).',
        'update.latest': 'Latest version: v{version}',
        'update.notes': 'Release notes',
        'update.install': 'Update to v{latest}',
        'update.installing': 'Downloading the source from GitHub and updating…',
        'update.installingHint': 'Keep this window open. The plugin reloads itself when the update finishes.',
        'update.done': 'Updated to v{to} (from v{from}).',
        'update.doneReload': 'The plugin was asked to reload; restart DSH if the interface does not change.',
        'update.doneRestart': 'The update is on disk. Restart DSH to load it.',
        'update.upToDate': 'Already up to date; nothing to install.',
        'update.error': 'Update failed: {message}',
        'update.retry': 'Retry',
        'update.close': 'Close',
        'update.repo': 'Source repository',
        'update.progress': 'Updating the plugin',
        'detail.title': 'Plugin update',
        'detail.subtitle': 'Check GitHub Releases and install a newer dsh-archive-cleaner.',
        'detail.current': 'Installed v{version}',
        'detail.available': 'v{latest} available',
        'detail.upToDate': 'Up to date',
        'detail.recheck': 'Check again',
        'detail.checking': 'Checking…',
        'detail.unavailable': 'Update service unavailable: the plugin host is not running or does not match this DSH version.',
        'detail.hint': 'If the plugin cannot load, run Update-ArchiveCleaner.cmd (Windows) or node scripts/update-standalone.mjs from the plugin directory.',
        'detail.checkedAt': 'Last checked: {time}',
      },
    }

const CSS = `
.dsh-ac-icon { display: block; flex: none; }
.dsh-ac-root, .dsh-ac-menuItem, .dsh-ac-foot {
  --dsh-ac-danger-text: color-mix(in srgb, var(--dsw-alias-state-error-primary) 74%, var(--dsw-alias-label-primary));
  --dsh-ac-warn-text: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 60%, var(--dsw-alias-label-primary));
  --dsh-ac-success-text: color-mix(in srgb, var(--dsw-alias-state-success-primary) 70%, var(--dsw-alias-label-primary));
}
.dsh-ac-srOnly {
  position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px;
  overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0;
}
.dsh-ac-foot {
  position: relative; flex: none; display: flex; align-items: center;
  width: 100%; height: 42px; margin: 8px 0 0;
  gap: 2px;
}
.dsh-ac-foot.is-rail { width: 36px; height: 36px; margin: 0; }
.dsh-ac-footBtn {
  display: inline-flex; align-items: center; gap: 8px;
  width: calc(100% + 4px); height: 42px; margin: 0 -2px; padding: 0 10px 0 8px;
  border: none; border-radius: 12px; background: transparent;
  color: var(--dsw-alias-label-primary); font: inherit; font-size: 14px; line-height: 20px;
  cursor: pointer; overflow: hidden; text-align: left;
}
.dsh-ac-foot.is-rail .dsh-ac-footBtn {
  justify-content: center; gap: 0; width: 36px; height: 36px; padding: 0; border-radius: 50%;
}
@media (hover: hover) {
  .dsh-ac-footBtn:hover { background: var(--dsw-alias-interactive-bg-hover); }
}
.dsh-ac-footBtn:focus-visible {
  outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: -2px;
}
.dsh-ac-footBtn:active { background: var(--dsw-alias-interactive-bg-active, var(--dsw-alias-interactive-bg-hover)); }
.dsh-ac-footIcon { display: inline-flex; flex: none; }
.dsh-ac-footLabel { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dsh-ac-footCount {
  flex: none; margin-left: auto; min-width: 16px; text-align: right;
  color: var(--dsw-alias-label-secondary);
  font-size: 12px; line-height: 16px; font-variant-numeric: tabular-nums;
}
.dsh-ac-footCount[data-empty='true'] { opacity: 0.85; }
.dsh-ac-footMain { flex: 1; width: auto; min-width: 0; margin: 0; }
.dsh-ac-footUpdate {
  flex: none; display: inline-flex; align-items: center; justify-content: center;
  width: 32px; height: 32px; padding: 0; border: none; border-radius: 10px;
  background: transparent; color: var(--dsw-alias-label-secondary); cursor: pointer;
}
@media (hover: hover) {
  .dsh-ac-footUpdate:hover { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }
}
.dsh-ac-footUpdate:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: -2px; }
.dsh-ac-updateBody {
  flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 10px;
  padding: 4px 24px 8px; overflow-y: auto; font-size: 14px; line-height: 22px;
}
.dsh-ac-updateState {
  display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px;
  padding: 26px 12px 30px; color: var(--dsw-alias-label-secondary); text-align: center;
}
.dsh-ac-updateStateIcon { display: inline-flex; }
.dsh-ac-updateStateIcon.is-success { color: var(--dsh-ac-success-text); }
.dsh-ac-updateStateIcon.is-error { color: var(--dsh-ac-danger-text); }
.dsh-ac-updateLead { color: var(--dsw-alias-label-primary); font-weight: 500; overflow-wrap: anywhere; }
.dsh-ac-updateMeta { color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 18px; overflow-wrap: anywhere; }
.dsh-ac-updateNotes {
  margin: 0; padding: 8px 12px; max-height: 150px; overflow: auto; white-space: pre-wrap;
  border-radius: var(--dsw-radius-md, 8px); background: var(--dsw-alias-bg-layer-1);
  border: 0.5px solid var(--dsw-alias-border-l1);
  color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 18px;
}
.dsh-ac-repoLink { color: var(--dsw-alias-brand-primary); text-decoration: none; overflow-wrap: anywhere; }
@media (hover: hover) { .dsh-ac-repoLink:hover { text-decoration: underline; } }
.dsh-ac-repoLink:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 2px; border-radius: 4px; }

.dsh-ac-menuItem {
  display: flex; align-items: center; gap: 6px; width: 100%;
  min-height: var(--dsh-menu-row-height, 34px); padding: 6px 8px;
  border: none; border-radius: var(--dsw-radius-md, 8px); background: transparent;
  color: var(--dsh-ac-danger-text);
  cursor: pointer; font: inherit; font-size: 13px; line-height: 20px; text-align: left;
}
.dsh-ac-menuItem > span { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
@media (hover: hover) {
  .dsh-ac-menuItem:hover {
    background: var(--dsw-alias-interactive-bg-hover-danger,
      color-mix(in srgb, var(--dsw-alias-state-error-primary) 10%, transparent));
  }
}
.dsh-ac-menuItem:focus-visible {
  background: var(--dsw-alias-interactive-bg-hover-danger,
    color-mix(in srgb, var(--dsw-alias-state-error-primary) 10%, transparent));
  outline: none;
}

.dsh-ac-root {
  position: fixed; inset: 0; z-index: 1000; box-sizing: border-box;
  display: flex; align-items: center; justify-content: center; padding: 24px;
  pointer-events: auto;
}
.dsh-ac-mask {
  position: absolute; inset: 0;
  background: var(--dsw-alias-bg-mask-1, rgba(0, 0, 0, 0.32));
  backdrop-filter: var(--dsw-mask-blur, blur(3px));
  animation: dsh-ac-fade 140ms ease-out;
}
.dsh-ac-dialog {
  position: relative; z-index: 1; box-sizing: border-box; outline: none;
  display: flex; flex-direction: column; width: min(520px, 100%); max-height: 100%;
  overflow: hidden; border-radius: var(--dsw-radius-panel, 16px);
  background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-primary);
  box-shadow: var(--dsw-elevation-prominent, 0 16px 48px rgba(0, 0, 0, 0.24));
  animation: dsh-ac-rise 160ms ease-out;
}
.dsh-ac-header {
  flex: none; display: flex; align-items: center; justify-content: space-between; gap: 8px;
  padding: 22px 24px 12px;
}
.dsh-ac-title {
  margin: 0; min-width: 0; font-size: 16px; line-height: 24px; font-weight: 500;
  color: var(--dsw-alias-label-primary);
}
.dsh-ac-close {
  flex: none; display: inline-flex; align-items: center; justify-content: center;
  width: 28px; height: 28px; padding: 0; border: none; border-radius: var(--dsw-radius-sm, 6px);
  background: transparent; color: var(--dsw-alias-label-secondary); cursor: pointer;
}
@media (hover: hover) { .dsh-ac-close:hover { background: var(--dsw-alias-interactive-bg-hover); } }
.dsh-ac-close:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 0; }
.dsh-ac-close:disabled { opacity: 0.4; cursor: not-allowed; }
.dsh-ac-progress {
  flex: none; height: 2px; margin: 0 24px 10px; overflow: hidden; border-radius: 999px;
  background: var(--dsw-alias-border-l1); position: relative;
}
.dsh-ac-progress::after {
  content: ''; position: absolute; top: 0; bottom: 0; left: 0; width: 38%; border-radius: inherit;
  background: var(--dsw-alias-brand-primary);
  animation: dsh-ac-slide 1.15s ease-in-out infinite;
}
.dsh-ac-body {
  flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 12px;
  padding: 4px 24px 0; overflow: hidden; font-size: 14px; line-height: 22px;
}
.dsh-ac-body.is-scroll { overflow-y: auto; }
.dsh-ac-state {
  display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px;
  padding: 34px 16px 38px; color: var(--dsw-alias-label-secondary); text-align: center;
  font-size: 14px; line-height: 22px;
}
.dsh-ac-stateTitle { color: var(--dsw-alias-label-primary); font-size: 15px; line-height: 24px; }
.dsh-ac-stateHint { max-width: 320px; font-size: 13px; line-height: 20px; }
.dsh-ac-stateIcon { display: inline-flex; color: var(--dsw-alias-label-tertiary, var(--dsw-alias-label-secondary)); }
.dsh-ac-spinner {
  width: 20px; height: 20px; box-sizing: border-box; border-radius: 50%;
  border: 2px solid var(--dsw-alias-border-l2);
  border-top-color: var(--dsw-alias-brand-primary);
  animation: dsh-ac-spin 0.8s linear infinite;
}
.dsh-ac-listWrap {
  flex: 1; display: flex; flex-direction: column; min-height: 0; overflow: hidden;
  border: 0.5px solid var(--dsw-alias-border-l1); border-radius: 12px;
  background: var(--dsw-alias-bg-layer-1);
}
.dsh-ac-listBar {
  flex: none; display: flex; align-items: center; justify-content: space-between; gap: 8px;
  padding: 8px 12px; border-bottom: 0.5px solid var(--dsw-alias-border-l1);
  color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 18px;
}
.dsh-ac-checkAll { display: inline-flex; align-items: center; gap: 8px; cursor: pointer; user-select: none; }
.dsh-ac-list { flex: 1; min-height: 0; overflow-y: auto; padding: 4px; }
.dsh-ac-row {
  display: flex; align-items: flex-start; gap: 10px; padding: 8px;
  border-radius: var(--dsw-radius-md, 8px); cursor: pointer;
}
@media (hover: hover) { .dsh-ac-row:hover { background: var(--dsw-alias-interactive-bg-hover); } }
.dsh-ac-row[data-disabled='true'] { cursor: not-allowed; }
@media (hover: hover) { .dsh-ac-row[data-disabled='true']:hover { background: transparent; } }
.dsh-ac-row[data-disabled='true'] .dsh-ac-check { opacity: 0.45; }
.dsh-ac-row[data-disabled='true'] .dsh-ac-rowName { color: var(--dsw-alias-label-secondary); }
.dsh-ac-row[data-checked='true'] { background: color-mix(in srgb, var(--dsw-alias-brand-primary) 8%, transparent); }
.dsh-ac-check {
  flex: none; width: 16px; height: 16px; margin: 3px 0 0; padding: 0;
  accent-color: var(--dsw-alias-brand-primary); cursor: inherit;
}
.dsh-ac-check:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 2px; }
.dsh-ac-rowText { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 1px; }
.dsh-ac-rowTitle {
  display: flex; align-items: center; gap: 6px; min-width: 0;
  color: var(--dsw-alias-label-primary); font-size: 14px; line-height: 22px; font-weight: 400;
}
.dsh-ac-rowName { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dsh-ac-rowMeta {
  display: flex; align-items: center; flex-wrap: wrap; gap: 4px 8px;
  color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 18px;
}
.dsh-ac-mono { font-variant-numeric: tabular-nums; letter-spacing: 0.01em; }
.dsh-ac-badge {
  flex: none; display: inline-flex; align-items: center; padding: 0 6px;
  border-radius: 999px; font-size: 11px; line-height: 17px; font-weight: 400;
  border: 0.5px solid currentColor; white-space: nowrap;
}
.dsh-ac-badge.is-warn { color: var(--dsh-ac-warn-text); }
.dsh-ac-badge.is-error { color: var(--dsh-ac-danger-text); }
.dsh-ac-badge.is-muted { color: var(--dsw-alias-label-secondary); }
.dsh-ac-reason { color: var(--dsh-ac-warn-text); }
.dsh-ac-footer {
  flex: none; display: flex; align-items: center; justify-content: flex-end; gap: 8px;
  padding: 16px 24px 22px;
}
.dsh-ac-footer.is-spread { justify-content: space-between; }
.dsh-ac-footerNote {
  min-width: 0; color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 18px;
  font-variant-numeric: tabular-nums; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
.dsh-ac-footerActions { display: flex; align-items: center; justify-content: flex-end; gap: 8px; flex: none; }
.dsh-ac-btn {
  box-sizing: border-box; display: inline-flex; align-items: center; justify-content: center; gap: 6px;
  height: 36px; padding: 0 14px; border: none; border-radius: var(--dsw-radius-md, 8px);
  background: transparent; color: var(--dsw-alias-label-primary);
  font: inherit; font-size: 14px; line-height: 22px; white-space: nowrap; cursor: pointer;
}
.dsh-ac-btn:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 2px; }
.dsh-ac-btn:disabled { opacity: 0.4; cursor: not-allowed; }
.dsh-ac-btn--primary { background: var(--dsw-alias-button-primary-fill); color: var(--dsw-alias-label-primary-foreground); }
@media (hover: hover) {
  .dsh-ac-btn--primary:hover:not(:disabled) { background: var(--dsw-alias-button-primary-hover); }
  .dsh-ac-btn--outline:hover:not(:disabled), .dsh-ac-btn--danger:hover:not(:disabled) {
    background: var(--dsw-alias-interactive-bg-hover);
  }
  .dsh-ac-btn--danger:hover:not(:disabled) {
    background: var(--dsw-alias-interactive-bg-hover-danger,
      color-mix(in srgb, var(--dsw-alias-state-error-primary) 10%, transparent));
  }
}
.dsh-ac-btn--outline {
  box-shadow: inset 0 0 0 0.5px var(--dsw-alias-border-l3, var(--dsw-alias-border-l2));
}
.dsh-ac-btn--danger {
  color: var(--dsh-ac-danger-text);
  box-shadow: inset 0 0 0 0.5px color-mix(in srgb, var(--dsw-alias-state-error-primary) 55%, transparent);
}
.dsh-ac-btn--danger:focus-visible { outline-color: var(--dsw-alias-state-error-primary); }
.dsh-ac-confirm { display: flex; align-items: flex-start; gap: 12px; padding: 4px 0; }
.dsh-ac-confirmIcon { flex: none; margin-top: 2px; color: var(--dsh-ac-danger-text); }
.dsh-ac-confirmText { min-width: 0; display: flex; flex-direction: column; gap: 10px; }
.dsh-ac-confirmText p { margin: 0; }
.dsh-ac-confirmStrong { font-weight: 500; }
.dsh-ac-confirmIrreversible { color: var(--dsh-ac-danger-text); }
.dsh-ac-confirmList {
  margin: 0; padding: 8px 12px; list-style: none; display: flex; flex-direction: column; gap: 3px;
  border-radius: var(--dsw-radius-md, 8px); background: var(--dsw-alias-bg-layer-1);
  border: 0.5px solid var(--dsw-alias-border-l1);
  color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 18px;
}
.dsh-ac-confirmList li { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dsh-ac-alert {
  display: flex; align-items: flex-start; gap: 8px; margin-top: 12px; padding: 10px 12px;
  border-radius: var(--dsw-radius-md, 8px);
  background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 10%, transparent);
  color: var(--dsh-ac-danger-text); font-size: 13px; line-height: 20px;
}
.dsh-ac-alert svg { margin-top: 2px; }
.dsh-ac-alert.is-warn {
  color: var(--dsh-ac-warn-text);
  background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 12%, transparent);
}
.dsh-ac-deleting { display: flex; flex-direction: column; align-items: center; gap: 12px; padding: 22px 16px 28px; text-align: center; }
.dsh-ac-deletingText { color: var(--dsw-alias-label-secondary); font-size: 14px; line-height: 22px; max-width: 350px; }
.dsh-ac-resultHead { display: flex; align-items: flex-start; gap: 10px; padding: 2px 0 2px; }
.dsh-ac-resultHeadIcon { flex: none; margin-top: 2px; }
.dsh-ac-resultHeadIcon.is-success { color: var(--dsh-ac-success-text); }
.dsh-ac-resultHeadIcon.is-warn { color: var(--dsh-ac-warn-text); }
.dsh-ac-resultHeadIcon.is-error { color: var(--dsh-ac-danger-text); }
.dsh-ac-resultSummary { color: var(--dsw-alias-label-primary); font-size: 14px; line-height: 22px; overflow-wrap: anywhere; }
.dsh-ac-resultSub { margin-top: 4px; color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 18px; }
.dsh-ac-resultList {
  flex: 1; display: flex; flex-direction: column; gap: 2px; margin: 0; padding: 4px; list-style: none;
  border-radius: 12px; border: 0.5px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-layer-1); overflow-y: auto; min-height: 0;
}
.dsh-ac-resultRow { display: flex; align-items: flex-start; gap: 8px; padding: 7px 8px; border-radius: var(--dsw-radius-md, 8px); }
.dsh-ac-resultRow + .dsh-ac-resultRow { border-top: 0.5px solid var(--dsw-alias-border-l1); border-radius: 0 0 var(--dsw-radius-md, 8px) var(--dsw-radius-md, 8px); }
.dsh-ac-resultMark { flex: none; margin-top: 2px; }
.dsh-ac-resultMark.is-deleted { color: var(--dsh-ac-success-text); }
.dsh-ac-resultMark.is-skipped { color: var(--dsh-ac-warn-text); }
.dsh-ac-resultMark.is-failed { color: var(--dsh-ac-danger-text); }
.dsh-ac-resultInfo { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 1px; }
.dsh-ac-resultTop { display: flex; align-items: baseline; gap: 6px; min-width: 0; font-size: 13px; line-height: 20px; }
.dsh-ac-resultName { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--dsw-alias-label-primary); }
.dsh-ac-resultStatus { flex: none; font-size: 12px; line-height: 18px; color: var(--dsw-alias-label-secondary); }
.dsh-ac-resultStatus.is-failed { color: var(--dsh-ac-danger-text); }
.dsh-ac-resultStatus.is-skipped { color: var(--dsh-ac-warn-text); }
.dsh-ac-resultDetail { color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 18px; overflow-wrap: anywhere; }
.dsh-ac-resultDetail.is-error { color: var(--dsh-ac-danger-text); }
.dsh-ac-note { color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 18px; overflow-wrap: anywhere; }
.dsh-ac-warningHeading { color: var(--dsh-ac-warn-text); font-weight: 500; }
.dsh-ac-warningList { margin: 4px 0 0; padding-left: 18px; }
.dsh-ac-warningList li { margin: 1px 0; }
@keyframes dsh-ac-spin { to { transform: rotate(360deg); } }
@keyframes dsh-ac-fade { from { opacity: 0; } to { opacity: 1; } }
@keyframes dsh-ac-rise { from { opacity: 0; transform: translateY(6px) scale(0.985); } to { opacity: 1; transform: none; } }
@keyframes dsh-ac-slide { from { transform: translateX(-110%); } to { transform: translateX(275%); } }
@media (prefers-reduced-motion: reduce) {
  .dsh-ac-mask, .dsh-ac-dialog, .dsh-ac-spinner, .dsh-ac-progress::after { animation: none; }
  .dsh-ac-progress::after { width: 100%; opacity: 0.5; }
}
`

    const DETAIL_CSS = `
.dsh-ac-detail {
  --dsh-ac-detail-ok: color-mix(in srgb, var(--dsw-alias-state-success-primary) 72%, var(--dsw-alias-label-primary));
  --dsh-ac-detail-error: color-mix(in srgb, var(--dsw-alias-state-error-primary) 74%, var(--dsw-alias-label-primary));
  display: flex; flex-direction: column; gap: 10px;
  margin: 12px 0 0; padding: 16px;
  border: 1px solid var(--dsw-alias-border-l1); border-radius: 12px;
  background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-primary);
  font-size: 13px; line-height: 20px;
}
.dsh-ac-detailHead { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }
.dsh-ac-detailTitle { margin: 0; font-size: 14px; font-weight: 600; }
.dsh-ac-detailSub { margin: 2px 0 0; font-size: 12px; line-height: 18px; color: var(--dsw-alias-label-secondary); }
.dsh-ac-detailVersions { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.dsh-ac-detailVersion { color: var(--dsw-alias-label-secondary); font-size: 12px; }
.dsh-ac-detailBadge { display: inline-flex; align-items: center; padding: 1px 8px; border-radius: 999px; font-size: 12px; font-weight: 500; color: var(--dsw-alias-brand-primary); background: var(--dsw-alias-interactive-bg-hover); }
.dsh-ac-detailBadge.is-ok { color: var(--dsh-ac-detail-ok); }
.dsh-ac-detailChecked { color: var(--dsw-alias-label-secondary); font-size: 12px; }
.dsh-ac-detailRow { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.dsh-ac-detailBtn { display: inline-flex; align-items: center; gap: 6px; height: 32px; padding: 0 14px; border-radius: 8px; border: 1px solid transparent; background: var(--dsw-alias-button-primary-fill); color: var(--dsw-alias-label-primary-foreground); font-size: 13px; font-weight: 500; cursor: pointer; }
.dsh-ac-detailBtn:hover { background: var(--dsw-alias-button-primary-hover); }
.dsh-ac-detailLink { flex: none; padding: 2px 0; border: 0; background: transparent; color: var(--dsw-alias-brand-primary); font-size: 12px; cursor: pointer; }
.dsh-ac-detailLink:disabled, .dsh-ac-detailBtn:disabled { opacity: 0.55; cursor: default; }
.dsh-ac-detailState { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; color: var(--dsw-alias-label-secondary); font-size: 12px; }
.dsh-ac-detailState.is-ok { color: var(--dsh-ac-detail-ok); }
.dsh-ac-detailState.is-error { color: var(--dsh-ac-detail-error); }
.dsh-ac-detailHint { margin: 0; color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 18px; }
`

    function Svg({ size = 16, children }) {
      return h('svg', {
        width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor',
        strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round',
        'aria-hidden': 'true', focusable: 'false', className: 'dsh-ac-icon',
      }, children)
    }
    function TrashIcon({ size = 16 }) {
      return h(Svg, { size },
        h('path', { d: 'M4 7h16' }),
        h('path', { d: 'M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2' }),
        h('path', { d: 'M6.5 7l.8 11.1A2 2 0 0 0 9.3 20h5.4a2 2 0 0 0 2-1.9L17.5 7' }),
        h('path', { d: 'M10 11v5M14 11v5' }))
    }
    function CloseIcon({ size = 14 }) {
      return h(Svg, { size }, h('path', { d: 'M6 6l12 12M18 6L6 18' }))
    }
    function WarningIcon({ size = 18 }) {
      return h(Svg, { size },
        h('path', { d: 'M10.3 4.2L2.9 17a2 2 0 0 0 1.7 3h14.8a2 2 0 0 0 1.7-3L13.7 4.2a2 2 0 0 0-3.4 0z' }),
        h('path', { d: 'M12 9v4.5' }), h('path', { d: 'M12 17h.01' }))
    }
    function CheckCircleIcon({ size = 18 }) {
      return h(Svg, { size }, h('circle', { cx: 12, cy: 12, r: 9 }), h('path', { d: 'M8.2 12.3l2.5 2.5 5.1-5.2' }))
    }
    function XCircleIcon({ size = 18 }) {
      return h(Svg, { size }, h('circle', { cx: 12, cy: 12, r: 9 }), h('path', { d: 'M9 9l6 6M15 9l-6 6' }))
    }
    function ArchiveIcon({ size = 20 }) {
      return h(Svg, { size },
        h('rect', { x: 3.5, y: 4, width: 17, height: 4.5, rx: 1.2 }),
        h('path', { d: 'M5 8.5v9.3A2.2 2.2 0 0 0 7.2 20h9.6a2.2 2.2 0 0 0 2.2-2.2V8.5' }),
        h('path', { d: 'M9.5 13h5' }))
    }
    function RefreshIcon({ size = 16 }) {
      return h(Svg, { size },
        h('path', { d: 'M20 11a8 8 0 1 0-2.3 6.3' }),
        h('path', { d: 'M20 4.5V11h-6.5' }))
    }

    function createStore(api, t) {
      let state = {
        open: false,
        focusIds: null,
        phase: 'idle',
        items: [],
        selected: new Set(),
        confirming: false,
        deleting: false,
        results: null,
        loadError: null,
        actionError: null,
        unknownOutcome: false,
      }
      const listeners = new Set()
      let sequence = 0
      const getSnapshot = () => state
      const emit = () => { for (const listener of [...listeners]) listener() }
      const set = (patch) => { state = { ...state, ...patch }; emit() }
      const subscribe = (listener) => { listeners.add(listener); return () => { listeners.delete(listener) } }

      function failure(error) {
        if (error && error.code === 'timeout') return t('error.timeout')
        if (error && error.code === 'network') return t('error.network')
        return t('error.generic', { message: error instanceof Error ? error.message : String(error) })
      }

      async function refresh() {
        const mine = ++sequence
        set({ phase: state.items.length === 0 ? 'loading' : 'ready', loadError: null, actionError: null, unknownOutcome: false })
        try {
          const data = await api('/archive-cleaner/state', { method: 'GET', timeoutMs: 30000 })
          if (mine !== sequence) return
          const all = Array.isArray(data?.items) ? data.items : []
          const visible = state.focusIds === null ? all : all.filter(item => state.focusIds.includes(item.id))
          const selected = new Set()
          for (const item of visible) if (item.deletable !== false) selected.add(item.id)
          set({ phase: 'ready', items: visible, selected, loadError: null })
        } catch (error) {
          if (mine !== sequence) return
          set({ phase: 'error', loadError: failure(error) })
        }
      }

      function open(focusIds) {
        sequence += 1
        const focus = Array.isArray(focusIds) && focusIds.length > 0 ? [...focusIds] : null
        state = {
          open: true, focusIds: focus, phase: 'loading', items: [], selected: new Set(),
          confirming: false, deleting: false, results: null, loadError: null, actionError: null, unknownOutcome: false,
        }
        emit()
        void refresh()
      }

      function close() {
        if (state.deleting) return
        sequence += 1
        set({ open: false, confirming: false, results: null, actionError: null, loadError: null, unknownOutcome: false })
      }

      function toggle(id) {
        if (state.deleting || state.confirming) return
        const item = state.items.find(candidate => candidate.id === id)
        if (item === undefined || item.deletable === false) return
        const next = new Set(state.selected)
        if (next.has(id)) next.delete(id)
        else next.add(id)
        set({ selected: next, actionError: null })
      }

      function selectAll() {
        if (state.deleting || state.confirming) return
        set({ selected: new Set(state.items.filter(item => item.deletable !== false).map(item => item.id)), actionError: null })
      }

      function clearSelection() {
        if (state.deleting || state.confirming) return
        set({ selected: new Set(), actionError: null })
      }

      function askConfirm() {
        if (state.deleting || state.phase !== 'ready' || state.selected.size === 0) return
        set({ confirming: true, actionError: null, unknownOutcome: false })
      }

      function backFromConfirm() {
        if (state.deleting) return
        if (state.unknownOutcome) {
          void reloadAfterUnknown()
          return
        }
        set({ confirming: false, actionError: null, unknownOutcome: false })
      }

      async function reloadAfterUnknown() {
        if (state.deleting) return
        set({ confirming: false, actionError: null, unknownOutcome: false, results: null })
        await refresh()
      }

      function backToList() {
        if (state.deleting) return
        set({ confirming: false, results: null, actionError: null })
      }

      async function confirmDelete() {
        if (state.deleting || state.selected.size === 0) return
        const ids = [...state.selected]
        set({ deleting: true, confirming: true, actionError: null, unknownOutcome: false })
        try {
          const result = await api('/archive-cleaner/delete', {
            method: 'POST',
            timeoutMs: 180000,
            headers: { 'content-type': 'application/json', [PROTOCOL_HEADER]: '1' },
            body: JSON.stringify({ ids }),
          })
          const byId = new Map((Array.isArray(result?.results) ? result.results : []).map(row => [row.id, row]))
          const kept = state.items.filter((item) => {
            const row = byId.get(item.id)
            if (row === undefined) return true
            if (row.status === 'deleted') return false
            if (row.code === 'not-archived' || row.code === 'invalid-id') return false
            return true
          })
          const nextSelection = new Set(kept.filter(item => byId.has(item.id) && item.deletable !== false).map(item => item.id))
          set({
            deleting: false, confirming: false, results: result, items: kept, selected: nextSelection, actionError: null, unknownOutcome: false,
          })
        } catch (error) {
          const unknown = error?.code === 'timeout' || error?.code === 'network'
          set({
            deleting: false,
            confirming: true,
            unknownOutcome: unknown,
            actionError: unknown ? t('error.deleteUnknown') : failure(error),
          })
        }
      }

      return { getSnapshot, subscribe, open, close, refresh, toggle, selectAll, clearSelection, askConfirm, backFromConfirm, reloadAfterUnknown, backToList, confirmDelete }
    }

    function createUpdateStore(api, t) {
      let state = { open: false, phase: 'idle', info: null, result: null, error: null, retry: 'check' }
      const listeners = new Set()
      let run = 0
      const getSnapshot = () => state
      const emit = () => { for (const listener of [...listeners]) listener() }
      const set = (patch) => { state = { ...state, ...patch }; emit() }
      const subscribe = (listener) => { listeners.add(listener); return () => { listeners.delete(listener) } }

      function failure(error) {
        if (error && error.code === 'timeout') return t('error.timeout')
        if (error && error.code === 'network') return t('error.network')
        return error instanceof Error ? error.message : String(error)
      }

      async function check() {
        const mine = ++run
        set({ phase: 'checking', error: null, result: null, retry: 'check' })
        try {
          const info = await api('/archive-cleaner/update/check', { method: 'GET', timeoutMs: 30000 })
          if (mine !== run) return
          set({ phase: info?.updateAvailable === true ? 'available' : 'current', info, error: null })
        } catch (error) {
          if (mine !== run) return
          set({ phase: 'error', error: failure(error), retry: 'check' })
        }
      }

      function open() {
        run += 1
        state = { open: true, phase: 'checking', info: null, result: null, error: null, retry: 'check' }
        emit()
        void check()
      }

      function close() {
        if (state.phase === 'updating') return
        run += 1
        set({ open: false })
      }

      async function install() {
        if (state.phase === 'updating' || state.info?.updateAvailable !== true) return
        const mine = ++run
        set({ phase: 'updating', error: null, result: null, retry: 'install' })
        try {
          const result = await api('/archive-cleaner/update', {
            method: 'POST',
            timeoutMs: 300000,
            headers: { 'content-type': 'application/json', [PROTOCOL_HEADER]: '1' },
            body: JSON.stringify({}),
          })
          if (mine !== run) return
          if (result?.updated === true) {
            set({ phase: 'done', result, error: null })
          } else {
            set({
              phase: 'current',
              result,
              info: { ...(state.info ?? {}), currentVersion: result?.currentVersion ?? state.info?.currentVersion },
            })
          }
        } catch (error) {
          if (mine !== run) return
          set({ phase: 'error', error: failure(error), retry: 'install' })
        }
      }

      return { getSnapshot, subscribe, open, close, check, install }
    }

    function useDialogState(store) {
      return useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot)
    }

    function formattedBytes(bytes) {
      if (!Number.isFinite(bytes) || bytes <= 0) return '0 B'
      const units = ['B', 'KB', 'MB', 'GB', 'TB']
      let value = bytes
      let unit = 0
      while (value >= 1024 && unit < units.length - 1) { value /= 1024; unit += 1 }
      const digits = unit === 0 ? 0 : value >= 10 ? 1 : 2
      return `${value.toFixed(digits)} ${units[unit]}`
    }

    function formattedDate(ms, activeLocale) {
      if (typeof ms !== 'number' || !Number.isFinite(ms)) return ''
      try {
        return new Intl.DateTimeFormat(activeLocale === 'zh' ? 'zh-CN' : activeLocale || undefined, {
          year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
        }).format(new Date(ms))
      } catch {
        return new Date(ms).toLocaleString()
      }
    }

    function shortId(id) {
      return String(id).replace(/^session-/, '').slice(0, 8)
    }

    function titleOf(item, t) {
      return typeof item?.title === 'string' && item.title.trim() !== '' ? item.title : t('dialog.untitled')
    }

    function reasonOf(code, message, t) {
      const key = `reason.${String(code ?? '')}`
      const translated = t(key)
      if (translated !== key) {
        return message && (code === 'internal-error' || code === 'filesystem-delete-failed') ? translated.replace('{message}', message) : translated
      }
      return typeof message === 'string' && message !== '' ? message : String(code ?? '')
    }

    function busyText(reason, t) {
      const key = `dialog.reason.${String(reason ?? '')}`
      const translated = t(key)
      return translated === key ? t('dialog.reason.unavailable', { reason: String(reason ?? 'unknown') }) : translated
    }

    function unavailableReason(item, t) {
      if (item.status === 'error') return t('dialog.reason.inspection-failed')
      return busyText(item.reason, t)
    }

    /**
     * Pure classification of one completed Host report. It keeps a success
     * icon off partial, skipped, or warning-bearing outcomes, and never labels
     * a files-only partial failure as a completed deletion.
     *
     * @param {any} result Host delete report.
     */
    function outcomeOf(result) {
      const rows = Array.isArray(result?.results) ? result.results : []
      const deletedRows = rows.filter(row => row.status === 'deleted')
      const deleted = typeof result?.deletedCount === 'number' ? result.deletedCount : deletedRows.length
      const actualDeleted = deletedRows.filter(row => row.wasMissingOnDisk !== true).length
      const registryOnly = deletedRows.length - actualDeleted
      const failed = typeof result?.failedCount === 'number' ? result.failedCount : rows.filter(row => row.status === 'failed').length
      const skipped = typeof result?.skippedCount === 'number' ? result.skippedCount : rows.filter(row => row.status === 'skipped').length
      const warningCounts = new Map()
      const addWarning = (code) => warningCounts.set(code, (warningCounts.get(code) ?? 0) + 1)
      for (const row of rows) for (const warning of Array.isArray(row?.warnings) ? row.warnings : []) addWarning(warning?.code ?? 'unknown')
      for (const warning of Array.isArray(result?.attachments?.warnings) ? result.attachments.warnings : []) addWarning(warning?.code ?? 'unknown')
      const warnings = [...warningCounts.values()].reduce((sum, count) => sum + count, 0)
      const attachmentsSkipped = result?.attachments?.skipped === true
      const unfinished = warnings + (attachmentsSkipped ? 1 : 0)
      let code
      let tone
      if (failed > 0 && deleted === 0) { code = 'failed'; tone = 'error' }
      else if (failed > 0) { code = 'partial-failed'; tone = 'warning' }
      else if (skipped > 0 && deleted === 0) { code = 'none-deleted'; tone = 'warning' }
      else if (skipped > 0) { code = 'partial-skipped'; tone = 'warning' }
      else if (unfinished > 0) { code = 'warnings'; tone = 'warning' }
      else if (deleted === 0) { code = 'none-deleted'; tone = 'warning' }
      else if (actualDeleted === 0 && registryOnly > 0) { code = 'registry-only'; tone = 'success' }
      else if (registryOnly > 0) { code = 'deleted-with-registry'; tone = 'success' }
      else { code = 'success'; tone = 'success' }
      return {
        code, tone, deleted, actualDeleted, registryOnly, failed, skipped,
        warnings, warningCounts: [...warningCounts.entries()], attachmentsSkipped, unfinished,
      }
    }

    function titleKeyOfOutcome(outcome) {
      switch (outcome.code) {
        case 'success':
        case 'deleted-with-registry':
          return 'results.title'
        case 'registry-only':
          return 'results.titleRegistry'
        case 'warnings':
          return 'results.titleWarnings'
        case 'partial-failed':
          return 'results.titlePartialFailed'
        case 'partial-skipped':
          return 'results.titlePartialSkipped'
        case 'failed':
          return 'results.titleFailed'
        default:
          return 'results.titleNoneDeleted'
      }
    }

    /**
     * Summary + optional secondary line for one outcome.
     * @returns {{summary: string, detail: string}}
     */
    function resultSummary(result, outcome, t) {
      const freed = formattedBytes(result.freedBytes)
      const hasFreed = Number.isFinite(result.freedBytes) && result.freedBytes > 0
      const detailParts = []
      if (outcome.registryOnly > 0) detailParts.push(t('results.registryOnlyCount', { count: outcome.registryOnly }))
      let summary
      if (outcome.code === 'registry-only') {
        summary = t('results.summaryRegistryOnly', { count: outcome.registryOnly })
        return { summary, detail: '' }
      }
      if (outcome.code === 'success' || outcome.code === 'deleted-with-registry' || outcome.code === 'warnings') {
        if (outcome.actualDeleted > 0) {
          summary = hasFreed
            ? t('results.summary', { count: outcome.actualDeleted, size: freed })
            : t('results.summaryPlain', { count: outcome.actualDeleted })
        } else {
          summary = t('results.summaryRegistryOnly', { count: outcome.registryOnly })
          detailParts.length = 0
        }
      } else if (outcome.code === 'partial-failed' || outcome.code === 'partial-skipped') {
        summary = t('results.summaryWithUndone', {
          deleted: outcome.actualDeleted,
          undone: outcome.failed + outcome.skipped,
          failed: outcome.failed,
          skipped: outcome.skipped,
        })
        if (hasFreed) detailParts.push(t('results.freedAmount', { size: freed }))
      } else {
        summary = t('results.summaryNoneDeleted', { failed: outcome.failed, skipped: outcome.skipped })
        if (hasFreed) detailParts.push(t('results.freedAmount', { size: freed }))
      }
      return { summary, detail: detailParts.join(' ') }
    }

    function warningLabel(code, t) {
      const key = `warning.${String(code ?? 'unknown')}`
      const translated = t(key)
      return translated === key ? String(code ?? 'unknown') : translated
    }

    function attachmentSkippedText(attachments, t) {
      const code = attachments?.reasonCode
      if (typeof code === 'string') {
        const key = `results.attachmentsSkipped.${code}`
        const translated = t(key, { count: attachments.reasonCount ?? 0, reason: attachments.reason ?? '' })
        if (translated !== key) return translated
      }
      return t('results.attachmentsSkipped', { reason: attachments?.reason ?? '' })
    }

    function RowStatusBadge({ item, t }) {
      if (item.status === 'error') return h('span', { className: 'dsh-ac-badge is-error' }, t('dialog.badge.inspectionFailed'))
      if (item.deletable === false) {
        const known = ['session-live', 'agent-live', 'pending-session', 'write-handle-open', 'handle-open'].includes(item.reason)
        return h('span', { className: `dsh-ac-badge ${known ? 'is-warn' : 'is-muted'}` }, t(known ? 'dialog.badge.inUse' : 'dialog.badge.unavailable'))
      }
      if (item.status === 'missing') return h('span', { className: 'dsh-ac-badge is-muted' }, t('dialog.badge.registryOnly'))
      if (item.status === 'unreadable') return h('span', { className: 'dsh-ac-badge is-error' }, t('dialog.badge.unreadable'))
      return null
    }

    function ResultMark({ status }) {
      if (status === 'deleted') return h('span', { className: 'dsh-ac-resultMark is-deleted' }, h(CheckCircleIcon, { size: 16 }))
      if (status === 'failed') return h('span', { className: 'dsh-ac-resultMark is-failed' }, h(XCircleIcon, { size: 16 }))
      return h('span', { className: 'dsh-ac-resultMark is-skipped' }, h(WarningIcon, { size: 16 }))
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, DICT), 'archive-cleaner: locale dictionaries')
        const t = ctx.locale.bind(NS)
        const useLocale = () => useSyncExternalStore(
          listener => ctx.locale.subscribe(listener),
          () => ctx.locale.getSnapshot(),
          () => ctx.locale.getSnapshot(),
        )

        async function api(path, init = {}) {
          const { timeoutMs = 30000, headers = {}, ...rest } = init
          const controller = new AbortController()
          const timer = setTimeout(() => controller.abort(), timeoutMs)
          let response
          try {
            response = await fetch(new URL(path, window.location.origin).toString(), {
              ...rest,
              cache: 'no-store',
              credentials: 'same-origin',
              signal: controller.signal,
              headers: { accept: 'application/json', ...headers },
            })
          } catch {
            clearTimeout(timer)
            throw Object.assign(new Error(controller.signal.aborted ? 'timeout' : 'network'), {
              code: controller.signal.aborted ? 'timeout' : 'network',
            })
          }
          try {
            const text = await response.text()
            let data = null
            if (text !== '') {
              try { data = JSON.parse(text) } catch { data = null }
            }
            if (!response.ok) {
              throw Object.assign(new Error(data?.message || data?.error || `${response.status} ${response.statusText}`), {
                code: data?.error || 'http-error', status: response.status,
              })
            }
            if (data === null) throw new Error('The host returned an empty response.')
            return data
          } catch (error) {
            if (error && error.code) throw error
            if (controller.signal.aborted) throw Object.assign(new Error('timeout'), { code: 'timeout' })
            throw error
          } finally {
            clearTimeout(timer)
          }
        }

        const store = createStore(api, t)
        const updateStore = createUpdateStore(api, t)

        /**
         * Update section on the DSH Plugins page for this bundle's own detail
         * page (version information). It is the primary update entry and uses
         * the same Host routes as the sidebar update dialog.
         */
        function UpdateSection({ subject }) {
          useLocale()
          const pkg = subject !== null && subject !== undefined && subject.kind === 'bundle' ? subject.pkg : undefined
          const isOurs = pkg !== undefined && pkg.name === 'dsh-archive-cleaner'
          const installedVersion = typeof pkg?.version === 'string' ? pkg.version : ''
          const [state, setState] = useState({ phase: 'idle', info: null, result: null, error: null, retryInstall: false, checkedAt: null })
          const run = useRef(0)

          const failure = (error) => {
            if (error && error.code === 'timeout') return t('error.timeout')
            if (error && error.code === 'network') return t('error.network')
            if (error && error.status === 404) return t('detail.unavailable')
            return t('error.generic', { message: error instanceof Error ? error.message : String(error) })
          }

          const check = useCallback(async (force = false) => {
            if (!isOurs) return
            const mine = ++run.current
            setState({ phase: 'checking', info: null, result: null, error: null, retryInstall: false, checkedAt: null })
            try {
              const info = await api(force ? '/archive-cleaner/update/check?force=1' : '/archive-cleaner/update/check', { method: 'GET', timeoutMs: 30000 })
              if (mine !== run.current) return
              setState({
                phase: info?.updateAvailable === true ? 'available' : 'current', info, result: null, error: null,
                retryInstall: false, checkedAt: new Date().toLocaleTimeString([], { hour12: false }),
              })
            } catch (error) {
              if (mine !== run.current) return
              setState({
                phase: 'error', info: null, result: null, error: failure(error),
                retryInstall: false, checkedAt: new Date().toLocaleTimeString([], { hour12: false }),
              })
            }
          }, [isOurs, t])

          const install = useCallback(async () => {
            if (state.phase === 'updating' || state.info?.updateAvailable !== true) return
            const mine = ++run.current
            const info = state.info
            setState({ ...state, phase: 'updating', result: null, error: null, retryInstall: false })
            try {
              const result = await api('/archive-cleaner/update', {
                method: 'POST',
                timeoutMs: 300000,
                headers: { 'content-type': 'application/json', [PROTOCOL_HEADER]: '1' },
                body: JSON.stringify({}),
              })
              if (mine !== run.current) return
              if (result?.updated === true) {
                setState({ phase: 'done', info, result, error: null, retryInstall: false })
              } else {
                setState({
                  phase: 'current',
                  info: { ...info, currentVersion: result?.currentVersion ?? info.currentVersion },
                  result, error: null, retryInstall: false,
                })
              }
            } catch (error) {
              if (mine !== run.current) return
              setState({ phase: 'error', info, result: null, error: failure(error), retryInstall: true })
            }
          }, [state, t])

          useEffect(() => {
            if (isOurs) void check(false)
          }, [isOurs, installedVersion])

          useEffect(() => () => { run.current += 1 }, [])

          if (!isOurs) return null

          const info = state.info ?? {}
          const result = state.result ?? {}
          const latest = info.latestVersion
          const current = installedVersion || info.currentVersion || ''
          const busy = state.phase === 'checking' || state.phase === 'updating'

          return h('section', {
            className: 'dsh-ac-detail',
            'data-dsh-archive-cleaner': 'detail-update',
            'aria-label': t('detail.title'),
          },
          h('style', { 'data-dsh-archive-cleaner-style': 'detail' }, DETAIL_CSS),
          h('div', { className: 'dsh-ac-detailHead' },
            h('div', null,
              h('h3', { className: 'dsh-ac-detailTitle' }, t('detail.title')),
              h('p', { className: 'dsh-ac-detailSub' }, t('detail.subtitle'))),
            h('button', {
              type: 'button',
              className: 'dsh-ac-detailLink',
              disabled: busy,
              onClick: () => void check(true),
            }, t(state.phase === 'checking' ? 'detail.checking' : 'detail.recheck'))),
          h('div', { className: 'dsh-ac-detailVersions' },
            h('span', { className: 'dsh-ac-detailVersion' }, t('detail.current', { version: current === '' ? '—' : current })),
            state.phase === 'available' ? h('span', { className: 'dsh-ac-detailBadge' }, t('detail.available', { latest })) : null,
            state.phase === 'current' ? h('span', { className: 'dsh-ac-detailBadge is-ok' }, t('detail.upToDate')) : null,
            state.checkedAt ? h('span', { className: 'dsh-ac-detailChecked' }, t('detail.checkedAt', { time: state.checkedAt })) : null),
          state.phase === 'available' ? h('div', { className: 'dsh-ac-detailRow' },
            h('button', {
              type: 'button',
              className: 'dsh-ac-detailBtn',
              'data-ac-detail-install': '',
              onClick: () => void install(),
            }, h(RefreshIcon, { size: 15 }), t('update.install', { latest }))) : null,
          state.phase === 'updating' ? h('div', { className: 'dsh-ac-detailState', role: 'status' },
            h('span', { className: 'dsh-ac-spinner' }),
            h('span', null, t('update.installing')),
            h('span', null, t('update.installingHint'))) : null,
          state.phase === 'done' ? h('div', { className: 'dsh-ac-detailState is-ok', role: 'status' },
            h(CheckCircleIcon, { size: 18 }),
            h('span', null, `${t('update.done', { from: result.fromVersion ?? '', to: result.toVersion ?? '' })} ${t(result.reload === 'scheduled' ? 'update.doneReload' : 'update.doneRestart')}`)) : null,
          state.phase === 'error' ? h('div', { className: 'dsh-ac-detailState is-error', role: 'alert' },
            h(XCircleIcon, { size: 18 }),
            h('span', null, state.error),
            h('button', {
              type: 'button',
              className: 'dsh-ac-detailLink',
              onClick: () => void (state.retryInstall ? install() : check(true)),
            }, t('update.retry'))) : null,
          h('p', { className: 'dsh-ac-detailHint' }, t('detail.hint')))
        }

        function Footer({ wide = true, useWorkspaces }) {
          useLocale()
          const archived = useWorkspaces
            ? useWorkspaces(snapshot => snapshot?.archivedSessionIds ?? EMPTY_IDS)
            : EMPTY_IDS
          const count = archived.length
          const label = t('footer.label')
          const aria = t('footer.aria', { count })
          const updateLabel = t('update.buttonAria')
          return h(React.Fragment, null,
            h('style', { 'data-dsh-archive-cleaner-style': 'footer' }, CSS),
            h('div', { className: wide ? 'dsh-ac-foot' : 'dsh-ac-foot is-rail' },
              h('button', {
                type: 'button',
                className: 'dsh-ac-footBtn dsh-ac-footMain',
                'data-dsh-archive-cleaner': 'footer',
                'aria-label': aria,
                'aria-haspopup': 'dialog',
                title: aria,
                onClick: () => store.open(),
              },
              h('span', { className: 'dsh-ac-footIcon' }, h(TrashIcon, { size: wide ? 16 : 18 })),
              wide ? h('span', { className: 'dsh-ac-footLabel' }, label) : null,
              wide ? h('span', { className: 'dsh-ac-footCount', 'data-empty': count === 0 ? 'true' : 'false' }, String(count)) : null),
              wide
                ? h('button', {
                  type: 'button',
                  className: 'dsh-ac-footUpdate',
                  'data-dsh-archive-cleaner': 'update',
                  'aria-label': updateLabel,
                  'aria-haspopup': 'dialog',
                  title: updateLabel,
                  onClick: () => updateStore.open(),
                }, h(RefreshIcon, { size: 16 }))
                : null))
        }

        function MenuDelete({ sessionId, useWorkspaces, useMenuOpenState }) {
          useLocale()
          const archived = useWorkspaces
            ? useWorkspaces(snapshot => (snapshot?.archivedSessionIds ?? EMPTY_IDS).includes(sessionId))
            : false
          const [, setMenuOpen] = useMenuOpenState()
          if (!archived) return null
          const label = t('menu.delete')
          return h('button', {
            type: 'button',
            role: 'menuitem',
            className: 'dsh-ac-menuItem',
            'data-dsh-archive-cleaner': 'menu-delete',
            'aria-label': t('menu.aria'),
            onClick: () => {
              setMenuOpen(false)
              store.open([sessionId])
            },
          }, h(TrashIcon, { size: 14 }), h('span', null, label))
        }

        function Dialog() {
          const locale = useLocale()
          const s = useDialogState(store)
          const dialogRef = useRef(null)
          const previousFocus = useRef(null)
          const open = s.open

          useEffect(() => {
            if (!open) return undefined
            previousFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
            const previousOverflow = document.body.style.overflow
            document.body.style.overflow = 'hidden'
            return () => {
              document.body.style.overflow = previousOverflow
              let target = previousFocus.current
              previousFocus.current = null
              if (!(target instanceof HTMLElement) || target === document.body || !target.isConnected) {
                // A row-menu entry or its row may have been removed by a
                // successful deletion. Fall back to the resident footer button.
                target = document.querySelector('[data-dsh-archive-cleaner="footer"]')
              }
              if (target && typeof target.focus === 'function') {
                try { target.focus({ preventScroll: true }) } catch { /* trigger was unmounted */ }
              }
            }
          }, [open])

          useEffect(() => {
            if (!open) return
            const root = dialogRef.current
            if (!root) return
            if (s.deleting) {
              root.focus({ preventScroll: true })
            } else if (s.results !== null) {
              root.querySelector('[data-ac-done]')?.focus({ preventScroll: true })
            } else if (s.confirming) {
              const active = document.activeElement
              if (!(active instanceof HTMLElement) || !root.contains(active) || active.disabled) {
                // Destructive confirmation opens on the safe action; Enter
                // must never be able to erase sessions by accident.
                root.querySelector('[data-ac-back]')?.focus({ preventScroll: true })
              }
            } else if (s.phase === 'ready') {
              const active = document.activeElement
              if (!(active instanceof HTMLElement) || !root.contains(active)) root.focus({ preventScroll: true })
            } else if (!root.contains(document.activeElement)) {
              root.focus({ preventScroll: true })
            }
          }, [open, s.phase, s.confirming, s.deleting, s.results])

          if (!open) return null

          const busy = s.deleting
          const outcome = s.results !== null ? outcomeOf(s.results) : null
          const titleKey = outcome !== null
            ? titleKeyOfOutcome(outcome)
            : s.deleting
              ? 'deleting.title'
              : s.confirming
                ? (s.unknownOutcome ? 'confirm.titleUnknown' : 'confirm.title')
                : s.focusIds !== null && s.focusIds.length === 1
                  ? 'dialog.title.one'
                  : 'dialog.title.all'
          const titleId = 'dsh-ac-dialog-title'
          const closeLabel = t('dialog.close')

          function onKeyDown(event) {
            if (event.key === 'Escape') {
              event.preventDefault()
              event.stopPropagation()
              if (busy) return
              if (s.confirming && s.results === null && !s.unknownOutcome) store.backFromConfirm()
              else store.close()
              return
            }
            if (event.key !== 'Tab') return
            const root = dialogRef.current
            if (!root) return
            const focusable = [...root.querySelectorAll('button:not(:disabled), input:not(:disabled), [href], [tabindex]:not([tabindex="-1"])')]
              .filter(element => element instanceof HTMLElement && element.offsetParent !== null)
            if (focusable.length === 0) {
              event.preventDefault()
              root.focus()
              return
            }
            const first = focusable[0]
            const last = focusable[focusable.length - 1]
            if (event.shiftKey && (document.activeElement === first || document.activeElement === root)) {
              event.preventDefault()
              last.focus()
            } else if (!event.shiftKey && document.activeElement === last) {
              event.preventDefault()
              first.focus()
            }
          }

          const footNote = `${t('dialog.selection', { selected: s.selected.size, total: s.items.filter(item => item.deletable !== false).length })}`

          function renderReady() {
            if (s.phase === 'loading') {
              return h('div', { className: 'dsh-ac-state', role: 'status', 'aria-live': 'polite' },
                h('span', { className: 'dsh-ac-spinner', 'aria-hidden': 'true' }),
                h('span', null, t('dialog.loading')))
            }
            if (s.phase === 'error') {
              return h('div', { className: 'dsh-ac-state', role: 'alert' },
                h('span', { className: 'dsh-ac-stateIcon' }, h(WarningIcon, { size: 22 })),
                h('span', { className: 'dsh-ac-stateTitle' }, t('dialog.loadError', { message: s.loadError ?? '' })),
                h('button', { type: 'button', className: 'dsh-ac-btn dsh-ac-btn--outline', onClick: () => void store.refresh() }, t('dialog.retry')))
            }
            if (s.items.length === 0) {
              return h('div', { className: 'dsh-ac-state' },
                h('span', { className: 'dsh-ac-stateIcon' }, h(ArchiveIcon, { size: 26 })),
                h('span', { className: 'dsh-ac-stateTitle' }, s.focusIds !== null ? t('dialog.focusGone') : t('dialog.empty')),
                s.focusIds === null
                  ? h('span', { className: 'dsh-ac-stateHint' }, t('dialog.emptyHint'))
                  : null)
            }
            const selectable = s.items.filter(item => item.deletable !== false)
            const allSelected = selectable.length > 0 && selectable.every(item => s.selected.has(item.id))
            const someSelected = selectable.some(item => s.selected.has(item.id))
            const activeLocale = locale.active
            return h(React.Fragment, null,
              h('div', { className: 'dsh-ac-listWrap' },
                h('div', { className: 'dsh-ac-listBar' },
                  h('label', { className: 'dsh-ac-checkAll' },
                    h('input', {
                      type: 'checkbox',
                      className: 'dsh-ac-check',
                      checked: allSelected,
                      disabled: selectable.length === 0,
                      'aria-label': allSelected ? t('dialog.clearSelection') : t('dialog.selectAll'),
                      ref: (node) => { if (node) node.indeterminate = someSelected && !allSelected },
                      onChange: () => { if (allSelected) store.clearSelection(); else store.selectAll() },
                    }),
                    h('span', null, allSelected ? t('dialog.clearSelection') : t('dialog.selectAll'))),
                  h('span', { className: 'dsh-ac-mono' }, `${s.selected.size} / ${selectable.length}`)),
                h('div', { className: 'dsh-ac-list', role: 'group', 'aria-label': t('dialog.title.all') },
                  s.items.map((item) => {
                    const disabled = item.deletable === false
                    const checked = s.selected.has(item.id)
                    const title = titleOf(item, t)
                    const date = formattedDate(item.updatedAt, activeLocale)
                    const size = typeof item.sizeBytes === 'number' ? formattedBytes(item.sizeBytes) : ''
                    const meta = [date, size].filter(Boolean).join(' · ')
                    const metaId = `dsh-ac-desc-${item.id}`
                    return h('label', {
                      key: item.id,
                      className: 'dsh-ac-row',
                      'data-dsh-archive-cleaner': 'row',
                      'data-disabled': disabled ? 'true' : 'false',
                      'data-checked': checked ? 'true' : 'false',
                      title: `${title} · ${item.id}`,
                    },
                    h('input', {
                      type: 'checkbox',
                      className: 'dsh-ac-check',
                      checked: disabled ? false : checked,
                      'aria-disabled': disabled ? 'true' : undefined,
                      'aria-describedby': metaId,
                      'aria-label': title,
                      onChange: () => { if (!disabled) store.toggle(item.id) },
                    }),
                    h('span', { className: 'dsh-ac-rowText' },
                      h('span', { className: 'dsh-ac-rowTitle' },
                        h('span', { className: 'dsh-ac-rowName', title }, title),
                        h(RowStatusBadge, { item, t })),
                      h('span', { className: 'dsh-ac-rowMeta', id: metaId },
                        h('span', { className: 'dsh-ac-mono' }, shortId(item.id)),
                        meta !== '' ? h('span', { className: 'dsh-ac-mono' }, meta) : null,
                        disabled ? h('span', { className: 'dsh-ac-reason' }, unavailableReason(item, t)) : null)))
                  }))))
          }

          function renderConfirm() {
            const chosen = s.items.filter(item => s.selected.has(item.id))
            const preview = chosen.slice(0, 4)
            return h('div', { className: 'dsh-ac-confirm', 'data-dsh-archive-cleaner': 'confirm' },
              h('span', { className: 'dsh-ac-confirmIcon' }, h(WarningIcon, { size: 22 })),
              h('div', { className: 'dsh-ac-confirmText' },
                h('p', { className: 'dsh-ac-confirmStrong' }, t('confirm.body', { count: chosen.length })),
                h('p', { id: 'dsh-ac-confirm-desc', className: 'dsh-ac-confirmIrreversible' }, t('confirm.irreversible')),
                preview.length > 0 ? h('ul', { className: 'dsh-ac-confirmList' },
                  preview.map(item => h('li', { key: item.id, title: titleOf(item, t) }, titleOf(item, t))),
                  chosen.length > preview.length ? h('li', null, t('confirm.listMore', { count: chosen.length - preview.length })) : null) : null,
                s.actionError !== null ? h('div', { className: `dsh-ac-alert${s.unknownOutcome ? ' is-warn' : ''}`, role: 'alert' }, h(WarningIcon, { size: 16 }), h('span', null, s.actionError)) : null))
          }

          function renderDeleting() {
            return h('div', { className: 'dsh-ac-deleting' },
              h('span', { className: 'dsh-ac-spinner', 'aria-hidden': 'true' }),
              h('span', { className: 'dsh-ac-deletingText' }, t('deleting.body', { count: s.selected.size })))
          }

          function renderResults() {
            const r = s.results
            const summaryInfo = resultSummary(r, outcome, t)
            const icon = outcome.tone === 'success'
              ? h(CheckCircleIcon, { size: 22 })
              : outcome.tone === 'error' ? h(XCircleIcon, { size: 22 }) : h(WarningIcon, { size: 22 })
            return h(React.Fragment, null,
              h('div', { className: 'dsh-ac-resultHead' },
                h('span', { className: `dsh-ac-resultHeadIcon is-${outcome.tone}` }, icon),
                h('div', null,
                  h('div', { className: 'dsh-ac-resultSummary' }, summaryInfo.summary),
                  summaryInfo.detail !== '' ? h('div', { className: 'dsh-ac-resultSub' }, summaryInfo.detail) : null,
                  r.remainingArchived.length > 0 ? h('div', { className: 'dsh-ac-resultSub' }, t('results.remaining', { count: r.remainingArchived.length })) : null)),
              h('div', { className: 'dsh-ac-body is-scroll', style: { padding: 0, gap: '8px' } },
                h('ul', { className: 'dsh-ac-resultList', 'aria-label': t('results.detailList') },
                  (r.results ?? []).map((row) => {
                    const title = typeof row.title === 'string' && row.title !== '' ? row.title : null
                    const detail = row.status === 'deleted'
                      ? (row.wasMissingOnDisk ? t('results.registryOnly') : '')
                      : reasonOf(row.code, row.message, t)
                    return h('li', { key: row.id, className: 'dsh-ac-resultRow', 'data-result': row.status },
                      h(ResultMark, { status: row.status }),
                      h('div', { className: 'dsh-ac-resultInfo' },
                        h('div', { className: 'dsh-ac-resultTop' },
                          h('span', { className: 'dsh-ac-resultName', title: title === null ? row.id : `${title} · ${row.id}` }, title ?? shortId(row.id)),
                          h('span', { className: `dsh-ac-resultStatus is-${row.status}` }, t(`results.status.${row.status}`))),
                        detail !== '' ? h('div', { className: `dsh-ac-resultDetail${row.status === 'failed' ? ' is-error' : ''}` }, detail) : null))
                  })),
                r.attachments && (r.attachments.candidates > 0 || r.attachments.skipped)
                  ? h('div', { className: 'dsh-ac-note' }, r.attachments.skipped
                    ? attachmentSkippedText(r.attachments, t)
                    : t('results.attachments', {
                      objects: r.attachments.orphanObjects,
                      files: r.attachments.removedFiles,
                      size: formattedBytes(r.attachments.freedBytes),
                      cache: r.attachments.clearedRequestImageCacheFiles,
                    }))
                  : null,
                outcome.warnings > 0
                  ? h('div', { className: 'dsh-ac-note' },
                    h('div', { className: 'dsh-ac-warningHeading' }, t('results.warningHeading', { count: outcome.warnings })),
                    h('ul', { className: 'dsh-ac-warningList' },
                      outcome.warningCounts.map(([code, count]) => h('li', { key: code }, t('results.warningItem', { label: warningLabel(code, t), count })))))
                  : null))
          }

          const showingResults = s.results !== null
          const showingConfirm = s.confirming && !showingResults
          let body
          if (showingResults) {
            body = h('div', { className: 'dsh-ac-body', style: { overflow: 'hidden', paddingBottom: '0' } }, renderResults())
          } else if (showingConfirm) {
            body = h('div', { className: 'dsh-ac-body' }, busy ? renderDeleting() : renderConfirm())
          } else {
            body = h('div', { className: 'dsh-ac-body' }, renderReady())
          }

          let footer
          if (showingResults) {
            footer = h('div', { className: 'dsh-ac-footer' },
              h('div', { className: 'dsh-ac-footerActions' },
                s.items.length > 0
                  ? h('button', { type: 'button', className: 'dsh-ac-btn dsh-ac-btn--outline', onClick: () => store.backToList() }, t('results.backToList'))
                  : null,
                h('button', { type: 'button', className: 'dsh-ac-btn dsh-ac-btn--primary', 'data-ac-done': '', onClick: () => store.close() }, t('results.done'))))
          } else if (showingConfirm) {
            footer = busy
              ? null
              : s.unknownOutcome
                ? h('div', { className: 'dsh-ac-footer' },
                  h('div', { className: 'dsh-ac-footerActions' },
                    h('button', {
                      type: 'button',
                      className: 'dsh-ac-btn dsh-ac-btn--primary',
                      'data-ac-reload': '',
                      onClick: () => void store.reloadAfterUnknown(),
                    }, t('confirm.reload'))))
                : h('div', { className: 'dsh-ac-footer' },
                h('div', { className: 'dsh-ac-footerActions' },
                  h('button', { type: 'button', className: 'dsh-ac-btn dsh-ac-btn--outline', 'data-ac-back': '', onClick: () => store.backFromConfirm() }, t('confirm.back')),
                  h('button', {
                    type: 'button',
                    className: 'dsh-ac-btn dsh-ac-btn--danger',
                    'data-ac-confirm': '',
                    onClick: () => void store.confirmDelete(),
                  }, h(TrashIcon, { size: 15 }), t('confirm.action', { count: s.selected.size }))))
          } else if (s.phase === 'ready' && s.items.length > 0) {
            footer = h('div', { className: 'dsh-ac-footer is-spread' },
              h('span', { className: 'dsh-ac-footerNote' }, footNote),
              h('div', { className: 'dsh-ac-footerActions' },
                h('button', { type: 'button', className: 'dsh-ac-btn dsh-ac-btn--outline', onClick: () => store.close() }, t('dialog.cancel')),
                h('button', {
                  type: 'button',
                  className: 'dsh-ac-btn dsh-ac-btn--danger',
                  disabled: s.selected.size === 0,
                  onClick: () => store.askConfirm(),
                }, h(TrashIcon, { size: 15 }), s.selected.size > 0 ? t('dialog.deleteButtonCount', { count: s.selected.size }) : t('dialog.deleteButton'))))
          } else {
              footer = h('div', { className: 'dsh-ac-footer' },
              h('div', { className: 'dsh-ac-footerActions' },
                h('button', { type: 'button', className: 'dsh-ac-btn dsh-ac-btn--outline', onClick: () => store.close() }, t('dialog.close'))))
          }

          let announcement = ''
          if (busy) {
            announcement = t('sr.deleting', { count: s.selected.size })
          } else if (outcome !== null) {
            const info = resultSummary(s.results, outcome, t)
            announcement = [
              t(titleKey, { count: outcome.unfinished }),
              info.summary,
              info.detail,
              s.results.remainingArchived.length > 0 ? t('results.remaining', { count: s.results.remainingArchived.length }) : '',
            ].filter(Boolean).join(' ')
          } else if (showingConfirm && s.actionError !== null) {
            announcement = s.actionError
          } else if (showingConfirm) {
            announcement = `${t('confirm.body', { count: s.selected.size })} ${t('confirm.irreversible')}`
          } else if (s.phase === 'error' && s.loadError !== null) {
            announcement = s.loadError
          }
          const assertive = outcome !== null && outcome.tone === 'error'

          return h(React.Fragment, null,
            h('style', { 'data-dsh-archive-cleaner-style': 'dialog' }, CSS),
            h('div', { className: 'dsh-ac-root', 'data-dsh-archive-cleaner': 'overlay' },
              h('div', {
                className: 'dsh-ac-mask',
                'aria-hidden': 'true',
                onClick: () => { if (!busy) store.close() },
              }),
              h('div', {
                ref: dialogRef,
                className: 'dsh-ac-dialog',
                role: 'dialog',
                'aria-modal': 'true',
                'aria-labelledby': titleId,
                ...(showingConfirm && !busy ? { 'aria-describedby': 'dsh-ac-confirm-desc' } : {}),
                'aria-busy': busy ? 'true' : undefined,
                tabIndex: -1,
                onKeyDown,
              },
              h('div', {
                className: 'dsh-ac-srOnly',
                role: assertive ? 'alert' : 'status',
                'aria-live': assertive ? 'assertive' : 'polite',
                'aria-atomic': 'true',
              }, announcement),
              h('div', { className: 'dsh-ac-header' },
                h('h2', { id: titleId, className: 'dsh-ac-title' }, t(titleKey, { count: outcome === null ? 0 : outcome.unfinished })),
                h('button', {
                  type: 'button',
                  className: 'dsh-ac-close',
                  'aria-label': closeLabel,
                  title: closeLabel,
                  disabled: busy,
                  onClick: () => store.close(),
                }, h(CloseIcon, { size: 14 }))),
              busy ? h('div', { className: 'dsh-ac-progress', role: 'progressbar', 'aria-label': t('deleting.progress'), 'aria-valuetext': t('deleting.progress') }) : null,
              body,
              footer)))
        }

        function UpdateDialog() {
          useLocale()
          const s = useDialogState(updateStore)
          const dialogRef = useRef(null)
          const previousFocus = useRef(null)
          const open = s.open
          const busy = s.phase === 'updating'
          const REPO = 'https://github.com/luowen-669/dsh-archive-cleaner'

          useEffect(() => {
            if (!open) return undefined
            previousFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
            if (dialogRef.current) dialogRef.current.focus()
            return () => { if (previousFocus.current?.isConnected) previousFocus.current.focus() }
          }, [open])

          if (!open) return null
          const titleId = 'dsh-ac-update-title'
          const info = s.info ?? {}
          const result = s.result ?? {}
          const onKeyDown = (event) => {
            if (event.key === 'Escape' && !busy) {
              event.preventDefault()
              updateStore.close()
            }
          }

          let body
          if (s.phase === 'checking') {
            body = h('div', { className: 'dsh-ac-updateBody' },
              h('div', { className: 'dsh-ac-updateState', role: 'status' },
                h('span', { className: 'dsh-ac-spinner' }),
                h('span', null, t('update.checking'))))
          } else if (s.phase === 'updating') {
            body = h('div', { className: 'dsh-ac-updateBody' },
              h('div', { className: 'dsh-ac-updateState', role: 'status' },
                h('span', { className: 'dsh-ac-spinner' }),
                h('span', { className: 'dsh-ac-updateLead' }, t('update.installing')),
                h('span', { className: 'dsh-ac-updateMeta' }, t('update.installingHint'))))
          } else if (s.phase === 'available') {
            body = h('div', { className: 'dsh-ac-updateBody' },
              h('div', { className: 'dsh-ac-updateLead' }, t('update.available', { latest: info.latestVersion, current: info.currentVersion })),
              info.notes ? h('pre', { className: 'dsh-ac-updateNotes', 'aria-label': t('update.notes') }, info.notes) : null,
              info.releaseUrl
                ? h('div', { className: 'dsh-ac-updateMeta' },
                  h('a', { className: 'dsh-ac-repoLink', href: info.releaseUrl, target: '_blank', rel: 'noopener noreferrer' }, t('update.notes')))
                : null)
          } else if (s.phase === 'current') {
            body = h('div', { className: 'dsh-ac-updateBody' },
              h('div', { className: 'dsh-ac-updateState', role: 'status' },
                h('span', { className: 'dsh-ac-updateStateIcon is-success' }, h(CheckCircleIcon, { size: 22 })),
                h('span', { className: 'dsh-ac-updateLead' }, t('update.current', { version: info.currentVersion ?? result.currentVersion ?? '' }))))
          } else if (s.phase === 'done') {
            body = h('div', { className: 'dsh-ac-updateBody' },
              h('div', { className: 'dsh-ac-updateState', role: 'status' },
                h('span', { className: 'dsh-ac-updateStateIcon is-success' }, h(CheckCircleIcon, { size: 22 })),
                h('span', { className: 'dsh-ac-updateLead' }, t('update.done', { from: result.fromVersion ?? '', to: result.toVersion ?? '' })),
                h('span', { className: 'dsh-ac-updateMeta' }, t(result.reload === 'scheduled' ? 'update.doneReload' : 'update.doneRestart'))))
          } else if (s.phase === 'error') {
            body = h('div', { className: 'dsh-ac-updateBody' },
              h('div', { className: 'dsh-ac-updateState', role: 'alert' },
                h('span', { className: 'dsh-ac-updateStateIcon is-error' }, h(XCircleIcon, { size: 22 })),
                h('span', { className: 'dsh-ac-updateLead' }, t('update.error', { message: s.error ?? '' }))))
          } else {
            body = h('div', { className: 'dsh-ac-updateBody' })
          }

          let footer = null
          if (s.phase !== 'updating') {
            const actions = []
            if (s.phase === 'available') {
              actions.push(h('button', { key: 'close', type: 'button', className: 'dsh-ac-btn dsh-ac-btn--outline', onClick: () => updateStore.close() }, t('update.close')))
              actions.push(h('button', {
                key: 'install',
                type: 'button',
                className: 'dsh-ac-btn dsh-ac-btn--primary',
                'data-ac-update-install': '',
                onClick: () => void updateStore.install(),
              }, h(RefreshIcon, { size: 15 }), t('update.install', { latest: info.latestVersion })))
            } else if (s.phase === 'error') {
              actions.push(h('button', { key: 'close', type: 'button', className: 'dsh-ac-btn dsh-ac-btn--outline', onClick: () => updateStore.close() }, t('update.close')))
              actions.push(h('button', {
                key: 'retry',
                type: 'button',
                className: 'dsh-ac-btn dsh-ac-btn--primary',
                onClick: () => { if (s.retry === 'install') void updateStore.install(); else void updateStore.check() },
              }, t('update.retry')))
            } else {
              actions.push(h('button', {
                key: 'close',
                type: 'button',
                className: 'dsh-ac-btn dsh-ac-btn--primary',
                onClick: () => updateStore.close(),
              }, t('update.close')))
            }
            footer = h('div', { className: 'dsh-ac-footer' }, h('div', { className: 'dsh-ac-footerActions' }, actions))
          }

          return h(React.Fragment, null,
            h('style', { 'data-dsh-archive-cleaner-style': 'update' }, CSS),
            h('div', { className: 'dsh-ac-root', 'data-dsh-archive-cleaner': 'update-overlay' },
              h('div', {
                className: 'dsh-ac-mask',
                'aria-hidden': 'true',
                onClick: () => { if (!busy) updateStore.close() },
              }),
              h('div', {
                ref: dialogRef,
                className: 'dsh-ac-dialog',
                role: 'dialog',
                'aria-modal': 'true',
                'aria-labelledby': titleId,
                'aria-busy': busy ? 'true' : undefined,
                tabIndex: -1,
                onKeyDown,
              },
              h('div', { className: 'dsh-ac-header' },
                h('h2', { id: titleId, className: 'dsh-ac-title' }, t('update.title')),
                h('button', {
                  type: 'button',
                  className: 'dsh-ac-close',
                  'aria-label': t('update.close'),
                  title: t('update.close'),
                  disabled: busy,
                  onClick: () => updateStore.close(),
                }, h(CloseIcon, { size: 14 }))),
              busy ? h('div', { className: 'dsh-ac-progress', role: 'progressbar', 'aria-label': t('update.progress'), 'aria-valuetext': t('update.progress') }) : null,
              body,
              h('div', { className: 'dsh-ac-updateMeta', style: { padding: '0 24px' } },
                t('update.repo'), ' ', h('a', { className: 'dsh-ac-repoLink', href: REPO, target: '_blank', rel: 'noopener noreferrer' }, REPO)),
              footer)))
        }

        ctx.slots.inject('sidebar.footer.action', () => ctx.slots.register({
          name: 'sidebar.footer.action',
          id: 'dsh-archive-cleaner',
          order: 20,
        }, Footer))

        ctx.slots.inject('shell.overlay', () => ctx.slots.register({
          name: 'shell.overlay',
          id: 'dsh-archive-cleaner-dialog',
          order: 900,
        }, Dialog))

        ctx.slots.inject('shell.overlay', () => ctx.slots.register({
          name: 'shell.overlay',
          id: 'dsh-archive-cleaner-update',
          order: 905,
        }, UpdateDialog))

        ctx.slots.inject('sidebar.workspaces.session.menu.item', () => ctx.slots.register({
          name: 'sidebar.workspaces.session.menu.item',
          id: 'dsh-archive-cleaner-delete',
          order: 650,
        }, MenuDelete))

        ctx.slots.inject('plugins.detail.section', () => ctx.slots.register({
          name: 'plugins.detail.section',
          id: 'dsh-archive-cleaner-update',
          order: 80,
        }, UpdateSection))
      },
      _internals: { outcomeOf, resultSummary, titleKeyOfOutcome, attachmentSkippedText },
    }
  },
})
