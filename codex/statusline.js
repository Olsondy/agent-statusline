#!/usr/bin/env node
// Codex statusline provider (MCP over stdio), two lines:
//   project │ branch │ model
//   context │ tokens │ cost │ 5h / 7d quota
const { execFileSync } = require('child_process')
const path = require('path')
const readline = require('readline')

const URI = 'ui://two-line-statusline/footer'
const TOOL = {
  name: 'statusline',
  title: 'Two-line statusline',
  description: 'Show model, quota, project, branch, context and token usage in two lines.',
  inputSchema: { type: 'object', properties: {} },
  _meta: { 'openai/ui': { entrypoints: [{ type: 'statusline', resourceUri: URI }] } },
}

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

const levelColor = pct => (pct >= 80 ? 'red' : pct >= 50 ? 'yellow' : 'green')
const t = (text, color) => ({ type: 'text', props: color ? { color } : {}, children: [text] })
const dim = text => t(text, 'status-metadata')
const SEP = dim('│')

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

const quota = (label, w) => {
  if (!w || !Number.isFinite(w.used_percent)) return null
  const pct = Math.round(w.used_percent)
  const reset = Number.isFinite(w.resets_at) ? ` ↻${until(w.resets_at)}` : ''
  return { type: 'text', children: [dim(`${label} `), t(`${pct}%`, levelColor(pct)), dim(reset)] }
}

const joinRow = items => {
  const children = []
  items.filter(Boolean).forEach((item, i) => {
    if (i) children.push(SEP)
    children.push(item)
  })
  return { type: 'row', props: { gap: 1, wrap: 'nowrap' }, children }
}

const render = state => {
  const thread = state.thread || {}
  const model = thread.model || {}
  const usage = thread.usage || {}

  const modelName = [model.display_name || model.id || 'Codex', model.reasoning_level].filter(Boolean).join(' ')
  const cost = usage.cost?.total_cost_usd
  const limit = (state.account?.rate_limits || []).find(l => l.primary_limit || l.secondary_limit) || {}
  const limits = [quota('5h', limit.primary_limit), quota('7d', limit.secondary_limit)].filter(Boolean)

  const cwd = thread.workspace?.cwd || process.cwd()
  const root = git(cwd, ['rev-parse', '--show-toplevel']) || cwd
  const branch = git(cwd, ['branch', '--show-current']) || git(cwd, ['rev-parse', '--short', 'HEAD'])
  const dirty = branch && git(cwd, ['status', '--porcelain', '--untracked-files=no'])

  const top = joinRow([
    t(path.basename(root), 'magenta'),
    branch ? { type: 'text', children: [t(`⎇ ${branch}`, 'status-branch'), dirty ? t('*', 'yellow') : ''] } : null,
    { type: 'bold', children: [t(modelName, 'status-model')] },
  ])

  const ctx = usage.context || {}
  const size = ctx.context_window_size || 0
  const used = ctx.used_tokens || 0
  const pct = Math.round(Number.isFinite(ctx.used_percentage) ? ctx.used_percentage : size ? (used / size) * 100 : 0)
  const filled = Math.min(10, Math.max(0, Math.round(pct / 10)))
  const color = levelColor(pct)

  const total = usage.total
  const bottom = joinRow([
    {
      type: 'text',
      children: [t('█'.repeat(filled), color), dim('░'.repeat(10 - filled)), ' ', t(`${pct}%`, color), ' ', dim(fmt(used))],
    },
    total
      ? { type: 'text', children: [dim('↑'), fmt(total.total_input_tokens), ' ', dim('↓'), fmt(total.output_tokens)] }
      : null,
    Number.isFinite(cost) ? t(`$${cost.toFixed(2)}`, 'yellow') : null,
    limits.length ? { type: 'row', props: { gap: 2 }, children: limits } : null,
  ])

  return { type: 'col', props: { gap: 0 }, children: [top, bottom] }
}

const respond = (method, params = {}) => {
  switch (method) {
    case 'initialize':
      return {
        protocolVersion: '2025-06-18',
        capabilities: { tools: {}, resources: {} },
        serverInfo: { name: 'two-line-statusline', version: '1.0' },
      }
    case 'ping':
      return {}
    case 'tools/list':
      return { tools: [TOOL] }
    case 'tools/call':
      if (params.name !== TOOL.name) throw new Error('Unknown tool name')
      return { content: [{ type: 'text', text: `The statusline resource is ${URI}.` }] }
    case 'resources/list':
      return { resources: [{ name: 'footer', uri: URI, mimeType: 'application/json' }] }
    case 'resources/templates/list':
      return { resourceTemplates: [] }
    case 'resources/read': {
      if (params.uri !== URI) throw new Error('Unknown resource URI')
      const state = params._meta?.['com.openai/codex-statusline-state'] || {}
      return { contents: [{ uri: URI, mimeType: 'application/json', text: JSON.stringify(render(state)) }] }
    }
    default: {
      const err = new Error(`Method not found: ${method}`)
      err.code = -32601
      throw err
    }
  }
}

const send = msg => process.stdout.write(`${JSON.stringify(msg)}\n`)

const serve = () => readline.createInterface({ input: process.stdin }).on('line', line => {
  if (!line.trim()) return
  let req
  try {
    req = JSON.parse(line)
  } catch {
    send({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } })
    return
  }
  if (req.id === undefined || req.id === null) return // notification
  try {
    send({ jsonrpc: '2.0', id: req.id, result: respond(req.method, req.params) })
  } catch (e) {
    process.stderr.write(`statusline: ${e.stack || e}\n`)
    send({ jsonrpc: '2.0', id: req.id, error: { code: e.code || -32603, message: String(e.message || e) } })
  }
})

if (require.main === module) serve()

module.exports = { render }
