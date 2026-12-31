/**
 * Dependency-free filesystem helpers for archived-session backups.
 *
 * A backup is a self-describing directory written below the user's chosen
 * backup root. Every copied file is content-hashed while it is written and
 * hashed again before a restore, so a truncated or tampered package is
 * refused before anything in DSH is touched.
 */

import fs from 'node:fs/promises'
import { createReadStream, createWriteStream } from 'node:fs'
import path from 'node:path'
import { createHash, randomBytes } from 'node:crypto'
import { Transform } from 'node:stream'
import { pipeline } from 'node:stream/promises'

export const BACKUP_FORMAT = 'dsh-archives-manager-backup'
export const BACKUP_FORMAT_VERSION = 1
export const BACKUP_ID = /^[0-9A-Za-z][0-9A-Za-z._-]{0,127}$/
const SHA256_HEX = /^[a-f0-9]{64}$/

/**
 * @param {unknown} error
 */
export function backupMessageOf(error) {
  if (error instanceof Error && error.message !== '') return error.message
  return String(error)
}

/**
 * Normalize a manifest-relative path to POSIX form and refuse traversal.
 * @param {unknown} value
 * @returns {string}
 */
export function safeRelative(value) {
  if (typeof value !== 'string' || value === '' || value.includes('\0')) {
    throw Object.assign(new Error('Backup manifest contains an empty or invalid relative path.'), { code: 'INVALID_BACKUP' })
  }
  if (value.includes('\\') || value.startsWith('/') || /^[A-Za-z]:/.test(value)) {
    throw Object.assign(new Error(`Backup manifest path is not a safe relative path: ${value}`), { code: 'INVALID_BACKUP' })
  }
  const parts = value.split('/')
  if (parts.some(part => part === '' || part === '.' || part === '..')) {
    throw Object.assign(new Error(`Backup manifest path escapes its package: ${value}`), { code: 'INVALID_BACKUP' })
  }
  return parts.join('/')
}

/**
 * @param {string} root
 * @param {string} candidate
 */
export function insideRoot(root, candidate) {
  const relative = path.relative(path.resolve(root), path.resolve(candidate))
  return relative !== '' && !relative.startsWith('..') && !path.isAbsolute(relative)
}

/**
 * @param {string} file
 * @returns {Promise<string>}
 */
export async function hashFile(file) {
  const hash = createHash('sha256')
  for await (const chunk of createReadStream(file)) hash.update(chunk)
  return hash.digest('hex')
}

/**
 * Recursively list regular files below a directory as sorted POSIX relative
 * paths. Symbolic links and special files are refused so a backup never
 * follows a link outside the session directory.
 * @param {string} root
 * @returns {Promise<string[]>}
 */
export async function walkFiles(root) {
  const out = []
  async function walk(dir, prefix) {
    const entries = await fs.readdir(dir, { withFileTypes: true })
    entries.sort((left, right) => left.name.localeCompare(right.name))
    for (const entry of entries) {
      const full = path.join(dir, entry.name)
      const relative = prefix === '' ? entry.name : `${prefix}/${entry.name}`
      if (entry.isSymbolicLink()) {
        throw Object.assign(new Error(`Refusing to back up symbolic link: ${relative}`), { code: 'SYMLINK_UNSUPPORTED' })
      }
      if (entry.isDirectory()) {
        await walk(full, relative)
      } else if (entry.isFile()) {
        out.push(relative)
      } else {
        throw Object.assign(new Error(`Refusing to back up special file: ${relative}`), { code: 'SPECIAL_FILE_UNSUPPORTED' })
      }
    }
  }
  await walk(root, '')
  return out
}

/**
 * Copy one file while hashing the exact bytes written. The destination is
 * created through a sibling temporary file and renamed into place.
 * @param {string} source
 * @param {string} destination
 * @returns {Promise<{size: number, sha256: string}>}
 */
export async function copyFileHashed(source, destination) {
  await fs.mkdir(path.dirname(destination), { recursive: true })
  const temporary = `${destination}.tmp-${randomBytes(6).toString('hex')}`
  const hash = createHash('sha256')
  let size = 0
  const meter = new Transform({
    transform(chunk, _encoding, callback) {
      hash.update(chunk)
      size += chunk.length
      callback(null, chunk)
    },
  })
  try {
    await pipeline(createReadStream(source), meter, createWriteStream(temporary, { flags: 'wx' }))
    await fs.rename(temporary, destination)
  } catch (error) {
    await fs.rm(temporary, { force: true }).catch(() => {})
    throw error
  }
  return { size, sha256: hash.digest('hex') }
}

/**
 * @param {unknown} value
 * @returns {value is {size: number, sha256: string}}
 */
export function isFileRecord(value) {
  return value !== null && typeof value === 'object'
    && typeof value.size === 'number' && Number.isFinite(value.size) && value.size >= 0
    && typeof value.sha256 === 'string' && SHA256_HEX.test(value.sha256)
}

/**
 * Validate the static shape of a manifest enough that restore cannot be
 * tricked into path traversal or unbounded work. Throws code INVALID_BACKUP.
 * @param {any} manifest
 * @param {(id: string) => boolean} isSessionId
 */
export function validateManifest(manifest, isSessionId) {
  const bad = (message) => { throw Object.assign(new Error(message), { code: 'INVALID_BACKUP' }) }
  if (manifest === null || typeof manifest !== 'object' || Array.isArray(manifest)) bad('Backup manifest is not an object.')
  if (manifest.format !== BACKUP_FORMAT) bad('Not a dsh-archives-manager backup package.')
  if (manifest.formatVersion !== BACKUP_FORMAT_VERSION) bad(`Unsupported backup format version: ${String(manifest.formatVersion)}.`)
  if (!isSessionId(manifest.rootId)) bad('Backup manifest has an invalid root session id.')
  if (typeof manifest.title !== 'string' && manifest.title !== null) bad('Backup manifest title is invalid.')
  if (!Array.isArray(manifest.members) || manifest.members.length === 0 || manifest.members.length > 10000) bad('Backup manifest has no valid members.')
  const memberIds = new Set()
  for (const member of manifest.members) {
    if (member === null || typeof member !== 'object' || !isSessionId(member.id)) bad('Backup manifest member id is invalid.')
    if (memberIds.has(member.id)) bad('Backup manifest repeats a member.')
    memberIds.add(member.id)
    if (!Array.isArray(member.storage)) bad('Backup manifest member storage is missing.')
    for (const storage of member.storage) {
      if (storage === null || typeof storage !== 'object') bad('Backup manifest storage entry is invalid.')
      if (storage.kind !== 'dir' && storage.kind !== 'file') bad('Backup manifest storage kind is invalid.')
      safeRelative(storage.relativePath)
      if (typeof storage.root !== 'string' || storage.root === '') bad('Backup manifest original root is missing.')
      if (!Array.isArray(storage.files)) bad('Backup manifest storage files are missing.')
      for (const file of storage.files) {
        if (file === null || typeof file !== 'object' || !isFileRecord(file)) bad('Backup manifest file record is invalid.')
        safeRelative(file.path)
      }
    }
  }
  if (!memberIds.has(manifest.rootId)) bad('Backup manifest does not contain its root session.')
  if (!Array.isArray(manifest.attachments)) bad('Backup manifest attachments are missing.')
  for (const attachment of manifest.attachments) {
    if (attachment === null || typeof attachment !== 'object' || !isFileRecord(attachment)) bad('Backup manifest attachment record is invalid.')
    const relative = safeRelative(attachment.path)
    const first = relative.split('/')[0]
    if (!['objects', 'file-objects', 'files'].includes(first)) bad('Backup manifest attachment path is outside the managed store.')
  }
  if (manifest.workspace !== null && manifest.workspace !== undefined) {
    const ws = manifest.workspace
    if (typeof ws !== 'object' || typeof ws.id !== 'string' || ws.id === '') bad('Backup manifest workspace id is invalid.')
    if (ws.sessionIds !== undefined && (!Array.isArray(ws.sessionIds) || ws.sessionIds.some(id => typeof id !== 'string'))) bad('Backup manifest workspace order is invalid.')
  }
}

/**
 * Resolve the package path for one manifest file and verify it stays inside.
 * @param {string[]} parts
 * @param {string} packageDir
 */
export function packageFile(packageDir, ...parts) {
  const relative = parts.flatMap(part => String(part).split('/'))
  for (const part of relative) {
    if (part === '' || part === '.' || part === '..' || part.includes('\\') || part.includes('\0')) {
      throw Object.assign(new Error('Backup package path escapes its directory.'), { code: 'INVALID_BACKUP' })
    }
  }
  const resolved = path.resolve(packageDir, ...relative)
  if (!insideRoot(packageDir, resolved)) {
    throw Object.assign(new Error('Backup package path escapes its directory.'), { code: 'INVALID_BACKUP' })
  }
  return resolved
}

/**
 * Create a unique package directory below the backup root.
 * @param {string} backupRoot
 * @param {string} rootId
 */
export async function createPackageDir(backupRoot, rootId) {
  await fs.mkdir(backupRoot, { recursive: true })
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z')
  const short = rootId.replace(/^session-/, '').slice(0, 8)
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const suffix = randomBytes(2).toString('hex')
    const name = `${stamp}-${short}-${suffix}`
    const dir = path.join(backupRoot, name)
    try {
      await fs.mkdir(dir, { recursive: false })
      return { id: name, dir }
    } catch (error) {
      if (error?.code !== 'EEXIST') throw error
    }
  }
  throw new Error('Could not allocate a unique backup directory.')
}

/**
 * @param {string} dir
 */
export async function directorySize(dir) {
  let total = 0
  try {
    for (const file of await walkFiles(dir)) {
      try { total += (await fs.lstat(path.join(dir, ...file.split('/')))).size } catch { /* raced */ }
    }
  } catch { /* partial package */ }
  return total
}
