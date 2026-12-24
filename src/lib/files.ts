import { clean } from './cards'
import { esc } from './util'
export const MAX_FILE = 15 * 1024 * 1024

/** .docx / .pdf / .txt / .html -> sanitized HTML. */
export async function fileToHtml(f: File): Promise<string> {
  if (f.size > MAX_FILE) throw new Error(`${f.name} is over 15 MB.`)
  const n = f.name.toLowerCase()
  if (n.endsWith('.docx')) {
    const mammoth = (await import('mammoth')).default
    const r = await mammoth.convertToHtml({ arrayBuffer: await f.arrayBuffer() }, {
      styleMap: ['u => u', 'highlight => mark', "r[style-name='Style Underline'] => u", "r[style-name='Underline'] => u", "r[style-name='Emphasis'] => strong", "p[style-name='Tag'] => h4:fresh"],
      convertImage: mammoth.images.imgElement(async () => ({ src: '' })),
    })
    return clean(r.value)
  }
  if (n.endsWith('.pdf')) {
    const pdf = await import('pdfjs-dist')
    pdf.GlobalWorkerOptions.workerSrc = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default
    const task = pdf.getDocument({ data: await f.arrayBuffer() }); const d = await task.promise
    let out = ''
    for (let p = 1; p <= Math.min(d.numPages, 200); p++) {
      const items = (await (await d.getPage(p)).getTextContent()).items
      const text = items.map(i => ('str' in i ? i.str + (i.hasEOL ? '\n' : '') : '')).join('')
      out += text.split(/\n\s*\n|\n(?=[A-Z0-9])/).map(x => `<p>${esc(x.replace(/\n/g, ' ').trim())}</p>`).join('')
    }
    await task.destroy()
    return clean(out)
  }
  if (/\.html?$/.test(n)) return clean(await f.text())
  if (/\.(txt|md)$/.test(n)) return (await f.text()).split(/\n+/).map(l => { const h = /^(#{1,4})\s+(.*)/.exec(l); return h ? `<h${h[1].length}>${esc(h[2])}</h${h[1].length}>` : `<p>${esc(l)}</p>` }).join('')
  throw new Error('Supported files: .docx, .pdf, .txt, .md, .html')
}

export async function htmlToDocx(title: string, html: string): Promise<Blob> {
  const { Document, Packer, Paragraph, TextRun, HeadingLevel } = await import('docx')
  const dom = new DOMParser().parseFromString(clean(html), 'text/html')
  type F = { bold?: boolean; italics?: boolean; underline?: object; highlight?: 'cyan' }
  const runs = (n: Node, f: F): InstanceType<typeof TextRun>[] => {
    if (n.nodeType === 3) return [new TextRun({ text: n.textContent ?? '', ...f })]
    const t = (n as Element).tagName
    if (t === 'BR') return [new TextRun({ break: 1 })]
    const g: F = { ...f, ...(t === 'B' || t === 'STRONG' ? { bold: true } : {}), ...(t === 'I' || t === 'EM' ? { italics: true } : {}), ...(t === 'U' ? { underline: {} } : {}), ...(t === 'MARK' ? { highlight: 'cyan' as const } : {}) }
    return Array.from(n.childNodes).flatMap(c => runs(c, g))
  }
  const heads = [HeadingLevel.HEADING_1, HeadingLevel.HEADING_2, HeadingLevel.HEADING_3, HeadingLevel.HEADING_4]
  const blocks = Array.from(dom.body.querySelectorAll('h1,h2,h3,h4,h5,p,li')).filter(e => !(e.tagName === 'P' && e.closest('li')))
  const children = blocks.map(e => {
    const h = /^H(\d)/.exec(e.tagName)
    return new Paragraph({ heading: h ? heads[Math.min(+h[1], 4) - 1] : undefined, bullet: e.tagName === 'LI' ? { level: 0 } : undefined, children: runs(e, {}) })
  })
  return Packer.toBlob(new Document({ title, sections: [{ children }] }))
}
export function printHtml(title: string, html: string) {
  let el = document.getElementById('print-root')
  if (!el) { el = document.createElement('div'); el.id = 'print-root'; document.body.appendChild(el) }
  el.innerHTML = `<h1>${esc(title)}</h1>${clean(html)}`
  window.print()
}
export async function copyRich(html: string, text: string) {
  if (typeof ClipboardItem !== 'undefined') await navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([html], { type: 'text/html' }), 'text/plain': new Blob([text], { type: 'text/plain' }) })])
  else await navigator.clipboard.writeText(text)
}
