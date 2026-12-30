import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import fsp from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import zlib from 'node:zlib'
import { createHash } from 'node:crypto'

import { compareSemver, createUpdater, extractTarGz, formatVersion, parseVersion, UpdateError } from '../lib/updater.js'

/** Build a minimal ustar archive from [{ path, data }] entries. */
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

function packageFiles(version, extra = {}) {
  const root = `dsh-archive-cleaner-luowen-${version}/`
  return [
    { path: `${root}package.json`, data: JSON.stringify({ name: 'dsh-archive-cleaner-luowen', version, engines: { node: '>=22.13.0', dsh: '^0.3.0-rc.5' }, type: 'module' }) },
    { path: `${root}index.js`, data: `// index ${version}\n` },
    { path: `${root}client.js`, data: `// client ${version}\n` },
    { path: `${root}lib/cleaner.js`, data: `// cleaner ${version}\n` },
    { path: `${root}lib/updater.js`, data: `// updater ${version}\n` },
    { path: `${root}cordis.patch.yml`, data: '- insert:\n    - id: archive-cleaner\n      name: dsh-archive-cleaner-luowen\n' },
    { path: `${root}locale/en.json`, data: '{"meta":{}}\n' },
    { path: `${root}locale/zh.json`, data: '{"meta":{}}\n' },
    { path: `${root}icon.svg`, data: '<svg/>\n' },
    { path: `${root}README.md`, data: `# ${version}\n` },
    { path: `${root}LICENSE`, data: 'MIT\n' },
    ...Object.entries(extra).map(([name, data]) => ({ path: `${root}${name}`, data })),
  ]
}

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
}

function tarResponse(gzip) {
  return new Response(gzip, { status: 200, headers: { 'content-length': String(gzip.length), 'content-type': 'application/gzip' } })
}

async function tempDir(t, prefix) {
  const dir = await fsp.mkdtemp(path.join(os.tmpdir(), prefix))
  t.after(() => fsp.rm(dir, { recursive: true, force: true }).catch(() => {}))
  return dir
}

async function seedInstall(root, version) {
  await fsp.mkdir(path.join(root, 'lib'), { recursive: true })
  await fsp.mkdir(path.join(root, 'locale'), { recursive: true })
  await fsp.mkdir(path.join(root, 'docs'), { recursive: true })
  await fsp.mkdir(path.join(root, '.git'), { recursive: true })
  await fsp.mkdir(path.join(root, 'test'), { recursive: true })
  await fsp.writeFile(path.join(root, 'package.json'), JSON.stringify({ name: 'dsh-archive-cleaner-luowen', version, engines: { dsh: '^0.3.0-rc.5' } }, null, 2))
  await fsp.writeFile(path.join(root, 'index.js'), `// old index ${version}\n`)
  await fsp.writeFile(path.join(root, 'client.js'), `// old client ${version}\n`)
  await fsp.writeFile(path.join(root, 'lib', 'cleaner.js'), `// old cleaner ${version}\n`)
  await fsp.writeFile(path.join(root, 'lib', 'stale.js'), '// should be removed by an update\n')
  await fsp.writeFile(path.join(root, 'locale', 'en.json'), '{}\n')
  await fsp.writeFile(path.join(root, 'locale', 'old.json'), '{}\n')
  await fsp.writeFile(path.join(root, 'cordis.patch.yml'), 'old patch\n')
  await fsp.writeFile(path.join(root, '.git', 'keep'), 'git\n')
  await fsp.writeFile(path.join(root, 'test', 'keep.js'), '// test\n')
}

test('semver parsing and comparison follow release ordering', () => {
  assert.equal(formatVersion(parseVersion('v1.2.3')), '1.2.3')
  assert.equal(parseVersion('not-a-version'), null)
  assert.equal(compareSemver('1.0.0', '1.0.1'), -1)
  assert.equal(compareSemver('v2.0.0', '1.9.9'), 1)
  assert.equal(compareSemver('1.1.0-rc.1', '1.1.0'), -1)
  assert.equal(compareSemver('1.1.0-rc.2', '1.1.0-rc.10'), -1)
  assert.equal(compareSemver('1.1.0', '1.1.0'), 0)
})

test('check reports the latest GitHub release and skips the network within the cache window', async (t) => {
  const root = await tempDir(t, 'ac-check-')
  await seedInstall(root, '1.1.0')
  let calls = 0
  const updater = createUpdater(null, {
    rootDir: root,
    backupRoot: path.join(root, 'backups'),
    fetchImpl: async (url) => {
      calls += 1
      assert.match(url, /\/releases\/latest$/)
      return jsonResponse({ tag_name: 'v1.2.0', html_url: 'https://github.com/luowen-669/dsh-archive-cleaner-luowen/releases/tag/v1.2.0', body: 'Notes here', published_at: '2026-12-24T00:00:00Z' })
    },
  })
  const info = await updater.check()
  assert.equal(info.currentVersion, '1.1.0')
  assert.equal(info.latestVersion, '1.2.0')
  assert.equal(info.updateAvailable, true)
  assert.equal(info.notes, 'Notes here')
  assert.equal(info.repoUrl, 'https://github.com/luowen-669/dsh-archive-cleaner-luowen')
  await updater.check()
  assert.equal(calls, 1)
  await updater.check({ force: true })
  assert.equal(calls, 2)
})

test('update downloads the GitHub source tarball, replaces managed files, and keeps the backup and git checkout', async (t) => {
  const root = await tempDir(t, 'ac-install-')
  const backupRoot = await tempDir(t, 'ac-backup-')
  await seedInstall(root, '1.1.0')
  const version = '1.2.0'
  const gzip = zlib.gzipSync(makeTar(packageFiles(version)))
  const requests = []
  const updater = createUpdater(null, {
    rootDir: root,
    backupRoot,
    fetchImpl: async (url) => {
      requests.push(String(url))
      if (String(url).endsWith('/releases/latest')) {
        return jsonResponse({ tag_name: `v${version}`, html_url: `https://github.com/luowen-669/dsh-archive-cleaner-luowen/releases/tag/v${version}`, body: '' })
      }
      if (String(url).endsWith(`/tarball/v${version}`)) return tarResponse(gzip)
      throw new Error(`unexpected URL ${url}`)
    },
  })
  const result = await updater.update()
  assert.equal(result.ok, true)
  assert.equal(result.updated, true)
  assert.equal(result.fromVersion, '1.1.0')
  assert.equal(result.toVersion, '1.2.0')
  assert.deepEqual(requests.map(url => url.replace(/^https:\/\/api\.github\.com\/repos\/[^/]+\/[^/]+/, '')), ['/releases/latest', '/tarball/v1.2.0'])

  const pkg = JSON.parse(await fsp.readFile(path.join(root, 'package.json'), 'utf8'))
  assert.equal(pkg.version, '1.2.0')
  assert.equal(await fsp.readFile(path.join(root, 'index.js'), 'utf8'), '// index 1.2.0\n')
  assert.equal(await fsp.readFile(path.join(root, 'lib', 'updater.js'), 'utf8'), '// updater 1.2.0\n')
  assert.equal(fs.existsSync(path.join(root, 'lib', 'stale.js')), false)
  assert.equal(fs.existsSync(path.join(root, 'locale', 'old.json')), false)
  assert.equal(await fsp.readFile(path.join(root, '.git', 'keep'), 'utf8'), 'git\n')
  assert.equal(await fsp.readFile(path.join(root, 'test', 'keep.js'), 'utf8'), '// test\n')

  const manifest = JSON.parse(await fsp.readFile(path.join(result.backupDir, 'manifest.json'), 'utf8'))
  assert.equal(manifest.fromVersion, '1.1.0')
  assert.equal(manifest.toVersion, '1.2.0')
  const backedUp = JSON.parse(await fsp.readFile(path.join(result.backupDir, 'files', 'package.json'), 'utf8'))
  assert.equal(backedUp.version, '1.1.0')
  assert.equal(fs.existsSync(path.join(result.backupDir, 'files', 'lib', 'stale.js')), true)

  const again = await updater.update()
  assert.equal(again.updated, false)
  assert.equal(again.reason, 'up-to-date')
})

test('update rejects a mismatched package version and leaves the installation untouched', async (t) => {
  const root = await tempDir(t, 'ac-mismatch-')
  const backupRoot = await tempDir(t, 'ac-mismatch-backup-')
  await seedInstall(root, '1.1.0')
  const gzip = zlib.gzipSync(makeTar(packageFiles('9.9.9')))
  const updater = createUpdater(null, {
    rootDir: root,
    backupRoot,
    fetchImpl: async (url) => {
      if (String(url).endsWith('/releases/latest')) return jsonResponse({ tag_name: 'v1.2.0', body: '' })
      return tarResponse(gzip)
    },
  })
  await assert.rejects(() => updater.update(), (error) => error instanceof UpdateError && error.code === 'version-mismatch')
  const pkg = JSON.parse(await fsp.readFile(path.join(root, 'package.json'), 'utf8'))
  assert.equal(pkg.version, '1.1.0')
  assert.equal(await fsp.readFile(path.join(root, 'index.js'), 'utf8'), '// old index 1.1.0\n')
  assert.deepEqual(await fsp.readdir(backupRoot), [])
})

test('archive extraction refuses path traversal and symbolic links', async (t) => {
  const dest = await tempDir(t, 'ac-extract-')
  const traversal = zlib.gzipSync(makeTar([{ path: 'dsh-archive-cleaner-1.2.0/../../evil.txt', data: 'nope' }]))
  await assert.rejects(() => extractTarGz(traversal, dest), (error) => error instanceof UpdateError && error.code === 'unsafe-archive')

  const link = zlib.gzipSync(makeTar([{ path: 'dsh-archive-cleaner-1.2.0/package.json', data: 'x', type: '2' }]))
  await assert.rejects(() => extractTarGz(link, dest), (error) => error instanceof UpdateError)

  assert.equal(fs.existsSync(path.join(path.dirname(dest), 'evil.txt')), false)
})

test('check falls back to the release redirect when the API answers 403', async (t) => {
  const root = await tempDir(t, 'ac-ratelimit-check-')
  await seedInstall(root, '1.0.0')
  const seen = []
  const updater = createUpdater(null, {
    rootDir: root,
    backupRoot: path.join(root, 'backups'),
    apiBase: 'http://127.0.0.1:1/repos/luowen-669/dsh-archive-cleaner-luowen',
    fetchImpl: async (url) => {
      seen.push(String(url))
      if (String(url).startsWith('http://127.0.0.1:1/')) {
        return new Response(JSON.stringify({ message: 'API rate limit exceeded' }), { status: 403, headers: { 'content-type': 'application/json' } })
      }
      if (String(url) === 'https://github.com/luowen-669/dsh-archive-cleaner-luowen/releases/latest') {
        return new Response(null, { status: 302, headers: { location: 'https://github.com/luowen-669/dsh-archive-cleaner-luowen/releases/tag/v9.9.9' } })
      }
      throw new Error(`unexpected request ${url}`)
    },
  })
  const info = await updater.check({ force: true })
  assert.equal(info.ok, true)
  assert.equal(info.latestVersion, '9.9.9')
  assert.equal(info.updateAvailable, true)
  assert.equal(info.notes, '')
  assert.equal(seen.some(url => url === 'https://github.com/luowen-669/dsh-archive-cleaner-luowen/releases/latest'), true)
})

test('update downloads the tag archive from codeload when the API tarball answers 403', async (t) => {
  const root = await tempDir(t, 'ac-ratelimit-download-')
  await seedInstall(root, '1.0.0')
  const version = '1.2.0'
  const gzip = zlib.gzipSync(makeTar(packageFiles(version)))
  const seen = []
  const updater = createUpdater(null, {
    rootDir: root,
    backupRoot: path.join(root, 'backups'),
    fetchImpl: async (url) => {
      seen.push(String(url))
      if (String(url).endsWith('/releases/latest')) {
        return jsonResponse({ tag_name: `v${version}`, html_url: `https://github.com/luowen-669/dsh-archive-cleaner-luowen/releases/tag/v${version}`, body: '' })
      }
      if (String(url).includes('/tarball/')) {
        return new Response(JSON.stringify({ message: 'API rate limit exceeded' }), { status: 403, headers: { 'content-type': 'application/json' } })
      }
      if (String(url) === `https://codeload.github.com/luowen-669/dsh-archive-cleaner-luowen/tar.gz/refs/tags/v${version}`) {
        return tarResponse(gzip)
      }
      throw new Error(`unexpected request ${url}`)
    },
  })
  const result = await updater.update()
  assert.equal(result.updated, true)
  assert.equal(result.toVersion, version)
  assert.equal(JSON.parse(await fsp.readFile(path.join(root, 'package.json'), 'utf8')).version, version)
  assert.equal(seen.includes(`https://codeload.github.com/luowen-669/dsh-archive-cleaner-luowen/tar.gz/refs/tags/v${version}`), true)
})

test('update is refused when the GitHub release is not newer', async (t) => {
  const root = await tempDir(t, 'ac-latest-')
  await seedInstall(root, '1.1.0')
  const updater = createUpdater(null, {
    rootDir: root,
    backupRoot: path.join(root, 'backups'),
    fetchImpl: async () => jsonResponse({ tag_name: 'v1.1.0', body: '' }),
  })
  const result = await updater.update()
  assert.equal(result.updated, false)
  assert.equal(result.reason, 'up-to-date')
})

test('a live cross-process update lock refuses a second updater and a stale lock is taken over', async (t) => {
  const root = await tempDir(t, 'ac-lock-')
  await seedInstall(root, '1.1.0')
  const gzip = zlib.gzipSync(makeTar(packageFiles('1.2.0')))
  const lockPath = path.join(os.tmpdir(), `dsh-archive-cleaner-update-${createHash('sha256').update(path.resolve(root).toLowerCase()).digest('hex').slice(0, 24)}.lock`)
  t.after(() => fsp.rm(lockPath, { force: true }).catch(() => {}))
  const updater = createUpdater(null, {
    rootDir: root,
    backupRoot: path.join(root, 'backups'),
    fetchImpl: async (url) => {
      if (String(url).endsWith('/releases/latest')) {
        return jsonResponse({ tag_name: 'v1.2.0', html_url: 'https://github.com/luowen-669/dsh-archive-cleaner-luowen/releases/tag/v1.2.0', body: '' })
      }
      return tarResponse(gzip)
    },
  })

  await fsp.writeFile(lockPath, JSON.stringify({ pid: process.pid, token: 'another-run', rootDir: root, startedAt: new Date().toISOString() }))
  await assert.rejects(updater.update(), (error) => error instanceof UpdateError && error.code === 'update-in-progress')
  assert.equal(JSON.parse(await fsp.readFile(path.join(root, 'package.json'), 'utf8')).version, '1.1.0')

  await fsp.writeFile(lockPath, JSON.stringify({ pid: 999999, token: 'dead-run', rootDir: root, startedAt: new Date().toISOString() }))
  const result = await updater.update()
  assert.equal(result.updated, true)
  assert.equal(JSON.parse(await fsp.readFile(path.join(root, 'package.json'), 'utf8')).version, '1.2.0')
  assert.equal(fs.existsSync(lockPath), false)
})
