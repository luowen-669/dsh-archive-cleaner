window.__ModuleLoader__.load({
  id: 'dsh-archives-manager',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useEffect, useRef, useSyncExternalStore } = React
    const NS = 'archiveCleaner'
    const PROTOCOL_HEADER = 'x-dsh-archive-cleaner'
    const EMPTY_IDS = Object.freeze([])

    const DICT = {
      zh: {
        'footer.label': '管理已归档',
        'footer.aria': '管理已归档会话（{count} 个）',
        'menu.delete': '永久删除…',
        'menu.aria': '永久删除已归档会话',
        'dialog.title.all': '管理已归档',
        'dialog.title.one': '管理已归档',
        'dialog.close': '关闭',
        'dialog.loading': '正在读取归档列表…',
        'dialog.loadError': '读取归档列表失败：{message}',
        'dialog.retry': '重试',
        'dialog.empty': '没有已归档的会话。',
        'dialog.emptyHint': '在会话菜单里选择“归档会话”后，它会出现在这里，可备份或永久删除。',
        'dialog.focusGone': '该会话已不在归档列表中。',
        'dialog.untitled': '未命名会话',
        'dialog.selectAll': '全选',
        'dialog.clearSelection': '取消全选',
        'dialog.selection': '已选 {selected} / {total}',
        'dialog.deleteButton': '永久删除…',
        'dialog.deleteButtonCount': '永久删除 {count} 个…',
        'dialog.cancel': '取消',
        'dialog.backupButton': '备份所选…',
        'dialog.backupButtonCount': '备份 {count} 个…',
        'tabs.archived': '已归档 {count}',
        'tabs.backups': '备份 {count}',
        'dialog.backupLocation': '备份位置',
        'dialog.backupLocationPlaceholder': '输入或选择备份文件夹的绝对路径',
        'dialog.backupLocationHint': '备份会写入此文件夹；写入并校验后才移出原会话，恢复入口也在这里。',
        'dialog.saveLocation': '保存位置',
        'dialog.browse': '浏览…',
        'dialog.browsing': '正在打开文件夹选择器…',
        'dialog.savingLocation': '正在保存…',
        'dialog.locationSaved': '备份位置已保存。',
        'dialog.backupsLoading': '正在读取备份…',
        'dialog.backupsEmpty': '这个位置还没有备份。',
        'dialog.backupsEmptyHint': '在“已归档”中选择会话并点击“备份所选…”，备份会保存在这里，之后可以恢复到工作区继续使用。',
        'dialog.backupsError': '读取备份失败：{message}',
        'dialog.backupUntitled': '未命名会话',
        'dialog.backupMeta': '{date} · {size} · {sessions} 个会话',
        'dialog.backupAttachments': '附件 {count} 个',
        'dialog.backupIncomplete': '附件清单不完整',
        'dialog.restoreButton': '恢复',
        'dialog.restoreAria': '恢复备份：{title}',
        'dialog.deleteBackupButton': '删除',
        'dialog.deleteBackupAria': '删除备份：{title}',
        'dialog.refreshBackups': '刷新备份',
        'dialog.backupCount': '{count} 个备份',
        'confirm.backupTitle': '确认备份并移出归档',
        'confirm.backupBody': '将备份 {count} 个已归档会话到以下文件夹：',
        'confirm.backupNote': '备份包含会话日志、子代理与分支会话，以及它们引用的附件。写入并校验成功后，原会话会从 DSH 中移除，以释放占用空间。',
        'confirm.backupRestoreHint': '之后可在“备份”中随时恢复到工作区继续使用。',
        'confirm.backupAction': '备份并移除 {count} 个',
        'confirm.backupLocationMissing': '请先填写备份位置。',
        'confirm.deleteBackupTitle': '删除备份',
        'confirm.deleteBackupBody': '将永久删除备份“{title}”。备份包内的会话日志、附件副本和清单都会被清除。',
        'confirm.deleteBackupWarning': '原会话已不在 DSH 中；删除这个备份后无法再从它恢复。此操作无法撤销。',
        'confirm.deleteBackupAction': '永久删除备份',
        'deletingBackup.title': '正在删除备份…',
        'deletingBackup.body': '正在删除备份“{title}”及其中所有文件。请保持窗口开启。',
        'deletingBackup.progress': '正在删除备份',
        'sr.deletingBackup': '正在删除备份“{title}”，请稍候。',
        'dialog.backupDeleted': '备份已删除。',
        'backingUp.title': '正在备份并移出归档…',
        'backingUp.body': '正在写入并校验 {count} 个会话的备份，然后移除原会话。请保持窗口开启。',
        'backingUp.progress': '正在备份会话',
        'restoring.title': '正在恢复备份…',
        'restoring.body': '正在校验并恢复所选备份，请保持窗口开启。',
        'restoring.progress': '正在恢复备份',
        'sr.backingUp': '正在备份 {count} 个会话，请稍候。',
        'sr.restoring': '正在恢复备份，请稍候。',
        'results.backupTitle': '备份完成',
        'results.backupPartialTitle': '备份完成，但部分原会话未移除',
        'results.backupFailedTitle': '备份失败',
        'results.backupNoneTitle': '没有会话被备份',
        'results.backupOnlyTitle': '备份已保存，但原会话仍在',
        'results.backupSummary': '已备份并移出 {count} 个会话，释放 {size}。',
        'results.backupSummaryPlain': '已备份并移出 {count} 个会话。',
        'results.backupSummaryWithUndone': '已备份并移出 {done} 个会话；{kept} 个备份已保存但原会话仍在；失败 {failed}，跳过 {skipped}。',
        'results.backupSummaryNone': '没有会话被备份（失败 {failed}，跳过 {skipped}）。',
        'results.backupPath': '备份保存在：{path}',
        'results.backupRestoreHint': '可在“备份”标签页中恢复。',
        'results.status.backed-up': '已备份并移出',
        'results.status.backup-only': '备份已保存 · 原会话仍在',
        'results.backupOnlyDetail': '备份已保存到所选位置，但原会话未能移出：{message}',
        'results.restoreTitle': '恢复完成',
        'results.restorePartialTitle': '部分备份未恢复',
        'results.restoreFailedTitle': '恢复失败',
        'results.restoreNoneTitle': '没有备份被恢复',
        'results.restoreSummary': '已恢复 {count} 个备份到工作区，可直接继续使用。',
        'results.restoreSummaryWithUndone': '已恢复 {done} 个备份；{skipped} 个跳过，{failed} 个失败。',
        'results.restoreSummaryNone': '没有备份被恢复（失败 {failed}，跳过 {skipped}）。',
        'results.restoreNote': '恢复的会话已回到工作区列表，可直接在 DSH 中打开并继续使用。',
        'results.status.restored': '已恢复',
        'results.restoredMembers': '{count} 个会话',
        'reason.not-on-disk': '磁盘上已经没有该会话文件，无法备份。',
        'reason.session-resident': '会话仍驻留在内存中，请先关闭后再备份。',
        'reason.backup-failed': '备份失败：{message}',
        'reason.backup_corrupt': '备份校验失败，文件可能已损坏或被修改。',
        'reason.invalid_backup': '备份清单包含无效路径或字段。',
        'reason.restore-failed': '恢复失败：{message}',
        'reason.registry-restore-failed': '会话文件已恢复，但工作区登记未能更新。',
        'reason.already-exists': '该会话已存在于 DSH 中，未覆盖。',
        'reason.invalid-backup': '备份清单缺失或无效。',
        'reason.not-found': '备份不存在或已被删除。',
        'reason.delete-failed': '删除备份失败：{message}',
        'reason.invalid-backup-id': '不是有效的备份标识。',
        'error.backupUnknown': '未收到备份结果；操作可能仍在进行。请刷新备份列表和归档列表确认实际状态后再决定是否重试。',
        'error.restoreUnknown': '未收到恢复结果；操作可能仍在进行。请刷新备份列表和归档列表确认实际状态。',
        'error.deleteBackupUnknown': '未收到删除备份的结果；操作可能仍在进行。请刷新备份列表确认后，再决定是否重试。',
        'warning.session-stat': '读取会话文件状态失败',
        'warning.attachment-scan': '无法读取日志以识别附件',
        'warning.member-already-exists': '备份中的部分子会话已存在，已跳过',
        'warning.workspace-missing': '原工作区已不存在，会话未挂回工作区',
        'warning.workspace-attach': '会话未能挂回原工作区',
        'warning.workspace-order': '会话在工作区中的顺序未能恢复',
        'warning.registry-restore': '归档登记未能更新',
        'warning.delete-failed': '移除原会话失败',
        'dirError.BACKUP_DIR_REQUIRED': '请先填写备份位置。',
        'dirError.BACKUP_DIR_NOT_ABSOLUTE': '备份位置必须是绝对路径，例如 D:\\DSH 备份。',
        'dirError.BACKUP_DIR_ROOT': '请选择文件夹，不能直接使用盘符或文件系统根目录。',
        'dirError.BACKUP_DIR_INSIDE_SESSIONS': '备份位置不能位于 DSH 的会话存储目录内。',
        'dirError.BACKUP_DIR_INSIDE_ATTACHMENTS': '备份位置不能位于 DSH 的附件存储目录内。',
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
      },
      en: {
        'footer.label': 'Manage archived',
        'footer.aria': 'Manage archived sessions ({count})',
        'menu.delete': 'Delete permanently…',
        'menu.aria': 'Permanently delete archived session',
        'dialog.title.all': 'Manage archived',
        'dialog.title.one': 'Manage archived',
        'dialog.close': 'Close',
        'dialog.loading': 'Reading archived sessions…',
        'dialog.loadError': 'Could not read archived sessions: {message}',
        'dialog.retry': 'Retry',
        'dialog.empty': 'No archived sessions.',
        'dialog.emptyHint': 'Archive a session from its menu and it will appear here, ready to back up or delete permanently.',
        'dialog.focusGone': 'This session is no longer archived.',
        'dialog.untitled': 'Untitled session',
        'dialog.selectAll': 'Select all',
        'dialog.clearSelection': 'Clear selection',
        'dialog.selection': '{selected} of {total} selected',
        'dialog.deleteButton': 'Delete permanently…',
        'dialog.deleteButtonCount': 'Delete {count} permanently…',
        'dialog.cancel': 'Cancel',
        'dialog.backupButton': 'Back up selected…',
        'dialog.backupButtonCount': 'Back up {count}…',
        'tabs.archived': 'Archived {count}',
        'tabs.backups': 'Backups {count}',
        'dialog.backupLocation': 'Backup location',
        'dialog.backupLocationPlaceholder': 'Type or choose an absolute folder path for backups',
        'dialog.backupLocationHint': 'Backups are written here. Originals are removed only after a verified write; restores are available here too.',
        'dialog.saveLocation': 'Save location',
        'dialog.browse': 'Browse…',
        'dialog.browsing': 'Opening the folder picker…',
        'dialog.savingLocation': 'Saving…',
        'dialog.locationSaved': 'Backup location saved.',
        'dialog.backupsLoading': 'Reading backups…',
        'dialog.backupsEmpty': 'No backups in this folder yet.',
        'dialog.backupsEmptyHint': 'Select sessions under Archived and choose Back up selected…; backups are saved here and can be restored to the workspace for immediate use.',
        'dialog.backupsError': 'Could not read backups: {message}',
        'dialog.backupUntitled': 'Untitled session',
        'dialog.backupMeta': '{date} · {size} · {sessions} session(s)',
        'dialog.backupAttachments': '{count} attachment(s)',
        'dialog.backupIncomplete': 'Attachment list incomplete',
        'dialog.restoreButton': 'Restore',
        'dialog.restoreAria': 'Restore backup: {title}',
        'dialog.deleteBackupButton': 'Delete',
        'dialog.deleteBackupAria': 'Delete backup: {title}',
        'dialog.refreshBackups': 'Refresh backups',
        'dialog.backupCount': '{count} backup(s)',
        'confirm.backupTitle': 'Confirm backup and removal',
        'confirm.backupBody': 'Back up {count} archived session(s) to this folder:',
        'confirm.backupNote': 'The backup contains session logs, subagent and side-conversation sessions, and the attachments they reference. Only after the write is verified are the originals removed from DSH to reclaim space.',
        'confirm.backupRestoreHint': 'You can restore them to the workspace for immediate use from Backups at any time.',
        'confirm.backupAction': 'Back up and remove {count}',
        'confirm.backupLocationMissing': 'Choose a backup location first.',
        'confirm.deleteBackupTitle': 'Delete backup',
        'confirm.deleteBackupBody': 'Permanently delete the backup “{title}”. Its session logs, attachment copies, and manifest will be erased.',
        'confirm.deleteBackupWarning': 'The original session is no longer in DSH; once this backup is deleted it cannot be restored from it. This cannot be undone.',
        'confirm.deleteBackupAction': 'Delete backup permanently',
        'deletingBackup.title': 'Deleting backup…',
        'deletingBackup.body': 'Deleting the backup “{title}” and every file inside it. Keep this window open.',
        'deletingBackup.progress': 'Deleting backup',
        'sr.deletingBackup': 'Deleting the backup “{title}”. Please wait.',
        'dialog.backupDeleted': 'Backup deleted.',
        'backingUp.title': 'Backing up and removing…',
        'backingUp.body': 'Writing and verifying backups for {count} session(s), then removing the originals. Keep this window open.',
        'backingUp.progress': 'Backing up sessions',
        'restoring.title': 'Restoring backups…',
        'restoring.body': 'Verifying and restoring the selected backups. Keep this window open.',
        'restoring.progress': 'Restoring backups',
        'sr.backingUp': 'Backing up {count} session(s). Please wait.',
        'sr.restoring': 'Restoring backups. Please wait.',
        'results.backupTitle': 'Backup complete',
        'results.backupPartialTitle': 'Backups written, but some originals were not removed',
        'results.backupFailedTitle': 'Backup failed',
        'results.backupNoneTitle': 'Nothing was backed up',
        'results.backupOnlyTitle': 'Backups saved, but the originals remain',
        'results.backupSummary': 'Backed up and removed {count} session(s), reclaiming {size}.',
        'results.backupSummaryPlain': 'Backed up and removed {count} session(s).',
        'results.backupSummaryWithUndone': 'Backed up and removed {done} session(s); {kept} backup(s) saved but the original remains; {failed} failed, {skipped} skipped.',
        'results.backupSummaryNone': 'No sessions were backed up ({failed} failed, {skipped} skipped).',
        'results.backupPath': 'Backups are stored at: {path}',
        'results.backupRestoreHint': 'Restore them from the Backups tab.',
        'results.status.backed-up': 'Backed up and removed',
        'results.status.backup-only': 'Backup saved · original remains',
        'results.backupOnlyDetail': 'The backup was saved to the chosen folder, but the original could not be removed: {message}',
        'results.restoreTitle': 'Restore complete',
        'results.restorePartialTitle': 'Some backups were not restored',
        'results.restoreFailedTitle': 'Restore failed',
        'results.restoreNoneTitle': 'No backups were restored',
        'results.restoreSummary': 'Restored {count} backup(s) into the workspace, ready to use.',
        'results.restoreSummaryWithUndone': 'Restored {done} backup(s); {skipped} skipped, {failed} failed.',
        'results.restoreSummaryNone': 'No backups were restored ({failed} failed, {skipped} skipped).',
        'results.restoreNote': 'Restored sessions are back in the workspace list and are immediately usable in DSH.',
        'results.status.restored': 'Restored',
        'results.restoredMembers': '{count} session(s)',
        'reason.not-on-disk': 'No session files remain on disk, so there is nothing to back up.',
        'reason.session-resident': 'The session is still resident in memory. Close it before backing up.',
        'reason.backup-failed': 'Backup failed: {message}',
        'reason.backup_corrupt': 'Backup verification failed; a file may be truncated or modified.',
        'reason.invalid_backup': 'The backup manifest contains an invalid path or field.',
        'reason.restore-failed': 'Restore failed: {message}',
        'reason.registry-restore-failed': 'Session files were restored, but the workspace registry could not be updated.',
        'reason.already-exists': 'This session already exists in DSH; nothing was overwritten.',
        'reason.invalid-backup': 'The backup manifest is missing or invalid.',
        'reason.not-found': 'The backup does not exist or was already deleted.',
        'reason.delete-failed': 'Could not delete the backup: {message}',
        'reason.invalid-backup-id': 'Not a valid backup identifier.',
        'error.backupUnknown': 'No backup result was received; the operation may still be running. Refresh both lists to confirm what actually happened before retrying.',
        'error.restoreUnknown': 'No restore result was received; the operation may still be running. Refresh both lists to confirm the actual state.',
        'error.deleteBackupUnknown': 'No backup-deletion result was received; the operation may still be running. Refresh the backup list to confirm the actual state before retrying.',
        'warning.session-stat': 'Session file state could not be read',
        'warning.attachment-scan': 'A log could not be read to identify its attachments',
        'warning.member-already-exists': 'A sub-session in the backup already existed and was skipped',
        'warning.workspace-missing': 'The original workspace no longer exists; sessions were not reattached',
        'warning.workspace-attach': 'A session could not be reattached to its workspace',
        'warning.workspace-order': 'Workspace session order could not be restored',
        'warning.registry-restore': 'The archive registry could not be updated',
        'warning.delete-failed': 'The original session could not be removed',
        'dirError.BACKUP_DIR_REQUIRED': 'Choose a backup folder first.',
        'dirError.BACKUP_DIR_NOT_ABSOLUTE': 'The backup folder must be an absolute path, for example D:\\DSH backups.',
        'dirError.BACKUP_DIR_ROOT': 'Choose a folder, not a drive or filesystem root.',
        'dirError.BACKUP_DIR_INSIDE_SESSIONS': 'The backup folder cannot be inside the DSH session storage.',
        'dirError.BACKUP_DIR_INSIDE_ATTACHMENTS': 'The backup folder cannot be inside the DSH attachment storage.',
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
.dsh-ac-tabs {
  flex: none; display: flex; align-items: center; gap: 4px; padding: 0 24px 10px;
  border-bottom: 0.5px solid var(--dsw-alias-border-l1);
}
.dsh-ac-tab {
  display: inline-flex; align-items: center; gap: 6px; height: 32px; padding: 0 12px;
  border: none; border-radius: var(--dsw-radius-md, 8px); background: transparent;
  color: var(--dsw-alias-label-secondary); font: inherit; font-size: 13px; line-height: 20px;
  cursor: pointer; font-variant-numeric: tabular-nums;
}
.dsh-ac-tab[aria-selected='true'] {
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 12%, transparent);
  color: var(--dsw-alias-label-primary); font-weight: 500;
}
@media (hover: hover) { .dsh-ac-tab:hover { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); } }
.dsh-ac-tab:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 1px; }
.dsh-ac-tab:disabled { opacity: 0.4; cursor: not-allowed; }
.dsh-ac-location { flex: none; display: flex; flex-direction: column; gap: 6px; padding: 4px 24px 0; }
.dsh-ac-locationLabel { color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 18px; }
.dsh-ac-locationRow { display: flex; align-items: center; gap: 6px; min-width: 0; }
.dsh-ac-input {
  flex: 1; min-width: 0; box-sizing: border-box; height: 34px; padding: 0 10px;
  border: 0.5px solid var(--dsw-alias-border-l2); border-radius: var(--dsw-radius-md, 8px);
  background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-primary);
  font: inherit; font-size: 13px; line-height: 20px;
}
.dsh-ac-input::placeholder { color: var(--dsw-alias-label-tertiary, var(--dsw-alias-label-secondary)); }
.dsh-ac-input:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 1px; }
.dsh-ac-input:disabled { opacity: 0.55; }
.dsh-ac-locationHint { color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 18px; overflow-wrap: anywhere; }
.dsh-ac-locationActions { display: flex; align-items: center; gap: 6px; flex: none; }
.dsh-ac-backupList {
  flex: 1; min-height: 0; overflow-y: auto; display: flex; flex-direction: column; gap: 4px;
  margin: 0; padding: 4px; list-style: none; border-radius: 12px;
  border: 0.5px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-layer-1);
}
.dsh-ac-backupRow {
  display: flex; align-items: center; gap: 10px; padding: 10px;
  border-radius: var(--dsw-radius-md, 8px);
}
.dsh-ac-backupRow + .dsh-ac-backupRow { border-top: 0.5px solid var(--dsw-alias-border-l1); border-radius: 0 0 var(--dsw-radius-md, 8px) var(--dsw-radius-md, 8px); }
.dsh-ac-backupInfo { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.dsh-ac-backupActions { flex: none; display: flex; align-items: center; gap: 6px; }
.dsh-ac-backupTitle { color: var(--dsw-alias-label-primary); font-size: 14px; line-height: 22px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dsh-ac-backupMeta { color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 18px; overflow-wrap: anywhere; }
.dsh-ac-backupBadge { color: var(--dsh-ac-warn-text); }
.dsh-ac-footer.is-wrap { flex-wrap: wrap; row-gap: 8px; }
.dsh-ac-btn--small { height: 32px; padding: 0 12px; font-size: 13px; }
.dsh-ac-pathBox {
  margin: 0; padding: 8px 10px; border-radius: var(--dsw-radius-md, 8px);
  background: var(--dsw-alias-bg-layer-1); border: 0.5px solid var(--dsw-alias-border-l1);
  color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 18px; overflow-wrap: anywhere;
}
.dsh-ac-alert.is-success {
  color: var(--dsh-ac-success-text);
  background: color-mix(in srgb, var(--dsw-alias-state-success-primary) 10%, transparent);
}
@keyframes dsh-ac-spin { to { transform: rotate(360deg); } }
@keyframes dsh-ac-fade { from { opacity: 0; } to { opacity: 1; } }
@keyframes dsh-ac-rise { from { opacity: 0; transform: translateY(6px) scale(0.985); } to { opacity: 1; transform: none; } }
@keyframes dsh-ac-slide { from { transform: translateX(-110%); } to { transform: translateX(275%); } }
@media (prefers-reduced-motion: reduce) {
  .dsh-ac-mask, .dsh-ac-dialog, .dsh-ac-spinner, .dsh-ac-progress::after { animation: none; }
  .dsh-ac-progress::after { width: 100%; opacity: 0.5; }
}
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
    function BackupIcon({ size = 16 }) {
      return h(Svg, { size },
        h('path', { d: 'M12 3v11' }),
        h('path', { d: 'M7.5 9.5L12 14l4.5-4.5' }),
        h('path', { d: 'M4 16.5v1.8A1.7 1.7 0 0 0 5.7 20h12.6a1.7 1.7 0 0 0 1.7-1.7v-1.8' }))
    }
    function RestoreIcon({ size = 16 }) {
      return h(Svg, { size },
        h('path', { d: 'M12 14V3' }),
        h('path', { d: 'M7.5 7.5L12 3l4.5 4.5' }),
        h('path', { d: 'M4 16.5v1.8A1.7 1.7 0 0 0 5.7 20h12.6a1.7 1.7 0 0 0 1.7-1.7v-1.8' }))
    }
    function FolderIcon({ size = 16 }) {
      return h(Svg, { size },
        h('path', { d: 'M3.5 7.2A1.7 1.7 0 0 1 5.2 5.5h4l1.8 2h7.8a1.7 1.7 0 0 1 1.7 1.7v7.6a1.7 1.7 0 0 1-1.7 1.7H5.2a1.7 1.7 0 0 1-1.7-1.7z' }))
    }

    function createStore(api, t) {
      let state = {
        open: false,
        focusIds: null,
        phase: 'idle',
        items: [],
        selected: new Set(),
        tab: 'archived',
        backupDir: '',
        defaultBackupDir: '',
        backupDirDirty: false,
        backups: [],
        backupsPhase: 'idle',
        backupsError: null,
        savingLocation: false,
        picking: false,
        locationNotice: null,
        confirming: false,
        confirmKind: null,
        deleting: false,
        busyAction: null,
        restoreTargetId: null,
        pendingDeleteBackup: null,
        results: null,
        resultKind: null,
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

      function hostFailure(error) {
        if (error && error.code === 'timeout') return t('error.timeout')
        if (error && error.code === 'network') return t('error.network')
        if (error && typeof error.code === 'string') {
          const key = `dirError.${error.code}`
          const translated = t(key)
          if (translated !== key) return translated
        }
        return error instanceof Error && error.message ? error.message : String(error)
      }

      async function refresh(preserveSelection = false) {
        const mine = ++sequence
        set({
          phase: state.items.length === 0 ? 'loading' : 'ready',
          backupsPhase: state.backups.length === 0 ? 'loading' : 'ready',
          loadError: null, actionError: null, unknownOutcome: false,
        })
        try {
          const query = state.backupDirDirty && state.backupDir.trim() !== ''
            ? `?backupDir=${encodeURIComponent(state.backupDir.trim())}`
            : ''
          const data = await api(`/archive-cleaner/state${query}`, { method: 'GET', timeoutMs: 30000 })
          if (mine !== sequence) return
          const all = Array.isArray(data?.items) ? data.items : []
          const visible = state.focusIds === null ? all : all.filter(item => state.focusIds.includes(item.id))
          const selected = preserveSelection
            ? new Set(visible.filter(item => state.selected.has(item.id) && item.deletable !== false).map(item => item.id))
            : new Set(visible.filter(item => item.deletable !== false).map(item => item.id))
          const effectiveDir = typeof data?.settings?.backupDir === 'string' ? data.settings.backupDir : state.backupDir
          set({
            phase: 'ready', items: visible, selected, loadError: null,
            backups: Array.isArray(data?.backups) ? data.backups : [],
            backupsError: typeof data?.backupsError === 'string' ? data.backupsError : null,
            backupsPhase: 'ready',
            ...(state.backupDirDirty ? {} : { backupDir: effectiveDir }),
            defaultBackupDir: typeof data?.settings?.defaultBackupDir === 'string' ? data.settings.defaultBackupDir : state.defaultBackupDir,
          })
        } catch (error) {
          if (mine !== sequence) return
          set({ phase: 'error', backupsPhase: 'error', loadError: failure(error), backupsError: failure(error) })
        }
      }

      function open(focusIds) {
        sequence += 1
        const focus = Array.isArray(focusIds) && focusIds.length > 0 ? [...focusIds] : null
        state = {
          ...state,
          open: true, focusIds: focus, phase: 'loading', items: [], selected: new Set(),
          tab: 'archived', backupDirDirty: false, backups: [], backupsPhase: 'loading', backupsError: null,
          savingLocation: false, picking: false, locationNotice: null,
          confirming: false, confirmKind: null, deleting: false, busyAction: null, restoreTargetId: null, pendingDeleteBackup: null,
          results: null, resultKind: null, loadError: null, actionError: null, unknownOutcome: false,
        }
        emit()
        void refresh()
      }

      function close() {
        if (state.deleting) return
        sequence += 1
        set({
          open: false, confirming: false, confirmKind: null, results: null, resultKind: null,
          actionError: null, loadError: null, unknownOutcome: false, restoreTargetId: null, pendingDeleteBackup: null, locationNotice: null,
        })
      }

      function setTab(tab) {
        if (state.deleting || state.confirming || state.pendingDeleteBackup !== null || (tab !== 'archived' && tab !== 'backups')) return
        set({ tab, actionError: null, locationNotice: null })
      }

      function setBackupDir(value) {
        if (state.deleting || state.savingLocation || state.picking || state.pendingDeleteBackup !== null) return
        set({ backupDir: String(value ?? ''), backupDirDirty: true, actionError: null, locationNotice: null, backupsError: null })
      }

      async function commitBackupDir(showNotice = false) {
        if (state.deleting || state.savingLocation || state.picking) return false
        const value = state.backupDir.trim()
        if (value === '') {
          set({ actionError: t('confirm.backupLocationMissing') })
          return false
        }
        set({ savingLocation: true, actionError: null, locationNotice: null })
        try {
          const data = await api('/archive-cleaner/settings', {
            method: 'POST', timeoutMs: 30000,
            headers: { 'content-type': 'application/json', [PROTOCOL_HEADER]: '1' },
            body: JSON.stringify({ backupDir: value }),
          })
          set({
            savingLocation: false, backupDirDirty: false,
            backupDir: data.settings?.backupDir ?? value,
            defaultBackupDir: data.settings?.defaultBackupDir ?? state.defaultBackupDir,
            backups: Array.isArray(data.backups) ? data.backups : [],
            backupsPhase: 'ready', backupsError: null, actionError: null,
            locationNotice: showNotice ? t('dialog.locationSaved') : null,
          })
          return true
        } catch (error) {
          set({ savingLocation: false, actionError: hostFailure(error) })
          return false
        }
      }

      async function browseBackupDir() {
        if (state.deleting || state.picking || state.savingLocation) return
        set({ picking: true, actionError: null, locationNotice: null })
        try {
          const picked = await api('/archive-cleaner/pick-directory', {
            method: 'POST', timeoutMs: 660000,
            headers: { 'content-type': 'application/json', [PROTOCOL_HEADER]: '1' },
            body: JSON.stringify({ initialDir: state.backupDir.trim() }),
          })
          if (!picked?.ok) {
            set({ picking: false, actionError: picked?.message ?? t('dialog.browsing') })
            return
          }
          if (picked.cancelled || typeof picked.path !== 'string' || picked.path === '') {
            set({ picking: false })
            return
          }
          state = { ...state, picking: false, backupDir: picked.path, backupDirDirty: true, actionError: null }
          emit()
          await commitBackupDir(true)
        } catch (error) {
          set({ picking: false, actionError: failure(error) })
        }
      }

      async function refreshBackups() {
        if (state.deleting || state.savingLocation || state.picking) return
        set({ backupsPhase: 'loading', backupsError: null, actionError: null, locationNotice: null })
        try {
          const query = state.backupDirDirty && state.backupDir.trim() !== ''
            ? `?backupDir=${encodeURIComponent(state.backupDir.trim())}`
            : ''
          const data = await api(`/archive-cleaner/state${query}`, { method: 'GET', timeoutMs: 30000 })
          set({
            backups: Array.isArray(data?.backups) ? data.backups : [],
            backupsError: typeof data?.backupsError === 'string' ? data.backupsError : null,
            backupsPhase: 'ready',
            ...(state.backupDirDirty ? {} : { backupDir: typeof data?.settings?.backupDir === 'string' ? data.settings.backupDir : state.backupDir }),
          })
        } catch (error) {
          set({ backupsPhase: 'error', backupsError: failure(error) })
        }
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

      function askConfirm(kind = 'delete') {
        if (state.deleting || state.phase !== 'ready' || state.selected.size === 0) return
        if (kind !== 'delete' && kind !== 'backup') return
        set({ confirming: true, confirmKind: kind, actionError: null, unknownOutcome: false })
      }

      function backFromConfirm() {
        if (state.deleting) return
        if (state.unknownOutcome) {
          void reloadAfterUnknown()
          return
        }
        set({ confirming: false, confirmKind: null, actionError: null, unknownOutcome: false })
      }

      async function reloadAfterUnknown() {
        if (state.deleting) return
        set({ confirming: false, confirmKind: null, actionError: null, unknownOutcome: false, results: null, resultKind: null })
        await refresh()
      }

      function backToList() {
        if (state.deleting) return
        set({
          confirming: false, confirmKind: null, results: null, resultKind: null, actionError: null,
          ...(state.resultKind === 'restore' ? { tab: 'archived' } : {}),
        })
      }

      async function confirmDelete() {
        if (state.deleting || state.selected.size === 0) return
        const ids = [...state.selected]
        set({ deleting: true, confirming: true, confirmKind: 'delete', busyAction: 'delete', actionError: null, unknownOutcome: false })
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
            deleting: false, confirming: false, confirmKind: null, busyAction: null,
            results: result, resultKind: 'delete', items: kept, selected: nextSelection, actionError: null, unknownOutcome: false,
          })
        } catch (error) {
          const unknown = error?.code === 'timeout' || error?.code === 'network'
          set({
            deleting: false,
            confirming: true,
            busyAction: null,
            unknownOutcome: unknown,
            actionError: unknown ? t('error.deleteUnknown') : failure(error),
          })
        }
      }

      async function confirmBackup() {
        if (state.deleting || state.selected.size === 0) return
        const ids = [...state.selected]
        const backupDir = state.backupDir.trim()
        if (backupDir === '') {
          set({ actionError: t('confirm.backupLocationMissing') })
          return
        }
        set({ deleting: true, confirming: true, confirmKind: 'backup', busyAction: 'backup', actionError: null, unknownOutcome: false, locationNotice: null })
        try {
          const result = await api('/archive-cleaner/backup', {
            method: 'POST', timeoutMs: 600000,
            headers: { 'content-type': 'application/json', [PROTOCOL_HEADER]: '1' },
            body: JSON.stringify({ ids, backupDir }),
          })
          const byId = new Map((Array.isArray(result?.results) ? result.results : []).map(row => [row.id, row]))
          const kept = state.items.filter((item) => {
            const row = byId.get(item.id)
            if (row === undefined) return true
            if (row.status === 'backed-up') return false
            if (row.code === 'not-archived' || row.code === 'invalid-id') return false
            return true
          })
          const nextSelection = new Set(kept.filter(item => byId.has(item.id) && item.deletable !== false && byId.get(item.id)?.status !== 'skipped').map(item => item.id))
          set({
            deleting: false, confirming: false, confirmKind: null, busyAction: null,
            results: result, resultKind: 'backup', items: kept, selected: nextSelection,
            actionError: null, unknownOutcome: false, backupsPhase: 'loading',
            backupDir: result.backupDir ?? state.backupDir, backupDirDirty: false,
          })
          void refresh(true)
        } catch (error) {
          const unknown = error?.code === 'timeout' || error?.code === 'network'
          set({
            deleting: false, confirming: true, busyAction: null, unknownOutcome: unknown,
            actionError: unknown ? t('error.backupUnknown') : hostFailure(error),
          })
        }
      }

      async function restoreBackup(backupId) {
        if (state.deleting || typeof backupId !== 'string' || backupId === '') return
        set({
          deleting: true, busyAction: 'restore', restoreTargetId: backupId,
          confirming: false, confirmKind: null, results: null, resultKind: null,
          actionError: null, unknownOutcome: false, locationNotice: null,
        })
        try {
          const result = await api('/archive-cleaner/restore', {
            method: 'POST', timeoutMs: 600000,
            headers: { 'content-type': 'application/json', [PROTOCOL_HEADER]: '1' },
            body: JSON.stringify({ backupIds: [backupId], backupDir: state.backupDir.trim() }),
          })
          set({
            deleting: false, busyAction: null, restoreTargetId: null,
            results: result, resultKind: 'restore', actionError: null, unknownOutcome: false,
          })
          void refresh(true)
        } catch (error) {
          const unknown = error?.code === 'timeout' || error?.code === 'network'
          set({
            deleting: false, busyAction: null, restoreTargetId: null,
            actionError: unknown ? t('error.restoreUnknown') : hostFailure(error),
          })
        }
      }

      function askDeleteBackup(backupId) {
        if (state.deleting || state.pendingDeleteBackup !== null || typeof backupId !== 'string') return
        const backup = state.backups.find(candidate => candidate.id === backupId)
        if (backup === undefined) return
        const title = typeof backup.title === 'string' && backup.title.trim() !== '' ? backup.title : t('dialog.backupUntitled')
        set({ pendingDeleteBackup: { id: backupId, title }, actionError: null, locationNotice: null, unknownOutcome: false })
      }

      function cancelDeleteBackup() {
        if (state.deleting) return
        set({ pendingDeleteBackup: null, actionError: null, unknownOutcome: false })
      }

      async function confirmDeleteBackup() {
        const target = state.pendingDeleteBackup
        if (state.deleting || target === null) return
        set({ deleting: true, busyAction: 'delete-backup', actionError: null, unknownOutcome: false, locationNotice: null })
        try {
          const result = await api('/archive-cleaner/delete-backup', {
            method: 'POST', timeoutMs: 180000,
            headers: { 'content-type': 'application/json', [PROTOCOL_HEADER]: '1' },
            body: JSON.stringify({ backupIds: [target.id], backupDir: state.backupDir.trim() }),
          })
          if (result?.deletedCount > 0) {
            set({
              deleting: false, busyAction: null, pendingDeleteBackup: null,
              backups: state.backups.filter(backup => backup.id !== target.id),
              locationNotice: t('dialog.backupDeleted'), actionError: null, unknownOutcome: false,
            })
            return
          }
          const row = Array.isArray(result?.results) ? result.results[0] : undefined
          set({
            deleting: false, busyAction: null, pendingDeleteBackup: null,
            actionError: row === undefined ? t('error.generic', { message: 'backup not deleted' }) : reasonOf(row.code, row.message, t),
          })
        } catch (error) {
          const unknown = error?.code === 'timeout' || error?.code === 'network'
          set({
            deleting: false, busyAction: null,
            pendingDeleteBackup: unknown ? null : target,
            actionError: unknown ? t('error.deleteBackupUnknown') : hostFailure(error),
          })
        }
      }

      return {
        getSnapshot, subscribe, open, close, refresh, refreshBackups, toggle, selectAll, clearSelection,
        askConfirm, backFromConfirm, reloadAfterUnknown, backToList, confirmDelete, confirmBackup, restoreBackup,
        askDeleteBackup, cancelDeleteBackup, confirmDeleteBackup,
        setTab, setBackupDir, commitBackupDir, browseBackupDir,
      }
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
        return message && translated.includes('{message}') ? translated.replaceAll('{message}', String(message)) : translated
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

    function backupOutcomeOf(result) {
      const rows = Array.isArray(result?.results) ? result.results : []
      const backedUp = typeof result?.backedUpCount === 'number' ? result.backedUpCount : rows.filter(row => row.status === 'backed-up').length
      const backupOnly = typeof result?.backupOnlyCount === 'number' ? result.backupOnlyCount : rows.filter(row => row.status === 'backup-only').length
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
      if (backupOnly > 0) { code = 'backup-only'; tone = 'warning' }
      else if (failed > 0 && backedUp === 0) { code = 'failed'; tone = 'error' }
      else if (failed > 0) { code = 'partial-failed'; tone = 'warning' }
      else if (skipped > 0 && backedUp === 0) { code = 'none'; tone = 'warning' }
      else if (skipped > 0) { code = 'partial-skipped'; tone = 'warning' }
      else if (warnings > 0) { code = 'warnings'; tone = 'warning' }
      else if (backedUp === 0) { code = 'none'; tone = 'warning' }
      else { code = 'success'; tone = 'success' }
      return {
        code, tone, backedUp, backupOnly, failed, skipped, warnings, warningCounts, attachmentsSkipped, unfinished,
      }
    }

    function titleKeyOfBackupOutcome(outcome) {
      switch (outcome.code) {
        case 'success':
        case 'warnings':
          return 'results.backupTitle'
        case 'backup-only':
          return 'results.backupOnlyTitle'
        case 'partial-failed':
        case 'partial-skipped':
          return 'results.backupPartialTitle'
        case 'failed':
          return 'results.backupFailedTitle'
        default:
          return 'results.backupNoneTitle'
      }
    }

    function backupSummary(result, outcome, t) {
      const freed = formattedBytes(result?.freedBytes)
      const hasFreed = Number.isFinite(result?.freedBytes) && result.freedBytes > 0
      let summary
      if (outcome.code === 'success' || outcome.code === 'warnings') {
        summary = hasFreed
          ? t('results.backupSummary', { count: outcome.backedUp, size: freed })
          : t('results.backupSummaryPlain', { count: outcome.backedUp })
      } else if (outcome.code === 'backup-only' || outcome.code === 'partial-failed' || outcome.code === 'partial-skipped') {
        summary = t('results.backupSummaryWithUndone', {
          done: outcome.backedUp, kept: outcome.backupOnly, failed: outcome.failed, skipped: outcome.skipped,
        })
      } else {
        summary = t('results.backupSummaryNone', { failed: outcome.failed, skipped: outcome.skipped })
      }
      return { summary, detail: '' }
    }

    function restoreOutcomeOf(result) {
      const rows = Array.isArray(result?.results) ? result.results : []
      const restored = typeof result?.restoredCount === 'number' ? result.restoredCount : rows.filter(row => row.status === 'restored').length
      const skipped = typeof result?.skippedCount === 'number' ? result.skippedCount : rows.filter(row => row.status === 'skipped').length
      const failed = typeof result?.failedCount === 'number' ? result.failedCount : rows.filter(row => row.status === 'failed').length
      const warningCounts = new Map()
      const addWarning = (code) => warningCounts.set(code, (warningCounts.get(code) ?? 0) + 1)
      for (const row of rows) for (const warning of Array.isArray(row?.warnings) ? row.warnings : []) addWarning(warning?.code ?? 'unknown')
      const warnings = [...warningCounts.values()].reduce((sum, count) => sum + count, 0)
      const unfinished = warnings
      let code
      let tone
      if (failed > 0 && restored === 0) { code = 'failed'; tone = 'error' }
      else if (failed > 0) { code = 'partial-failed'; tone = 'warning' }
      else if (skipped > 0 && restored === 0) { code = 'none'; tone = 'warning' }
      else if (skipped > 0) { code = 'partial-skipped'; tone = 'warning' }
      else if (restored === 0) { code = 'none'; tone = 'warning' }
      else if (warnings > 0) { code = 'warnings'; tone = 'warning' }
      else { code = 'success'; tone = 'success' }
      return { code, tone, restored, skipped, failed, warnings, warningCounts, unfinished }
    }

    function titleKeyOfRestoreOutcome(outcome) {
      switch (outcome.code) {
        case 'success':
        case 'warnings':
          return 'results.restoreTitle'
        case 'partial-failed':
        case 'partial-skipped':
          return 'results.restorePartialTitle'
        case 'failed':
          return 'results.restoreFailedTitle'
        default:
          return 'results.restoreNoneTitle'
      }
    }

    function restoreSummary(result, outcome, t) {
      let summary
      if (outcome.code === 'success' || outcome.code === 'warnings') {
        summary = t('results.restoreSummary', { count: outcome.restored })
      } else if (outcome.code === 'partial-failed' || outcome.code === 'partial-skipped') {
        summary = t('results.restoreSummaryWithUndone', { done: outcome.restored, skipped: outcome.skipped, failed: outcome.failed })
      } else {
        summary = t('results.restoreSummaryNone', { failed: outcome.failed, skipped: outcome.skipped })
      }
      return { summary, detail: '' }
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
      if (status === 'deleted' || status === 'backed-up' || status === 'restored') return h('span', { className: 'dsh-ac-resultMark is-deleted' }, h(CheckCircleIcon, { size: 16 }))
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
                code: data?.code || data?.error || 'http-error', status: response.status,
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


        function Footer({ wide = true, useWorkspaces }) {
          useLocale()
          const archived = useWorkspaces
            ? useWorkspaces(snapshot => snapshot?.archivedSessionIds ?? EMPTY_IDS)
            : EMPTY_IDS
          const count = archived.length
          const label = t('footer.label')
          const aria = t('footer.aria', { count })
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
              h('span', { className: 'dsh-ac-footIcon' }, h(ArchiveIcon, { size: wide ? 16 : 18 })),
              wide ? h('span', { className: 'dsh-ac-footLabel' }, label) : null,
              wide ? h('span', { className: 'dsh-ac-footCount', 'data-empty': count === 0 ? 'true' : 'false' }, String(count)) : null)))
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
            } else if (s.pendingDeleteBackup !== null) {
              const active = document.activeElement
              if (!(active instanceof HTMLElement) || !root.contains(active) || active.disabled) {
                root.querySelector('[data-ac-back]')?.focus({ preventScroll: true })
              }
            } else if (s.phase === 'ready') {
              const active = document.activeElement
              if (!(active instanceof HTMLElement) || !root.contains(active)) {
                const location = root.querySelector('#dsh-ac-backup-location')
                if (location instanceof HTMLElement && !location.disabled) location.focus({ preventScroll: true })
                else root.focus({ preventScroll: true })
              }
            } else if (!root.contains(document.activeElement)) {
              root.focus({ preventScroll: true })
            }
          }, [open, s.phase, s.confirming, s.deleting, s.results, s.tab, s.resultKind, s.backupsPhase, s.savingLocation, s.picking, s.locationNotice, s.actionError, s.pendingDeleteBackup])

          if (!open) return null

          const busy = s.deleting
          const outcome = s.results !== null && s.resultKind === 'delete' ? outcomeOf(s.results) : null
          const backupOutcome = s.results !== null && s.resultKind === 'backup' ? backupOutcomeOf(s.results) : null
          const restoreOutcome = s.results !== null && s.resultKind === 'restore' ? restoreOutcomeOf(s.results) : null
          const activeOutcome = outcome ?? backupOutcome ?? restoreOutcome
          let titleKey
          if (s.results !== null) {
            if (s.resultKind === 'backup') titleKey = titleKeyOfBackupOutcome(backupOutcome)
            else if (s.resultKind === 'restore') titleKey = titleKeyOfRestoreOutcome(restoreOutcome)
            else titleKey = titleKeyOfOutcome(outcome)
          } else if (busy) {
            titleKey = s.busyAction === 'backup' ? 'backingUp.title'
              : s.busyAction === 'restore' ? 'restoring.title'
                : s.busyAction === 'delete-backup' ? 'deletingBackup.title' : 'deleting.title'
          } else if (s.pendingDeleteBackup !== null) {
            titleKey = 'confirm.deleteBackupTitle'
          } else if (s.confirming) {
            titleKey = s.unknownOutcome ? 'confirm.titleUnknown' : s.confirmKind === 'backup' ? 'confirm.backupTitle' : 'confirm.title'
          } else {
            titleKey = 'dialog.title.all'
          }
          const titleId = 'dsh-ac-dialog-title'
          const closeLabel = t('dialog.close')

          function onKeyDown(event) {
            if (event.key === 'Escape') {
              event.preventDefault()
              event.stopPropagation()
              if (busy) return
              if (s.pendingDeleteBackup !== null && s.results === null) store.cancelDeleteBackup()
              else if (s.confirming && s.results === null && !s.unknownOutcome) store.backFromConfirm()
              else if (s.results !== null) store.backToList()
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

          function backupLocationField({ compact = false } = {}) {
            const disabled = busy || s.savingLocation || s.picking
            return h('div', { className: 'dsh-ac-location', style: compact ? { padding: 0 } : undefined },
              h('label', { className: 'dsh-ac-locationLabel', htmlFor: 'dsh-ac-backup-location' }, t('dialog.backupLocation')),
              h('div', { className: 'dsh-ac-locationRow' },
                h('input', {
                  id: 'dsh-ac-backup-location',
                  type: 'text',
                  className: 'dsh-ac-input',
                  value: s.backupDir,
                  placeholder: t('dialog.backupLocationPlaceholder'),
                  spellCheck: false,
                  autoComplete: 'off',
                  disabled,
                  'aria-describedby': 'dsh-ac-backup-location-hint',
                  onChange: event => store.setBackupDir(event.target.value),
                  onKeyDown: (event) => {
                    if (event.key === 'Enter') {
                      event.preventDefault()
                      void store.commitBackupDir(true)
                    }
                  },
                }),
                h('button', {
                  type: 'button',
                  className: 'dsh-ac-btn dsh-ac-btn--outline dsh-ac-btn--small',
                  disabled: disabled || !s.backupDirDirty || s.backupDir.trim() === '',
                  onClick: () => void store.commitBackupDir(true),
                }, s.savingLocation ? t('dialog.savingLocation') : t('dialog.saveLocation')),
                h('button', {
                  type: 'button',
                  className: 'dsh-ac-btn dsh-ac-btn--outline dsh-ac-btn--small',
                  disabled,
                  onClick: () => void store.browseBackupDir(),
                }, h(FolderIcon, { size: 14 }), s.picking ? t('dialog.browsing') : t('dialog.browse'))),
              h('div', { id: 'dsh-ac-backup-location-hint', className: 'dsh-ac-locationHint' }, t('dialog.backupLocationHint')),
              s.locationNotice !== null
                ? h('div', { className: 'dsh-ac-alert is-success', role: 'status' }, h(CheckCircleIcon, { size: 16 }), h('span', null, s.locationNotice))
                : null,
              s.actionError !== null && !compact
                ? h('div', { className: 'dsh-ac-alert', role: 'alert' }, h(WarningIcon, { size: 16 }), h('span', null, s.actionError))
                : null)
          }

          function renderReadyArchived() {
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
            return h('div', { className: 'dsh-ac-listWrap' },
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
                })))
          }

          function renderBackups() {
            const activeLocale = locale.active
            return h(React.Fragment, null,
              backupLocationField(),
              s.backupsPhase === 'loading'
                ? h('div', { className: 'dsh-ac-state', role: 'status', 'aria-live': 'polite' },
                  h('span', { className: 'dsh-ac-spinner', 'aria-hidden': 'true' }),
                  h('span', null, t('dialog.backupsLoading')))
                : s.backupsPhase === 'error' || s.backupsError !== null
                  ? h('div', { className: 'dsh-ac-state', role: 'alert' },
                    h('span', { className: 'dsh-ac-stateIcon' }, h(WarningIcon, { size: 22 })),
                    h('span', { className: 'dsh-ac-stateTitle' }, t('dialog.backupsError', { message: s.backupsError ?? '' })),
                    h('button', { type: 'button', className: 'dsh-ac-btn dsh-ac-btn--outline', onClick: () => void store.refreshBackups() }, t('dialog.retry')))
                  : s.backups.length === 0
                    ? h('div', { className: 'dsh-ac-state' },
                      h('span', { className: 'dsh-ac-stateIcon' }, h(ArchiveIcon, { size: 26 })),
                      h('span', { className: 'dsh-ac-stateTitle' }, t('dialog.backupsEmpty')),
                      h('span', { className: 'dsh-ac-stateHint' }, t('dialog.backupsEmptyHint')))
                    : h('ul', { className: 'dsh-ac-backupList', 'aria-label': t('tabs.backups', { count: s.backups.length }) },
                      s.backups.map((backup) => {
                        const title = typeof backup.title === 'string' && backup.title.trim() !== '' ? backup.title : t('dialog.backupUntitled')
                        const created = Date.parse(backup.createdAt)
                        const date = formattedDate(Number.isFinite(created) ? created : NaN, activeLocale)
                        const size = formattedBytes(backup.sizeBytes)
                        const attachmentMeta = backup.attachmentCount > 0 ? t('dialog.backupAttachments', { count: backup.attachmentCount }) : ''
                        const meta = [date, size, `${backup.sessionCount} ${t('dialog.backupCount', { count: backup.sessionCount }).replace(/^\d+\s*/, '')}`, attachmentMeta].filter(Boolean).join(' · ')
                        return h('li', { key: backup.id, className: 'dsh-ac-backupRow', 'data-dsh-archive-cleaner': 'backup' },
                          h('div', { className: 'dsh-ac-backupInfo' },
                            h('div', { className: 'dsh-ac-backupTitle', title }, title),
                            h('div', { className: 'dsh-ac-backupMeta', title: backup.id }, meta),
                            backup.attachmentsComplete === false
                              ? h('div', { className: 'dsh-ac-backupMeta dsh-ac-backupBadge' }, t('dialog.backupIncomplete'))
                              : null),
                          h('div', { className: 'dsh-ac-backupActions' },
                            h('button', {
                              type: 'button',
                              className: 'dsh-ac-btn dsh-ac-btn--outline dsh-ac-btn--small',
                              'data-ac-restore': backup.id,
                              'aria-label': t('dialog.restoreAria', { title }),
                              disabled: busy || s.savingLocation || s.picking,
                              onClick: () => void store.restoreBackup(backup.id),
                            }, h(RestoreIcon, { size: 14 }), t('dialog.restoreButton')),
                            h('button', {
                              type: 'button',
                              className: 'dsh-ac-btn dsh-ac-btn--danger dsh-ac-btn--small',
                              'data-ac-delete-backup': backup.id,
                              'aria-label': t('dialog.deleteBackupAria', { title }),
                              disabled: busy || s.savingLocation || s.picking,
                              onClick: () => store.askDeleteBackup(backup.id),
                            }, h(TrashIcon, { size: 14 }), t('dialog.deleteBackupButton'))))
                      })))
          }

          function renderConfirm() {
            const chosen = s.items.filter(item => s.selected.has(item.id))
            const preview = chosen.slice(0, 4)
            const isBackup = s.confirmKind === 'backup'
            const descriptionId = 'dsh-ac-confirm-desc'
            return h('div', { className: 'dsh-ac-confirm', 'data-dsh-archive-cleaner': 'confirm' },
              h('span', { className: 'dsh-ac-confirmIcon', style: isBackup ? { color: 'var(--dsw-alias-brand-primary)' } : undefined }, isBackup ? h(BackupIcon, { size: 22 }) : h(WarningIcon, { size: 22 })),
              h('div', { className: 'dsh-ac-confirmText' },
                h('p', { id: descriptionId, className: 'dsh-ac-confirmStrong' }, isBackup ? t('confirm.backupBody', { count: chosen.length }) : t('confirm.body', { count: chosen.length })),
                isBackup
                  ? backupLocationField({ compact: true })
                  : h('p', { className: 'dsh-ac-confirmIrreversible' }, t('confirm.irreversible')),
                isBackup
                  ? h('p', { className: 'dsh-ac-note' }, t('confirm.backupNote'))
                  : null,
                isBackup
                  ? h('p', { className: 'dsh-ac-note' }, t('confirm.backupRestoreHint'))
                  : null,
                preview.length > 0 ? h('ul', { className: 'dsh-ac-confirmList' },
                  preview.map(item => h('li', { key: item.id, title: titleOf(item, t) }, titleOf(item, t))),
                  chosen.length > preview.length ? h('li', null, t('confirm.listMore', { count: chosen.length - preview.length })) : null) : null,
                s.actionError !== null ? h('div', { className: `dsh-ac-alert${s.unknownOutcome ? ' is-warn' : ''}`, role: 'alert' }, h(WarningIcon, { size: 16 }), h('span', null, s.actionError)) : null))
          }

          function renderDeleteBackupConfirm() {
            const target = s.pendingDeleteBackup
            return h('div', { className: 'dsh-ac-confirm', 'data-dsh-archive-cleaner': 'confirm' },
              h('span', { className: 'dsh-ac-confirmIcon' }, h(WarningIcon, { size: 22 })),
              h('div', { className: 'dsh-ac-confirmText' },
                h('p', { id: 'dsh-ac-confirm-desc', className: 'dsh-ac-confirmStrong' }, t('confirm.deleteBackupBody', { title: target.title })),
                h('p', { className: 'dsh-ac-confirmIrreversible' }, t('confirm.deleteBackupWarning')),
                h('div', { className: 'dsh-ac-pathBox' }, target.id),
                s.actionError !== null ? h('div', { className: `dsh-ac-alert${s.unknownOutcome ? ' is-warn' : ''}`, role: 'alert' }, h(WarningIcon, { size: 16 }), h('span', null, s.actionError)) : null))
          }

          function renderBusy() {
            const bodyKey = s.busyAction === 'backup' ? 'backingUp.body'
              : s.busyAction === 'restore' ? 'restoring.body'
                : s.busyAction === 'delete-backup' ? 'deletingBackup.body' : 'deleting.body'
            const params = s.busyAction === 'delete-backup'
              ? { title: s.pendingDeleteBackup?.title ?? '' }
              : { count: s.selected.size }
            return h('div', { className: 'dsh-ac-deleting' },
              h('span', { className: 'dsh-ac-spinner', 'aria-hidden': 'true' }),
              h('span', { className: 'dsh-ac-deletingText' }, t(bodyKey, params)))
          }

          function renderResults() {
            const r = s.results
            const isBackup = s.resultKind === 'backup'
            const isRestore = s.resultKind === 'restore'
            const info = isBackup ? backupSummary(r, backupOutcome, t) : isRestore ? restoreSummary(r, restoreOutcome, t) : resultSummary(r, outcome, t)
            const icon = activeOutcome.tone === 'success'
              ? h(CheckCircleIcon, { size: 22 })
              : activeOutcome.tone === 'error' ? h(XCircleIcon, { size: 22 }) : h(WarningIcon, { size: 22 })
            return h(React.Fragment, null,
              h('div', { className: 'dsh-ac-resultHead' },
                h('span', { className: `dsh-ac-resultHeadIcon is-${activeOutcome.tone}` }, icon),
                h('div', null,
                  h('div', { className: 'dsh-ac-resultSummary' }, info.summary),
                  info.detail !== '' ? h('div', { className: 'dsh-ac-resultSub' }, info.detail) : null,
                  !isRestore && Array.isArray(r.remainingArchived) && r.remainingArchived.length > 0
                    ? h('div', { className: 'dsh-ac-resultSub' }, t('results.remaining', { count: r.remainingArchived.length }))
                    : null)),
              h('div', { className: 'dsh-ac-body is-scroll', style: { padding: 0, gap: '8px' } },
                h('ul', { className: 'dsh-ac-resultList', 'aria-label': t('results.detailList') },
                  (r.results ?? []).map((row) => {
                    const rowId = row.id ?? row.backupId ?? ''
                    const title = typeof row.title === 'string' && row.title !== '' ? row.title : null
                    let detail = ''
                    if (isRestore) {
                      if (row.status === 'restored') detail = Array.isArray(row.restoredMembers) && row.restoredMembers.length > 1 ? t('results.restoredMembers', { count: row.restoredMembers.length }) : ''
                      else detail = reasonOf(row.code, row.message, t)
                    } else if (isBackup) {
                      if (row.status === 'backed-up') detail = `→ ${row.backupId}`
                      else if (row.status === 'backup-only') detail = t('results.backupOnlyDetail', { message: reasonOf(row.code, row.message, t) })
                      else detail = reasonOf(row.code, row.message, t)
                    } else {
                      detail = row.status === 'deleted'
                        ? (row.wasMissingOnDisk ? t('results.registryOnly') : '')
                        : reasonOf(row.code, row.message, t)
                    }
                    const statusKey = `results.status.${row.status}`
                    return h('li', { key: rowId, className: 'dsh-ac-resultRow', 'data-result': row.status },
                      h(ResultMark, { status: row.status }),
                      h('div', { className: 'dsh-ac-resultInfo' },
                        h('div', { className: 'dsh-ac-resultTop' },
                          h('span', { className: 'dsh-ac-resultName', title: title === null ? rowId : `${title} · ${rowId}` }, title ?? (isRestore ? shortId(row.rootId ?? rowId) : shortId(rowId))),
                          h('span', { className: `dsh-ac-resultStatus is-${row.status}` }, t(statusKey))),
                        detail !== '' ? h('div', { className: `dsh-ac-resultDetail${row.status === 'failed' ? ' is-error' : ''}` }, detail) : null))
                  })),
                isBackup && typeof r.backupDir === 'string' && r.backupDir !== ''
                  ? h(React.Fragment, null,
                    h('div', { className: 'dsh-ac-pathBox' }, t('results.backupPath', { path: r.backupDir })),
                    h('div', { className: 'dsh-ac-note' }, t('results.backupRestoreHint')))
                  : null,
                isRestore ? h('div', { className: 'dsh-ac-note' }, t('results.restoreNote')) : null,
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
                activeOutcome.warnings > 0
                  ? h('div', { className: 'dsh-ac-note' },
                    h('div', { className: 'dsh-ac-warningHeading' }, t('results.warningHeading', { count: activeOutcome.warnings })),
                    h('ul', { className: 'dsh-ac-warningList' },
                      activeOutcome.warningCounts.map(([code, count]) => h('li', { key: code }, t('results.warningItem', { label: warningLabel(code, t), count })))))
                  : null))
          }

          const showingResults = s.results !== null
          const showingConfirm = s.confirming && !showingResults
          const showingBackupConfirm = s.pendingDeleteBackup !== null && !showingResults
          const showingBusy = busy && !showingConfirm && !showingResults && !showingBackupConfirm
          const showingTabs = !showingResults && !showingConfirm && !showingBusy && !showingBackupConfirm
          let body
          if (showingResults) {
            body = h('div', { className: 'dsh-ac-body', style: { overflow: 'hidden', paddingBottom: '0' } }, renderResults())
          } else if (showingBackupConfirm) {
            body = h('div', { className: 'dsh-ac-body' }, busy ? renderBusy() : renderDeleteBackupConfirm())
          } else if (showingConfirm) {
            body = h('div', { className: 'dsh-ac-body' }, busy ? renderBusy() : renderConfirm())
          } else if (showingBusy) {
            body = h('div', { className: 'dsh-ac-body' }, renderBusy())
          } else if (s.tab === 'backups') {
            body = h('div', {
              className: 'dsh-ac-body', role: 'tabpanel', id: 'dsh-ac-panel-backups', 'aria-labelledby': 'dsh-ac-tab-backups',
            }, renderBackups())
          } else {
            body = h('div', {
              className: 'dsh-ac-body', role: 'tabpanel', id: 'dsh-ac-panel-archived', 'aria-labelledby': 'dsh-ac-tab-archived',
            }, renderReadyArchived())
          }

          let footer
          if (showingResults) {
            footer = h('div', { className: 'dsh-ac-footer' },
              h('div', { className: 'dsh-ac-footerActions' },
                (s.resultKind !== 'delete' || s.items.length > 0)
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
                    s.confirmKind === 'backup'
                      ? h('button', {
                        type: 'button',
                        className: 'dsh-ac-btn dsh-ac-btn--primary',
                        'data-ac-confirm': '',
                        disabled: s.savingLocation || s.picking,
                        onClick: () => void store.confirmBackup(),
                      }, h(BackupIcon, { size: 15 }), t('confirm.backupAction', { count: s.selected.size }))
                      : h('button', {
                        type: 'button',
                        className: 'dsh-ac-btn dsh-ac-btn--danger',
                        'data-ac-confirm': '',
                        onClick: () => void store.confirmDelete(),
                      }, h(TrashIcon, { size: 15 }), t('confirm.action', { count: s.selected.size }))))
          } else if (showingBackupConfirm) {
            footer = busy
              ? null
              : h('div', { className: 'dsh-ac-footer' },
                h('div', { className: 'dsh-ac-footerActions' },
                  h('button', { type: 'button', className: 'dsh-ac-btn dsh-ac-btn--outline', 'data-ac-back': '', onClick: () => store.cancelDeleteBackup() }, t('confirm.back')),
                  h('button', {
                    type: 'button',
                    className: 'dsh-ac-btn dsh-ac-btn--danger',
                    'data-ac-confirm': '',
                    onClick: () => void store.confirmDeleteBackup(),
                  }, h(TrashIcon, { size: 15 }), t('confirm.deleteBackupAction'))))
          } else if (showingBusy) {
            footer = null
          } else if (s.tab === 'backups') {
            footer = h('div', { className: 'dsh-ac-footer' },
              h('div', { className: 'dsh-ac-footerActions' },
                h('button', { type: 'button', className: 'dsh-ac-btn dsh-ac-btn--outline', disabled: busy || s.savingLocation || s.picking, onClick: () => void store.refreshBackups() }, t('dialog.refreshBackups')),
                h('button', { type: 'button', className: 'dsh-ac-btn dsh-ac-btn--outline', onClick: () => store.close() }, t('dialog.close'))))
          } else if (s.phase === 'ready' && s.items.length > 0) {
            footer = h('div', { className: 'dsh-ac-footer is-spread is-wrap' },
              h('span', { className: 'dsh-ac-footerNote' }, footNote),
              h('div', { className: 'dsh-ac-footerActions' },
                h('button', { type: 'button', className: 'dsh-ac-btn dsh-ac-btn--outline', onClick: () => store.close() }, t('dialog.cancel')),
                h('button', {
                  type: 'button',
                  className: 'dsh-ac-btn dsh-ac-btn--outline',
                  'data-ac-backup': '',
                  disabled: s.selected.size === 0,
                  onClick: () => store.askConfirm('backup'),
                }, h(BackupIcon, { size: 15 }), s.selected.size > 0 ? t('dialog.backupButtonCount', { count: s.selected.size }) : t('dialog.backupButton')),
                h('button', {
                  type: 'button',
                  className: 'dsh-ac-btn dsh-ac-btn--danger',
                  disabled: s.selected.size === 0,
                  onClick: () => store.askConfirm('delete'),
                }, h(TrashIcon, { size: 15 }), s.selected.size > 0 ? t('dialog.deleteButtonCount', { count: s.selected.size }) : t('dialog.deleteButton'))))
          } else {
            footer = h('div', { className: 'dsh-ac-footer' },
              h('div', { className: 'dsh-ac-footerActions' },
                h('button', { type: 'button', className: 'dsh-ac-btn dsh-ac-btn--outline', onClick: () => store.close() }, t('dialog.close'))))
          }

          let announcement = ''
          if (busy) {
            announcement = s.busyAction === 'backup'
              ? t('sr.backingUp', { count: s.selected.size })
              : s.busyAction === 'restore' ? t('sr.restoring')
                : s.busyAction === 'delete-backup' ? t('sr.deletingBackup', { title: s.pendingDeleteBackup?.title ?? '' })
                  : t('sr.deleting', { count: s.selected.size })
          } else if (activeOutcome !== null) {
            const info = s.resultKind === 'backup' ? backupSummary(s.results, backupOutcome, t) : s.resultKind === 'restore' ? restoreSummary(s.results, restoreOutcome, t) : resultSummary(s.results, outcome, t)
            announcement = [
              t(titleKey, { count: activeOutcome.unfinished }),
              info.summary,
              info.detail,
              s.resultKind === 'delete' && Array.isArray(s.results?.remainingArchived) && s.results.remainingArchived.length > 0 ? t('results.remaining', { count: s.results.remainingArchived.length }) : '',
            ].filter(Boolean).join(' ')
          } else if (showingBackupConfirm && s.actionError !== null) {
            announcement = s.actionError
          } else if (showingBackupConfirm) {
            announcement = `${t('confirm.deleteBackupBody', { title: s.pendingDeleteBackup.title })} ${t('confirm.deleteBackupWarning')}`
          } else if (showingConfirm && s.actionError !== null) {
            announcement = s.actionError
          } else if (showingConfirm) {
            announcement = s.confirmKind === 'backup'
              ? `${t('confirm.backupBody', { count: s.selected.size })} ${t('confirm.backupNote')}`
              : `${t('confirm.body', { count: s.selected.size })} ${t('confirm.irreversible')}`
          } else if (s.tab === 'backups' && s.backupsError !== null) {
            announcement = s.backupsError
          } else if (s.phase === 'error' && s.loadError !== null) {
            announcement = s.loadError
          } else if (s.tab === 'backups' && s.actionError !== null) {
            announcement = s.actionError
          }
          const assertive = activeOutcome !== null && activeOutcome.tone === 'error'
          const progressLabel = busy
            ? t(s.busyAction === 'backup' ? 'backingUp.progress'
              : s.busyAction === 'restore' ? 'restoring.progress'
                : s.busyAction === 'delete-backup' ? 'deletingBackup.progress' : 'deleting.progress')
            : ''
          const titleParams = { count: activeOutcome === null ? 0 : activeOutcome.unfinished }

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
                h('h2', { id: titleId, className: 'dsh-ac-title' }, t(titleKey, titleParams)),
                h('button', {
                  type: 'button',
                  className: 'dsh-ac-close',
                  'aria-label': closeLabel,
                  title: closeLabel,
                  disabled: busy,
                  onClick: () => store.close(),
                }, h(CloseIcon, { size: 14 }))),
              showingTabs
                ? h('div', {
                  className: 'dsh-ac-tabs', role: 'tablist', 'aria-label': t('dialog.title.all'),
                  onKeyDown: (event) => {
                    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
                    event.preventDefault()
                    event.stopPropagation()
                    const next = s.tab === 'archived' ? 'backups' : 'archived'
                    store.setTab(next)
                    setTimeout(() => {
                      dialogRef.current?.querySelector(`[data-ac-tab="${next}"]`)?.focus({ preventScroll: true })
                    }, 0)
                  },
                },
                  h('button', {
                    type: 'button', role: 'tab', className: 'dsh-ac-tab',
                    id: 'dsh-ac-tab-archived', 'aria-controls': 'dsh-ac-panel-archived',
                    'aria-selected': s.tab === 'archived' ? 'true' : 'false',
                    tabIndex: s.tab === 'archived' ? 0 : -1,
                    'data-ac-tab': 'archived', disabled: busy,
                    onClick: () => store.setTab('archived'),
                  }, h(ArchiveIcon, { size: 14 }), t('tabs.archived', { count: s.items.length })),
                  h('button', {
                    type: 'button', role: 'tab', className: 'dsh-ac-tab',
                    id: 'dsh-ac-tab-backups', 'aria-controls': 'dsh-ac-panel-backups',
                    'aria-selected': s.tab === 'backups' ? 'true' : 'false',
                    tabIndex: s.tab === 'backups' ? 0 : -1,
                    'data-ac-tab': 'backups', disabled: busy,
                    onClick: () => store.setTab('backups'),
                  }, h(BackupIcon, { size: 14 }), t('tabs.backups', { count: s.backups.length })))
                : null,
              busy ? h('div', { className: 'dsh-ac-progress', role: 'progressbar', 'aria-label': progressLabel, 'aria-valuetext': progressLabel }) : null,
              body,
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

        ctx.slots.inject('sidebar.workspaces.session.menu.item', () => ctx.slots.register({
          name: 'sidebar.workspaces.session.menu.item',
          id: 'dsh-archive-cleaner-delete',
          order: 650,
        }, MenuDelete))
      },
      _internals: {
        outcomeOf, resultSummary, titleKeyOfOutcome, attachmentSkippedText,
        backupOutcomeOf, titleKeyOfBackupOutcome, backupSummary,
        restoreOutcomeOf, titleKeyOfRestoreOutcome, restoreSummary,
      },
    }
  },
})
