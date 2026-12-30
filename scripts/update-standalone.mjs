#!/usr/bin/env node
/**
 * Standalone updater for dsh-archive-cleaner.
 *
 * Runs as a plain Node script with no DSH process, no Cordis context, and no
 * plugin activation. It is the only update path: release check, archive
 * validation, backup, and rollback all live in lib/updater.js, so it keeps
 * working after a DSH upgrade refuses to load the plugin (for example when
 * engines.dsh no longer matches the new client version).
 *
 * Usage:
 *   node scripts/update-standalone.mjs [--dir <plugin-dir>] [--check] [--json]
 *                                      [--version <x.y.z>] [--backup-dir <dir>]
 */

import path from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

import { createUpdater, UpdateError, PACKAGE_NAME } from '../lib/updater.js'

const scriptDir = path.dirname(fileURLToPath(import.meta.url))
const defaultDir = path.resolve(scriptDir, '..')

const USAGE = `Standalone updater for ${PACKAGE_NAME}

Usage:
  node scripts/update-standalone.mjs [options]

Options:
  --dir <path>         Plugin installation directory (default: ${defaultDir})
  --check              Only report the installed and latest versions
  --json               Print a machine-readable JSON document on stdout
  --version <x.y.z>    Require a specific latest release (must equal GitHub latest)
  --backup-dir <path>  Backup root (default: $DSH_HOME/dsh-archive-cleaner/backups)
  --api-base <url>     GitHub API base (default: https://api.github.com/repos/luowen-669/dsh-archive-cleaner-luowen)
  -h, --help           Show this help

This command does not require DSH to be running or the plugin to be enabled.
Restart or reload DSH afterwards to load the installed version.
`

function usageError(message) {
  return Object.assign(new Error(message), { code: 'usage' })
}

export function parseArgs(argv) {
  const options = {
    dir: defaultDir,
    check: false,
    json: false,
    help: false,
    version: undefined,
    backupDir: undefined,
    apiBase: undefined,
  }
  const valueOf = (name, inline) => {
    if (inline !== undefined) return inline
    const next = argv[++index]
    if (next === undefined || next.startsWith('--')) throw usageError(`${name} needs a value`)
    return next
  }
  let index = 0
  for (; index < argv.length; index += 1) {
    const raw = argv[index]
    const eq = raw.indexOf('=')
    const name = raw.startsWith('--') && eq !== -1 ? raw.slice(0, eq) : raw
    const inline = raw.startsWith('--') && eq !== -1 ? raw.slice(eq + 1) : undefined
    if (name === '--dir') options.dir = path.resolve(valueOf(name, inline))
    else if (name === '--backup-dir') options.backupDir = path.resolve(valueOf(name, inline))
    else if (name === '--version') options.version = valueOf(name, inline)
    else if (name === '--api-base') options.apiBase = valueOf(name, inline)
    else if (name === '--check') options.check = true
    else if (name === '--json') options.json = true
    else if (name === '-h' || name === '--help') options.help = true
    else throw usageError(`unknown argument: ${raw}`)
  }
  return options
}

async function main() {
  const options = parseArgs(process.argv.slice(2))
  if (options.help) {
    process.stdout.write(USAGE)
    return 0
  }
  const logger = {
    info: message => process.stderr.write(`${message}\n`),
    warn: message => process.stderr.write(`${message}\n`),
    error: message => process.stderr.write(`${message}\n`),
  }
  const updater = createUpdater({ logger }, {
    rootDir: options.dir,
    ...(options.backupDir === undefined ? {} : { backupRoot: options.backupDir }),
    ...(options.apiBase === undefined ? {} : { apiBase: options.apiBase }),
    logger,
  })
  if (options.check) {
    const info = await updater.check({ force: true })
    if (options.json) process.stdout.write(`${JSON.stringify(info, null, 2)}\n`)
    else {
      process.stdout.write(`${PACKAGE_NAME} ${info.currentVersion} -> latest ${info.latestVersion}: ${info.updateAvailable ? 'update available' : 'up to date'}\n`)
      if (info.releaseUrl) process.stdout.write(`${info.releaseUrl}\n`)
    }
    return 0
  }
  const result = await updater.update(options.version === undefined ? {} : { version: options.version })
  if (options.json) {
    process.stdout.write(`${JSON.stringify(result, null, 2)}\n`)
  } else if (result.updated) {
    process.stdout.write(`Updated ${PACKAGE_NAME}: ${result.fromVersion} -> ${result.toVersion}\n`)
    process.stdout.write(`Backup: ${result.backupDir}\n`)
    process.stdout.write('Restart or reload DSH to load the new version. The plugin itself did not need to start for this update.\n')
  } else {
    process.stdout.write(`${PACKAGE_NAME} ${result.currentVersion} is already up to date (latest ${result.latestVersion}).\n`)
  }
  return 0
}

const invokedDirectly = process.argv[1] !== undefined
  && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))

if (invokedDirectly) {
  main().then(
    (code) => { process.exitCode = code },
    (error) => {
      const code = error instanceof UpdateError ? error.code : (error?.code === 'usage' ? 'usage' : 'unexpected')
      const message = error instanceof Error ? error.message : String(error)
      if (process.argv.includes('--json')) {
        process.stdout.write(`${JSON.stringify({ ok: false, error: code, message })}\n`)
      } else if (code === 'usage') {
        process.stderr.write(`Error: ${message}\n\n${USAGE}`)
      } else {
        process.stderr.write(`Update failed [${code}]: ${message}\n`)
      }
      process.exitCode = code === 'usage' ? 2 : 1
    },
  )
}
