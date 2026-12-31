# dsh-archives-manager

**给 DeepSeek Harness（DSH）的已归档会话提供备份、恢复与永久删除。**

简体中文 · [English](README.en.md) · [源码仓库](https://github.com/luowen-669/dsh-archives-manager) · [架构与安全边界](docs/ARCHITECTURE.md) · [参与贡献](CONTRIBUTING.md) · [安全策略](SECURITY.md) · [更新日志](CHANGELOG.md)

仓库地址：<https://github.com/luowen-669/dsh-archives-manager>

`DSH 0.4.0-rc.2` · `Node.js ≥ 22.13` · `零运行时依赖` · `MIT`

---

DSH 的“归档”只会把会话从主列表隐藏，日志、附件和记录仍占用磁盘。本插件的 **管理已归档** 窗口把三类操作放在一起：选中的会话可以 **备份到自选目录并移出归档**，需要时再从同一个窗口恢复；也可以不经备份直接 **永久删除** 并回收磁盘空间。入口包括侧栏底部按钮、已归档会话的“…”菜单，以及供智能体调用的 `archived_sessions` 工具。

> 通过本插件执行的所有删除均不可撤销，确认前不会写入任何数据；界面会先显示红色确认页，默认焦点停在 **返回**。确认删除后，插件会先尝试停止仍在运行或仍占用文件的已归档会话，并释放其文件占用；无法停止或释放的会话将被跳过。如果删除是由智能体调用 `archived_sessions` 工具发起的，发起该调用的会话本身始终会被跳过，不会被删除。

## 能做什么

- **管理已归档窗口**：侧栏底部按钮实时显示归档数量；窗口内分 **已归档** 与 **备份** 两个标签页，列出标题、短 ID、更新时间、日志大小、运行/不可读状态，支持全选、逐行勾选、键盘焦点陷阱、`Esc` 回退与焦点归还。
- **备份到自选目录再移出**：在“已归档”勾选会话后点 **备份所选…**，可输入绝对路径或点 **浏览…** 调起系统文件夹选择器；位置会被记住。仍在内存中的已归档会话（刚归档、刚从归档视图打开或仍在运行但由本插件跟踪句柄持有）会先按与删除相同的句柄释放流程安全停止并关闭写入句柄，再读取日志备份，不再直接跳过。备份包含会话日志、子代理与分支会话、引用到的托管附件（含文件别名）、原工作区归属与会话顺序。每个文件边复制边做 SHA-256，写入后再次逐个校验，只有全部成功才从 DSH 移除原会话。
- **同一窗口恢复或删除备份**：“备份”页实时列出所选位置中的有效备份，显示标题、时间、体积、会话数与附件数。点 **恢复** 即可校验并恢复到原工作区位置，会话直接回到正常工作区列表、可立即继续使用，不再停留在“已归档”。点 **删除** 并二次确认可永久删除备份包，不必再去文件夹里手动清理。恢复不会覆盖 DSH 中已存在的会话；损坏、截断或被改动的备份会在写入任何 DSH 文件前被拒绝。
- **单条清理**：只给已归档会话的右键 / “…”菜单增加红色 **永久删除…**，复用同一个确认与结果流程；未归档行不显示。
- **给智能体使用**：`archived_sessions` 支持 `list`、`delete`、`backup`、`list_backups`、`restore`、`delete_backup`，返回面向模型的文本和机器可读的逐项摘要。
- **插件更新**：从 npm 安装后，更新由 DSH 自带的插件管理器通过 npm 检查并安装；不再附带独立更新器或伴随更新包。
- **一次删干净**：会话目录、投影缓存、持久化/查询热缓存、工作区登记、归档/置顶集合、仅被这些会话引用的托管附件，以及相应的派生图片缓存。
- **该保留的坚决保留**：未归档会话、与其他存活会话共享的附件、DSH 活跃存储之外的备份都不会被这次操作触碰。
- **结果不说谎**：全部成功、仅清掉幽灵登记、部分失败、部分跳过、全部跳过、成功但有残留警告分别呈现；超时/断网标成“结果未知”，引导先重新读取列表，而不是把未收到响应当成确定失败。

## 安装

### 从 npm 安装

```sh
dsh plugin --profile desktop add dsh-archives-manager
```

以上命令适用于桌面端（`--profile desktop`）；Web 端请将 `desktop` 换成 `web`。

安装时使用完整包名 `dsh-archives-manager`。通过 npm 安装后，不需要另行安装更新助手：在 DSH 侧栏打开 **插件**，选择 **已归档管理器**；更新由 DSH 自带的插件管理器通过 npm 检查并安装。有新版本时，插件页面会显示更新按钮；如果没有出现，请切到 **版本信息** 页签再检查一次。

### 从 GitHub 上安装

1. 克隆仓库：

   ```sh
   git clone https://github.com/luowen-669/dsh-archives-manager.git
   ```

2. 记下克隆后目录的绝对路径，例如 `D:/src/dsh-archives-manager`。
3. 在 DSH 侧栏打开 **插件 → 添加插件**，选择该目录；或让智能体执行：

   ```text
   plugin_manager action=install_bundle target=D:/src/dsh-archives-manager
   ```

4. 安装成功后，侧栏底部会出现 **管理已归档**，模型工具列表中会出现 `archived_sessions`。

## 使用

### 批量清理

1. 点击侧栏底部 **管理已归档**。
2. 勾选可删会话。右侧“使用中 / 暂不可删 / 无法检查”等徽标会说明为何某行不可选；可删行默认全选，也可用顶部全选或逐行切换。
3. 点击 **永久删除 N 个…**。确认页列出将删除的会话，并提示日志、标题、登记、投影缓存、独占附件都会被清除且不可撤销。
4. 点击红色 **永久删除 N 个**。删除时显示不确定进度条与“正在永久删除…”，不可关闭对话框。
5. 在结果页查看真实结果、释放字节数、剩余归档数和逐项原因。可以 **返回列表** 继续处理，或 **完成** 关闭。

计数口径：底栏数字是**全部归档数**；列表顶部与底栏的 `已选 / 可删` 分母是**当前可删除数**，不包含使用中或检查失败的行。

### 备份与恢复

1. 在“已归档”页勾选要保留的会话，点击 **备份所选…**。
2. 确认页会显示备份位置；可以直接修改路径，也可以点 **保存位置** 或 **浏览…** 选择任意本地/映射盘文件夹。备份目录不能位于 DSH 的会话或附件存储内部。
3. 点击 **备份并移除 N 个**。插件先写备份并逐文件校验，再把原会话移出 DSH；结果页会给出备份目录和每个会话的结果。若备份成功但原会话因占用未能移除，会明确标为“备份已保存 · 原会话仍在”，备份不会被丢弃。
4. 切换到 **备份** 标签页（空归档时也可切换）查看所选位置中的备份，点击某条备份的 **恢复**。恢复完成后会话直接回到原工作区的正常会话列表，可立即打开继续使用，不需要再取消归档。
5. 在“备份”页点某条备份的 **删除**，确认后会永久删除该备份包及其中的日志和附件副本；原会话已不在 DSH 中，删除备份后无法再从它恢复。其他备份和文件夹里的非备份文件不受影响。
6. 损坏、被截断或被改动的备份会在动任何 DSH 文件之前被拒绝；DSH 中已存在同 ID 会话时不会覆盖。

备份目录结构：每个备份是所选位置下的一个子目录，包含 `manifest.json`、`sessions/<session-id>/…`（各会话的原始 JSONL 目录）和 `attachments/…`（仅被这些会话引用的托管附件对象、文件对象和别名）。目录可以整体复制到另一块盘，再用同一个窗口指向新位置即可恢复。删除备份只能删除带有效备份清单的目录，不会清理其他文件。

### 已归档会话的右键 / “…”菜单

已归档行菜单末尾会出现红色 **永久删除…**（未归档行没有）。它打开的单会话对话框仍要求相同确认。若删除成功后原行及菜单触发元素已经被卸载，焦点会回到仍存在的侧栏底栏按钮。

### 智能体工具 `archived_sessions`

列出归档会话、可删状态和原因：

```json
{"action":"list"}
```

只删除明确列出的会话：

```json
{
  "action": "delete",
  "sessionIds": ["session-xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx"]
}
```

删除当前所有可删的归档会话：

```json
{"action":"delete","all":true}
```

备份所选会话到指定目录并移出归档：

```json
{
  "action": "backup",
  "sessionIds": ["session-xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx"],
  "backupDir": "D:/DSH backups"
}
```

列出备份与恢复：

```json
{"action":"list_backups","backupDir":"D:/DSH backups"}
```

```json
{"action":"restore","backupIds":["20261231T103000Z-xxxxxxxx-abcd"],"backupDir":"D:/DSH backups"}
```

删除备份包：

```json
{"action":"delete_backup","backupIds":["20261231T103000Z-xxxxxxxx-abcd"],"backupDir":"D:/DSH backups"}
```

`all` 与 `sessionIds` 互斥。非法 ID、未归档或无法释放的目标逐项跳过，不影响同批其他目标；在 DSH 0.4 上，运行中的已归档目标由宿主先停止其 Agent 再删除；如果删除是由智能体调用 `archived_sessions` 工具发起的，发起该调用的会话本身始终会被跳过，不会被删除。备份动作 `backup` 的 `summary` 含 `backedUpCount`、`backupOnlyCount`、`failedCount`、`skippedCount`、`backupDir`、`remainingArchived` 与逐项结果；删除动作的 `summary` 含 `deletedCount`、`failedCount`、`skippedCount`、`freedBytes`、`remainingArchived`、完整 `results` 与附件统计；恢复动作含 `restoredCount`、`skippedCount`、`failedCount` 与逐项结果，恢复后的会话不再处于归档集合；`delete_backup` 含 `deletedCount`、`failedCount`、`freedBytes` 与逐项结果。所有动作同时返回便于模型阅读的纯文本。

## 删除边界

| 对象 | 行为 |
|---|---|
| `sessions/<project>/<session-id>/` | DSH 0.4 由 `workspaceRegistry.deleteSession()` 递归删除（连同子代理与会话派生后代）；0.3 回退路径由插件删除 |
| `sessions/<project>/` | 仅当为空时删除 |
| 投影缓存 `storages/session_projcache/sessions/<id>.json*` | 通过缓存表的持久删除接口移除，并清扫 `.bak` 等兜底文件 |
| JSONL 持久化热缓存 | 失效该 ID 的 `coldLogMemo`、`listedHeaders`、`migrationPreparations` |
| `sessionQuery` 热观察缓存 | 失效观察缓存；若 SQLite 索引已打开，同时清除对应搜索记录 |
| `workspaces[].sessionIds` | DSH 0.4 由注册表在删除后统一移除、持久化并广播 `workspace/session-deleted`；0.3 回退路径调用 `detachSession(id)` |
| `archivedSessionIds`、`pinnedSessionIds` | DSH 0.4 由注册表在删除后统一从归档/置顶集合移除；0.3 回退路径自行提交新状态 |
| 托管附件 | 仅回收“被删会话引用且不被任何存活会话引用”的规范对象、别名和空目录 |
| 派生请求图片缓存 | 仅当本次确实删除了孤立附件时整体清空，下次模型请求自动重建 |
| 空日志但仍在归档表里的幽灵条目 | 仍可清理登记并得到 `wasMissingOnDisk` 结果 |
| 运行中的已归档 Agent | DSH 0.4 由宿主的 `workspace/session-stop` 监听器停止并释放后删除；超时或仍被其他进程持有则整体拒绝，不修改文件与登记 |
| 未归档、未落盘、写句柄/打开句柄占用 | 未归档逐项跳过；写锁冲突在 DSH 0.4 由宿主在任何写入前拒绝 |
| 智能体调用 `archived_sessions` 工具执行删除时的发起会话 | 始终跳过 `session-live`，不中断当前 Agent |
| DSH 活跃存储之外的备份/镜像/导出 | 不触碰 |

### 附件回收为什么是保守的

1. 删除前解码目标日志，只读取事件对象自身的 `attachmentId: sha256:<64 hex>` 结构化字段，不把工具输出里出现的哈希文本当作引用。
2. 删除日志后扫描**全部存活持久化会话**的引用并集。只要有一个存活会话不可读，整次附件回收跳过并报告原因，不拿共享附件冒险。
3. 仅删除不在存活引用集合中的候选；同时覆盖 `attachments/v1/objects/<xx>/<hex>`、`file-objects/<xx>/<hex>` 和带名字的 `files/<xx>/<hex>/<name>` 别名。
4. 多个已删会话共享的孤立附件只删一次；损坏到无法解码的日志仍能删会话和登记，但附件阶段标记 `skipped`，不猜测孤立集合。

完整机制、状态机与不变量见 [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)。

## 结果、警告与失败

顶层报告：`ok`、`deletedCount`、`failedCount`、`skippedCount`、`freedBytes`、`results[]`、`attachments`、`remainingArchived[]`。每项 `status` 为 `deleted`、`skipped` 或 `failed`。

| 情形 | 界面呈现 | 关键事实 |
|---|---|---|
| `deletedCount > 0`，无失败/跳过/警告 | 绿色“删除完成” | 摘要写“已永久删除 N 个会话，释放 X” |
| 删除的只是 `wasMissingOnDisk` 幽灵 | 绿色“归档登记已清理” | 不声称永久删除了实际日志文件 |
| 实际删除 + 幽灵登记混合 | 绿色“删除完成” | 副说明“其中 N 个仅清理了残留登记” |
| 有失败且也删了部分会话 | 琥珀色“部分会话删除失败” | 分别给出成功、失败、跳过数量及已释放字节 |
| 无失败但有目标被跳过 | 琥珀色“部分会话未删除/未删除任何会话” | 不再配绿色完成图标或“已永久删除 0 个” |
| 登记更新失败但文件已部分/全部移除 | 红色“删除失败” | 不用“已永久删除 0 个”，说明未删除语义记录、部分文件已释放，需重试清登记 |
| 会话已删但有投影缓存/附件/派生缓存残留警告 | 琥珀色“会话已删除，但有 N 项关联清理未完成” | 按真实警告代码与次数逐项列出，不指向不存在的日志页 |
| 附件回收被跳过 | 标题计入未完成项 | 按 `reasonCode + count` 本地化，不直接拼接后端英文 |
| 请求超时/断网 | “删除结果未知” | 主按钮 **重新读取列表**；只有明确 HTTP 拒绝才给重试删除 |

常见逐项代码：

| code | 含义 |
|---|---|
| `not-archived` / `invalid-id` | 不在归档集合 / 不符合 `session-<uuid>`，无事发生 |
| `not-found` | DSH 0.4 宿主报告根会话已不存在 |
| `session-busy` | DSH 0.4 宿主等待停止超时，或写锁仍被其他进程持有；未写入任何内容 |
| `delete-unsupported` | 持久化后端报告不支持删除（`capabilities().delete === false`） |
| `not-deletable` | 目标是仍被创建者拥有的子代理，只能随根会话删除 |
| `delete-failed` | DSH 0.4 宿主在取得写锁后删除历史或更新登记失败；未删除的成员保留登记 |
| `session-live` / `agent-live` | 会话或 Agent 仍驻留，且不是可释放的已跟踪空闲 Agent |
| `pending-session` / `write-handle-open` / `handle-open` | 未落盘、写句柄或打开句柄未释放 |
| `filesystem-delete-failed` | 文件系统拒绝删会话文件，登记保持原样可重试 |
| `registry-update-failed` | 文件已删除但登记提交失败；条目留在归档表，重试按幽灵条目清理 |
| `internal-error` | 校验/发现阶段出现未预期错误，未进入破坏性提交 |

`deleted` 行可能带 `filesRemoved`、`wasMissingOnDisk`、`freedBytes`、`projectionCacheRemoved`、`releasedResident`、`warnings[]`。警告代码及其含义在 Client 中英字典各有条目，例如 `projection-cache-file`、`attachment-delete`、`request-image-cache`。非致命警告不会把已删日志误报成失败，但会改变结果页的色调、标题和播报。

### 两种失败路径的区别

- **明确的 HTTP 拒绝**（如 `400 invalid-request`、`500 internal-error`）：请求已经结束并得到错误，可以返回列表修改后重试。
- **等待超时 / 连接中断**：客户端停止等待不会中止 Host 已开始的删除。此时不能假装失败，也不能假定成功；“删除结果未知”只提供 **重新读取列表**。重新读取会从 Host 获取真实归档状态，再决定下一步。

### 警告与不可读状态

- 行状态检查本身抛错时显示“无法检查 / 无法读取该会话状态”，不会误报“使用中”。未知占用代码显示“暂不可删（原因代码）”。
- 对禁用行不再整行降低透明度：只弱化复选框，标题改用次级文字色，原因保持不透明并采用通过对比度计算的混色；原因与元信息通过 `aria-describedby` 关联到仍可聚焦的 `aria-disabled` 复选框。
- 危险、警告、成功小字通过 `color-mix()` 向 `label-primary` 混合，避免把高饱和状态色直接作为小字号前景色；同时保留状态色边框、底形和图标语义。

## HTTP 接口

三个路由注册在 DSH `webServer` 上，随插件卸载注销。它们仍受宿主会话认证保护，不会绕过 DSH 登录态；渲染进程使用的删除路由额外要求同源与自定义协议头。

| 方法与路径 | 用途与约束 |
|---|---|
| `GET /archive-cleaner/state` | 返回 `{ok,version,count,items,deleting}`；不返回本机路径或会话正文 |
| `POST /archive-cleaner/delete` | `Content-Type: application/json*`、`x-dsh-archive-cleaner: 1`；体 ≤ 64 KiB；体为 `{"ids":[...]}` 或 `{"all":true}` |
| `GET /archive-cleaner/diagnostics` | 只返回服务形状、计数、句柄跟踪安装状态；无标题、无 ID、无内容 |

`*` 表示 `Content-Type` 允许附加 `charset` 等参数，例如 `application/json; charset=utf-8`。

`Sec-Fetch-Site: cross-site` 被拒绝，`Origin: null` 被拒绝，带 `Origin` 时必须与 `Host` 同源。拒绝状态包括 `400 missing-protocol-header`、`400 invalid-json`、`400 invalid-request`、`403 forbidden`、`405`（带 `Allow`）、`413 body-too-large`、`415 unsupported-media-type`。所有异常都转为 JSON；宿主关闭时路由清理函数同步注销。

可用以下只读命令检查宿主内部契约是否被升级改变：

```sh
curl --cookie "<your-dsh-session-cookie>" http://127.0.0.1:<port>/archive-cleaner/diagnostics
```

正常桌面使用不需要手调 HTTP；上表主要供贡献者、插件审计和 DSH 升级排查。

## 兼容性

- 兼容基线：**DSH `0.4.0-rc.2`**。`package.json` 的 `engines.dsh` 为 `^0.4.0-rc.2`，`engines.node` 为 `>=22.13.0`。
- DSH 0.4 主路径只依赖公开契约：`workspaceRegistry.deleteSession()`、`sessionPersistence.capabilities()/stat()`、`sessionQuery.listSessions()/readSession()/readTitle()`、`workspace/session-deleted`、`webServer.register()` 与 `tools.register()`。投影缓存清扫与查询热缓存失效仍是尽力而为的内部探测（`sessionProjectionCache.table`、`sessionQuery._observations/_db`），缺失时降级为警告，不影响宿主已完成的删除；0.3 的 `detachSession`、`setState/enqueueOperation`、`AgentHandle.dispose` 只存在于回退路径。
- 未在 macOS/Linux 的 DSH 桌面上实机运行；纯核心、Host 替身与 Client 契约测试在 CI 的 Linux/Windows 上覆盖 Node 22/24。浅色主题未逐屏截图，但 CSS 以语义 token 与 `color-mix()` 表达，不包含固定调色板（原创图标除外）。
- DSH 升级后先跑 `npm run check`，再在实际安装的 profile 中观察 `/archive-cleaner/diagnostics`，并用一个临时归档会话验证宿主删除流程、停止监听器与附件回收。不要在没有回归验证的新 DSH 版本上直接对重要归档执行批量删除。

## 许可证与致谢

[MIT License](LICENSE) © 2026 dsh-archives-manager contributors。

图标为本项目原创的 36×36 SVG。行为准则采用 [Contributor Covenant 2.1](CODE_OF_CONDUCT.md)。DeepSeek Harness 及其名称归其各自权利人所有；本项目是独立第三方插件，不是 DeepSeek 官方发行物。
