import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import JSZip from 'jszip'
const zip = new JSZip()
for (const f of readdirSync('extension')) zip.file(`outweigh-extension/${f}`, readFileSync(`extension/${f}`))
writeFileSync('public/outweigh-extension.zip', await zip.generateAsync({ type: 'nodebuffer' }))
