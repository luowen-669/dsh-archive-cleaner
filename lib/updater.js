/**
 * Self-update for dsh-archive-cleaner.
 *
 * check() asks the GitHub Releases API for the newest published release.
 * update() downloads the matching source tarball from GitHub, verifies its
 * package identity and layout in a staging directory, backs up the installed
 * files, and atomically replaces the managed runtime files in place.
 *
 * Only the files shipped by the package are replaced; the repository's .git,
 * tests, scripts, and workflows in a source checkout are left untouched.
 */

import fs from 'node:fs'
import fsp from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import zlib from 'node:zlib'
import { createHash, randomUUID } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

export const REPO = 'luowen-669/dsh-archive-cleaner-luowen'
export const REPO_URL = `https://github.com/${REPO}`
export const PACKAGE_NAME = 'dsh-archive-cleaner-luowen'
const DEFAULT_API_BASE = `https://api.github.com/repos/${REPO}`

const MAX_ARCHIVE_BYTES = 32 * 1024 * 1024
const MAX_EXTRACTED_BYTES = 96 * 1024 * 1024
const MAX_FILES = 2000
const CHECK_TTL_MS = 2 * 60 * 1000

/** Root-level files owned by the package. package.json is applied last. */
export const MANAGED_FILES = [
  'index.js',
  'client.js',
  'cordis.patch.yml',
  'icon.svg',
  'README.md',
  'README.en.md',
  'CHANGELOG.md',
  'CONTRIBUTING.md',
  'CODE_OF_CONDUCT.md',
  'SECURITY.md',
  'LICENSE',
  // Legacy double-click wrappers removed in 1.5.2: listed only so an update
  // deletes stale copies from older installations (they are not shipped now).
  'Update-ArchiveCleaner.ps1',
  'Update-ArchiveCleaner.cmd',
  'scripts/update-standalone.mjs',
  'package.json',
]
export const MANAGED_DIRS = ['lib', 'locale', 'docs', 'updater']

const REQUIRED_IN_TARBALL = [
  'package.json',
  'index.js',
  'client.js',
  'lib/cleaner.js',
  'cordis.patch.yml',
  'locale/en.json',
  'locale/zh.json',
  'icon.svg',
]

export class UpdateError extends Error {
  constructor(code, message, status = 500) {
    super(message)
    this.name = 'UpdateError'
    this.code = code
    this.status = status
  }
}

export function parseVersion(value) {
  const match = /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?$/.exec(String(value ?? '').trim())
  if (match === null) return null
  return { major: Number(match[1]), minor: Number(match[2]), patch: Number(match[3]), prerelease: match[4] ?? '' }
}

export function formatVersion(version) {
  const parsed = typeof version === 'string' ? parseVersion(version) : version
  if (parsed === null || parsed === undefined) return ''
  const core = `${parsed.major}.${parsed.minor}.${parsed.patch}`
  return parsed.prerelease === '' ? core : `${core}-${parsed.prerelease}`
}

export function compareSemver(left, right) {
  const a = typeof left === 'string' ? parseVersion(left) : left
  const b = typeof right === 'string' ? parseVersion(right) : right
  if (a === null || b === null) throw new TypeError('compareSemver requires semantic versions')
  for (const key of ['major', 'minor', 'patch']) {
    if (a[key] !== b[key]) return a[key] < b[key] ? -1 : 1
  }
  if (a.prerelease === b.prerelease) return 0
  if (a.prerelease === '') return 1
  if (b.prerelease === '') return -1
  const leftParts = a.prerelease.split('.')
  const rightParts = b.prerelease.split('.')
  for (let index = 0; index < Math.max(leftParts.length, rightParts.length); index += 1) {
    const x = leftParts[index]
    const y = rightParts[index]
    if (x === undefined) return -1
    if (y === undefined) return 1
    const xNum = /^\d+$/.test(x)
    const yNum = /^\d+$/.test(y)
    if (xNum && yNum) {
      if (Number(x) !== Number(y)) return Number(x) < Number(y) ? -1 : 1
    } else if (xNum !== yNum) {
      return xNum ? -1 : 1
    } else if (x !== y) {
      return x < y ? -1 : 1
    }
  }
  return 0
}

function cString(buffer) {
  const end = buffer.indexOf(0)
  return buffer.subarray(0, end === -1 ? buffer.length : end).toString('utf8')
}

function safeTarParts(name) {
  const normalized = String(name).replaceAll('\\', '/')
  if (normalized.startsWith('/') || /^[A-Za-z]:/.test(normalized)) {
    throw new UpdateError('unsafe-archive', 'The GitHub archive contains an absolute path.', 422)
  }
  const parts = normalized.split('/').filter(part => part !== '' && part !== '.')
  if (parts.some(part => part === '..')) {
    throw new UpdateError('unsafe-archive', 'The GitHub archive contains a path traversal entry.', 422)
  }
  return parts
}

/**
 * Extract the regular files and directories of a .tar.gz buffer below
 * destDir. The archive's single top-level directory is stripped. Links,
 * device nodes and extended headers are ignored.
 *
 * @param {Buffer} gzipBuffer
 * @param {string} destDir
 * @returns {Promise<{ root: string, files: number, bytes: number }>}
 */
export async function extractTarGz(gzipBuffer, destDir) {
  let tar
  try {
    tar = zlib.gunzipSync(gzipBuffer, { maxOutputLength: MAX_EXTRACTED_BYTES })
  } catch (error) {
    throw new UpdateError('invalid-archive', `The downloaded archive is not valid gzip: ${error instanceof Error ? error.message : String(error)}`, 422)
  }
  const destination = path.resolve(destDir)
  await fsp.mkdir(destination, { recursive: true })
  let offset = 0
  let files = 0
  let bytes = 0
  while (offset + 512 <= tar.length) {
    const header = tar.subarray(offset, offset + 512)
    if (header.every(byte => byte === 0)) break
    const name = cString(header.subarray(0, 100))
    const prefix = cString(header.subarray(345, 500))
    const fullName = prefix === '' ? name : `${prefix}/${name}`
    const rawSize = cString(header.subarray(124, 136)).trim()
    const size = rawSize === '' ? 0 : Number.parseInt(rawSize, 8)
    if (!Number.isFinite(size) || size < 0) {
      throw new UpdateError('invalid-archive', 'The GitHub archive has an invalid entry size.', 422)
    }
    const dataStart = offset + 512
    const dataEnd = dataStart + size
    if (dataEnd > tar.length) {
      throw new UpdateError('invalid-archive', 'The GitHub archive is truncated.', 422)
    }
    offset = dataStart + Math.ceil(size / 512) * 512
    const type = String.fromCharCode(header[156] === 0 ? 48 : header[156])
    const parts = safeTarParts(fullName)
    if (parts.length < 2) continue
    const relative = parts.join('/')
    if (type === '5') {
      const directory = path.join(destination, relative)
      if (directory !== destination && !directory.startsWith(destination + path.sep)) {
        throw new UpdateError('unsafe-archive', 'The GitHub archive escapes the staging directory.', 422)
      }
      await fsp.mkdir(directory, { recursive: true })
    } else if (type === '0') {
      files += 1
      bytes += size
      if (files > MAX_FILES || bytes > MAX_EXTRACTED_BYTES) {
        throw new UpdateError('invalid-archive', 'The GitHub archive is unreasonably large.', 422)
      }
      const target = path.join(destination, relative)
      if (!target.startsWith(destination + path.sep)) {
        throw new UpdateError('unsafe-archive', 'The GitHub archive escapes the staging directory.', 422)
      }
      await fsp.mkdir(path.dirname(target), { recursive: true })
      await fsp.writeFile(target, tar.subarray(dataStart, dataEnd), { mode: 0o644 })
    }
  }
  const entries = await fsp.readdir(destination, { withFileTypes: true })
  const directories = entries.filter(entry => entry.isDirectory())
  if (directories.length !== 1 || entries.some(entry => !entry.isDirectory())) {
    throw new UpdateError('invalid-archive', 'The GitHub archive does not contain exactly one source directory.', 422)
  }
  return { root: path.join(destination, directories[0].name), files, bytes }
}

async function assertNoSymlink(root, relative) {
  const absolute = path.join(root, relative)
  let stat
  try {
    stat = await fsp.lstat(absolute)
  } catch {
    return
  }
  if (stat.isSymbolicLink()) {
    throw new UpdateError('invalid-package', `The GitHub source contains a symbolic link at ${relative}.`, 422)
  }
  if (stat.isDirectory()) {
    for (const entry of await fsp.readdir(absolute)) await assertNoSymlink(root, path.join(relative, entry))
  }
}

async function readJson(file) {
  return JSON.parse(await fsp.readFile(file, 'utf8'))
}

async function validateStagedPackage(root, expectedVersion) {
  const pkg = await readJson(path.join(root, 'package.json'))
  if (pkg?.name !== PACKAGE_NAME) {
    throw new UpdateError('invalid-package', `The GitHub source is not ${PACKAGE_NAME}.`, 422)
  }
  if (pkg.version !== expectedVersion) {
    throw new UpdateError('version-mismatch', `The GitHub source declares version ${pkg.version}, expected ${expectedVersion}.`, 422)
  }
  if (typeof pkg.engines?.dsh !== 'string' || pkg.engines.dsh === '') {
    throw new UpdateError('invalid-package', 'The GitHub source does not declare engines.dsh.', 422)
  }
  for (const relative of REQUIRED_IN_TARBALL) {
    try {
      const stat = await fsp.stat(path.join(root, relative))
      if (!stat.isFile()) throw new Error('not a file')
    } catch {
      throw new UpdateError('invalid-package', `The GitHub source is missing ${relative}.`, 422)
    }
  }
  for (const relative of [...MANAGED_FILES, ...MANAGED_DIRS]) await assertNoSymlink(root, relative)
  return pkg
}

function isInside(parent, child) {
  const relative = path.relative(parent, child)
  return relative !== '' && !relative.startsWith('..') && !path.isAbsolute(relative)
}

async function exists(file) {
  try {
    await fsp.access(file)
    return true
  } catch {
    return false
  }
}

function dshHome() {
  return process.env.DSH_HOME && process.env.DSH_HOME !== ''
    ? process.env.DSH_HOME
    : path.join(os.homedir(), '.dsh')
}

function timestamp(date) {
  return date.toISOString().replaceAll(':', '-').replaceAll('.', '-')
}

/** Per-installation lock shared by in-DSH updates and the standalone updater. */
function updateLockPath(rootDir) {
  const key = createHash('sha256').update(path.resolve(rootDir).toLowerCase()).digest('hex').slice(0, 24)
  return path.join(os.tmpdir(), `dsh-archive-cleaner-update-${key}.lock`)
}

function processAlive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false
  try {
    process.kill(pid, 0)
    return true
  } catch (error) {
    return error?.code === 'EPERM'
  }
}

/**
 * Anonymous GitHub API calls are limited to 60 per hour per IP. A token from
 * GITHUB_TOKEN/GH_TOKEN or an existing `gh auth login` raises that to 5000 per
 * hour; callers only consult it after an anonymous 403/429.
 */
function discoverGitHubToken() {
  const fromEnv = process.env.GITHUB_TOKEN || process.env.GH_TOKEN
  if (typeof fromEnv === 'string' && fromEnv.trim() !== '') return fromEnv.trim()
  try {
    const out = execFileSync('gh', ['auth', 'token'], {
      encoding: 'utf8', timeout: 5000, windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'],
    })
    const token = out.trim()
    return token === '' ? undefined : token
  } catch {
    return undefined
  }
}

/**
 * @param {any} ctx host context (only used for logging)
 * @param {any} [options] test overrides
 */
export function createUpdater(ctx, options = {}) {
  const rootDir = path.resolve(options.rootDir ?? path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'))
  const backupRoot = path.resolve(options.backupRoot ?? path.join(dshHome(), 'dsh-archive-cleaner', 'backups'))
  const apiBase = String(options.apiBase ?? `https://api.github.com/repos/${REPO}`).replace(/\/+$/, '')
  const fetchImpl = options.fetchImpl ?? ((input, init) => globalThis.fetch(input, init))
  const now = options.now ?? (() => new Date())
  const timeoutMs = options.timeoutMs ?? 90000
  const logger = options.logger ?? ctx?.logger ?? console
  let busy = false
  let cache = null
  let updateLock = null
  let apiToken
  let apiTokenChecked = false

  function githubApiToken() {
    if (!apiTokenChecked) {
      apiTokenChecked = true
      apiToken = discoverGitHubToken()
    }
    return apiToken
  }

  /**
   * Cross-process guard. The in-process `busy` flag only covers the two UI
   * entry points that share this updater instance; the standalone CLI runs in
   * another process and calls a separate instance. Both derive the same lock
   * path from the installation directory, so a second concurrent update is
   * refused before it can back up or replace anything. A lock left by a dead
   * process or older than 30 minutes is taken over.
   */
  async function acquireUpdateLock() {
    const target = updateLockPath(rootDir)
    const token = randomUUID()
    const payload = JSON.stringify({
      pid: process.pid,
      token,
      rootDir: path.resolve(rootDir),
      startedAt: new Date().toISOString(),
    })
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        const handle = await fsp.open(target, 'wx')
        try {
          await handle.writeFile(payload, 'utf8')
        } finally {
          await handle.close()
        }
        updateLock = { path: target, token }
        return
      } catch (error) {
        if (error?.code !== 'EEXIST') throw error
        let stale = true
        try {
          const existing = JSON.parse(await fsp.readFile(target, 'utf8'))
          const age = Date.now() - Date.parse(String(existing?.startedAt ?? ''))
          stale = !processAlive(Number(existing?.pid)) || !Number.isFinite(age) || age > 30 * 60 * 1000
        } catch { /* unreadable lock is stale */ }
        if (!stale) {
          throw new UpdateError('update-in-progress', 'Another updater is already updating this installation.', 409)
        }
        await fsp.rm(target, { force: true }).catch(() => {})
      }
    }
    throw new UpdateError('update-in-progress', 'Another updater is already updating this installation.', 409)
  }

  async function releaseUpdateLock() {
    if (updateLock === null) return
    const mine = updateLock
    updateLock = null
    try {
      const current = JSON.parse(await fsp.readFile(mine.path, 'utf8'))
      if (current?.token === mine.token) await fsp.rm(mine.path, { force: true })
    } catch { /* already removed by a stale-lock takeover */ }
  }

  function installedPackage() {
    let pkg
    try {
      pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'))
    } catch (error) {
      throw new UpdateError('not-installed-package', `Could not read ${PACKAGE_NAME}/package.json: ${error instanceof Error ? error.message : String(error)}`, 500)
    }
    if (pkg?.name !== PACKAGE_NAME || parseVersion(pkg.version) === null) {
      throw new UpdateError('not-installed-package', `${rootDir} is not a valid ${PACKAGE_NAME} installation.`, 500)
    }
    return pkg
  }

  async function fetchChecked(url, init = {}) {
    let response
    try {
      response = await fetchImpl(url, {
        ...init,
        redirect: 'follow',
        headers: { 'user-agent': `${PACKAGE_NAME}/${installedPackage().version}`, ...(init.headers ?? {}) },
        signal: AbortSignal.timeout(timeoutMs),
      })
    } catch (error) {
      const timedOut = error?.name === 'TimeoutError' || error?.name === 'AbortError'
      throw new UpdateError('github-unreachable', timedOut ? 'GitHub did not answer in time.' : `Could not reach GitHub: ${error instanceof Error ? error.message : String(error)}`, 502)
    }
    return response
  }

  /**
   * Last-resort release lookup without the REST API: GitHub's web
   * `/releases/latest` redirects to the latest tag, and the releases Atom
   * feed carries the same tag when the redirect is unavailable. Neither uses
   * the 60-per-hour anonymous API quota. Release notes are empty on this path.
   */
  async function readLatestReleaseViaWeb() {
    const userAgent = `${PACKAGE_NAME}/${installedPackage().version}`
    let redirectStatus
    try {
      const response = await fetchImpl(`${REPO_URL}/releases/latest`, {
        method: 'GET', redirect: 'manual', headers: { 'user-agent': userAgent, accept: 'text/html' },
        signal: AbortSignal.timeout(timeoutMs),
      })
      redirectStatus = response.status
      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get('location') ?? ''
        const match = /\/releases\/tag\/(v?[^/?#]+)/.exec(location)
        if (match !== null) {
          const tag = decodeURIComponent(match[1])
          if (parseVersion(tag) !== null) {
            return { tag_name: tag, html_url: `${REPO_URL}/releases/tag/${tag}`, published_at: null, body: '' }
          }
        }
      }
    } catch { /* try the Atom feed */ }
    try {
      const feed = await fetchImpl(`${REPO_URL}/releases.atom`, {
        method: 'GET', redirect: 'follow', headers: { 'user-agent': userAgent, accept: 'application/atom+xml' },
        signal: AbortSignal.timeout(timeoutMs),
      })
      if (feed.ok) {
        const xml = await feed.text()
        const entry = /<entry>([\s\S]*?)<\/entry>/.exec(xml)
        const title = entry === null ? null : /<title>([^<]+)<\/title>/.exec(entry[1])
        const updated = entry === null ? null : /<updated>([^<]+)<\/updated>/.exec(entry[1])
        if (title !== null) {
          const tag = title[1].trim()
          if (parseVersion(tag) !== null) {
            return {
              tag_name: tag,
              html_url: `${REPO_URL}/releases/tag/${tag}`,
              published_at: updated === null ? null : updated[1],
              body: '',
            }
          }
        }
      }
    } catch { /* fall through to the error below */ }
    throw new UpdateError(
      'github-unreachable',
      `GitHub refused the anonymous release lookup (HTTP ${String(redirectStatus ?? 'unreachable')}). Set GITHUB_TOKEN or sign in with gh, then retry.`,
      502,
    )
  }

  async function check({ force = false } = {}) {
    const current = installedPackage()
    const nowMs = Date.now()
    if (!force && cache !== null && nowMs - cache.at < CHECK_TTL_MS) return cache.value
    const releaseUrl = `${apiBase}/releases/latest`
    let response = await fetchChecked(releaseUrl, { headers: { accept: 'application/vnd.github+json' } })
    if ((response.status === 403 || response.status === 429) && apiBase === DEFAULT_API_BASE) {
      const token = githubApiToken()
      if (token !== undefined) {
        response = await fetchChecked(releaseUrl, {
          headers: { accept: 'application/vnd.github+json', authorization: `Bearer ${token}` },
        })
      }
    }
    let release
    if (response.ok) {
      try {
        release = await response.json()
      } catch {
        throw new UpdateError('invalid-release', 'GitHub returned an unreadable release document.', 502)
      }
    } else if (response.status === 403 || response.status === 429) {
      release = await readLatestReleaseViaWeb()
    } else {
      throw new UpdateError('github-unreachable', `GitHub returned HTTP ${response.status} while reading the latest release.`, 502)
    }
    const tag = String(release?.tag_name ?? '').trim()
    const latest = parseVersion(tag)
    if (latest === null) {
      throw new UpdateError('invalid-release', `GitHub release tag ${JSON.stringify(tag)} is not a semantic version.`, 502)
    }
    const latestVersion = formatVersion(latest)
    const value = {
      ok: true,
      repo: REPO,
      repoUrl: REPO_URL,
      currentVersion: current.version,
      latestVersion,
      updateAvailable: compareSemver(latest, current.version) > 0,
      releaseUrl: typeof release.html_url === 'string' && release.html_url !== '' ? release.html_url : `${REPO_URL}/releases/tag/v${latestVersion}`,
      publishedAt: typeof release.published_at === 'string' ? release.published_at : null,
      notes: typeof release.body === 'string' ? release.body.slice(0, 4000) : '',
    }
    cache = { at: nowMs, value }
    return value
  }

  async function downloadTarball(url, destination) {
    const headers = { accept: 'application/vnd.github+json' }
    if (url.startsWith('https://api.github.com/')) {
      const token = githubApiToken()
      if (token !== undefined) headers.authorization = `Bearer ${token}`
    }
    const response = await fetchChecked(url, { headers })
    if (!response.ok) {
      throw new UpdateError('download-failed', `GitHub returned HTTP ${response.status} while downloading the source archive.`, 502)
    }
    const declared = Number(response.headers.get('content-length') ?? 0)
    if (Number.isFinite(declared) && declared > MAX_ARCHIVE_BYTES) {
      throw new UpdateError('download-failed', 'The GitHub source archive is larger than the allowed limit.', 502)
    }
    let buffer
    try {
      buffer = Buffer.from(await response.arrayBuffer())
    } catch (error) {
      throw new UpdateError('download-failed', `The GitHub source download was interrupted: ${error instanceof Error ? error.message : String(error)}`, 502)
    }
    if (buffer.length === 0 || buffer.length > MAX_ARCHIVE_BYTES) {
      throw new UpdateError('download-failed', 'The GitHub source archive was empty or larger than the allowed limit.', 502)
    }
    await fsp.writeFile(destination, buffer)
    return buffer.length
  }

  async function restore(backupDir, backedUp) {
    for (const relative of [...MANAGED_DIRS, ...MANAGED_FILES]) {
      await fsp.rm(path.join(rootDir, relative), { recursive: true, force: true }).catch(() => {})
    }
    for (const relative of backedUp) {
      await fsp.cp(path.join(backupDir, 'files', relative), path.join(rootDir, relative), { recursive: true, force: true }).catch(() => {})
    }
  }

  async function installFromStaging(stagingRoot, fromVersion, toVersion) {
    const realRoot = await fsp.realpath(rootDir)
    const realStaging = await fsp.realpath(stagingRoot)
    if (realStaging === realRoot || !isInside(realStaging, path.join(realStaging, 'package.json'))) {
      throw new UpdateError('invalid-package', 'The staging directory is malformed.', 422)
    }
    const backupDir = path.join(backupRoot, `${fromVersion}-to-${toVersion}-${timestamp(now())}`)
    await fsp.mkdir(backupDir, { recursive: true })
    const backedUp = []
    for (const relative of [...MANAGED_DIRS, ...MANAGED_FILES]) {
      const source = path.join(realRoot, relative)
      if (!(await exists(source))) continue
      await fsp.cp(source, path.join(backupDir, 'files', relative), { recursive: true, force: true })
      backedUp.push(relative)
    }
    await fsp.writeFile(path.join(backupDir, 'manifest.json'), JSON.stringify({
      repo: REPO,
      fromVersion,
      toVersion,
      installedAt: now().toISOString(),
      rootDir: realRoot,
      items: backedUp,
    }, null, 2))
    try {
      for (const relative of [...MANAGED_DIRS, ...MANAGED_FILES.filter(relative => relative !== 'package.json')]) {
        await fsp.rm(path.join(realRoot, relative), { recursive: true, force: true })
        const source = path.join(realStaging, relative)
        if (await exists(source)) await fsp.cp(source, path.join(realRoot, relative), { recursive: true, force: true })
      }
      await fsp.copyFile(path.join(realStaging, 'package.json'), path.join(realRoot, 'package.json'))
      const installed = JSON.parse(await fsp.readFile(path.join(realRoot, 'package.json'), 'utf8'))
      if (installed?.version !== toVersion) throw new Error(`installed version is ${installed?.version}`)
      return backupDir
    } catch (error) {
      logger?.warn?.(`[archive-cleaner] update apply failed, restoring backup: ${error instanceof Error ? error.message : String(error)}`)
      await restore(backupDir, backedUp)
      throw new UpdateError('apply-failed', `Could not apply the update: ${error instanceof Error ? error.message : String(error)}`, 500)
    }
  }

  /**
   * Download the newest published release and install its source over the
   * managed files of this checkout. Returns updated:false when already current.
   */
  async function update({ version } = {}) {
    if (busy) throw new UpdateError('update-in-progress', 'Another update is already running.', 409)
    busy = true
    let tempDir
    try {
      await acquireUpdateLock()
      const info = await check({ force: true })
      let targetVersion = info.latestVersion
      if (version !== undefined) {
        const requested = parseVersion(version)
        if (requested === null) throw new UpdateError('invalid-version', `Not a semantic version: ${String(version)}`, 400)
        const formatted = formatVersion(requested)
        if (compareSemver(requested, info.latestVersion) !== 0) {
          throw new UpdateError('not-latest', `Requested ${formatted}, but the latest GitHub release is ${info.latestVersion}.`, 409)
        }
        targetVersion = formatted
      }
      if (!info.updateAvailable) {
        return {
          ok: true, updated: false, reason: 'up-to-date',
          currentVersion: info.currentVersion, latestVersion: info.latestVersion,
          repoUrl: REPO_URL, releaseUrl: info.releaseUrl, backupDir: null,
        }
      }
      tempDir = await fsp.mkdtemp(path.join(os.tmpdir(), 'dsh-archive-cleaner-update-'))
      const archivePath = path.join(tempDir, 'source.tar.gz')
      const tag = `v${targetVersion}`
      try {
        await downloadTarball(`${apiBase}/tarball/${tag}`, archivePath)
      } catch (error) {
        // Anonymous API downloads share the same 60-per-hour quota; codeload
        // serves the same tag archive without the REST API.
        if (apiBase === DEFAULT_API_BASE && error instanceof UpdateError) {
          await downloadTarball(`https://codeload.github.com/${REPO}/tar.gz/refs/tags/${tag}`, archivePath)
        } else {
          throw error
        }
      }
      const archive = await fsp.readFile(archivePath)
      const extracted = await extractTarGz(archive, path.join(tempDir, 'stage'))
      await validateStagedPackage(extracted.root, targetVersion)
      const backupDir = await installFromStaging(extracted.root, info.currentVersion, targetVersion)
      cache = null
      logger?.info?.(`[archive-cleaner] updated ${info.currentVersion} -> ${targetVersion}; backup at ${backupDir}`)
      return {
        ok: true, updated: true,
        fromVersion: info.currentVersion, toVersion: targetVersion,
        repoUrl: REPO_URL, releaseUrl: info.releaseUrl, backupDir,
      }
    } finally {
      await releaseUpdateLock()
      busy = false
      if (tempDir !== undefined) await fsp.rm(tempDir, { recursive: true, force: true }).catch(() => {})
    }
  }

  return {
    repoUrl: REPO_URL,
    rootDir,
    backupRoot,
    check,
    update,
    isUpdating: () => busy,
  }
}
