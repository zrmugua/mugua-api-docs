import { getPages, plainText } from '../lib/content.js'

// One entry per page and per h2/h3 section, with the section's plain text for full-text matching.
export async function GET() {
  const pages = await getPages()
  const entries = []
  for (const page of pages) {
    const crumbs = [page.group ?? '文档']
    const leadText = page.lead.map((part) => part.html ? plainText(part.html) : '').join(' ')
    entries.push({ kind: 'page', title: page.navTitle, crumbs, href: page.href, text: (page.description + ' ' + leadText).trim() })
    for (const chapter of page.chapters) {
      let current = { kind: 'section', title: chapter.title, crumbs: [...crumbs, page.navTitle], href: page.href + '#' + chapter.id, text: '' }
      entries.push(current)
      for (const part of chapter.parts) {
        if (part.type === 'code') {
          current.text += ' ' + part.examples.map((example) => example.code).join(' ')
          continue
        }
        if (!part.html) continue
        // Split the html at h3 boundaries so each subsection becomes its own entry.
        const pieces = part.html.split(/(?=<h3 id=")/)
        for (const piece of pieces) {
          const h3 = piece.match(/^<h3 id="([^"]+)"[^>]*>([\s\S]*?)<a class="heading-anchor"/)
          if (h3) {
            current = { kind: 'section', title: plainText(h3[2]), crumbs: [...crumbs, page.navTitle, chapter.title], href: page.href + '#' + h3[1], text: '' }
            entries.push(current)
            current.text += ' ' + plainText(piece.replace(/^<h3[\s\S]*?<\/h3>/, ''))
          } else {
            current.text += ' ' + plainText(piece)
          }
        }
      }
    }
  }
  for (const entry of entries) entry.text = entry.text.replace(/\s+/g, ' ').trim()
  return new Response(JSON.stringify(entries), { headers: { 'Content-Type': 'application/json; charset=utf-8' } })
}
