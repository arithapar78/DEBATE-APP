// Runs only on the Outweigh site. Relays openCaselist reads and delivers saved cards.
const post = data => window.postMessage({ source: 'outweigh-ext', ...data }, location.origin)
async function sendCards() {
  const { queue = [] } = await chrome.storage.local.get('queue')
  if (queue.length) post({ type: 'cards', cards: queue })
}
window.addEventListener('message', async e => {
  if (e.source !== window || e.origin !== location.origin || e.data?.source !== 'outweigh-app') return
  const m = e.data
  if (m.type === 'ping') post({ type: 'ready' })
  if (m.type === 'want-cards') sendCards()
  if (m.type === 'cards-saved') chrome.storage.local.set({ queue: [] })
  if (m.type === 'oc') chrome.runtime.sendMessage({ type: 'oc', path: m.path }, r => post({ type: 'oc-result', id: m.id, ...(r ?? { status: 502, body: '' }) }))
})
chrome.storage.onChanged.addListener(c => { if (c.queue?.newValue?.length) sendCards() })
post({ type: 'ready' })
