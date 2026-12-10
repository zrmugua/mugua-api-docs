import path from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { LinkSimpleIcon } from '@phosphor-icons/react/dist/ssr'
import { createMarkdownRenderer } from 'vitepress'
import { parse as parseYaml } from 'yaml'
import siteConfig from '../../../docs/.vitepress/config.js'

const sources = import.meta.glob('../../../docs/**/*.md', { query: '?raw', import: 'default', eager: true })

export const site = siteConfig.sitemap.hostname.replace(/\/+$/, '')
export const siteName = siteConfig.title
export const defaultDescription = siteConfig.description
export const theme = siteConfig.themeConfig
export const consoleUrl = theme.nav.find((item) => item.text === '控制台').link
export const qqUrl = theme.nav.find((item) => item.text === 'QQ 用户群').link
export const sidebar = theme.sidebar
export const pageOrder = sidebar.flatMap((group) => group.items.map((item) => ({ ...item, group: group.text })))
export const docHref = (link) => (link === '/' ? '/' : link.replace(/\.html$/, '') + '.html')

const anchorIcon = renderToStaticMarkup(createElement(LinkSimpleIcon, { size: 16, 'aria-hidden': true }))
const widgets = new Set(['EndpointCopy', 'BillingCalculator', 'ConfigFill'])
const languageNames = { bash: 'Bash', sh: 'Shell', powershell: 'PowerShell', json: 'JSON', js: 'JavaScript', javascript: 'JavaScript', python: 'Python', toml: 'TOML', http: 'HTTP', text: '文本' }

let rendererPromise
const getRenderer = () => (rendererPromise ??= createMarkdownRenderer(path.resolve(process.cwd(), '../docs')))

const decode = (value) => value
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
  .replace(/&#8203;/g, '').replace(/&amp;/g, '&')
export const plainText = (html) => decode(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim()

function splitFrontmatter(raw) {
  const text = raw.replace(/^﻿/, '').replace(/\r\n/g, '\n')
  const match = text.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/)
  return match ? { data: parseYaml(match[1]) ?? {}, body: match[2] } : { data: {}, body: text }
}

// Split on top-level "## " lines, ignoring anything inside fenced code.
function splitSections(body) {
  const blocks = [[]]
  let fenced = false
  for (const line of body.trim().split('\n')) {
    if (/^```/.test(line)) fenced = !fenced
    if (!fenced && /^## /.test(line)) blocks.push([])
    blocks.at(-1).push(line)
  }
  return blocks.map((lines) => lines.join('\n'))
}

// Turn markdown into ordered parts: rendered html, code examples, or interactive widgets.
function tokenize(markdown) {
  const parts = []
  const lines = markdown.split('\n')
  let text = []
  const flush = () => { if (text.join('').trim()) parts.push({ type: 'html', markdown: text.join('\n') }); text = [] }
  const readFence = (start) => {
    const [, lang, label] = lines[start].match(/^```(\S*)(?:\s+\[([^\]]+)])?/)
    let end = start + 1
    while (end < lines.length && !/^```\s*$/.test(lines[end])) end++
    return { end, fence: { lang: lang || 'text', label: label || languageNames[lang] || lang || '代码', code: lines.slice(start + 1, end).join('\n') } }
  }
  for (let index = 0; index < lines.length; index++) {
    const line = lines[index]
    const widget = line.match(/^<(\w+)\b([^>]*)\/>\s*$/)
    if (/^::: *code-group/.test(line)) {
      flush()
      const examples = []
      index++
      while (index < lines.length && !/^:::\s*$/.test(lines[index])) {
        if (/^```/.test(lines[index])) {
          const { end, fence } = readFence(index)
          examples.push(fence)
          index = end
        }
        index++
      }
      parts.push({ type: 'code', examples })
    } else if (/^```/.test(line)) {
      flush()
      const { end, fence } = readFence(index)
      parts.push({ type: 'code', examples: [fence] })
      index = end
    } else if (widget && widgets.has(widget[1])) {
      flush()
      const props = Object.fromEntries(Array.from(widget[2].matchAll(/(\w+)="([^"]*)"/g), ([, key, value]) => [key, value]))
      parts.push({ type: 'widget', name: widget[1], props })
    } else {
      text.push(line)
    }
  }
  flush()
  return parts
}

async function renderParts(markdown) {
  const renderer = await getRenderer()
  return Promise.all(tokenize(markdown).map(async (part) => {
    if (part.type === 'widget') return part
    if (part.type === 'code') {
      const examples = await Promise.all(part.examples.map(async (example, index) => {
        const html = await renderer.renderAsync('```' + example.lang + '\n' + example.code + '\n```\n')
        return { value: String(index), label: example.label, code: example.code, html: html.match(/<pre\b[\s\S]*?<\/pre>/)[0] }
      }))
      return { type: 'code', examples }
    }
    let html = await renderer.renderAsync(part.markdown)
    html = html
      .replace(/<table\b[\s\S]*?<\/table>/g, '<div class="table-wrap">$&</div>')
      .replace(/<h3 id="([^"]+)"([^>]*)>([\s\S]*?)\s*<a class="header-anchor"[^>]*>[\s\S]*?<\/a><\/h3>/g, (_, id, attrs, inner) => {
        const title = plainText(inner)
        return `<h3 id="${id}"${attrs}>${inner}<a class="heading-anchor" href="#${id}" aria-label="链接到本节：${title}">${anchorIcon}</a></h3>`
      })
    return { type: 'html', html }
  }))
}

const isPlainParagraph = (block) => block.trim() && !/^(```|<|\||[-*+] |\d+\. |:::|>|#)/.test(block.trim())

export function cleanForAi(markdown) {
  return markdown
    .replace(/^<(?:EndpointCopy|BillingCalculator|ConfigFill|HomePortal)\b[^>]*\/>\s*$/gm, '')
    .replace(/^:::\s*code-group\s*$/gm, '')
    .replace(/^:::\s*$/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

async function buildPage(route, raw) {
  const renderer = await getRenderer()
  const { data, body } = splitFrontmatter(raw)
  const [intro, ...sectionSources] = splitSections(body)
  const introLines = intro.split('\n')
  const titleIndex = introLines.findIndex((line) => /^# /.test(line))
  const title = titleIndex >= 0 ? introLines[titleIndex].slice(2).trim() : data.title || siteName
  const introBlocks = introLines.slice(titleIndex + 1).join('\n').trim().split(/\n\s*\n/)
  const leadCount = introBlocks.findIndex((block) => !isPlainParagraph(block))
  const descriptionBlocks = leadCount < 0 ? introBlocks : introBlocks.slice(0, leadCount)
  const leadBlocks = leadCount < 0 ? [] : introBlocks.slice(leadCount)
  const lead = leadBlocks.length ? await renderParts(leadBlocks.join('\n\n')) : []
  const chapters = []
  for (const sectionSource of sectionSources) {
    const [headingLine, ...lines] = sectionSource.split('\n')
    const headingHtml = await renderer.renderAsync(headingLine)
    const [, id, inner] = headingHtml.match(/<h2 id="([^"]+)"[^>]*>([\s\S]*?)\s*<a class="header-anchor"/)
    const chapterTitle = plainText(inner)
    chapters.push({ id, title: chapterTitle, titleHtml: inner, parts: await renderParts(lines.join('\n')) })
  }

  const order = pageOrder.findIndex((item) => item.link === '/' + route)
  const descriptionMarkdown = descriptionBlocks.join('\n\n')
  return {
    route,
    href: '/' + route + '.html',
    title,
    group: pageOrder[order]?.group,
    navTitle: pageOrder[order]?.text ?? title,
    description: data.description || defaultDescription,
    lastVerified: data.lastVerified ? String(data.lastVerified) : null,
    descriptionHtml: descriptionMarkdown.trim() ? await renderer.renderAsync(descriptionMarkdown) : '',
    lead,
    chapters,
    outline: chapters.flatMap((chapter) => [
      { id: chapter.id, title: chapter.title, level: 2 },
      ...chapter.parts.flatMap((part) => Array.from(part.html?.matchAll(/<h3 id="([^"]+)"[^>]*>([\s\S]*?)<a class="heading-anchor"/g) ?? [], ([, id, inner]) => ({ id, title: plainText(inner), level: 3 })))
    ]),
    prev: order > 0 ? pageOrder[order - 1] : null,
    next: order >= 0 && order < pageOrder.length - 1 ? pageOrder[order + 1] : null,
    aiText: [`原文：${site}/${route}.html`, '控制台与主站：https://api.mugua.link | 备用线路（CF 站）：https://api.668851.xyz', '', cleanForAi(body)].join('\n')
  }
}

let pagesPromise
export function getPages() {
  pagesPromise ??= Promise.all(Object.entries(sources)
    .map(([file, raw]) => [file.replace(/^.*?\/docs\//, '').replace(/\.md$/, ''), raw])
    .filter(([route]) => route !== 'index')
    .map(([route, raw]) => buildPage(route, raw)))
    .then((pages) => pages.sort((a, b) => indexOf(a) - indexOf(b)))
  return pagesPromise
}
const indexOf = (page) => {
  const index = pageOrder.findIndex((item) => item.link === '/' + page.route)
  return index < 0 ? Infinity : index
}

export function getHome() {
  const raw = Object.entries(sources).find(([file]) => /\/docs\/index\.md$/.test(file))[1]
  return splitFrontmatter(raw).data
}
