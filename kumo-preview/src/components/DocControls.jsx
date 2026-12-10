import { useEffect, useRef, useState } from 'react'
import { CaretDownIcon, CheckIcon, CopySimpleIcon, DesktopIcon, MagnifyingGlassIcon, MoonIcon, SunIcon } from '@phosphor-icons/react'
import { Button } from '@cloudflare/kumo/components/button'
import { CommandPalette } from '@cloudflare/kumo/components/command-palette'
import { DropdownMenu } from '@cloudflare/kumo/components/dropdown'
import { TableOfContents } from '@cloudflare/kumo/components/table-of-contents'

const modes = [
  { value: 'light', label: '浅色', icon: SunIcon },
  { value: 'dark', label: '深色', icon: MoonIcon },
  { value: 'system', label: '跟随系统', icon: DesktopIcon }
]

export function ThemeMenu() {
  const [mode, setMode] = useState('system')

  useEffect(() => {
    try { setMode(localStorage.getItem('mugua-docs-mode') || 'system') } catch {}
    const sync = (event) => setMode(event.detail)
    window.addEventListener('mugua:theme-change', sync)
    return () => window.removeEventListener('mugua:theme-change', sync)
  }, [])

  useEffect(() => {
    const media = matchMedia('(prefers-color-scheme: dark)')
    const update = () => {
      document.documentElement.dataset.mode = mode === 'system' ? (media.matches ? 'dark' : 'light') : mode
    }
    update()
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [mode])

  function changeMode(value) {
    setMode(value)
    try { localStorage.setItem('mugua-docs-mode', value) } catch {}
    window.dispatchEvent(new CustomEvent('mugua:theme-change', { detail: value }))
  }

  const Icon = modes.find((item) => item.value === mode)?.icon || DesktopIcon
  return (
    <DropdownMenu>
      <DropdownMenu.Trigger render={<Button variant="ghost" shape="square" size="base" icon={Icon} aria-label="切换外观" />} />
      <DropdownMenu.Content align="end">
        <DropdownMenu.Group>
          <DropdownMenu.Label>外观</DropdownMenu.Label>
          {modes.map((item) => (
            <DropdownMenu.Item key={item.value} icon={item.icon} selected={mode === item.value} onClick={() => changeMode(item.value)}>
              {item.label}
            </DropdownMenu.Item>
          ))}
        </DropdownMenu.Group>
      </DropdownMenu.Content>
    </DropdownMenu>
  )
}

export function CopyPage({ text }) {
  const [status, setStatus] = useState('idle')
  const timer = useRef(0)
  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setStatus('copied')
    } catch {
      setStatus('error')
    }
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setStatus('idle'), 2000)
  }
  return (
    <div className="page-copy">
      <Button variant="secondary" size="sm" icon={status === 'copied' ? CheckIcon : CopySimpleIcon} onClick={copy} title="复制本页纯 Markdown 文本，方便直接粘贴给 AI 工具阅读">
        {status === 'copied' ? '已复制本页 Markdown' : status === 'error' ? '复制失败，请重试' : '复制本页给 AI'}
      </Button>
      <span className="sr-only" role="status">{status === 'error' ? '复制失败，可选中正文手动复制' : status === 'copied' ? '本页内容已复制' : ''}</span>
    </div>
  )
}

let indexPromise
const loadIndex = () => (indexPromise ??= fetch('/search-index.json').then((res) => res.json()).catch(() => { indexPromise = null; return [] }))

function searchEntries(entries, query) {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean)
  if (!terms.length) return entries.filter((entry) => entry.kind === 'page')
  const results = []
  for (const entry of entries) {
    const title = entry.title.toLowerCase()
    const context = (entry.crumbs.join(' ') + ' ' + entry.text).toLowerCase()
    let score = 0
    for (const term of terms) {
      if (title.includes(term)) score += title === term ? 30 : 10
      else if (context.includes(term)) score += 1
      else { score = 0; break }
    }
    if (!score) continue
    if (entry.kind === 'page') score += 2
    const lower = entry.text.toLowerCase()
    const at = terms.map((term) => lower.indexOf(term)).filter((index) => index >= 0).sort((a, b) => a - b)[0]
    const snippet = at === undefined || title.includes(terms[0])
      ? entry.text.slice(0, 60)
      : (at > 20 ? '…' : '') + entry.text.slice(Math.max(0, at - 20), at + 50)
    const titleHighlights = terms.map((term) => title.indexOf(term)).map((index, i) => index < 0 ? null : [index, index + terms[i].length - 1]).filter(Boolean)
    results.push({ ...entry, score, snippet, titleHighlights })
  }
  return results.sort((a, b) => b.score - a.score).slice(0, 40)
}

export function DocSearch() {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [entries, setEntries] = useState(null)
  const results = entries ? searchEntries(entries, query) : []

  useEffect(() => {
    const show = () => { setQuery(''); setOpen(true); loadIndex().then(setEntries) }
    const onKeyDown = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setOpen((value) => { if (!value) loadIndex().then(setEntries); return !value })
      }
    }
    document.addEventListener('keydown', onKeyDown)
    window.addEventListener('mugua:open-search', show)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('mugua:open-search', show)
    }
  }, [])

  function navigate(item, options) {
    setOpen(false)
    if (options?.newTab) window.open(item.href, '_blank', 'noopener,noreferrer')
    else window.location.assign(item.href)
  }

  return (
    <>
      <button className="search-trigger" onPointerEnter={loadIndex} onFocus={loadIndex} onClick={() => window.dispatchEvent(new Event('mugua:open-search'))}>
        <MagnifyingGlassIcon size={16} /><span>搜索文档…</span><kbd>Ctrl K</kbd>
      </button>
      <CommandPalette.Root
        open={open}
        onOpenChange={setOpen}
        items={results}
        value={query}
        onValueChange={setQuery}
        itemToStringValue={(item) => item.title}
        getSelectableItems={(values) => values}
        onSelect={navigate}
      >
        <CommandPalette.Input placeholder="搜索标题、章节和正文…" aria-label="搜索文档" />
        <CommandPalette.List>
          {entries === null && <CommandPalette.Loading>正在载入索引…</CommandPalette.Loading>}
          <CommandPalette.Results>
            {(item) => (
              <CommandPalette.ResultItem
                key={item.href}
                title={item.title}
                titleHighlights={item.titleHighlights}
                breadcrumbs={item.crumbs}
                description={query.trim() ? item.snippet : undefined}
                value={item}
                onClick={(event) => navigate(item, { newTab: event.metaKey || event.ctrlKey })}
              />
            )}
          </CommandPalette.Results>
          {entries !== null && <CommandPalette.Empty>没有找到相关结果</CommandPalette.Empty>}
        </CommandPalette.List>
        <CommandPalette.Footer><span>↑↓ 选择</span><span>Enter 打开</span><span>Esc 关闭</span></CommandPalette.Footer>
      </CommandPalette.Root>
    </>
  )
}

// The active section is the last heading that has scrolled past the sticky bars.
function useActiveSection(ids) {
  const [activeId, setActiveId] = useState(ids[0])
  const key = ids.join('|')
  useEffect(() => {
    let frame = 0
    const update = () => {
      frame = 0
      const offset = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0
      let current = ids[0]
      for (const id of ids) {
        const element = document.getElementById(id)
        if (element && element.getBoundingClientRect().top <= offset + 8) current = id
      }
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) {
        const last = ids.filter((id) => {
          const top = document.getElementById(id)?.getBoundingClientRect().top
          return top !== undefined && top < window.innerHeight
        }).pop()
        if (last && ids.indexOf(last) > ids.indexOf(current)) current = last
      }
      setActiveId(current)
    }
    const schedule = () => { if (!frame) frame = requestAnimationFrame(update) }
    update()
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)
    window.addEventListener('hashchange', schedule)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
      window.removeEventListener('hashchange', schedule)
    }
  }, [key])
  return activeId
}

export function MobileOutline({ chapters }) {
  const activeId = useActiveSection(chapters.map((item) => item.id))
  const ref = useRef(null)
  const current = chapters.find((item) => item.id === activeId)
  return (
    <details ref={ref} className="mobile-outline">
      <summary>
        <span className="mobile-outline-label">
          <span className="mobile-outline-title">本页内容</span>
          {current && <span className="mobile-outline-current">{current.title}</span>}
        </span>
        <CaretDownIcon size={13} />
      </summary>
      <ul>
        {chapters.map((item) => (
          <li key={item.id} className={item.level === 3 ? 'outline-sub' : undefined}>
            <a href={'#' + item.id} aria-current={item.id === activeId ? 'location' : undefined} onClick={() => ref.current?.removeAttribute('open')}>
              {item.title}
            </a>
          </li>
        ))}
      </ul>
    </details>
  )
}

export function DocOutline({ chapters }) {
  const activeId = useActiveSection(chapters.map((item) => item.id))
  return (
    <TableOfContents aria-label="本页内容">
      <TableOfContents.Title>本页内容</TableOfContents.Title>
      <TableOfContents.List>
        {chapters.map((item) => (
          <TableOfContents.Item key={item.id} href={'#' + item.id} active={activeId === item.id} className={item.level === 3 ? 'outline-sub' : undefined}>
            {item.title.replace(/^\d+\.\s*/, '')}
          </TableOfContents.Item>
        ))}
      </TableOfContents.List>
    </TableOfContents>
  )
}
