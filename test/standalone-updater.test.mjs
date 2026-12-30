import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import fsp from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import zlib from 'node:zlib'
import http from 'node:http'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { fileURLToPath } from 'node:url'

const execFileAsync = promisify(execFile)
const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const cli = path.join(repoRoot, 'scripts', 'update-standalone.mjs')
const API_PREFIX = '/repos/luowen-669/dsh-archive-cleaner-luowen'

function makeTar(entries) {
  const chunks = []
  for (const entry of entries) {
    const data = Buffer.isBuffer(entry.data) ? entry.data : Buffer.from(entry.data)
    const header = Buffer.alloc(512)
    header.write(entry.path, 0, 100, 'utf8')
    header.write('0000644\0', 100, 8, 'ascii')
    header.write('0000000\0', 108, 8, 'ascii')
    header.write('0000000\0', 116, 8, 'ascii')
    header.write(`${data.length.toString(8).padStart(11, '0')}\0`, 124, 12, 'ascii')
    header.write('00000000000\0', 136, 12, 'ascii')
    header.fill(0x20, 148, 156)
    header.write(entry.type ?? '0', 156, 1, 'ascii')
    header.write('ustar\0', 257, 6, 'ascii')
    header.write('00', 263, 2, 'ascii')
    let sum = 0
    for (const byte of header) sum += byte
    header.write(`${sum.toString(8).padStart(6, '0')}\0 `, 148, 8, 'ascii')
    chunks.push(header, data, Buffer.alloc((512 - (data.length % 512)) % 512))
  }
  chunks.push(Buffer.alloc(1024))
  return Buffer.concat(chunks)
}

function packageEntries(version, dshRange) {
  const root = `dsh-archive-cleaner-luowen-${version}/`
  return [
    { path: `${root}package.json`, data: JSON.stringify({ name: 'dsh-archive-cleaner-luowen', version, engines: { node: '>=22.13.0', dsh: dshRange }, type: 'module' }) },
    { path: `${root}index.js`, data: `// index ${version}\n` },
    { path: `${root}client.js`, data: `// client ${version}\n` },
    { path: `${root}lib/cleaner.js`, data: `// cleaner ${version}\n` },
    { path: `${root}cordis.patch.yml`, data: 'plugins: {}\n' },
    { path: `${root}locale/en.json`, data: '{}' },
    { path: `${root}locale/zh.json`, data: '{}' },
    { path: `${root}icon.svg`, data: '<svg xmlns="http://www.w3.org/2000/svg"></svg>' },
  ]
}

async function startServer(release, options = {}) {
  const requests = []
  const server = http.createServer((req, res) => {
    requests.push(req.url)
    if (req.url === `${API_PREFIX}/releases/latest`) {
      res.writeHead(200, { 'content-type': 'application/json' })
      res.end(JSON.stringify({
        tag_name: `v${release.version}`,
        html_url: `https://example.invalid/releases/tag/v${release.version}`,
        published_at: '2026-12-31T00:00:00Z',
        body: 'fixture release',
      }))
    } else if (req.url === `${API_PREFIX}/tarball/v${release.version}`) {
      res.writeHead(200, { 'content-type': 'application/gzip' })
      res.end(options.badTarball === true ? Buffer.from('not a gzip archive') : release.tarball)
    } else {
      res.writeHead(404)
      res.end('not found')
    }
  })
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  const address = server.address()
  return {
    base: `http://127.0.0.1:${address.port}${API_PREFIX}`,
    requests,
    close: () => new Promise(resolve => server.close(resolve)),
  }
}

async function fixture(t, options = {}) {
  const tmp = await fsp.mkdtemp(path.join(os.tmpdir(), 'dsh-ac-standalone-'))
  t.after(() => fsp.rm(tmp, { recursive: true, force: true }))
  const installDir = path.join(tmp, 'install')
  await fsp.mkdir(installDir, { recursive: true })
  await fsp.writeFile(path.join(installDir, 'package.json'), JSON.stringify({
    name: 'dsh-archive-cleaner-luowen', version: '1.0.0', engines: { node: '>=22.13.0', dsh: '^0.3.0-rc.5' }, type: 'module',
  }, null, 2))
  await fsp.writeFile(path.join(installDir, 'index.js'), '// old index\n')
  const tarball = zlib.gzipSync(makeTar(packageEntries('2.0.0', '^0.5.0')))
  const server = await startServer({ version: '2.0.0', tarball }, options)
  t.after(() => server.close())
  const backupRoot = path.join(tmp, 'backups')
  const run = (extra = []) => execFileAsync(process.execPath, [
    cli, '--dir', installDir, '--backup-dir', backupRoot, '--api-base', server.base, ...extra,
  ], { env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' }, timeout: 30000 })
  return { tmp, installDir, backupRoot, server, run }
}

test('standalone updater checks for a release without DSH or the plugin running', async (t) => {
  const { installDir, server, run } = await fixture(t)

  const { stdout } = await run(['--check', '--json'])
  const info = JSON.parse(stdout)
  assert.equal(info.ok, true)
  assert.equal(info.currentVersion, '1.0.0')
  assert.equal(info.latestVersion, '2.0.0')
  assert.equal(info.updateAvailable, true)
  assert.equal(JSON.parse(await fsp.readFile(path.join(installDir, 'package.json'), 'utf8')).version, '1.0.0')
  assert.equal(server.requests.some(url => url.endsWith('/releases/latest')), true)
  assert.equal(server.requests.some(url => url.includes('/tarball/')), false)
})

test('standalone updater downloads, verifies, backs up, and applies without DSH or the plugin running', async (t) => {
  const { installDir, backupRoot, run } = await fixture(t)

  const { stdout } = await run(['--json'])
  const result = JSON.parse(stdout)
  assert.equal(result.ok, true)
  assert.equal(result.updated, true)
  assert.equal(result.fromVersion, '1.0.0')
  assert.equal(result.toVersion, '2.0.0')
  assert.equal(JSON.parse(await fsp.readFile(path.join(installDir, 'package.json'), 'utf8')).version, '2.0.0')
  assert.equal(await fsp.readFile(path.join(installDir, 'index.js'), 'utf8'), '// index 2.0.0\n')
  assert.equal(fs.existsSync(path.join(result.backupDir, 'manifest.json')), true)
  assert.equal(fs.existsSync(path.join(result.backupDir, 'files', 'package.json')), true)
  assert.equal(result.backupDir.startsWith(backupRoot), true)
  assert.equal(JSON.parse(await fsp.readFile(path.join(installDir, 'package.json'), 'utf8')).engines.dsh, '^0.5.0')

  const second = await run(['--json'])
  const again = JSON.parse(second.stdout)
  assert.equal(again.updated, false)
  assert.equal(again.reason, 'up-to-date')
})

test('standalone updater rejects a corrupt archive and leaves the installed files untouched', async (t) => {
  const { installDir, run } = await fixture(t, { badTarball: true })

  await assert.rejects(run(['--json']), (error) => {
    assert.equal(error.code, 1)
    const payload = JSON.parse(error.stdout)
    assert.equal(payload.ok, false)
    assert.equal(payload.error, 'invalid-archive')
    return true
  })
  assert.equal(JSON.parse(await fsp.readFile(path.join(installDir, 'package.json'), 'utf8')).version, '1.0.0')
  assert.equal(await fsp.readFile(path.join(installDir, 'index.js'), 'utf8'), '// old index\n')
})
