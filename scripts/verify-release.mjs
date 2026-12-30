#!/usr/bin/env node
/**
 * Dependency-free release manifest check. Runs in CI and before tagging.
 * It validates publishable files, community documents, local Markdown links,
 * and guards against accidentally committing a maintainer's local paths.
 */
import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const failures = []
const fail = (message) => failures.push(message)
const read = relative => fs.readFileSync(path.join(root, relative), 'utf8')
const exists = relative => fs.existsSync(path.join(root, relative))

const pkg = JSON.parse(read('package.json'))
if (pkg.name !== 'dsh-archive-cleaner-luowen') fail('unexpected package name')
if (!/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(pkg.version ?? '')) fail('package version is not semver')
if (pkg.license !== 'MIT') fail('package license must be MIT')
if (pkg.type !== 'module') fail('package must stay ESM')
if (pkg.dependencies || pkg.optionalDependencies || pkg.peerDependencies) fail('runtime dependencies changed; update the release audit and lockfile policy')
if (!pkg.engines?.node || !pkg.engines?.dsh) fail('engines.node and engines.dsh are required')
if (!pkg.exports?.['.'] || !pkg.exports?.['./client']) fail('Host/Client exports are required')
if (!pkg.dsh?.bundle?.patch || pkg.dsh.client?.platform !== 'web') fail('DSH bundle/client metadata is incomplete')
if (pkg.private === true) fail('private=true would block npm publication if the project later opts in')

const requiredPackageFiles = [
  'index.js', 'client.js', 'lib/cleaner.js', 'cordis.patch.yml', 'icon.svg',
  'locale/en.json', 'locale/zh.json', 'README.md', 'LICENSE',
  'updater/package.json', 'updater/index.js', 'updater/client.js', 'updater/cordis.patch.yml',
]
for (const relative of requiredPackageFiles) if (!exists(relative)) fail(`missing runtime file: ${relative}`)
for (const [specifier, target] of Object.entries(pkg.exports)) {
  if (specifier.includes('*')) continue
  if (!exists(target.replace(/^\.\//, ''))) fail(`export ${specifier} points to missing ${target}`)
}
for (const entry of pkg.files ?? []) {
  if (entry.includes('*')) {
    const directory = path.dirname(entry)
    if (!exists(directory) || fs.readdirSync(path.join(root, directory)).length === 0) fail(`empty package file glob: ${entry}`)
  } else if (!exists(entry)) {
    fail(`package files allowlist references missing path: ${entry}`)
  }
}
if (!pkg.files?.includes('lib') || !pkg.files?.includes('README.md')) fail('files allowlist omits runtime or README')

const communityFiles = [
  'LICENSE', 'SECURITY.md', 'CONTRIBUTING.md', 'CODE_OF_CONDUCT.md', 'CHANGELOG.md',
  'README.md', 'README.en.md', 'docs/ARCHITECTURE.md',
  '.github/workflows/ci.yml', '.github/workflows/release.yml', '.github/dependabot.yml',
  '.github/ISSUE_TEMPLATE/bug_report.yml', '.github/ISSUE_TEMPLATE/feature_request.yml',
  '.github/ISSUE_TEMPLATE/config.yml', '.github/PULL_REQUEST_TEMPLATE.md',
  '.gitignore', '.gitattributes', '.editorconfig',
]
for (const relative of communityFiles) if (!exists(relative)) fail(`missing community/release file: ${relative}`)

const license = exists('LICENSE') ? read('LICENSE') : ''
if (!license.includes('MIT License') || !license.includes('THE SOFTWARE IS PROVIDED "AS IS"')) fail('LICENSE is not the full MIT text')

// Markdown relative links must resolve in a clean checkout.
const markdownFiles = []
function collectMarkdown(directory) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    if (entry.name === '.git' || entry.name === 'node_modules') continue
    const absolute = path.join(directory, entry.name)
    if (entry.isDirectory()) collectMarkdown(absolute)
    else if (entry.name.endsWith('.md')) markdownFiles.push(absolute)
  }
}
collectMarkdown(root)
let checkedLinks = 0
for (const absolute of markdownFiles) {
  const relativeFile = path.relative(root, absolute).replaceAll('\\', '/')
  const text = fs.readFileSync(absolute, 'utf8')
  for (const match of text.matchAll(/\[[^\]\n]+\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g)) {
    const target = match[1]
    if (/^(https?:|mailto:|#)/i.test(target)) continue
    const bare = target.split('#')[0]
    if (!bare || /\{|\}|<|>/.test(bare)) continue
    checkedLinks += 1
    const candidate = path.resolve(path.dirname(absolute), decodeURI(bare))
    if (!fs.existsSync(candidate)) fail(`${relativeFile}: broken relative link ${target}`)
  }
  if (/\r\n/.test(text)) fail(`${relativeFile}: use LF line endings`)
}

// Keep personal machine paths and live session identifiers out of the repo.
const textExtensions = new Set(['.js', '.mjs', '.cjs', '.json', '.md', '.yml', '.yaml', '.svg', '.txt', '.patch', ''])
const privateNeedles = [
  String.fromCharCode(108, 117, 111, 122, 104), // maintainer's local profile name, encoded as a guard only
  ['C:', '\\Users', '\\'].join(''),
]
let scanned = 0
function scan(directory) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    if (['.git', 'node_modules', '.pnpm-store'].includes(entry.name)) continue
    const absolute = path.join(directory, entry.name)
    if (entry.isDirectory()) {
      scan(absolute)
      continue
    }
    if (!entry.isFile() || entry.name.endsWith('.tgz')) continue
    const relative = path.relative(root, absolute).replaceAll('\\', '/')
    if (relative === 'scripts/verify-release.mjs') continue
    const extension = path.extname(entry.name).toLowerCase()
    if (!textExtensions.has(extension)) continue
    const text = fs.readFileSync(absolute, 'utf8')
    scanned += 1
    for (const needle of privateNeedles) {
      if (text.toLowerCase().includes(needle.toLowerCase())) fail(`${relative}: contains private/local path fragment`)
    }
  }
}
scan(root)

if (failures.length > 0) {
  console.error(`Release audit failed (${failures.length}):`)
  for (const message of failures) console.error(`- ${message}`)
  process.exit(1)
}
console.log(`Release audit OK: ${pkg.name}@${pkg.version}, ${requiredPackageFiles.length} runtime files, ${communityFiles.length} community files, ${checkedLinks} local links, ${scanned} text files scanned.`)
