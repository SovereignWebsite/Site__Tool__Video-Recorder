/* easy.js: the first screen, in plain words (Issues__Send #1129): what to record, one large button, and then save it or send it. "More choices" shows the
 * whole recorder, as it was. It presses the same buttons as the person does there, as js-api.js does, so there is one state. The JS API is not changed.
 *   - "See myself first" opens the camera and records nothing (v0.2.4, #1087). It is the preview of the whole recorder, and Start goes on with the same camera
 *   - The person sees the camera as in a mirror, before and while it records. Only the page turns it: the film stays as others see the person
 *   - ?view=all in the address opens the whole recorder; so does a JS API that is on, because a program may use every setting
 *   - "My screen" is there only where the browser can share a screen, which no phone does today */
import { config, state } from '../engines/sg-recorder/recorder-pipeline.js'
import { SGA_RECORDER as EV } from '../engines/sg-recorder/recorder-events.js'
import { isCameraSupported, isScreenSupported } from '../engines/sg-capture/sg-capture.js'
import { unsaved, askDiscard } from './ui-recording-tab.js'
import { apiOn } from './js-api.js'
import { t, otherLanguage, lang } from './words.js'

const $ = id => document.getElementById(id)
function h(tag, props = {}, ...kids) { const el = document.createElement(tag); for (const [k, v] of Object.entries(props)) if (k === 'text') el.textContent = v; else el.setAttribute(k, v); el.append(...kids.filter(Boolean)); return el }
function icon(...paths) {
    const NS = document.querySelector('.vr-logo').namespaceURI, svg = document.createElementNS(NS, 'svg'); for (const [k, v] of Object.entries({ viewBox: '0 0 24 24', 'aria-hidden': 'true', class: 'vr-icon' })) svg.setAttribute(k, v)
    for (const d of paths) { const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); svg.append(p) } return svg
}

const KINDS = [
    { id: 'self', name: 'Myself', of: 'Camera and voice', ok: isCameraSupported, screen: false, cam: 'camera', asks: 'Your browser will ask for the camera and the microphone. Allow them.', refused: 'The browser did not get the camera or the microphone. Allow them for this page, and start again.', icon: ['M12 12a4 4 0 1 0 0-8a4 4 0 1 0 0 8Z', 'M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7'] },
    { id: 'voice', name: 'My voice', of: 'Sound only', ok: isCameraSupported, screen: false, cam: 'none', asks: 'Your browser will ask for the microphone. Allow it.', refused: 'The browser did not get the microphone. Allow it for this page, and start again.', icon: ['M9 6a3 3 0 0 1 6 0v5a3 3 0 0 1-6 0Z', 'M5 11a7 7 0 0 0 14 0', 'M12 18v3'] },
    { id: 'screen', name: 'My screen', of: 'Screen and voice', ok: isScreenSupported, screen: true, cam: 'none', asks: 'Your browser will ask what to share. All of it is recorded, so choose one tab or one window.', refused: 'Nothing was shared, or the microphone was not allowed. Start again.', icon: ['M3 5h18v11H3Z', 'M8 20h8', 'M12 16v4'] },
]
const WHY = { NotFoundError: 'No camera or no microphone was found.', OverconstrainedError: 'No camera or no microphone was found.', NotReadableError: 'Another program is using the camera or the microphone. Close it, and start again.' }

const can = KINDS.filter(k => k.ok()); let kind = can[0], shown = false, clock = null, early = false
const title = h('h2', { id: 'vr-easy-title', tabindex: '-1' }), body = h('div', { class: 'vr-easy__body' }), page = h('section', { id: 'vr-easy', class: 'vr-easy', 'aria-labelledby': 'vr-easy-title', hidden: '' }, h('div', { class: 'vr-easy__in' }, title, body))
const button = (id, look, text, does) => { const b = h('button', { type: 'button', id, class: `vr-big ${look}`, text: t(text) }); b.addEventListener('click', does); return b }
const say = (words, step, focus, ...kids) => { title.textContent = t(words); page.dataset.step = step; body.replaceChildren(...kids.filter(Boolean)); page.scrollTop = 0; if (focus) focus.focus() }
const busy = () => ['requesting-permissions', 'recording', 'paused'].includes(state.status)

/** Where the recording goes that was just made here, or null when the whole recorder is shown: then it gets a tab, as before (ui-shell.js). */
export const easyPlace = () => { if (!shown) return null; const place = h('div', { class: 'vr-easy__made' }); clearInterval(clock); say('Your recording', 'made', null, early && h('p', { class: 'vr-easy__wrong', role: 'alert', text: t('It ended early, because the camera stopped.') }), place, button('vr-again', 'vr-big--plain', 'Record again', again)); title.focus(); early = false; return place }

// ── What to record ──
function choose(why = '', focus = null) {
    if (!can.length) return say('This browser cannot record.', 'none', focus && title)
    const asks = h('p', { class: 'vr-easy__asks', id: 'vr-easy-asks', text: t(kind.asks) }), start = button('vr-go', 'vr-big--go', 'Start recording', go), wrong = h('p', { class: 'vr-easy__wrong', role: 'alert' }), look = button('vr-see', 'vr-big--plain', 'See myself first', see); look.hidden = kind.cam !== 'camera'
    const cards = h('div', { class: 'vr-kinds', role: 'radiogroup', 'aria-labelledby': 'vr-easy-title' }, ...can.map(k => {
        const box = h('input', { type: 'radio', name: 'vr-kind', value: k.id, id: `vr-kind-${k.id}` }); box.checked = k === kind; box.addEventListener('change', () => { kind = k; asks.textContent = t(k.asks); wrong.textContent = ''; look.hidden = k.cam !== 'camera' })
        return h('label', { class: 'vr-kind' }, box, icon(...k.icon), h('span', {}, h('strong', { text: t(k.name) }), h('span', { text: t(k.of) })))
    }))
    start.setAttribute('aria-describedby', 'vr-easy-asks')
    const other = h('a', { class: 'vr-easy__link', id: 'vr-lang', href: otherLanguage(), lang: lang === 'pt' ? 'en' : 'pt', hreflang: lang === 'pt' ? 'en' : 'pt', text: lang === 'pt' ? 'English' : 'Português' }), more = h('button', { type: 'button', class: 'vr-easy__link', id: 'vr-more', text: t('More choices') }); more.addEventListener('click', () => showAll(true))
    say('What do you want to record?', 'choose', focus && start, cards, wrong, start, look, asks, h('p', { class: 'vr-easy__note', text: t('The recording stays in this browser until you save it or send it.') }), h('div', { class: 'vr-easy__foot' }, more, other)); wrong.textContent = why
}

// ── Record ──
/** Sets the whole recorder through its own buttons. While the camera is open already it is set, and these buttons do nothing. */
function set() {
    if ($('toggle-screen').classList.contains('mode-col__toggle--on') !== kind.screen) $('toggle-screen').click()
    $('cam-opts').querySelector(`[data-cam="${kind.cam}"]`).click(); $('audio-opts').querySelector('[data-audio="mic"]').click(); $('rec-mode-group').querySelector('[data-value="combined"]').click()
}
/** Presses the recorder's Start inside the person's press: a browser opens its list of screens only then. */
function go() { if (busy()) return; set(); early = false; say('Get ready…', 'wait', title); $('btn-record').click() }

// ── See myself first ──
/** The camera on this page, as in a mirror. A camera that says that it looks away from the person, such as the one on the back of a phone, is not turned. */
function sight(stream, props = {}) {
    const away = stream.getVideoTracks()[0]?.getSettings().facingMode === 'environment', video = h('video', { class: `vr-easy__video${away ? '' : ' vr-easy__video--mirror'}`, playsinline: '', 'aria-hidden': 'true', ...props })
    video.muted = true; video.srcObject = stream; video.play().catch(() => {}); return video
}
function see() { if (busy() || state.previewStream) return; set(); say('Get ready…', 'wait', title); $('btn-preview').click() }
function mirror() {
    const camera = state.previewStream, video = sight(camera, { id: 'vr-easy-see' }), start = button('vr-go', 'vr-big--go', 'Start recording', go)
    const close = () => { if (state.previewStream !== camera) return false; $('btn-preview').click(); return true }          // false: a recording has the camera now
    start.setAttribute('aria-describedby', 'vr-easy-asks')
    for (const track of camera.getTracks()) track.addEventListener('ended', () => { if (close()) choose(t('The camera or the microphone stopped. Start again.'), true) })
    say('Can you see yourself?', 'see', start, video, h('p', { class: 'vr-easy__asks', id: 'vr-easy-asks', text: t('The camera and the microphone are on. Nothing is recorded yet.') }), h('div', { class: 'vr-easy__two' }, start, button('vr-back', 'vr-big--plain', 'Back', () => { if (close()) { choose(); $('vr-see').focus() } })))
}
const time = () => { const s = Math.max(0, Math.floor((Date.now() - state.startedAt - state.pausedDurationMs - (state.status === 'paused' && state.lastPausedAt ? Date.now() - state.lastPausedAt : 0)) / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` }
function records() {
    const clockEl = h('p', { class: 'vr-easy__time', id: 'vr-easy-time', role: 'timer', text: '0:00' }), stop = button('vr-stop', 'vr-big--stop', 'Stop', () => { stop.disabled = pause.disabled = true; title.textContent = t('One moment…'); $('btn-stop').click() })
    const pause = button('vr-pause', 'vr-big--plain', 'Pause', () => $('btn-pause').click()), lost = h('p', { class: 'vr-easy__wrong', id: 'vr-easy-lost', role: 'alert' }); let sees = null
    if (kind.cam === 'camera') sees = sight(state.stream)
    else sees = h('p', { class: 'vr-easy__asks', text: t(kind.screen ? 'Your screen is being recorded. Go to what you want to show, and come back here to stop.' : 'Your voice is being recorded.') })
    say('Recording…', 'live', stop, clockEl, sees, lost, h('div', { class: 'vr-easy__two' }, stop, pause)); clearInterval(clock); clock = setInterval(() => { clockEl.textContent = time() }, 250)
}
async function again() {
    const place = body.querySelector('.vr-easy__made'); if (unsaved.has(place) && !await askDiscard('')) return
    unsaved.delete(place); choose('', true)
}

// ── This screen, or the whole recorder ──
function show(easy) { shown = easy; page.hidden = !easy; document.body.classList.toggle('vr-simple', easy); $('layout-wrap').inert = easy; document.querySelector('.vr-head').hidden = easy }
function showAll(focus) { show(false); if (focus) $('vr-fewer').focus() }
export function initEasy() {
    $('layout-wrap').before(page)
    const fewer = h('button', { type: 'button', id: 'vr-fewer', class: 'vr-easy__link', text: `← ${t('Fewer choices')}` }); document.querySelector('.ctrl-panel').prepend(fewer)
    fewer.addEventListener('click', () => { if (busy()) return; if (state.previewStream) $('btn-preview').click(); show(true); choose('', true) })
    if (!isScreenSupported()) document.querySelector('.vr-warn').remove()          // a warning about a thing that this browser cannot do
    window.addEventListener(EV.RECORD_ARMED, () => { fewer.disabled = true }); for (const e of [EV.RECORD_STOP, EV.RESET, EV.ERROR]) window.addEventListener(e, () => { fewer.disabled = busy() })
    window.addEventListener(EV.RECORD_START, () => { if (shown) records() }); window.addEventListener(EV.PREVIEW_START, () => { if (shown) mirror() })
    window.addEventListener(EV.RECORD_PAUSE, () => { if (shown) { title.textContent = t('Paused'); $('vr-pause').textContent = t('Go on') } }); window.addEventListener(EV.RECORD_RESUME, () => { if (shown) { title.textContent = t('Recording…'); $('vr-pause').textContent = t('Pause') } })
    window.addEventListener(EV.TRACK_LOST, e => { if (shown && e.detail.kind === 'video' && e.detail.source === 'camera') early = true; if (shown && e.detail.kind === 'audio' && $('vr-easy-lost')) $('vr-easy-lost').textContent = t('The microphone stopped. The rest is recorded without sound.') })
    window.addEventListener(EV.ERROR, e => { if (!shown || !['capture', 'preview', 'stop'].includes(e.detail?.step)) return; clearInterval(clock); choose(t(e.detail.why === 'NotAllowedError' ? kind.refused : e.detail.why === 'NotFoundError' && kind.cam === 'camera' ? 'No camera or no microphone was found. “My voice” needs only a microphone.' : WHY[e.detail.why] ?? 'It did not start. Try again, or use another browser.'), true) })
    if (apiOn() || new URLSearchParams(location.search).get('view') === 'all') return show(false)
    show(true); choose()
}
