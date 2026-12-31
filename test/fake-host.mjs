/** A small in-process Host double with real files below a temporary DSH_HOME. */

import fs from 'node:fs'
import fsp from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { createHash } from 'node:crypto'

export function hexOf(label) {
  return createHash('sha256').update(label).digest('hex')
}

export class FakeRegistry {
  constructor(host) {
    this.host = host
    this.state = {
      initialized: true,
      defaultWorkspaceId: 'ws-default',
      workspaceIds: ['ws-default'],
      archivedSessionIds: [],
      pinnedSessionIds: [],
    }
    this.setStateCalls = 0
    this.enqueueCalls = 0
    this.entities = new Map()
    this.headers = new Map()
    this.sessionPaths = new Map()
    this.missingSessionPaths = new Set()
    this.invalidSessionPaths = new Map()
    const registry = this
    this.entities.set('ws-default', {
      id: 'ws-default',
      record: { path: 'C:\\work', title: 'work', sessionIds: [], createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z' },
      get sessionIds() { return this.record.sessionIds.filter(id => registry.headers.has(id)) },
      accounts(id) { return this.record.sessionIds.includes(id) },
      async attachSession(id) {
        if (!registry.headers.has(id)) {
          const meta = host.discover(id)
          if (meta === undefined) throw new Error(`cannot validate session '${id}': session persistence holds no such session`)
          registry.headers.set(id, { id, createdAt: meta.createdAt, cwd: meta.cwd })
        }
        if (this.record.sessionIds.includes(id)) return
        this.record.sessionIds = [id, ...this.record.sessionIds]
        registry.workspaceUpdates = (registry.workspaceUpdates ?? 0) + 1
      },
      async insertSessionBefore(id, beforeId) {
        if (!this.record.sessionIds.includes(id)) throw new Error(`cannot move session '${id}' in workspace: not accounted`)
        const without = this.record.sessionIds.filter(candidate => candidate !== id)
        const at = beforeId === undefined ? without.length : without.indexOf(beforeId)
        if (beforeId !== undefined && at === -1) throw new Error(`cannot move before unaccounted '${beforeId}'`)
        const next = [...without.slice(0, at), id, ...without.slice(at)]
        if (next.every((candidate, index) => candidate === this.record.sessionIds[index])) return
        this.record.sessionIds = next
        registry.workspaceUpdates = (registry.workspaceUpdates ?? 0) + 1
      },
      async detachSession(id) {
        if (!this.record.sessionIds.includes(id)) return
        this.record.sessionIds = this.record.sessionIds.filter(candidate => candidate !== id)
        registry.workspaceUpdates = (registry.workspaceUpdates ?? 0) + 1
      },
    })
  }

  get archivedSessionIds() { return this.state.archivedSessionIds }
  get pinnedSessionIds() { return this.state.pinnedSessionIds }
  list() { return [...this.entities.values()] }
  get(id) { return this.entities.get(id) }

  async setState(next) {
    this.setStateCalls += 1
    this.state = next
  }

  async archiveSession(id) {
    const meta = this.host.discover(id)
    if (meta === undefined) throw Object.assign(new Error(`cannot archive session '${id}': no such session`), { name: 'WorkspaceUnknownSessionError' })
    if (!this.state.archivedSessionIds.includes(id)) {
      this.state = {
        ...this.state,
        archivedSessionIds: [...this.state.archivedSessionIds, id],
        pinnedSessionIds: this.state.pinnedSessionIds.filter(candidate => candidate !== id),
      }
    }
    this.archiveCalls = (this.archiveCalls ?? 0) + 1
  }

  async unarchiveSession(id) {
    if (this.state.archivedSessionIds.includes(id)) {
      this.state = {
        ...this.state,
        archivedSessionIds: this.state.archivedSessionIds.filter(candidate => candidate !== id),
      }
    }
    this.unarchiveCalls = (this.unarchiveCalls ?? 0) + 1
  }

  async readSessionHeader(id) {
    const meta = this.host.discover(id)
    if (meta === undefined) throw new Error(`cannot validate session '${id}': session persistence holds no such session`)
    const header = { id, createdAt: meta.createdAt, cwd: meta.cwd }
    this.headers.set(id, header)
    return header
  }

  enqueueOperation(operation) {
    this.enqueueCalls += 1
    return operation()
  }
}

export class FakePersistence {
  constructor(host) {
    this.host = host
    this.config = { root: host.dirs.sessions }
    this.root = host.dirs.sessions
    this.coldLogMemo = new Map()
    this.listedHeaders = new Map()
    this.migrationPreparations = new Map()
    this.tracker = { writers: new Map(), pending: new Map(), openHandles: new Set() }
  }

  hasPendingSession(id) { return this.tracker.pending.has(id) }

  capabilities() { return { delete: true } }

  /** Simulate the JSONL backend's reservation delete for the fake official registry. */
  deleteStored(id) {
    const meta = this.host.sessions.get(id)
    if (meta === undefined) return
    fs.rmSync(meta.dir, { recursive: true, force: true })
    this.host.sessions.delete(id)
  }

  async stat(id) {
    const meta = this.host.sessions.get(id) ?? this.host.discover(id)
    if (meta === undefined) return undefined
    if (meta.corrupt === true) throw new Error('simulated corrupt header')
    if (!fs.existsSync(meta.file)) return undefined
    const stat = await fsp.stat(meta.file)
    return {
      header: { type: 'session', version: meta.version, id, createdAt: meta.createdAt, cwd: meta.cwd },
      revision: `rev:${stat.size}:${stat.mtimeMs}`,
      sizeBytes: stat.size,
      location: { kind: 'jsonl', path: meta.file },
    }
  }
}

export class FakeQuery {
  constructor(host) {
    this.host = host
    this._observations = { cache: new Map() }
    this._db = {}
    this.deleted = []
  }

  async readTitle(id) {
    const meta = this.host.sessions.get(id) ?? this.host.discover(id)
    if (meta === undefined) throw new Error('session not found')
    if (meta.title === undefined) return undefined
    return { title: meta.title, updatedAt: meta.titleAt ?? meta.createdAt }
  }

  async readSession(id) {
    const meta = this.host.sessions.get(id) ?? this.host.discover(id)
    if (meta === undefined || !fs.existsSync(meta.file)) throw new Error('session not found')
    if (meta.unreadable === true) throw new Error('simulated unreadable log')
    return { session: { id }, events: meta.events }
  }

  async listSessions() {
    const records = []
    this.host.discoverAll()
    for (const meta of this.host.sessions.values()) {
      if (!fs.existsSync(meta.file)) continue
      records.push({
        header: { id: meta.id, createdAt: meta.createdAt, cwd: meta.cwd, parentSession: meta.parentSession },
        live: this.host.sessionsLive.has(meta.id),
        persisted: true,
      })
    }
    return records
  }

  _deleteSession(source, id) {
    this.deleted.push([source, id])
  }
}

export class FakeProjectionCache {
  constructor(host) {
    this.host = host
    this.table = {
      delete: async (id) => {
        const file = host.cacheFile(id)
        if (!fs.existsSync(file)) return false
        fs.rmSync(file, { force: true })
        return true
      },
    }
  }
}

/**
 * DSH 0.4 registry double: deleteSession removes the root and every descendant
 * with a parentSession link, drops workspace accounting, archive, and pin
 * entries, and announces workspace/session-deleted like the real registry.
 */
export class FakeOfficialRegistry extends FakeRegistry {
  constructor(host) {
    super(host)
    this.deleteSessionCalls = []
    this.stopRequests = []
  }

  async deleteSession(rootId) {
    this.deleteSessionCalls.push(rootId)
    const host = this.host
    if (host.deleteError !== undefined) throw host.deleteError
    if (!host.sessions.has(rootId)) {
      throw Object.assign(new Error(`cannot delete session '${rootId}': no such session`), { name: 'WorkspaceUnknownSessionError' })
    }
    const ids = new Set([rootId])
    let grew = true
    while (grew) {
      grew = false
      for (const meta of host.sessions.values()) {
        if (typeof meta.parentSession === 'string' && ids.has(meta.parentSession) && !ids.has(meta.id)) {
          ids.add(meta.id)
          grew = true
        }
      }
    }
    this.stopRequests.push([...ids])
    // The real registry reserves each member's write lock. A resident Agent
    // still holding its write handle makes that reservation fail.
    for (const id of ids) {
      if (host.agentsLive.has(id)) {
        throw Object.assign(new Error(`session "${id}" is already owned by an active write handle`), { name: 'SessionAlreadyOwnedError' })
      }
    }
      for (const id of ids) {
        host.sessionsLive.delete(id)
        host.agentsLive.delete(id)
        host.persistence.deleteStored(id)
        this.headers.delete(id)
        this.sessionPaths.delete(id)
        const entity = this.entities.get('ws-default')
        entity.record.sessionIds = entity.record.sessionIds.filter(candidate => candidate !== id)
      }
    this.state = {
      ...this.state,
      archivedSessionIds: this.state.archivedSessionIds.filter(id => !ids.has(id)),
      pinnedSessionIds: this.state.pinnedSessionIds.filter(id => !ids.has(id)),
    }
    host.events.push(['workspace/session-deleted', { sessionIds: [...ids] }])
    return [...ids]
  }
}

/**
 * Agent registry double. create/resume/createFromData return an AgentHandle
 * whose dispose() releases the resident Agent and its live Session, matching
 * the owning teardown the Web controller leaves to the handle holder.
 */
export class FakeAgents {
  constructor(host) {
    this.host = host
    this.byId = new Map()
    this.disposeCalls = []
  }

  get(id) { return this.byId.get(id) ?? this.host.agentsLive.get(id) }
  list() { return [...this.byId.values()] }
  async create(options = {}) { return this._handle(options.sessionId ?? options.id) }
  async resume(options = {}) { return this._handle(options.resumeSessionId) }
  async createFromData(data = {}) { return this._handle(data.header?.id ?? data.id) }

  _handle(id) {
    const agent = { id, status: 'idle' }
    this.byId.set(id, agent)
    this.host.agentsLive.set(id, agent)
    this.host.sessionsLive.set(id, { id })
    let disposed = false
    return {
      agent,
      dispose: async () => {
        if (disposed) return
        disposed = true
        this.disposeCalls.push(id)
        if (this.byId.get(id) === agent) this.byId.delete(id)
        if (this.host.agentsLive.get(id) === agent) this.host.agentsLive.delete(id)
        this.host.sessionsLive.delete(id)
        this.host.events.push(['agent/disposed', { agent }])
      },
    }
  }
}

export class FakeHost {
  constructor(root, options = {}) {
    this.root = root
    this.dirs = {
      sessions: path.join(root, 'sessions'),
      projection: path.join(root, 'storages', 'session_projcache', 'sessions'),
      attachments: path.join(root, 'attachments', 'v1'),
      requestImages: path.join(root, 'cache', 'attachments', 'request-images'),
    }
    for (const dir of [this.dirs.sessions, this.dirs.projection, path.join(this.dirs.attachments, 'objects'), path.join(this.dirs.attachments, 'file-objects'), path.join(this.dirs.attachments, 'files'), this.dirs.requestImages]) {
      fs.mkdirSync(dir, { recursive: true })
    }
    this.sessions = new Map()
    this.sessionsLive = new Map()
    this.agentsLive = new Map()
    this.events = []
    this.registry = options.official === true ? new FakeOfficialRegistry(this) : new FakeRegistry(this)
    this.persistence = new FakePersistence(this)
    this.query = new FakeQuery(this)
    this.projectionCache = new FakeProjectionCache(this)
    this.agentsRegistry = new FakeAgents(this)
    this.ctx = {
      workspaceRegistry: this.registry,
      sessionPersistence: this.persistence,
      sessionQuery: this.query,
      sessionProjectionCache: this.projectionCache,
      sessions: { get: id => this.sessionsLive.get(id) },
      agents: this.agentsRegistry,
      emit: (...args) => { this.events.push(args) },
      logger: { info() {}, warn() {}, error() {} },
    }
    this.ctx.get = name => this.ctx[name]
  }

  static async create(options = {}) {
    const root = await fsp.mkdtemp(path.join(os.tmpdir(), 'dsh-archive-cleaner-test-'))
    return new FakeHost(root, options)
  }

  async dispose() {
    await fsp.rm(this.root, { recursive: true, force: true, maxRetries: 4, retryDelay: 50 })
  }

  cacheFile(id) {
    return path.join(this.dirs.projection, `${id}.json`)
  }

  /**
   * Re-discover a session directory restored to disk after the in-memory
   * fixture entry was removed with its files. Real JSONL persistence reads the
   * directory; the fake mirrors that lazily.
   */
  discover(id) {
    if (this.sessions.has(id)) return this.sessions.get(id)
    let projects
    try { projects = fs.readdirSync(this.dirs.sessions, { withFileTypes: true }) } catch { return undefined }
    for (const project of projects) {
      if (!project.isDirectory()) continue
      const dir = path.join(this.dirs.sessions, project.name, id)
      const file = path.join(dir, 'session.v4.jsonl.zstd')
      let stat
      try { stat = fs.statSync(file) } catch { continue }
      if (!stat.isFile()) continue
      const meta = {
        id, file, dir, title: undefined, createdAt: Math.round(stat.birthtimeMs || stat.mtimeMs),
        cwd: 'C:\\work', parentSession: undefined, version: 4, events: [],
        corrupt: false, unreadable: false,
      }
      this.sessions.set(id, meta)
      return meta
    }
    return undefined
  }

  discoverAll() {
    let projects
    try { projects = fs.readdirSync(this.dirs.sessions, { withFileTypes: true }) } catch { return }
    for (const project of projects) {
      if (!project.isDirectory()) continue
      let children
      try { children = fs.readdirSync(path.join(this.dirs.sessions, project.name), { withFileTypes: true }) } catch { continue }
      for (const child of children) {
        if (child.isDirectory() && child.name.startsWith('session-')) this.discover(child.name)
      }
    }
  }

  addSession(id, options = {}) {
    const project = options.project ?? '--C-work--'
    const dir = path.join(this.dirs.sessions, project, id)
    fs.mkdirSync(dir, { recursive: true })
    const file = path.join(dir, 'session.v4.jsonl.zstd')
    const logBytes = options.logBytes ?? Buffer.byteLength(`log:${id}`)
    fs.writeFileSync(file, Buffer.alloc(logBytes, 0x41))
    const refs = (options.refs ?? []).map((entry) => {
      if (typeof entry === 'string') {
        return { type: 'attachment', attachmentId: `sha256:${entry}`, mediaType: 'image/webp', width: 2, height: 2, bytes: 32 }
      }
      return entry
    })
    const events = [
      { type: 'session', version: 4, id, createdAt: options.createdAt ?? 1790000000000 },
      { type: 'user/message', seq: 0, data: { content: [{ type: 'text', text: 'fixture' }, ...refs] } },
    ]
    const meta = {
      id,
      file,
      dir,
      title: options.title,
      createdAt: options.createdAt ?? 1790000000000,
      cwd: options.cwd ?? 'C:\\work',
      parentSession: options.parent,
      version: 4,
      events,
      corrupt: options.corrupt === true,
      unreadable: options.unreadable === true,
    }
    this.sessions.set(id, meta)
    const entity = this.registry.entities.get('ws-default')
    if (options.account !== false && !entity.record.sessionIds.includes(id)) entity.record.sessionIds.push(id)
    if (options.archived === true && !this.registry.state.archivedSessionIds.includes(id)) this.registry.state.archivedSessionIds.push(id)
    if (options.pinned === true) this.registry.state.pinnedSessionIds.push(id)
    if (options.live === 'session') this.sessionsLive.set(id, { id })
    if (options.live === 'agent') this.agentsLive.set(id, { id })
    if (options.live === 'writer') this.persistence.tracker.writers.set(id, { id })
    if (options.live === 'pending') this.persistence.tracker.pending.set(id, { id })
    if (options.live === 'handle') this.persistence.tracker.openHandles.add({ id })
    if (options.cached !== false) {
      fs.writeFileSync(this.cacheFile(id), JSON.stringify({ identity: { createdAt: meta.createdAt }, rows: { title: { ver: 1, seq: 0, val: options.title ?? null } } }))
      this.persistence.coldLogMemo.set(id, { meta })
      this.persistence.listedHeaders.set(file, { revision: 'r', metadata: { header: { id } } })
      this.persistence.migrationPreparations.set(id, {})
      this.registry.headers.set(id, { id, createdAt: meta.createdAt, cwd: meta.cwd })
      this.registry.sessionPaths.set(id, 'C:\\work')
      this.query._observations.cache.set(id, { refs: 0 })
    }
    return meta
  }

  touchImageObject(hex, bytes = 64) {
    const file = path.join(this.dirs.attachments, 'objects', hex.slice(0, 2), hex)
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(file, Buffer.alloc(bytes, 0x49))
    return file
  }

  touchFileObject(hex, name, bytes = 48) {
    const object = path.join(this.dirs.attachments, 'file-objects', hex.slice(0, 2), hex)
    fs.mkdirSync(path.dirname(object), { recursive: true })
    fs.writeFileSync(object, Buffer.alloc(bytes, 0x46))
    const alias = path.join(this.dirs.attachments, 'files', hex.slice(0, 2), hex, name)
    fs.mkdirSync(path.dirname(alias), { recursive: true })
    fs.writeFileSync(alias, Buffer.alloc(bytes, 0x46))
    return { object, alias }
  }

  touchRequestCache(label, bytes = 80, shard = 'ab') {
    const file = path.join(this.dirs.requestImages, shard, label)
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(file, Buffer.alloc(bytes, 0x43))
    return file
  }
}

export function sessionId(n) {
  return `session-${n.toString(16).padStart(8, '0')}-0000-4000-8000-${n.toString(16).padStart(12, '0')}`
}
