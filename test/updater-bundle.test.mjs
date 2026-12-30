import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import fsp from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import vm from 'node:vm'
import { Readable } from 'node:stream'
import { fileURLToPath } from 'node:url'

import { apply as applyUpdaterBundle } from '../updater/index.js'

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const ROUTE = '/archive-cleaner/standalone-update'

function activateUpdaterHost(t) {
  const routes = new Map()
  const cleanups = []
  const ctx = {
    webServer: {
      register(spec, label) {
        assert.equal(routes.has(spec.path), false, `duplicate route ${spec.path}`)
        routes.set(spec.path, { spec, label })
        return () => { routes.delete(spec.path) }
      },
    },
    inject(_names, callback) { callback(ctx) },
    effect(callback) { const cleanup = callback(); if (typeof cleanup === 'function') cleanups.push(cleanup); return cleanup },
    logger: { info() {}, warn() {}, error() {} },
  }
  applyUpdaterBundle(ctx)
  t.after(() => { for (const cleanup of cleanups) cleanup() })
  return { routes }
}

function request({ method = 'POST', headers = {}, body } = {}) {
  const chunks = body === undefined ? [] : [Buffer.from(JSON.stringify(body))]
  const req = Readable.from(chunks)
  req.method = method
  req.headers = { host: '127.0.0.1:62220', ...headers }
  return req
}

function response() {
  let finish
  const done = new Promise(resolve => { finish = resolve })
  return {
    status: 0, headers: {}, body: '', done, headersSent: false,
    writeHead(status, headers = {}) {
      this.status = status
      this.headers = Object.fromEntries(Object.entries(headers).map(([key, value]) => [key.toLowerCase(), value]))
      this.headersSent = true
    },
    end(data) {
      if (data !== undefined) this.body += String(data)
      finish()
    },
  }
}

async function invoke(routes, options) {
  const route = routes.get(ROUTE)
  assert.ok(route, 'standalone-update route registered')
  const res = response()
  await route.spec.handler(request(options), res)
  await res.done
  return { status: res.status, headers: res.headers, json: res.body === '' ? null : JSON.parse(res.body) }
}

test('updater companion registers the launcher route and validates requests', async (t) => {
  const empty = await fsp.mkdtemp(path.join(os.tmpdir(), 'ac-updater-empty-'))
  t.after(() => fsp.rm(empty, { recursive: true, force: true }))
  const previous = process.env.DSH_ARCHIVE_CLEANER_DIR
  process.env.DSH_ARCHIVE_CLEANER_DIR = empty
  t.after(() => {
    if (previous === undefined) delete process.env.DSH_ARCHIVE_CLEANER_DIR
    else process.env.DSH_ARCHIVE_CLEANER_DIR = previous
  })
  const { routes } = activateUpdaterHost(t)
  assert.deepEqual([...routes.keys()], [ROUTE])

  const get = await invoke(routes, { method: 'GET' })
  assert.equal(get.status, 405)
  assert.equal(get.headers.allow, 'POST')

  const noHeader = await invoke(routes, { headers: { 'content-type': 'application/json' }, body: {} })
  assert.equal(noHeader.status, 400)
  assert.equal(noHeader.json.error, 'missing-protocol-header')

  const badType = await invoke(routes, {
    headers: { 'content-type': 'text/plain', 'x-dsh-archive-cleaner': '1' }, body: {},
  })
  assert.equal(badType.status, 415)

  const badCheck = await invoke(routes, {
    headers: { 'content-type': 'application/json', 'x-dsh-archive-cleaner': '1' }, body: { check: 'yes' },
  })
  assert.equal(badCheck.status, 400)
  assert.equal(badCheck.json.error, 'invalid-request')

  const missingScript = await invoke(routes, {
    headers: { 'content-type': 'application/json', 'x-dsh-archive-cleaner': '1' }, body: {},
  })
  assert.equal(missingScript.status, 200)
  assert.equal(missingScript.json.ok, false)
  assert.equal(missingScript.json.error, 'updater-failed')
  assert.match(missingScript.json.log, /no scripts\/update-standalone\.mjs/)
})

test('updater companion client registers only the plugins.detail.section card', () => {
  const source = fs.readFileSync(path.join(repoRoot, 'updater', 'client.js'), 'utf8')
  let loaded
  const window = { __ModuleLoader__: { load(definition) { loaded = definition } } }
  vm.runInNewContext(source, { window, URL, Intl, Date, Set, Map, Object, Array, String, Number, Boolean, Math, JSON }, { filename: 'updater/client.js' })
  const plugin = loaded.factory(() => ({}))
  const dictionaries = {}
  const registrations = []
  const locale = {
    register(ns, dicts) { dictionaries[ns] = dicts; return () => {} },
    bind(ns) { return (key, params) => (params === undefined ? key : `${key}:${JSON.stringify(params)}`) },
    subscribe() { return () => {} },
    getSnapshot() { return { active: 'zh', locales: [], revision: 0 } },
  }
  const ctx = {
    effect(factory) { return factory() },
    locale,
    slots: {
      inject(key, callback) { return callback() },
      register(options, component) { registrations.push({ options, component }); return () => {} },
    },
  }
  plugin.apply(ctx)
  assert.equal(loaded.id, 'dsh-archive-cleaner-updater')
  assert.deepEqual([...plugin.inject].sort(), ['locale', 'slots'])
  assert.deepEqual(registrations.map(({ options }) => [options.name, options.id, options.order]), [
    ['plugins.detail.section', 'dsh-archive-cleaner-updater', 80],
  ])
  const dicts = dictionaries.archiveCleanerUpdater
  assert.deepEqual(Object.keys(dicts).sort(), ['en', 'zh'])
  assert.deepEqual(Object.keys(dicts.zh).sort(), Object.keys(dicts.en).sort())
})
