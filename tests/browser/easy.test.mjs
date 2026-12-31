/* easy.test.mjs: the first screen in plain words, English and Portuguese (from v0.2.3, Issues__Send #1129).
 *   [VERSION=v0.2.4] [LIVE=https://video-recorder.tool.sovereignweb.site] [AXE=…/axe.min.js] node --test tests/browser/easy.test.mjs     Chromium with a made-up camera, microphone and screen: nobody is recorded */
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFile, readdir } from 'node:fs/promises'
import path from 'node:path'
import { serve } from './serve.mjs'

const VERSION = process.env.VERSION ?? 'v0.2.4', ROOT = path.resolve(import.meta.dirname, '../../site'), HERE = path.join(ROOT, VERSION)
let browser, server, base
before(async () => {
    const { chromium } = await import('playwright').catch(() => import(path.join(execFileSync('npm', ['root', '-g']).toString().trim(), 'playwright/index.mjs')))
    if (process.env.LIVE) base = `${process.env.LIVE.replace(/\/$/, '')}/${VERSION}`; else { server = await serve(ROOT); base = `http://localhost:${server.address().port}/${VERSION}` }
    browser = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--auto-accept-this-tab-capture'] })
})
after(async () => { await browser.close(); server?.close() })

/** phone: a browser that cannot share a screen. refuse: the names of the calls that say no, and with what. */
async function visit({ at = '/', size = [1280, 800], phone = false, refuse = {}, ...o } = {}) {
    const context = await browser.newContext({ permissions: ['camera', 'microphone'], viewport: { width: size[0], height: size[1] }, ...o }), faults = [], out = []
    await context.addInitScript(({ phone, refuse }) => {
        window.__v = []; window.__tracks = []; document.addEventListener('securitypolicyviolation', e => window.__v.push(e.violatedDirective))
        if (phone) delete MediaDevices.prototype.getDisplayMedia
        for (const k of ['getUserMedia', 'getDisplayMedia']) if (navigator.mediaDevices[k]) { const f = navigator.mediaDevices[k].bind(navigator.mediaDevices); navigator.mediaDevices[k] = async c => { if (refuse[k]) throw new DOMException('no', refuse[k]); const s = await f(c); window.__tracks.push(...s.getTracks()); return s } }
    }, { phone, refuse })
    const page = await context.newPage(); page.on('pageerror', e => faults.push(e.message)); page.on('request', r => { if (!r.url().startsWith(base) && !r.url().startsWith('blob:')) out.push(r.url()) }); await page.goto(base + at); await page.waitForSelector('#vr-api', { state: 'attached' })
    return { context, page, live: () => page.evaluate(() => window.__tracks.filter(t => t.readyState === 'live').length), clean: async () => { assert.deepEqual(faults, []); assert.deepEqual(out, []); assert.deepEqual(await page.evaluate(() => window.__v), []); await context.close() } }
}
const record = async (page, kind, ms = 900) => { if (kind) await page.click(`label:has(#vr-kind-${kind})`); await page.click('#vr-go'); await page.waitForSelector('#vr-stop'); await page.waitForTimeout(ms) }
const stop = async page => { await page.click('#vr-stop'); await page.waitForSelector('.vr-easy__made .rec-btn') }

test('from the first press to the saved file: myself, my voice, my screen; nothing leaves the page, and nothing stays open', async () => {
    for (const [kind, tracks] of [['self', ['video', 'audio']], ['voice', ['audio']], ['screen', ['video', 'audio']]]) {
        const { context, page, live, clean } = await visit(); await record(page, kind)
        assert.match(await page.textContent('#vr-easy-time'), /^0:0\d$/); assert.equal(await page.evaluate(() => document.activeElement.id), 'vr-stop'); assert.equal(await page.locator('.vr-easy__video').count(), kind === 'self' ? 1 : 0)
        await stop(page); assert.equal(await live(), 0, kind); const [d] = await Promise.all([page.waitForEvent('download'), page.click('.vr-easy__made #dl-btns button')]), file = await d.path()
        const seen = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_type', '-of', 'json', file]).toString()).streams.map(s => s.codec_type); assert.deepEqual(seen.sort(), [...tracks].sort(), kind); assert.ok((await readFile(file)).length > 1000)
        assert.deepEqual(await page.locator('.vr-easy__made .rec-btn').allInnerTexts(), ['Send it', 'Save it']); await page.click('#vr-again'); assert.ok(await page.isVisible('#vr-go'), 'saved: it does not ask'); await clean()
    }
})
test('Pause stands still, Go on goes on, and a second recording asks before the first is let go', async () => {
    const { page, clean } = await visit(); await record(page, null, 1200); await page.click('#vr-pause'); assert.equal(await page.textContent('#vr-pause'), 'Go on'); await page.waitForTimeout(400); const at = await page.textContent('#vr-easy-time'); await page.waitForTimeout(1300); assert.equal(await page.textContent('#vr-easy-time'), at)
    await page.click('#vr-pause'); assert.equal(await page.textContent('#vr-pause'), 'Pause'); await stop(page); await page.click('#vr-again'); await page.waitForSelector('#vr-keep'); await page.keyboard.press('Escape'); assert.ok(await page.isVisible('.vr-easy__made'))
    let asked = 0; page.on('dialog', d => { asked++; d.dismiss() }); await page.evaluate(() => { location.href = './?lang=pt' }); await page.waitForTimeout(400); assert.equal(asked, 1, 'leaving asks too')
    await page.click('#vr-again'); await page.click('#vr-discard'); assert.ok(await page.isVisible('#vr-go')); await clean()
})
test('a no of the browser: plain words, Start again has the focus, and what was open already is closed', async () => {
    for (const [kind, refuse, words] of [['self', { getUserMedia: 'NotAllowedError' }, /did not get the camera or the microphone/], ['voice', { getUserMedia: 'NotAllowedError' }, /did not get the microphone/], ['self', { getUserMedia: 'NotFoundError' }, /No camera or no microphone/], ['voice', { getUserMedia: 'NotReadableError' }, /Another program/],
        ['screen', { getDisplayMedia: 'NotAllowedError' }, /Nothing was shared/], ['screen', { getUserMedia: 'NotAllowedError' }, /Nothing was shared, or the microphone/], ['self', { getUserMedia: 'AbortError' }, /It did not start/]]) {
        const { page, live, clean } = await visit({ refuse }); await page.click(`label:has(#vr-kind-${kind})`); await page.click('#vr-go'); await page.waitForFunction(() => document.querySelector('.vr-easy__wrong')?.textContent); assert.match(await page.textContent('.vr-easy__wrong'), words)
        assert.equal(await page.evaluate(() => document.activeElement.id), 'vr-go'); assert.equal(await page.isChecked(`#vr-kind-${kind}`), true); assert.equal(await live(), 0, 'a shared screen does not stay open when the microphone is refused'); await clean()
    }
})
for (const [what, o] of [['a phone that is turned', { size: [390, 844], phone: true, hasTouch: true, isMobile: true }], ['a camera of a computer that changes its size (#1087)', {}]]) test(`${what} while it records: the film plays to its end, in one size, and it is a film that every player knows (cl-1.send.qa, 31 December 2026)`, async () => {
    const { page, live, clean } = await visit(o)
    await page.evaluate(() => {          // a camera that gives a wide picture after 1.5 seconds, as a turned phone does
        const c = Object.assign(document.createElement('canvas'), { width: 720, height: 1280 }), p = c.getContext('2d'); let n = 0; setInterval(() => { p.fillStyle = `hsl(${n++ * 7 % 360} 80% 50%)`; p.fillRect(0, 0, c.width, c.height); p.fillStyle = '#fff'; p.fillRect(n * 9 % c.width, 50, 80, 80) }, 33)
        const real = navigator.mediaDevices.getUserMedia; navigator.mediaDevices.getUserMedia = async q => { const s = await real({ audio: true }), v = c.captureStream(30).getVideoTracks()[0]; window.__tracks.push(v); setTimeout(() => { c.width = 1280; c.height = 720 }, 2500); return new MediaStream([v, ...s.getAudioTracks()]) }
    })
    await record(page, 'self', 3500); await stop(page); assert.equal(await live(), 0); const [d] = await Promise.all([page.waitForEvent('download'), page.click('.vr-easy__made #dl-btns button')]), file = await d.path()
    const said = execFileSync('ffprobe', ['-v', 'error', '-count_frames', '-select_streams', 'v:0', '-show_entries', 'stream=codec_name,width,height,nb_read_frames:frame=width,height', '-of', 'json', file], { stdio: ['ignore', 'pipe', 'pipe'] }).toString(), { streams: [s], frames } = JSON.parse(said)
    assert.deepEqual([s.width, s.height], [720, 1280]); assert.ok(Number(s.nb_read_frames) > 60, s.nb_read_frames); assert.equal(new Set(frames.map(f => `${f.width}x${f.height}`)).size, 1); if (d.suggestedFilename().endsWith('.mp4')) assert.equal(s.codec_name, 'h264')
    const end = await page.evaluate(async () => { const v = document.querySelector('.vr-easy__made sg-video-player').shadowRoot.querySelector('video'); v.muted = true; v.currentTime = 0; const over = new Promise(ok => { v.onended = () => ok('to the end'); v.onerror = () => ok(v.error.message) }); await v.play(); return over }); assert.equal(end, 'to the end'); await clean()
})
test('see yourself first: the camera is open and nothing is recorded; Back closes it; Start goes on with the same camera and asks for nothing again (#1087)', async () => {
    const { page, live, clean } = await visit(); assert.equal(await page.isVisible('#vr-see'), true); for (const k of ['voice', 'screen']) { await page.click(`label:has(#vr-kind-${k})`); assert.equal(await page.isVisible('#vr-see'), false, k) } await page.click('label:has(#vr-kind-self)')
    const seen = () => page.waitForFunction(() => document.getElementById('vr-easy-see')?.videoWidth > 0); await page.click('#vr-see'); await seen(); assert.equal(await live(), 2); assert.ok(await page.isVisible('text=Nothing is recorded yet.')); assert.equal(await page.evaluate(() => document.activeElement.id), 'vr-go'); assert.equal(await page.locator('.vr-easy__time').count(), 0)
    await page.click('#vr-back'); assert.equal(await live(), 0, 'Back closes the camera'); assert.equal(await page.evaluate(() => document.activeElement.id), 'vr-see')
    await page.click('#vr-see'); await seen(); const asked = await page.evaluate(() => window.__tracks.length); await page.click('#vr-go'); await page.waitForSelector('#vr-stop'); await page.waitForTimeout(900); assert.equal(await page.evaluate(() => window.__tracks.length), asked, 'it does not ask again'); await stop(page); assert.equal(await live(), 0)
    const [d] = await Promise.all([page.waitForEvent('download'), page.click('.vr-easy__made #dl-btns button')]); assert.deepEqual(JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_type', '-of', 'json', await d.path()]).toString()).streams.map(s => s.codec_type).sort(), ['audio', 'video'])
    await page.click('#vr-again'); await page.click('label:has(#vr-kind-voice)'); await record(page, 'voice'); await stop(page); assert.equal(await live(), 0); await clean()
})
test('see yourself first: a no of the browser, and a camera that is pulled out, are said in plain words, and nothing stays open (#1087)', async () => {
    const a = await visit({ refuse: { getUserMedia: 'NotAllowedError' } }); await a.page.click('#vr-see'); await a.page.waitForFunction(() => document.querySelector('.vr-easy__wrong')?.textContent); assert.match(await a.page.textContent('.vr-easy__wrong'), /did not get the camera or the microphone/); assert.equal(await a.page.evaluate(() => document.activeElement.id), 'vr-go'); await a.clean()
    const { page, live, clean } = await visit(); await page.click('#vr-see'); await page.waitForSelector('#vr-easy-see'); await page.evaluate(() => { const t = window.__tracks.find(t => t.kind === 'video'); t.stop(); t.dispatchEvent(new Event('ended')) }); await page.waitForSelector('#vr-see'); assert.match(await page.textContent('.vr-easy__wrong'), /The camera or the microphone stopped/); assert.equal(await live(), 0); await record(page, 'self'); await stop(page); await clean()
})
test('the camera is taken away while it records: the page says that it ended early; and after Save it says where the film is', async () => {
    const { page, clean } = await visit(); await record(page, 'self'); await page.evaluate(() => { const t = window.__tracks.find(t => t.kind === 'video'); t.stop(); t.dispatchEvent(new Event('ended')) }); await page.waitForSelector('.vr-easy__made .rec-btn'); assert.ok(await page.isVisible('text=It ended early, because the camera stopped.')); assert.ok(await page.isVisible('text=Close this page and it is gone.'))
    await Promise.all([page.waitForEvent('download'), page.click('.vr-easy__made #dl-btns button')]); assert.ok(await page.isVisible('text=Your browser saves it with your downloads.')); assert.equal(await page.locator('text=Close this page and it is gone.').count(), 0)
    await page.click('#vr-again'); await record(page, 'self'); await stop(page); assert.equal(await page.locator('text=It ended early').count(), 0); await page.click('#vr-again'); assert.equal(await page.textContent('#vr-discard-title'), 'Discard this recording?'); await clean()
})
test('a browser that makes no WebM records the voice too', async () => {
    const { page, clean } = await visit(); if (!await page.evaluate(() => MediaRecorder.isTypeSupported('audio/mp4'))) { await clean(); return }
    await page.evaluate(() => { const f = MediaRecorder.isTypeSupported.bind(MediaRecorder); MediaRecorder.isTypeSupported = m => !m.includes('webm') && f(m) }); await record(page, 'voice'); await stop(page); const [d] = await Promise.all([page.waitForEvent('download'), page.click('.vr-easy__made #dl-btns button')]); assert.match(d.suggestedFilename(), /\.mp4$/); await clean()
})
test('where a screen cannot be shared, nothing speaks of it; where it can, the warning is in the words of that choice', async () => {
    const a = await visit({ phone: true, size: [390, 844] }); assert.equal(await a.page.locator('.vr-kind').count(), 2); assert.doesNotMatch(await a.page.innerText('body'), /screen/i); await a.page.click('#vr-more'); assert.equal(await a.page.locator('.vr-warn').count(), 0); await a.clean()
    const b = await visit(); assert.equal(await b.page.locator('.vr-kind').count(), 3); await b.page.click('label:has(#vr-kind-screen)'); assert.match(await b.page.textContent('#vr-easy-asks'), /choose one tab or one window/); await b.clean()
})
test('More choices and back: one state; the whole recorder is not reached while it is not shown; ?view=all and a JS API that is on open it at once', async () => {
    const { page, clean } = await visit(); const at = []; await page.evaluate(() => document.querySelector('.vr-by').focus()); for (let i = 0; i < 7; i++) { await page.keyboard.press('Tab'); at.push(await page.evaluate(() => document.activeElement.id || document.activeElement.tagName)) }
    assert.deepEqual(at.slice(0, 5), ['vr-kind-self', 'vr-go', 'vr-see', 'vr-more', 'vr-lang']); assert.ok(!at.some(id => ['btn-record', 'rec-name', 'toggle-screen'].includes(id)), at.join())
    await page.click('#vr-more'); assert.equal(await page.evaluate(() => document.activeElement.id), 'vr-fewer'); assert.equal(await page.isVisible('#rec-size'), false, 'no 0 B'); await page.click('#rec-mode-group [data-value="separate"]'); await page.click('#btn-record'); await page.waitForFunction(() => !document.getElementById('btn-pause').disabled); assert.ok(await page.isDisabled('#vr-fewer')); await page.waitForTimeout(700); assert.ok(await page.isVisible('#rec-size')); await page.click('#btn-stop'); await page.waitForSelector('.rec-tab')
    await page.click('#vr-fewer'); await record(page, 'self'); await stop(page); assert.equal(await page.locator('.vr-easy__made #dl-btns button').count(), 1, 'one film, whatever was set before'); await page.click('#vr-again'); await page.click('#vr-discard')
    await page.click('#vr-more'); await page.click('#vr-api summary'); await page.click('#vr-api-on'); await clean()
    const all = await visit({ at: '/?view=all' }); assert.ok(await all.page.isVisible('#btn-record')); assert.equal(await all.page.isVisible('#vr-easy'), false); await all.page.click('#vr-api summary'); await all.page.click('#vr-api-on'); await all.page.goto(base + '/'); await all.page.waitForFunction(() => window.__tool); assert.ok(await all.page.isVisible('#btn-record')); await all.clean()
})
test('the language: the browser says it, the address can say another, and the link changes it', async () => {
    for (const [locale, at, lang] of [['pt-PT', '/', 'pt-PT'], ['pt-BR', '/', 'pt-PT'], ['en-US', '/', 'en-GB'], ['de-DE', '/', 'en-GB'], ['en-GB', '/?lang=pt', 'pt-PT'], ['pt-PT', '/?lang=en', 'en-GB']]) { const { page, clean } = await visit({ locale, at }); assert.equal(await page.evaluate(() => document.documentElement.lang), lang, locale + at); await clean() }
    const { page, clean } = await visit(); await page.click('#vr-lang'); await page.waitForSelector('text=O que queres gravar?'); assert.match(await page.title(), /^Gravador/); await page.click('#vr-lang'); await page.waitForSelector('text=What do you want to record?'); await clean()
})
test('in Portuguese no English is left: each piece of text that is the same in both languages is on this list', async () => {
    const SAME = /^(SGit Send|SGraph-AI__Tools|\(Apache 2\.0\)|Viz|Vertical \(Shorts 9:16\)|[\d.]+ Mbps|0s|[\d.:]+|window\.__tool|\.|English|Português|\W*|\d+(\.\d+)? [KM]?B|REC|● VIZ REC|[\d:]+ · [\d.]+ [KM]?B|\d+s)$/u
    const words = async at => { const { page, clean } = await visit({ at }), out = new Set(), take = async () => { for (const w of await page.evaluate(() => { const l = [], w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); while (w.nextNode()) if (!w.currentNode.parentElement.closest('style, script, noscript')) l.push(w.currentNode.data.trim()); for (const e of document.querySelectorAll('[title], [placeholder], [aria-label], [aria-description]')) l.push(...['title', 'placeholder', 'aria-label', 'aria-description'].map(a => e.getAttribute(a) ?? '')); return l.filter(Boolean) })) out.add(w) }
        for (const k of ['self', 'voice', 'screen']) { await page.click(`label:has(#vr-kind-${k})`); await take() } await page.click('label:has(#vr-kind-self)'); await page.click('#vr-see'); await page.waitForSelector('#vr-easy-see'); await take(); await page.click('#vr-back'); await record(page, 'screen'); await take(); await page.click('#vr-pause'); await take(); await stop(page); await take(); await page.click('#vr-again'); await take(); await page.click('#vr-discard')
        await page.click('#vr-more'); await take(); await page.click('#btn-record'); await take(); await page.waitForTimeout(900); await take(); await page.click('#btn-stop'); await page.waitForSelector('.rec-tab'); await take(); await clean(); return out }
    const [en, pt] = await Promise.all([words('/?lang=en'), words('/?lang=pt')]); assert.ok(en.size > 60, String(en.size)); assert.deepEqual([...pt].filter(w => en.has(w) && !SAME.test(w)), [])
})
test('pt.js: each sentence stands in the code, each value keeps its place, and no sentence is empty', async () => {
    const { PT } = await import(path.join(HERE, 'app/pt.js')); let code = ''
    for (const f of await readdir(HERE, { recursive: true })) if (/\.(js|html)$/.test(f) && !f.endsWith('pt.js') && !f.startsWith('engines')) code += await readFile(path.join(HERE, f), 'utf8')
    const flat = code.replace(/&amp;/g, '&').replace(/\\'/g, "'"); for (const [k, v] of Object.entries(PT)) { assert.ok(v.trim(), k); assert.equal((v.match(/\{\}/g) ?? []).length, (k.match(/\{\}/g) ?? []).length, k); assert.ok(flat.includes(k) || k.startsWith('A script in this tab asks'), `not in the code: ${k}`); assert.doesNotMatch(v, /—|cifrad/, k) }
})
test('on small and large screens, light and dark, large text: Start is in sight, each target has 44 px, nothing is wider than the page', async () => {
    const axe = process.env.AXE && await readFile(process.env.AXE, 'utf8')
    for (const size of [[320, 568], [390, 844], [844, 390], [1280, 800]]) for (const lang of ['en', 'pt']) for (const [colorScheme, large] of [['light', false], ['dark', true]]) {
        const { page, clean } = await visit({ size, at: `/?lang=${lang}`, colorScheme, phone: size[0] < 1000 }), name = `${size} ${lang} ${colorScheme}${large ? ' large' : ''}`; if (large) await page.evaluate(() => { document.documentElement.style.fontSize = '200%' })
        const look = async step => { const r = await page.evaluate(() => ({ side: document.documentElement.scrollWidth > innerWidth || [...document.querySelectorAll('#vr-easy, #vr-easy *')].some(e => e.checkVisibility() && !e.closest('sg-video-player, .vr-kind input, svg') && e.tagName !== 'INPUT' && e.getBoundingClientRect().right > innerWidth + 1), small: [...document.querySelectorAll('#vr-easy button, #vr-easy a, .vr-kind')].filter(e => e.getBoundingClientRect().height < 44).map(e => e.id || e.className) })); assert.deepEqual(r, { side: false, small: [] }, `${name} ${step}`)
            if (axe) { await page.evaluate(axe).catch(() => page.addScriptTag({ content: axe })); const bad = await page.evaluate(async () => (await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] })).violations.map(v => `${v.id} ${v.nodes[0].html.slice(0, 120)}`)); assert.deepEqual(bad, [], `${name} ${step}`) } }
        await look('choose'); if (!large) assert.ok(await page.evaluate(() => document.getElementById('vr-go').getBoundingClientRect().bottom <= innerHeight), `${name}: Start`)
        await page.click('#vr-see'); await page.waitForFunction(() => document.getElementById('vr-easy-see')?.videoWidth > 0); await look('see'); if (!large) assert.ok(await page.evaluate(() => document.getElementById('vr-go').getBoundingClientRect().bottom <= innerHeight), `${name}: Start, seen`); await page.click('#vr-back')
        await record(page, null, 300); await look('live'); if (!large) assert.ok(await page.evaluate(() => document.getElementById('vr-stop').getBoundingClientRect().bottom <= innerHeight), `${name}: Stop`); await stop(page); await look('made'); await clean()
    }
})

/** A made-up camera: its left half is red and its right half is blue. facing: what the camera says of itself, as the two cameras of a phone do. */
const halves = facing => { const f = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices); navigator.mediaDevices.getUserMedia = async c => {
    const s = await f(c); if (!c.video) return s; for (const old of s.getVideoTracks()) { s.removeTrack(old); old.stop() }
    const canvas = Object.assign(document.createElement('canvas'), { width: 640, height: 480 }), g = canvas.getContext('2d'); let n = 0; setInterval(() => { g.fillStyle = '#f00'; g.fillRect(0, 0, 320, 480); g.fillStyle = '#00f'; g.fillRect(320, 0, 320, 480); g.fillStyle = '#fff'; g.fillRect(316, n++ % 480, 8, 8) }, 33)
    const track = canvas.captureStream(30).getVideoTracks()[0]; if (facing) { const was = track.getSettings.bind(track); track.getSettings = () => ({ ...was(), facingMode: facing }) } s.addTrack(track); return s } }
const side = ([r, , b]) => r > 150 && b < 100 ? 'red' : b > 150 && r < 100 ? 'blue' : `neither (${r}, ${b})`
/** What a person sees, left and right: from a picture of the page, so that the css counts. */
async function seen(page) {
    const box = await page.locator('.vr-easy__video').boundingBox(), png = (await page.screenshot()).toString('base64'), y = box.y + box.height / 2, mid = box.x + box.width / 2
    const other = await page.context().newPage(); try { return (await other.evaluate(async ({ png, at }) => { const i = new Image(); i.src = `data:image/png;base64,${png}`; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d'); g.drawImage(i, 0, 0); return at.map(([x, y]) => [...g.getImageData(x, y, 1, 1).data]) }, { png, at: [[mid - 60, y], [mid + 60, y]] })).map(side) } finally { await other.close() }
}
for (const [facing, want] of [[null, ['blue', 'red']], ['user', ['blue', 'red']], ['environment', ['red', 'blue']]]) test(`the camera ${facing ? `that says "${facing}"` : 'that says nothing of itself'}: ${want[0] === 'blue' ? 'as in a mirror on the page' : 'not mirrored, it looks away from the person'}, and the film as others see it`, async () => {
    const { context, page, live, clean } = await visit({ at: '/', size: [390, 844] }); await context.addInitScript(halves, facing); await page.reload(); await page.waitForSelector('#vr-see')
    await page.click('#vr-see'); await page.waitForSelector('#vr-easy-see'); await page.waitForTimeout(600); assert.deepEqual(await seen(page), want, 'before the recording')
    await page.click('#vr-go'); await page.waitForSelector('#vr-stop'); await page.waitForTimeout(1500); assert.deepEqual(await seen(page), want, 'while it records')
    await page.click('#vr-stop'); await page.waitForSelector('.vr-easy__made video')
    const film = await page.locator('.vr-easy__made video').evaluate(async v => { const w = Object.assign(document.createElement('video'), { muted: true, playsInline: true, src: v.currentSrc || v.src }); await w.play(); await new Promise(r => setTimeout(r, 400)); const c = document.createElement('canvas'); c.width = w.videoWidth; c.height = w.videoHeight; const g = c.getContext('2d'); g.drawImage(w, 0, 0); w.pause(); return { at: [[c.width / 4, c.height / 2], [c.width * 3 / 4, c.height / 2]].map(([x, y]) => [...g.getImageData(x, y, 1, 1).data]), shown: getComputedStyle(v).transform } })
    assert.deepEqual(film.at.map(side), ['red', 'blue'], 'the saved film'); assert.equal(film.shown, 'none'); await clean()
})
