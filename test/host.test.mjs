import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { Readable } from 'node:stream'

import { apply } from '../index.js'
import { FakeHost, sessionId } from './fake-host.mjs'

const ORIGIN = 'http://127.0.0.1:62220'

async function activated(t, prepare) {
  const host = await FakeHost.create()
  t.after(() => host.dispose())
  const routes = new Map()
  const tools = []
  const cleanups = []
  host.ctx.webServer = {
    register(spec, label) {
      assert.equal(routes.has(spec.path), false, `duplicate route ${spec.path}`)
      routes.set(spec.path, { spec, label })
      return () => { routes.delete(spec.path) }
    },
  }
  host.ctx.tools = {
    register(definition) {
      tools.push(definition)
      return () => { tools.splice(tools.indexOf(definition), 1) }
    },
  }
  host.ctx.inject = (_names, callback) => { callback(host.ctx) }
  host.ctx.effect = (callback) => { const cleanup = callback(); if (typeof cleanup === 'function') cleanups.push(cleanup); return cleanup }
  host.logger = host.ctx.logger
  if (prepare !== undefined) prepare(host)
  const previousHome = process.env.DSH_HOME
  process.env.DSH_HOME = host.root
  try {
    apply(host.ctx)
  } finally {
    if (previousHome === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = previousHome
  }
  return { host, routes, tools, cleanups }
}

function request({ method = 'GET', headers = {}, body } = {}) {
  const chunks = body === undefined ? [] : [Buffer.isBuffer(body) ? body : Buffer.from(typeof body === 'string' ? body : JSON.stringify(body))]
  const req = Readable.from(chunks)
  req.method = method
  req.headers = { host: '127.0.0.1:62220', ...headers }
  return req
}

function response() {
  let finish
  const done = new Promise(resolve => { finish = resolve })
  return {
    status: 0,
    headers: {},
    body: '',
    done,
    headersSent: false,
    writeHead(status, headers = {}) {
      this.status = status
      this.headers = Object.fromEntries(Object.entries(headers).map(([key, value]) => [key.toLowerCase(), value]))
      this.headersSent = true
    },
    end(data) {
      if (data !== undefined) this.body += Buffer.isBuffer(data) ? data.toString('utf8') : String(data)
      finish()
    },
  }
}

async function invoke(routes, path, options) {
  const route = routes.get(path)
  assert.ok(route, `route ${path} registered`)
  const res = response()
  await route.spec.handler(request(options), res)
  await res.done
  let json = null
  if (res.body !== '') {
    try { json = JSON.parse(res.body) } catch { /* non-json error body */ }
  }
  return { status: res.status, headers: res.headers, json, raw: res.body }
}

test('Host apply registers five routes, one tool, and cleans all of them up', async (t) => {
  const { routes, tools, cleanups } = await activated(t)
  assert.deepEqual([...routes.keys()].sort(), [
    '/archive-cleaner/delete',
    '/archive-cleaner/diagnostics',
    '/archive-cleaner/state',
    '/archive-cleaner/update',
    '/archive-cleaner/update/check',
  ])
  assert.deepEqual([...routes.values()].map(entry => entry.label).sort(), [
    'archive-cleaner.delete',
    'archive-cleaner.diagnostics',
    'archive-cleaner.state',
    'archive-cleaner.update',
    'archive-cleaner.update-check',
  ])
  assert.equal(tools.length, 1)
  assert.equal(tools[0].name, 'archived_sessions')
  assert.deepEqual(tools[0].parameters.properties.action.enum, ['list', 'delete'])
  assert.equal(typeof tools[0].execute, 'function')
  assert.deepEqual(tools[0].output.render({}, { ok: true, action: 'list', text: 'hello' }), [{ type: 'text', text: 'hello' }])
  for (const cleanup of cleanups) cleanup()
  assert.equal(routes.size, 0)
  assert.equal(tools.length, 0)
})

test('GET update/check reaches GitHub only when force=1 is requested', async (t) => {
  const requests = []
  const originalFetch = globalThis.fetch
  globalThis.fetch = async (input) => {
    requests.push(String(input))
    return new Response(JSON.stringify({
      tag_name: 'v9.9.9',
      html_url: 'https://example.invalid/releases/tag/v9.9.9',
      published_at: '2026-12-31T00:00:00Z',
      body: '',
    }), { status: 200, headers: { 'content-type': 'application/json' } })
  }
  t.after(() => { globalThis.fetch = originalFetch })
  const { routes } = await activated(t)

  const first = await invoke(routes, '/archive-cleaner/update/check')
  const second = await invoke(routes, '/archive-cleaner/update/check')
  assert.equal(first.status, 200)
  assert.equal(second.status, 200)
  assert.equal(requests.length, 1)

  const res = response()
  const req = request()
  req.url = '/archive-cleaner/update/check?force=1'
  await routes.get('/archive-cleaner/update/check').spec.handler(req, res)
  await res.done
  assert.equal(res.status, 200)
  assert.equal(requests.length, 2)
  assert.equal(JSON.parse(res.body).latestVersion, '9.9.9')
})

test('GET state is same-origin, read-only, and reports archive rows without local paths', async (t) => {
  const { routes } = await activated(t, (host) => {
    host.addSession(sessionId(1), { archived: true, title: 'Older archived' })
    host.addSession(sessionId(2), { archived: true, title: 'Busy archived', live: 'session' })
    host.addSession(sessionId(3), { title: 'Unarchived' })
  })
  const state = await invoke(routes, '/archive-cleaner/state', {
    method: 'GET',
    headers: { origin: ORIGIN, 'sec-fetch-site': 'same-origin' },
  })
  assert.equal(state.status, 200)
  assert.equal(state.headers['cache-control'], 'no-store')
  assert.equal(state.headers['x-content-type-options'], 'nosniff')
  assert.equal(state.json.ok, true)
  assert.equal(state.json.count, 2)
  assert.equal(state.json.items[0].title, 'Older archived')
  assert.equal(state.json.items[0].deletable, true)
  assert.equal(state.json.items[1].deletable, false)
  assert.equal(state.json.items[1].reason, 'session-live')
  assert.equal(state.raw.includes('C:\\\\'), false)
  assert.equal(state.json.items[0].location, undefined)

  const crossSite = await invoke(routes, '/archive-cleaner/state', {
    method: 'GET',
    headers: { origin: 'http://evil.example', 'sec-fetch-site': 'cross-site' },
  })
  assert.equal(crossSite.status, 403)
  assert.equal(crossSite.json.ok, false)
  assert.equal(crossSite.json.error, 'forbidden')

  const nullOrigin = await invoke(routes, '/archive-cleaner/state', { method: 'GET', headers: { origin: 'null', 'sec-fetch-site': 'same-origin' } })
  assert.equal(nullOrigin.status, 403)

  const mismatch = await invoke(routes, '/archive-cleaner/state', { method: 'GET', headers: { origin: 'http://127.0.0.1:9', 'sec-fetch-site': 'same-site' } })
  assert.equal(mismatch.status, 403)

  const wrongMethod = await invoke(routes, '/archive-cleaner/state', { method: 'POST', headers: { origin: ORIGIN } })
  assert.equal(wrongMethod.status, 405)
  assert.equal(wrongMethod.headers.allow, 'GET, HEAD')

  const head = await invoke(routes, '/archive-cleaner/state', { method: 'HEAD', headers: {} })
  assert.equal(head.status, 200)
  assert.equal(head.raw, '')
})

test('POST delete enforces method, protocol header, media type, body size, and shape', async (t) => {
  const { routes, host } = await activated(t, (h) => {
    h.addSession(sessionId(11), { archived: true, title: 'Still here' })
  })
  const same = { host: '127.0.0.1:62220', origin: ORIGIN, 'sec-fetch-site': 'same-origin' }
  const base = { ...same, 'x-dsh-archive-cleaner': '1', 'content-type': 'application/json' }

  const get = await invoke(routes, '/archive-cleaner/delete', { method: 'GET', headers: same })
  assert.equal(get.status, 405)
  assert.equal(get.headers.allow, 'POST')

  const noHeader = await invoke(routes, '/archive-cleaner/delete', { method: 'POST', headers: { ...same, 'content-type': 'application/json' }, body: { ids: [sessionId(11)] } })
  assert.equal(noHeader.status, 400)
  assert.equal(noHeader.json.error, 'missing-protocol-header')

  const wrongType = await invoke(routes, '/archive-cleaner/delete', { method: 'POST', headers: { ...same, 'x-dsh-archive-cleaner': '1', 'content-type': 'text/plain' }, body: '{}' })
  assert.equal(wrongType.status, 415)
  assert.equal(wrongType.json.error, 'unsupported-media-type')

  const badJson = await invoke(routes, '/archive-cleaner/delete', { method: 'POST', headers: base, body: '{not json' })
  assert.equal(badJson.status, 400)
  assert.equal(badJson.json.error, 'invalid-json')

  const empty = await invoke(routes, '/archive-cleaner/delete', { method: 'POST', headers: base, body: '' })
  assert.equal(empty.status, 400)

  const tooBig = await invoke(routes, '/archive-cleaner/delete', { method: 'POST', headers: base, body: Buffer.alloc(70 * 1024, 0x20) })
  assert.equal(tooBig.status, 413)
  assert.equal(tooBig.json.error, 'body-too-large')

  const emptyIds = await invoke(routes, '/archive-cleaner/delete', { method: 'POST', headers: base, body: { ids: [] } })
  assert.equal(emptyIds.status, 400)
  assert.equal(emptyIds.json.error, 'invalid-request')

  const both = await invoke(routes, '/archive-cleaner/delete', { method: 'POST', headers: base, body: { ids: [sessionId(11)], all: true } })
  assert.equal(both.status, 400)

  const badItem = await invoke(routes, '/archive-cleaner/delete', { method: 'POST', headers: base, body: { ids: [42] } })
  assert.equal(badItem.status, 400)

  const crossOrigin = await invoke(routes, '/archive-cleaner/delete', { method: 'POST', headers: { ...base, origin: 'http://evil.example', 'sec-fetch-site': 'cross-site' }, body: { ids: [sessionId(11)] } })
  assert.equal(crossOrigin.status, 403)

  assert.equal(host.registry.state.archivedSessionIds.length, 1)
  assert.equal(host.registry.setStateCalls, 0)
  assert.equal(fs.existsSync(host.sessions.get(sessionId(11)).dir), true)
})

test('POST delete returns the cascade report and removes the archived row', async (t) => {
  const { routes, host } = await activated(t, (h) => {
    h.addSession(sessionId(21), { archived: true, title: 'Delete through HTTP', logBytes: 444 })
    h.addSession(sessionId(22), { title: 'Survivor', logBytes: 333 })
  })
  const headers = {
    host: '127.0.0.1:62220', origin: ORIGIN, 'sec-fetch-site': 'same-origin',
    'x-dsh-archive-cleaner': '1', 'content-type': 'application/json; charset=utf-8',
  }
  const res = await invoke(routes, '/archive-cleaner/delete', { method: 'POST', headers, body: { ids: [sessionId(21)] } })
  assert.equal(res.status, 200)
  assert.equal(res.json.ok, true)
  assert.equal(res.json.deletedCount, 1)
  assert.equal(res.json.results[0].status, 'deleted')
  assert.equal(res.json.results[0].title, 'Delete through HTTP')
  assert.deepEqual(res.json.remainingArchived, [])
  assert.equal(fs.existsSync(host.sessions.get(sessionId(21)).dir), false)
  assert.equal(fs.existsSync(host.sessions.get(sessionId(22)).dir), true)
  assert.equal(res.json.results[0].attachmentRefs, undefined)

  const after = await invoke(routes, '/archive-cleaner/state', { method: 'GET', headers: {} })
  assert.equal(after.json.count, 0)
  assert.deepEqual(after.json.items, [])
})

test('diagnostics route reports service shape only', async (t) => {
  const { routes } = await activated(t, (h) => {
    h.addSession(sessionId(31), { archived: true, title: 'PRIVATE-TITLE' })
  })
  const res = await invoke(routes, '/archive-cleaner/diagnostics', { method: 'GET', headers: {} })
  assert.equal(res.status, 200)
  assert.equal(res.json.ok, true)
  assert.equal(res.json.diagnostics.version, '1.3.3')
  assert.equal(res.json.diagnostics.registry.available, true)
  assert.equal(res.raw.includes('PRIVATE-TITLE'), false)
  assert.equal(res.raw.includes(sessionId(31)), false)
  const wrong = await invoke(routes, '/archive-cleaner/diagnostics', { method: 'POST', headers: {} })
  assert.equal(wrong.status, 405)
})

test('archived_sessions tool lists, refuses bad input, and permanently deletes through the same core', async (t) => {
  const { tools, host } = await activated(t, (h) => {
    h.addSession(sessionId(41), { archived: true, title: 'Tool target', logBytes: 222 })
    h.addSession(sessionId(42), { archived: true, title: 'Tool survivor', live: 'session' })
    h.addSession(sessionId(43), { title: 'Never archived' })
  })
  const tool = tools[0]

  const listed = await tool.execute({ action: 'list' }, {})
  assert.equal(listed.ok, true)
  assert.equal(listed.action, 'list')
  assert.equal(listed.summary.count, 2)
  assert.match(listed.text, /Archived sessions: 2/)
  assert.match(listed.text, /Tool target/)
  assert.match(listed.text, /not deletable now: session-live/)
  assert.deepEqual(tool.output.render({ action: 'list' }, listed), [{ type: 'text', text: listed.text }])

  const unknown = await tool.execute({ action: 'destroy' }, {})
  assert.equal(unknown.ok, false)
  assert.match(unknown.text, /action must be/)
  const neither = await tool.execute({ action: 'delete' }, {})
  assert.equal(neither.ok, false)
  const both = await tool.execute({ action: 'delete', sessionIds: [sessionId(41)], all: true }, {})
  assert.equal(both.ok, false)
  const wrongType = await tool.execute({ action: 'delete', sessionIds: 'nope' }, {})
  assert.equal(wrongType.ok, false)
  assert.equal(host.registry.setStateCalls, 0)

  const refused = await tool.execute({ action: 'delete', sessionIds: [sessionId(43), sessionId(42)] }, {})
  assert.equal(refused.ok, true)
  assert.equal(refused.summary.deletedCount, 0)
  assert.equal(refused.summary.skippedCount, 2)
  assert.match(refused.text, /SKIPPED .*not-archived/)
  assert.match(refused.text, /SKIPPED .*session-live/)
  assert.equal(fs.existsSync(host.sessions.get(sessionId(43)).dir), true)

  const targetFileBytes = fs.statSync(host.sessions.get(sessionId(41)).file).size
  const targetCacheBytes = fs.statSync(host.cacheFile(sessionId(41))).size
  const deleted = await tool.execute({ action: 'delete', sessionIds: [sessionId(41)] }, {})
  assert.equal(deleted.ok, true)
  assert.equal(deleted.action, 'delete')
  assert.equal(deleted.summary.deletedCount, 1)
  assert.equal(deleted.summary.failedCount, 0)
  assert.equal(deleted.summary.skippedCount, 0)
  assert.equal(deleted.summary.freedBytes, targetFileBytes + targetCacheBytes)
  assert.match(deleted.text, /Deleted 1 archived session\(s\)/)
  assert.match(deleted.text, /DELETED .*Tool target/)
  assert.equal(fs.existsSync(host.sessions.get(sessionId(41)).dir), false)
  assert.deepEqual(deleted.summary.remainingArchived, [sessionId(42)])
})
