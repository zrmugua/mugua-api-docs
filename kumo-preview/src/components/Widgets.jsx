import { useMemo, useRef, useState } from 'react'
import { CheckIcon, CopySimpleIcon, EyeIcon, EyeSlashIcon } from '@phosphor-icons/react'
import { Button } from '@cloudflare/kumo/components/button'
import { Input } from '@cloudflare/kumo/components/input'
import { Tabs } from '@cloudflare/kumo/components/tabs'

const routes = [
  { value: 'main', label: '主站（推荐）', short: '主站', host: 'https://api.mugua.link', note: '境内境外独立加速' },
  { value: 'cf', label: 'CF 站（备用）', short: 'CF 站', host: 'https://api.668851.xyz', note: 'Cloudflare 全球加速' }
]

function useCopy() {
  const [copied, setCopied] = useState(false)
  const timer = useRef(0)
  async function copy(text) {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      clearTimeout(timer.current)
      timer.current = setTimeout(() => setCopied(false), 1800)
    } catch {
      setCopied(false)
    }
  }
  return [copied, copy]
}

function Choice({ label, items, value, onChange }) {
  return (
    <div className="widget-choice" role="group" aria-label={label}>
      <Tabs tabs={items.map(({ value, label }) => ({ value, label }))} value={value} onValueChange={onChange} variant="segmented" size="sm" />
    </div>
  )
}

function WidgetHead({ title, sub, children }) {
  return (
    <div className="widget-head">
      <div>
        <p className="widget-title">{title}</p>
        <p className="widget-sub">{sub}</p>
      </div>
      {children}
    </div>
  )
}

const protocols = [
  { value: 'openai', label: 'OpenAI 兼容', suffix: '/v1', sample: 'POST /v1/chat/completions · /v1/responses', tip: '适用于 OpenAI SDK、Codex、OpenCode、OpenClaw 与图片生成。' },
  { value: 'anthropic', label: 'Claude Code / Anthropic', suffix: '', sample: 'POST /v1/messages', tip: '填站点根地址，工具与 Anthropic 官方 SDK 会自动拼接 /v1/messages。' }
]

export function EndpointCopy({ compact = false }) {
  const [routeId, setRouteId] = useState('main')
  const [protocolId, setProtocolId] = useState('openai')
  const [copied, copy] = useCopy()
  const route = routes.find((item) => item.value === routeId)
  const protocol = protocols.find((item) => item.value === protocolId)
  const baseUrl = route.host + protocol.suffix
  return (
    <div className={'widget' + (compact ? ' widget-compact' : '')}>
      <WidgetHead title="接入地址与线路速查" sub="主站与 CF 站共用账号和令牌，切换线路只需替换域名。" />
      <div className="widget-controls">
        <Choice label="选择协议" items={protocols} value={protocolId} onChange={setProtocolId} />
        <Choice label="选择线路" items={routes} value={routeId} onChange={setRouteId} />
      </div>
      <div className="widget-copy-bar">
        <div className="widget-url">
          <span>Base URL</span>
          <code>{baseUrl}</code>
        </div>
        <Button variant="primary" size="sm" icon={copied ? CheckIcon : CopySimpleIcon} onClick={() => copy(baseUrl)}>
          {copied ? '已复制' : '复制地址'}
        </Button>
      </div>
      <div className="widget-foot">
        <span>{protocol.tip}</span>
        <span className="widget-meta">{route.note} · {protocol.sample}</span>
      </div>
      <span className="sr-only" role="status">{copied ? '地址已复制' : ''}</span>
    </div>
  )
}

const RATE_CNY_PER_USD = 0.5
const REF_EXCHANGE = 7.3
const fmt = (value, digits = 2) => Number.isFinite(value) ? String(Number(value.toFixed(digits))) : '0'
const safe = (value) => { const number = Number(value); return Number.isFinite(number) && number >= 0 ? number : 0 }

function NumberField({ label, value, onChange, presets, format, step }) {
  return (
    <div className="widget-field">
      <Input label={label} type="number" min="0" step={step} inputMode="decimal" value={value} onChange={(event) => onChange(event.target.value)} />
      <div className="widget-chips">
        {presets.map((preset) => (
          <button key={preset} type="button" className="widget-chip" aria-pressed={safe(value) === preset} onClick={() => onChange(String(preset))}>
            {format(preset)}
          </button>
        ))}
      </div>
    </div>
  )
}

function Stat({ label, value, note }) {
  return (
    <div className="widget-stat">
      <span className="widget-stat-label">{label}</span>
      <strong>{value}</strong>
      <span className="widget-stat-note">{note}</span>
    </div>
  )
}

export function BillingCalculator() {
  const [mode, setMode] = useState('price')
  const [officialUsd, setOfficialUsd] = useState('3')
  const [groupRatio, setGroupRatio] = useState('1')
  const [topupCny, setTopupCny] = useState('50')
  const official = safe(officialUsd)
  const ratio = safe(groupRatio)
  const topup = safe(topupCny)
  return (
    <div className="widget">
      <WidgetHead title="计费与等效倍率换算" sub="按本站 0.5 元 = 1 美元额度实时换算，实际单价以控制台模型广场为准。">
        <Choice label="换算模式" items={[{ value: 'price', label: '单价与倍率' }, { value: 'topup', label: '充值额度' }]} value={mode} onChange={setMode} />
      </WidgetHead>
      {mode === 'price' ? (
        <div className="widget-calc">
          <div className="widget-inputs">
            <NumberField label="官方价格（美元 / 1M tokens）" value={officialUsd} onChange={setOfficialUsd} presets={[0.5, 2, 3, 5, 15]} format={(v) => '$' + v} step="0.1" />
            <NumberField label="控制台分组倍率" value={groupRatio} onChange={setGroupRatio} presets={[0.3, 0.5, 0.8, 1, 2.4]} format={(v) => v + 'x'} step="0.1" />
          </div>
          <div className="widget-stats" aria-live="polite">
            <Stat label="本站实际成本" value={'¥' + fmt(official * ratio * RATE_CNY_PER_USD, 3)} note="每 1M tokens（美元额度 × 0.5）" />
            <Stat label="等效常规站倍率" value={fmt(ratio * RATE_CNY_PER_USD) + 'x'} note="折合 1 元 = 1 美元额度站点" />
            <Stat label="相对官价参考" value={fmt((ratio * RATE_CNY_PER_USD / REF_EXCHANGE) * 100, 1) + '%'} note={`按 1 美元 ≈ ¥${REF_EXCHANGE} 估算`} />
          </div>
        </div>
      ) : (
        <div className="widget-calc">
          <div className="widget-inputs">
            <NumberField label="充值金额（人民币元）" value={topupCny} onChange={setTopupCny} presets={[10, 50, 100, 500]} format={(v) => '¥' + v} step="10" />
          </div>
          <div className="widget-stats widget-stats-2" aria-live="polite">
            <Stat label="实付人民币" value={'¥' + fmt(topup)} note="按量计费，无月费订阅" />
            <Stat label="到账美元额度" value={'$' + fmt(topup / RATE_CNY_PER_USD)} note="0.5 元人民币 = 1 美元额度" />
          </div>
        </div>
      )}
    </div>
  )
}

const fileHints = {
  'claude-code': '~/.claude/settings.json（Windows: %USERPROFILE%\\.claude\\settings.json）',
  codex: '~/.codex/config.toml（Windows: %USERPROFILE%\\.codex\\config.toml）',
  opencode: '~/.config/opencode/opencode.json（Windows: %USERPROFILE%\\.config\\opencode\\opencode.json）',
  openclaw: '~/.openclaw/openclaw.json（Windows: %USERPROFILE%\\.openclaw\\openclaw.json）'
}
const opencodePkgs = [
  { value: '@ai-sdk/openai-compatible', label: 'Chat Completions' },
  { value: '@ai-sdk/openai', label: 'Responses' },
  { value: '@ai-sdk/anthropic', label: 'Anthropic Messages' }
]
const openclawApis = [
  { value: 'openai-responses', label: 'Responses' },
  { value: 'openai-completions', label: 'Chat Completions' }
]

function generate(tool, { host, model, token, opencodePkg, openclawApi }) {
  if (tool === 'claude-code') {
    return JSON.stringify({ env: { ANTHROPIC_BASE_URL: host, ANTHROPIC_AUTH_TOKEN: token, ANTHROPIC_DEFAULT_OPUS_MODEL: model, ANTHROPIC_DEFAULT_SONNET_MODEL: model, ANTHROPIC_DEFAULT_HAIKU_MODEL: model } }, null, 2)
  }
  if (tool === 'codex') {
    return ['model_provider = "mugua"', `model = ${JSON.stringify(model)}`, '', '[model_providers.mugua]', 'name = "木瓜 API"', `base_url = "${host}/v1"`, 'env_key = "MUGUA_API_KEY"', 'wire_api = "responses"'].join('\n')
  }
  if (tool === 'opencode') {
    return JSON.stringify({
      $schema: 'https://opencode.ai/config.json',
      model: `mugua/${model}`,
      provider: { mugua: { npm: opencodePkg, name: '木瓜 API', options: { baseURL: `${host}/v1`, apiKey: '{env:MUGUA_API_KEY}' }, models: { [model]: { name: model, limit: { context: 200000, output: 32000 } } } } }
    }, null, 2)
  }
  return JSON.stringify({
    models: { mode: 'merge', providers: { mugua: { baseUrl: `${host}/v1`, apiKey: '${MUGUA_API_KEY}', api: openclawApi, models: [{ id: model, name: model, reasoning: false, input: ['text', 'image'], contextWindow: 200000, maxTokens: 32000 }] } } },
    agents: { defaults: { model: { primary: `mugua/${model}` } } }
  }, null, 2)
}

export function ConfigFill({ tool }) {
  const [routeId, setRouteId] = useState('main')
  const [modelInput, setModelInput] = useState('')
  const [tokenInput, setTokenInput] = useState('')
  const [showToken, setShowToken] = useState(false)
  const [opencodePkg, setOpencodePkg] = useState(opencodePkgs[0].value)
  const [openclawApi, setOpenclawApi] = useState(openclawApis[0].value)
  const [copied, copy] = useCopy()
  const directToken = tool === 'claude-code'
  const config = useMemo(() => generate(tool, {
    host: routes.find((item) => item.value === routeId).host,
    model: modelInput.trim() || 'your-model-id',
    token: tokenInput.trim() || 'your-api-key',
    opencodePkg,
    openclawApi
  }), [tool, routeId, modelInput, tokenInput, opencodePkg, openclawApi])

  function reset() {
    setRouteId('main'); setModelInput(''); setTokenInput(''); setOpencodePkg(opencodePkgs[0].value); setOpenclawApi(openclawApis[0].value)
  }

  return (
    <div className="widget">
      <WidgetHead title="快捷生成配置" sub="填入模型 ID 并选好线路，直接复制可用片段。仅在当前浏览器内存中替换，不保存、不上传。">
        <Button variant="ghost" size="sm" onClick={reset}>重置</Button>
      </WidgetHead>
      <div className="widget-controls">
        <Choice label="选择线路" items={routes.map(({ value, short }) => ({ value, label: short }))} value={routeId} onChange={setRouteId} />
        {tool === 'opencode' && <Choice label="选择协议包" items={opencodePkgs} value={opencodePkg} onChange={setOpencodePkg} />}
        {tool === 'openclaw' && <Choice label="选择接口协议" items={openclawApis} value={openclawApi} onChange={setOpenclawApi} />}
      </div>
      <div className="widget-inputs">
        <Input label="模型 ID（从模型广场复制）" value={modelInput} onChange={(event) => setModelInput(event.target.value)} placeholder="留空保持 your-model-id" autoComplete="off" spellCheck={false} passwordManagerIgnore />
        {directToken && (
          <div className="widget-secret">
            <Input label="令牌（可选，留空保持 your-api-key）" type={showToken ? 'text' : 'password'} value={tokenInput} onChange={(event) => setTokenInput(event.target.value)} placeholder="sk-..." autoComplete="off" spellCheck={false} passwordManagerIgnore />
            <Button variant="ghost" size="sm" shape="square" icon={showToken ? EyeSlashIcon : EyeIcon} aria-label={showToken ? '隐藏令牌' : '显示令牌'} onClick={() => setShowToken((value) => !value)} />
          </div>
        )}
      </div>
      <div className="widget-code">
        <div className="widget-code-head">
          <span>{fileHints[tool]}</span>
          <Button variant="primary" size="sm" icon={copied ? CheckIcon : CopySimpleIcon} onClick={() => copy(config)}>{copied ? '已复制' : '复制配置'}</Button>
        </div>
        <pre><code>{config}</code></pre>
      </div>
      {!directToken && <p className="widget-note">该工具通过环境变量 <code>MUGUA_API_KEY</code> 读取令牌，避免把密钥写死在配置文件里；请按下方步骤先设置环境变量。</p>}
      <span className="sr-only" role="status">{copied ? '配置已复制' : ''}</span>
    </div>
  )
}
