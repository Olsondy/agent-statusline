#!/usr/bin/env node
// Installs the two-line status line for Claude Code and/or Codex CLI on macOS, Linux or Windows.
// Usage: node install.js [--claude] [--codex]   (no flag = both)
// Idempotent: re-running updates the scripts and config in place. Config files are backed up first.
const fs = require('fs')
const os = require('os')
const path = require('path')
const { execFileSync } = require('child_process')

const HOME = os.homedir()
const REPO = __dirname
const NODE = process.execPath.replace(/\\/g, '/')
const IS_WIN = process.platform === 'win32'
const MCP_NAME = 'two-line-statusline'
const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\..+/, '')

const args = process.argv.slice(2)
const wantClaude = !args.length || args.includes('--claude')
const wantCodex = !args.length || args.includes('--codex')

const log = msg => console.log(`[install] ${msg}`)
const fail = msg => {
  console.error(`[install] ERROR: ${msg}`)
  process.exit(1)
}

const backup = file => {
  if (!fs.existsSync(file)) return
  const dest = `${file}.bak-${stamp}`
  fs.copyFileSync(file, dest)
  log(`backup ${dest}`)
}

const copyScript = (src, dir) => {
  fs.mkdirSync(dir, { recursive: true })
  const dest = path.join(dir, 'statusline.js')
  fs.copyFileSync(path.join(REPO, src), dest)
  log(`copied ${src} -> ${dest}`)
  return dest.replace(/\\/g, '/')
}

const installClaude = () => {
  const dir = path.join(HOME, '.claude')
  const script = copyScript('claude/statusline.js', dir)
  const file = path.join(dir, 'settings.json')

  let settings = {}
  if (fs.existsSync(file)) {
    try {
      settings = JSON.parse(fs.readFileSync(file, 'utf8'))
    } catch (e) {
      fail(`${file} is not valid JSON, fix it first: ${e.message}`)
    }
    backup(file)
  }

  const next = {
    ...settings,
    statusLine: { type: 'command', command: `"${NODE}" "${script}"`, padding: 0 },
  }
  fs.writeFileSync(file, `${JSON.stringify(next, null, 2)}\n`)
  log(`set statusLine in ${file}`)
}

const codex = cmdArgs =>
  execFileSync('codex', cmdArgs, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], shell: IS_WIN })

const enableFeatureFlag = file => {
  const text = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : ''
  const eol = text.includes('\r\n') ? '\r\n' : '\n'
  let next
  if (/^\s*tui_extensions_statusline\s*=.*$/m.test(text)) {
    next = text.replace(/^(\s*)tui_extensions_statusline\s*=.*$/m, '$1tui_extensions_statusline = true')
  } else if (/^\[features\][ \t]*(?=\r?$)/m.test(text)) {
    next = text.replace(/^\[features\][ \t]*(?=\r?$)/m, m => `${m}${eol}tui_extensions_statusline = true`)
  } else {
    next = `${text.replace(/\s*$/, '')}${eol}${eol}[features]${eol}tui_extensions_statusline = true${eol}`
  }
  if (next !== text) fs.writeFileSync(file, next)
  log(`enabled tui_extensions_statusline in ${file}`)
}

const installCodex = () => {
  try {
    log(`codex ${codex(['--version']).trim()}`)
  } catch {
    fail('`codex` is not on PATH; install Codex CLI first or run with --claude only')
  }

  const dir = path.join(HOME, '.codex')
  const script = copyScript('codex/statusline.js', dir)
  const file = path.join(dir, 'config.toml')
  backup(file)

  try {
    codex(['mcp', 'remove', MCP_NAME])
  } catch {
    // not registered yet
  }
  codex(['mcp', 'add', MCP_NAME, '--', NODE, script])
  log(`registered MCP server ${MCP_NAME}: ${NODE} ${script}`)

  enableFeatureFlag(file)
}

const selfTest = () => {
  const sample = JSON.stringify({
    model: { display_name: 'Test (1M context)' },
    context_window: { used_percentage: 12, current_usage: { input_tokens: 47400 } },
    workspace: { project_dir: REPO },
  })
  if (wantClaude) {
    const out = execFileSync(NODE, [path.join(HOME, '.claude', 'statusline.js')], { input: sample, encoding: 'utf8' })
    if (out.split('\n').length !== 2) fail(`Claude status line self-test expected 2 lines, got: ${out}`)
    log('Claude status line self-test: 2 lines OK')
  }
  if (wantCodex) {
    const { render } = require(path.join(HOME, '.codex', 'statusline.js'))
    const tree = render({ thread: { model: { display_name: 'test' }, workspace: { cwd: REPO }, usage: {} } })
    if (tree?.type !== 'col' || tree.children.length !== 2) fail('Codex provider self-test did not return 2 rows')
    log('Codex provider self-test: 2 rows OK')
  }
}

if (wantClaude) installClaude()
if (wantCodex) installCodex()
selfTest()

log('done')
if (wantClaude) log('Claude Code: the new status line shows on the next refresh (send any message).')
if (wantCodex) log('Codex: restart Codex, run /statusline > "Choose a status line provider" > "Two-line statusline".')
