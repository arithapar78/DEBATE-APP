const $ = id => document.getElementById(id)
const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
function grab() {
  const meta = (...names) => { for (const n of names) { const v = document.querySelector(`meta[name="${n}"],meta[property="${n}"]`)?.content; if (v) return v } return '' }
  let ld = {}
  for (const s of document.querySelectorAll('script[type="application/ld+json"]')) {
    try { const j = JSON.parse(s.textContent); const list = [j, ...(Array.isArray(j) ? j : []), ...(j['@graph'] ?? [])]; const a = list.find(x => x && (x.datePublished || x.author)); if (a) { ld = a; break } } catch { /* malformed */ }
  }
  const author = [].concat(ld.author ?? []).map(a => (typeof a === 'string' ? a : a?.name)).filter(Boolean).join(', ')
  return { text: String(window.getSelection()), title: ld.headline || meta('og:title', 'citation_title') || document.title, author: author || meta('author', 'citation_author', 'article:author'), date: (ld.datePublished || meta('article:published_time', 'citation_publication_date', 'date')).slice(0, 10), source: ld.publisher?.name || meta('og:site_name', 'citation_journal_title') || location.hostname, url: location.href }
}
chrome.tabs.query({ active: true, currentWindow: true }).then(async ([tab]) => {
  try {
    const [{ result }] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: grab })
    for (const k of ['title', 'author', 'date', 'source', 'url']) $(k).value = result[k] ?? ''
    $('body').innerHTML = result.text.split(/\n+/).filter(Boolean).map(p => `<p>${esc(p)}</p>`).join('')
    if (!result.text) $('status').textContent = 'Select text on the article first, then reopen.'
  } catch { $('status').textContent = 'This page does not allow extensions to read it.' }
})
for (const [id, cmd, arg] of [['u', 'underline'], ['h', 'hiliteColor', '#1d4ed8'], ['b', 'bold']]) {
  $(id).onmousedown = e => e.preventDefault()
  $(id).onclick = () => document.execCommand(cmd, false, arg)
}
function card() {
  const body = $('body').innerHTML.replace(/<span style="background-color:[^"]*">(.*?)<\/span>/g, '<mark>$1</mark>')
  const v = k => $(k).value.trim()
  const short = v('author') ? `${v('author').split(',')[0].split(' ').pop()} ${v('date').slice(2, 4)}`.trim() : ''
  const cite = [short, [v('author'), v('date'), v('title') && `“${v('title')}”`, v('source'), v('url')].filter(Boolean).join(', ')].filter(Boolean).join(' ')
  return { tag: v('tag'), cite, author: v('author'), date: v('date'), source: v('source'), url: v('url'), body }
}
const ready = () => { if ($('tag').value.trim() && $('body').textContent.trim()) return true; $('status').textContent = 'Add a tag and select some text.'; return false }
$('save').onclick = async () => {
  if (!ready()) return
  const { queue = [] } = await chrome.storage.local.get('queue')
  await chrome.storage.local.set({ queue: [...queue, card()] })
  $('status').textContent = 'Queued. It appears in your library when Outweigh is open.'
}
$('copy').onclick = async () => {
  if (!ready()) return
  const c = card()
  const html = `<h4>${esc(c.tag)}</h4><p><b>${esc(c.cite)}</b></p>${c.body}`
  await navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([html], { type: 'text/html' }), 'text/plain': new Blob([`${c.tag}\n${c.cite}\n\n${$('body').innerText}`], { type: 'text/plain' }) })])
  $('status').textContent = 'Copied.'
}
