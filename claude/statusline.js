#!/usr/bin/env node
// Claude Code status line (two lines):
//   project │ branch │ model · effort
//   context │ tokens │ cost │ 5h / 7d quota
const { execFileSync } = require('child_process')
const path = require('path')

const c = (code, s) => `\x1b[${code}m${s}\x1b[0m`
const dim = s => c('2', s)
const SEP = dim(' │ ')

const fmt = n => {
  if (!Number.isFinite(n)) return '0'
  if (n >= 1e6) return `${(n / 1e6).toFixed(n >= 1e7 ? 0 : 1)}M`
  if (n >= 1e3) return `${(n / 1e3).toFixed(n >= 1e5 ? 0 : 1)}k`
  return String(n)
}

const until = epoch => {
  const s = Math.max(0, epoch - Date.now() / 1000)
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60)
  return d ? `${d}d${h}h` : h ? `${h}h${m}m` : `${m}m`
}

const quota = (label, q) => {
  if (!q || !Number.isFinite(q.used_percentage)) return ''
  const pct = Math.round(q.used_percentage)
  const color = pct >= 80 ? '31' : pct >= 50 ? '33' : '32'
  const reset = Number.isFinite(q.resets_at) ? dim(` ↻${until(q.resets_at)}`) : ''
  return `${dim(label)} ${c(color, `${pct}%`)}${reset}`
}

const git = (cwd, args) => {
  try {
    return execFileSync('git', ['-C', cwd, ...args], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      timeout: 1000,
    }).trim()
  } catch {
    return ''
  }
}

const render = d => {
  const where = []
  const usage = []

  const dir = d.workspace?.project_dir || d.workspace?.current_dir || d.cwd || process.cwd()
  where.push(c('35', path.basename(dir)))

  const cwd = d.workspace?.current_dir || d.cwd || dir
  const branch = git(cwd, ['branch', '--show-current']) || git(cwd, ['rev-parse', '--short', 'HEAD'])
  if (branch) {
    const dirty = git(cwd, ['status', '--porcelain', '--untracked-files=no']) ? c('33', '*') : ''
    where.push(`${c('34', `⎇ ${branch}`)}${dirty}`)
  }

  const model = (d.model?.display_name || d.model?.id || '?').replace(' context)', ')')
  const effort = d.effort?.level
  where.push(c('1;36', model) + (effort ? dim(` · ${effort}`) : ''))

  const cw = d.context_window || {}
  const u = cw.current_usage || {}
  const used = (u.input_tokens || 0) + (u.cache_creation_input_tokens || 0) + (u.cache_read_input_tokens || 0)
  const size = cw.context_window_size || 0
  const pct = Number.isFinite(cw.used_percentage) ? cw.used_percentage : size ? Math.round((used / size) * 100) : 0
  const color = pct >= 80 ? '31' : pct >= 50 ? '33' : '32'
  const filled = Math.min(10, Math.round(pct / 10))
  const bar = c(color, '█'.repeat(filled)) + dim('░'.repeat(10 - filled))
  usage.push(`${bar} ${c(color, `${pct}%`)} ${dim(fmt(used))}`)

  usage.push(`${dim('↑')}${fmt(cw.total_input_tokens)} ${dim('↓')}${fmt(cw.total_output_tokens)}`)

  const cost = d.cost?.total_cost_usd
  if (Number.isFinite(cost)) usage.push(c('33', `$${cost.toFixed(2)}`))

  const rl = d.rate_limits || {}
  const limits = [quota('5h', rl.five_hour), quota('7d', rl.seven_day)].filter(Boolean)
  if (limits.length) usage.push(limits.join('  '))

  return `${where.join(SEP)}\n${usage.join(SEP)}`
}

let input = ''
process.stdin.on('data', chunk => (input += chunk))
process.stdin.on('end', () => {
  try {
    process.stdout.write(render(JSON.parse(input || '{}')))
  } catch {
    process.stdout.write('statusline: invalid input')
  }
})
