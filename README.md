# dsh-archive-cleaner

**给 DeepSeek Harness（DSH）补上真正的“永久删除已归档会话”。**

简体中文 · [English](README.en.md) · [源码仓库](https://github.com/luowen-669/dsh-archive-cleaner) · [架构与安全边界](docs/ARCHITECTURE.md) · [参与贡献](CONTRIBUTING.md) · [安全策略](SECURITY.md) · [更新日志](CHANGELOG.md)

仓库地址：<https://github.com/luowen-669/dsh-archive-cleaner>

`DSH 0.4.0-rc.2` · `Node.js ≥ 22.13` · `零运行时依赖` · `MIT`

---

DSH 的“归档”只是把会话从主列表隐藏，日志、附件和登记仍然留在磁盘。本插件为归档会话增加一条受保护的永久删除链路：侧栏批量清理、归档行右键单条清理，以及给智能体调用的 `archived_sessions` 工具。三个入口共用同一套 Host 核心，因此校验、清理范围、并发串行化和结果报告完全一致。

> 永久删除没有撤销。插件只接受已经归档的会话；在 DSH 0.4 上，仍在驻留或运行中的归档会话由宿主的删除流程先停止并释放其 Agent 再删除，正在执行本次请求的会话除外。界面会在真正写入前显示红色确认页，默认焦点停在 **返回**。

## 能做什么

- **侧栏批量清理**：底部新增带垃圾桶图标的 **清理已归档**，数字实时等于归档数量。弹窗列出标题、短 ID、更新时间、日志大小、运行/不可读状态；支持全选、取消全选、逐行勾选、键盘焦点陷阱、`Esc` 回退与焦点归还。
- **单条清理**：只给已归档会话的右键 / “…”菜单增加红色 **永久删除…**，复用同一个确认与结果流程；未归档行不显示。
- **给智能体使用**：`archived_sessions` 支持 `list`、指定 `sessionIds` 或 `all` 批量删除，返回面向模型的文本和机器可读的逐项摘要。
- **一键更新**：侧栏底部“清理已归档”右侧的刷新图标会查询 GitHub 最新 Release；发现新版本时点一次「一键更新到 vX.Y.Z」，即从 GitHub 下载源码、校验包身份后替换已安装文件，并自动请求重载插件。
- **插件详情页更新卡片**：在 DSH **设置 → 插件 → dsh-archive-cleaner** 的版本信息页底部显示当前版本、最新版本、**一键更新到 vX.Y.Z** 与重新检查/重试；这是更新功能的主入口，与侧栏刷新按钮共用同一套 Host 接口。
- **不启动插件也能更新**：安装目录自带独立更新器（`Update-ArchiveCleaner.cmd` / `Update-ArchiveCleaner.ps1` / `scripts/update-standalone.mjs`），不经过 DSH、不需要插件被启用，客户端大版本升级导致插件无法加载时仍可更新。
- **一次删干净**：会话目录、投影缓存、持久化/查询热缓存、工作区登记、归档/置顶集合、仅被这些会话引用的托管附件，以及相应的派生图片缓存。
- **该保留的坚决保留**：未归档会话、与其他存活会话共享的附件、DSH 活跃存储之外的备份都不会被这次操作触碰。
- **结果不说谎**：全部成功、仅清掉幽灵登记、部分失败、部分跳过、全部跳过、成功但有残留警告分别呈现；超时/断网标成“结果未知”，引导先重新读取列表，而不是把未收到响应当成确定失败。
- **可无障碍操作**：语义化对话框与复选框、`aria-disabled` 加原因关联、常驻读屏播报区域、`aria-busy`、不确定进度条、危险色向主文字色混色以满足对比度，支持 `prefers-reduced-motion` 和明暗主题 token。

## 安装

要求 DSH 桌面版 `0.4.0-rc.2` 及 Node.js `22.13+`。运行时只用 Node 内置模块，不需要安装任何 npm 依赖，也没有构建步骤。

### 从源码目录安装（已实机验证）

```sh
git clone https://github.com/luowen-669/dsh-archive-cleaner.git
```

记下克隆后的绝对路径，例如 `D:/src/dsh-archive-cleaner`。然后任选其一：

1. 在 DSH 的 **插件 → 添加插件** 中选择这个本地目录；
2. 或让智能体调用插件管理工具：

```text
plugin_manager action=install_bundle target=D:/src/dsh-archive-cleaner
```

成功时返回 `application: "applied"`、`enabled: true`。侧栏底部会出现 **清理已归档**，模型工具表会出现 `archived_sessions`。

> **DSH 0.4 不再需要为删除而重启。** 宿主的 `workspaceRegistry.deleteSession()` 会对整个删除集合派发 `workspace/session-stop`、等待占用者释放并取写锁；其下的旧版（0.3）手工路径仍保留“首次安装后重启一次”的限制。

### 从 GitHub Release 安装

每个 `v*` 标签会触发 [发布工作流](.github/workflows/release.yml)，自动跑测试并附上 `dsh-archive-cleaner-<version>.tgz` 与 `SHA256SUMS`。该归档是标准 npm pack 产物，包含 Host、Client、语言包、图标、README 与 LICENSE，不包含测试和仓库配置。若当前 DSH 版本支持从本地归档或 URL 安装插件，可直接把 Release 资产作为安装目标；本地目录安装是上面已实机验证的路径。

### 从本地目录更新

开发时 profile 链接到源码目录。修改源码后重新加载：

```text
plugin_manager action=set_plugin target=include:archive-cleaner enabled=true
```

Host 重载后 Client 会通过 HMR 收到新代码。归属句柄表按 Agent 注册表共享，重载后仍能释放在重载前就已驻留的 Agent。

### 一键更新（从 GitHub 获取源码）

主入口在 **设置 → 插件 → dsh-archive-cleaner** 详情页底部的「插件更新」卡片：打开页面即自动检查，发现新版本后直接点击 **一键更新到 vX.Y.Z**。侧栏底部 **清理已归档** 右侧的刷新图标保留为快捷入口，打开同一个更新对话框。

卡片里的 **重新检查** 会带 `force=1` 强制请求 GitHub，绕过 2 分钟的检查缓存；每次检查完成后卡片显示「最近检查：HH:MM:SS」，因此点击一定有可见反馈。

详情页卡片、侧栏更新对话框、HTTP 路由与独立更新器共用同一份更新实现，并以安装目录为粒度加了跨进程锁：同时触发时后到者得到 `update-in-progress`（界面 HTTP 409），不会并发替换文件；先完成的一方更新后，另一方重新检查会得到「已是最新」。

1. 点击侧栏底部 **清理已归档** 右侧的刷新图标，插件会请求 GitHub Releases API 检查最新正式版。
2. 已是新版时对话框显示「已是最新版本 vX.Y.Z」；有新版本时显示版本号与发布说明，并给出 **一键更新到 vX.Y.Z** 按钮。
3. 点击后 Host 从 `https://api.github.com/repos/luowen-669/dsh-archive-cleaner/tarball/vX.Y.Z` 下载该标签的源码压缩包（GitHub 会重定向到 `codeload.github.com`），在临时目录解压并校验：包名必须是 `dsh-archive-cleaner`、版本必须等于 Release 标签、`engines.dsh` 与必需文件必须齐全、归档不得含绝对路径、`..` 或符号链接。
4. 校验通过后先把当前受管文件备份到 `%USERPROFILE%\.dsh\dsh-archive-cleaner\backups\<旧版本>-to-<新版本>-<时间戳>\`，再替换 `index.js`、`client.js`、`cordis.patch.yml`、`icon.svg`、README/CHANGELOG/LICENSE 等根文件，`lib/`、`locale/`、`docs/` 目录，以及独立更新器文件（`scripts/update-standalone.mjs`、`Update-ArchiveCleaner.ps1`、`Update-ArchiveCleaner.cmd`）。源码仓库里的 `.git/`、`tests/`、`.github/` 以及 `scripts/` 下其它文件不会被触碰；替换失败会自动从备份还原。
5. 写入完成后请求 DSH HMR 重新组合 `include:archive-cleaner`；对话框提示「已请求重新加载」，若界面未变化重启 DSH 即可。

更新只访问固定仓库 `luowen-669/dsh-archive-cleaner` 的 GitHub API 与归档下载地址，不接受用户提供的 URL 或任意文件路径。未登录 GitHub 时受其匿名 API 速率限制（每小时 60 次）；查询结果在内存中缓存 2 分钟。备份不会自动删除，需要磁盘空间时请手动清理。

```sh
# 只检查（只读，返回当前版本、最新版本、是否可更新）
curl --cookie "<your-dsh-session-cookie>" http://127.0.0.1:<port>/archive-cleaner/update/check

# 执行更新（与界面同一个入口）
curl --cookie "<your-dsh-session-cookie>" -X POST \
  -H "content-type: application/json" -H "x-dsh-archive-cleaner: 1" \
  -d "{}" http://127.0.0.1:<port>/archive-cleaner/update
```

### 插件无法启动时：独立更新（不需要启用插件）

客户端大版本升级后，`engines.dsh` 可能使 DSH 拒绝加载插件，此时界面里的更新按钮不可用。安装目录自带的独立更新器不经过 DSH、不加载任何插件代码，直接完成同样的“检查 → 下载 → 校验 → 备份 → 替换”：

**Windows（双击）**：运行安装目录（或源码目录）里的 `Update-ArchiveCleaner.cmd`。

**Windows（命令行 / 可传参数）**：

```powershell
powershell -ExecutionPolicy Bypass -File .\Update-ArchiveCleaner.ps1 -Check
powershell -ExecutionPolicy Bypass -File .\Update-ArchiveCleaner.ps1
powershell -ExecutionPolicy Bypass -File .\Update-ArchiveCleaner.ps1 -Dir D:\path\to\dsh-archive-cleaner
```

PowerShell 启动器依次寻找 `DSH_NODE_EXECUTABLE`、`PATH` 里的 `node`、默认位置的 `DeepSeek Harness.exe`（以 `ELECTRON_RUN_AS_NODE=1` 运行）。

**任意系统（有 Node.js）**：

```sh
node scripts/update-standalone.mjs --check
node scripts/update-standalone.mjs
node scripts/update-standalone.mjs --dir /path/to/dsh-archive-cleaner --json
```

- 默认更新脚本所在的上层目录；`--dir` / `-Dir` 可指定其它已安装目录，`--version x.y.z` / `-Version x.y.z` 只接受等于 GitHub 最新 Release 的版本。
- 备份、包身份校验、必需文件校验与失败回滚规则和插件内更新完全相同，备份仍在 `~/.dsh/dsh-archive-cleaner/backups/`。
- 更新器不检查当前 DSH 版本、不启动插件；装完后重启或重载 DSH 即可加载新版本。若新版本仍声明不兼容当前 DSH，插件会继续被跳过，但文件已经更新，可随时再运行本更新器。

## 使用

### 批量清理

1. 点击侧栏底部 **清理已归档**。
2. 勾选可删会话。右侧“使用中 / 暂不可删 / 无法检查”等徽标会说明为何某行不可选；可删行默认全选，也可用顶部全选或逐行切换。
3. 点击 **删除 N 个会话…**。确认页列出将删除的会话，并提示日志、标题、登记、投影缓存、独占附件都会被清除且不可撤销。
4. 点击红色 **永久删除 N 个**。删除时显示不确定进度条与“正在永久删除…”，不可关闭对话框。
5. 在结果页查看真实结果、释放字节数、剩余归档数和逐项原因。可以 **返回列表** 继续处理，或 **完成** 关闭。

计数口径：脚部数字是**全部归档数**；列表顶部与底栏的 `已选 / 可删` 分母是**当前可删除数**，不包含使用中或检查失败的行。

### 已归档会话的右键 / “…”菜单

已归档行菜单末尾会出现红色 **永久删除…**（未归档行没有）。它打开的单会话对话框仍要求相同确认。若删除成功后原行及菜单触发元素已经被卸载，焦点会回到仍存在的侧栏脚部按钮。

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

`all` 与 `sessionIds` 互斥。非法 ID、未归档或无法释放的目标逐项跳过，不影响同批其他目标；在 DSH 0.4 上，运行中的已归档目标由宿主先停止其 Agent 再删除，正在执行本次请求的会话始终跳过。规范输出中的 `summary` 含 `deletedCount`、`failedCount`、`skippedCount`、`freedBytes`、`remainingArchived`、完整 `results` 与附件统计，同时返回便于模型阅读的纯文本。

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
| 正在执行本次删除请求的会话 | 始终跳过 `session-live`，不中断当前 Agent |
| DSH 活跃存储之外的备份/镜像/导出 | 不触碰 |

### 已归档但仍在内存里的 Agent（DSH 0.4）

DSH 0.4 在 `workspaceRegistry.deleteSession(id)` 内先对整个删除集合（根与会话派生的子代理/侧会话）派发 `workspace/session-stop`，最多等待 `deleteReleaseTimeoutMs`，然后为每个成员获取持久化写锁并删除存储历史，最后从工作区账户、归档/置顶集合和头索引中移除，并广播 `workspace/session-deleted`。插件的 Agent 与内置监听器负责响应停止请求并释放各自持有的句柄。

- 运行中或空闲的已归档 Agent → 由宿主停止并释放后删除。
- 停止超时或成员仍被其他进程持有 → 宿主在写入前拒绝，插件逐项报告 `session-busy`，文件与登记保持原样。
- 正在执行本次请求的会话 → 插件在调用宿主前直接跳过 `session-live`。
- 后端不支持删除（`capabilities().delete === false`）→ 跳过 `delete-unsupported`。

### 已归档但仍在内存里的空闲 Agent（DSH 0.3 回退路径）

DSH 归档刚结束的会话时只隐藏它，并不会自动销毁驻留的空闲 Agent，因此日志写句柄可能仍开着。Web 控制器调用 `ctx.agents.create/resume` 后只保留了 `handle.agent`，丢弃了所有者才有的 `handle.dispose`。

本插件在启用时包装 `AgentRegistry` 的 `create`、`resume`、`createFromData` 三个公共入口，记录返回的 `AgentHandle`，卸载时恢复原方法。删除目标若是**已归档、`status === 'idle'` 且记录了归属句柄**的 Agent，就先 `await handle.dispose()`：取消、等待静默、关闭写句柄、从活 Session/Agent 注册表移除、释放作用域；确认引用真的消失后才删磁盘。

- 运行中 → 始终拒绝 `session-live`，不抢占用户任务。
- 空闲且句柄已跟踪 → 自动释放后删除，结果显示 `releasedResident: true`。
- 空闲但 Agent 比插件加载更早驻留 → 无归属句柄，保守拒绝，重启一次后自然变冷。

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

- **明确的 HTTP 拒绝**（如 `400 invalid-request`、`500 internal-error`）：请求已经结束并得到错误，可以返回修改或重试。
- **等待超时 / 连接中断**：客户端停止等待不会中止 Host 已开始的删除。此时不能假装失败，也不能假定成功；“删除结果未知”只提供 **重新读取列表**。重新读取会从 Host 获取真实归档状态，再决定下一步。

### 警告与不可读状态

- 行状态检查本身抛错时显示“无法检查 / 无法读取该会话状态”，不会误报“使用中”。未知占用代码显示“暂不可删（原因代码）”。
- 对禁用行不再整行降低透明度：只弱化复选框，标题改用次级文字色，原因保持不透明并采用通过对比度计算的混色；原因与元信息通过 `aria-describedby` 关联到仍可聚焦的 `aria-disabled` 复选框。
- 危险、警告、成功小字通过 `color-mix()` 向 `label-primary` 混合，避免把高饱和状态色直接作为小字号前景色；同时保留状态色边框、底形和图标语义。

## HTTP 接口

五个路由注册在 DSH `webServer` 上，随插件卸载注销。它们仍受宿主会话认证保护，不会绕过 DSH 登录态；渲染进程使用的删除与更新路由额外要求同源与自定义协议头。

| 方法与路径 | 用途与约束 |
|---|---|
| `GET /archive-cleaner/state` | 返回 `{ok,version,count,items,deleting}`；不返回本机路径或会话正文 |
| `POST /archive-cleaner/delete` | `Content-Type: application/json*`、`x-dsh-archive-cleaner: 1`；体 ≤ 64 KiB；体为 `{"ids":[...]}` 或 `{"all":true}` |
| `GET /archive-cleaner/diagnostics` | 只返回服务形状、计数、句柄跟踪安装状态；无标题、无 ID、无内容 |
| `GET /archive-cleaner/update/check` | 查询 GitHub 最新 Release，返回 `{ok,repo,repoUrl,currentVersion,latestVersion,updateAvailable,releaseUrl,publishedAt,notes}`；只读 |
| `POST /archive-cleaner/update` | 要求 `Content-Type: application/json*` 与 `x-dsh-archive-cleaner: 1`；体为 `{}` 或 `{"version":"X.Y.Z"}`（只能等于最新 Release）；下载源码、备份并替换受管文件，返回 `{ok,updated,fromVersion,toVersion,backupDir,reload}` |

`Sec-Fetch-Site: cross-site` 被拒绝，`Origin: null` 被拒绝，带 `Origin` 时必须与 `Host` 同源。拒绝状态包括 `400 missing-protocol-header`、`400 invalid-json`、`400 invalid-request`、`403 forbidden`、`405`（带 `Allow`）、`413 body-too-large`、`415 unsupported-media-type`。所有异常都转为 JSON；宿主关闭时路由清理函数同步注销。

可用以下只读命令检查宿主内部契约是否被升级改变：

```sh
curl --cookie "<your-dsh-session-cookie>" http://127.0.0.1:<port>/archive-cleaner/diagnostics
```

正常桌面使用不需要手调 HTTP；上表主要供贡献者、插件审计和 DSH 升级排查。

## 兼容性

- 兼容基线：**DSH `0.4.0-rc.2`**。`package.json` 的 `engines.dsh` 为 `^0.4.0-rc.2`，`engines.node` 为 `>=22.13.0`。上一代 0.3.0-rc.5 的实机基线保留在旧版本记录中。
- DSH 0.4 主路径只依赖公开契约：`workspaceRegistry.deleteSession()`、`sessionPersistence.capabilities()/stat()`、`sessionQuery.listSessions()/readSession()/readTitle()`、`workspace/session-deleted`、`webServer.register()` 与 `tools.register()`。投影缓存清扫与查询热缓存失效仍是尽力而为的内部探测（`sessionProjectionCache.table`、`sessionQuery._observations/_db`），缺失时降级为警告，不影响宿主已完成的删除；0.3 的 `detachSession`、`setState/enqueueOperation`、`AgentHandle.dispose` 只存在于回退路径。
- 未在 macOS/Linux 的 DSH 桌面上实机运行；纯核心、Host 替身与 Client 契约测试在 CI 的 Linux/Windows 上覆盖 Node 22/24。浅色主题未逐屏截图，但 CSS 以语义 token 与 `color-mix()` 表达，不包含固定调色板（原创图标除外）。
- DSH 升级后先跑 `npm run check`，再在实际安装的 profile 中观察 `/archive-cleaner/diagnostics`，并用一个临时归档会话验证宿主删除流程、停止监听器与附件回收。不要在没有回归验证的新 DSH 版本上直接对重要归档执行批量删除。

## 开发与测试

```sh
git clone https://github.com/luowen-669/dsh-archive-cleaner.git
cd dsh-archive-cleaner
npm run check
```

| 命令 | 作用 |
|---|---|
| `npm run check:syntax` | 用 Node 解析 Host、核心与 Client 三个入口 |
| `npm run check:manifest` | 发布清单审计：包元数据、导出路径、社区文件、本地 Markdown 链接、LF、隐私路径残留 |
| `npm test` | 45 个测试：核心 13、更新器 7、Host 7、Client 契约与结果分类 6、DSH 0.4 官方删除路径 9、独立更新器 3 |
| `npm run check` | 以上全部 |
| `npm pack --dry-run` | 检查最终发布包内容，不写入 registry |

测试只使用 Node 内置模块和操作系统临时目录里的合成会话，不连接真实 `.dsh`。覆盖范围包括级联删除与共享附件保留、独占文件别名回收、派生缓存清理、五种占用拒绝、幽灵条目、批量 `all`、存活会话不可读时放弃附件回收、损坏日志清理、路径穿越防御、并发重复删除串行、空闲 Agent 经句柄释放、运行中/未跟踪 Agent 拒绝与包装恢复，以及 DSH 0.4 的 `deleteSession()` 委托、子代理后代回收、运行中归档会话委托宿主停止、当前会话自删拒绝、停止超时跳过、损坏日志与 `all` 批量语义；另外覆盖 HTTP 同源/方法/协议头/媒体类型/大小/形状、工具调用与核心一致性、双语字典键与占位符、焦点/ARIA/颜色静态约束，以及九类结果分类回归。

实机验收记录（DSH `0.3.0-rc.5`，暗色；DSH 0.4 路径由 Host 替身契约测试覆盖，加载后的实机验收需在目标 profile 中执行）：

- 打开、全选、取消全选、单行切换、`Esc` 返回列表/关闭、焦点归还脚部按钮。
- 已归档行菜单显示红色入口，未归档行不显示；单行弹窗只包含该会话。
- 对临时合成、仍在驻留但空闲的已归档会话执行确认删除：结果页绿色“删除完成”，目录/投影缓存/登记消失，侧栏归档数实时下降；其余原归档日志大小与 SHA-256 未变。
- 重跑通过工具删除另外的临时合成夹具。所有验收夹具都是运行时临时创建、已清理，不随仓库分发。

贡献前请读 [CONTRIBUTING.md](CONTRIBUTING.md) 与 [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)。安全问题按 [SECURITY.md](SECURITY.md) 私下报告。

## 许可证与致谢

[MIT License](LICENSE) © 2026 dsh-archive-cleaner contributors。

图标为本项目原创的 36×36 SVG。行为准则采用 [Contributor Covenant 2.1](CODE_OF_CONDUCT.md)。DeepSeek Harness 及其名称归其各自权利人所有；本项目是独立第三方插件，不是 DeepSeek 官方发行物。
