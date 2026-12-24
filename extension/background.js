// Read-only proxy to openCaselist using the sign-in you already have on opencaselist.com.
const ALLOWED = /^(caselists(\/[^?#]*)?(\?[^#]*)?|search\?[^#]*|download\?path=[^#&]*)$/
chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (sender.id !== chrome.runtime.id || msg?.type !== 'oc') return
  const path = String(msg.path)
  if (!ALLOWED.test(path) || path.includes('..')) { reply({ status: 400, body: '' }); return }
  fetch(`https://api.opencaselist.com/v1/${path}`, { credentials: 'include' }).then(async r => {
    if (path.startsWith('download')) {
      const bytes = new Uint8Array(await r.arrayBuffer())
      let bin = ''
      for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
      reply({ status: r.status, body: btoa(bin), base64: true })
    } else reply({ status: r.status, body: await r.text() })
  }).catch(() => reply({ status: 502, body: '' }))
  return true
})
