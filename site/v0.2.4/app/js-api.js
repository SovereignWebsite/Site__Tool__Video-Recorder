/* js-api.js: the control API of the recorder, window.__tool, for a program that drives this page: a test, or an AI agent in the person's browser.
 * The rules of cl-1.security.semgrep (29 December 2026):
 *   - it is off, and not on window, until the person turns it on here with a press; this browser keeps that until it is turned off
 *   - nothing starts by itself: what starts or continues a recording or the camera asks the person first, and a real press on the page answers.
 *     The browser asks its own question after that
 *   - it says the state and the time, never the film, its bytes, its address, a picture of it, or a name that the person typed
 *   - it is a plain object in this tab: no messages between windows, and nothing at all when the page is in a frame (recorder-api.js never comes here)
 * It presses the same buttons as the person, so there is one state, and what the page shows is what is set.
 * It is not a wall: a script that runs in this tab can also press buttons or read modules without it. The page says so. */
import { config, state } from '../engines/sg-recorder/recorder-pipeline.js'
import { SGA_RECORDER as EV } from '../engines/sg-recorder/recorder-events.js'
import { t } from './words.js'

const VERSION = 'v0.2.4', KEY = 'video-recorder.js-api'
const MODES = ['audio', 'camera', 'screen', 'camera+audio', 'screen+audio', 'camera+screen', 'camera+screen+audio', 'viz+audio', 'screen+viz+audio']
const EVENTS = ['tool:ready', EV.RECORD_ARMED, EV.RECORD_START, EV.RECORD_PAUSE, EV.RECORD_RESUME, EV.RECORD_STOP, EV.ERROR]
const $ = id => document.getElementById(id)
const h = (tag, props = {}, ...kids) => { const el = document.createElement(tag); for (const [k, v] of Object.entries(props)) if (k === 'text') el.textContent = t(v); else el.setAttribute(k, v); el.append(...kids); return el }
const fail = (code, message) => Object.assign(new Error(message), { code })

let on = false, asking = null, starting = false

// ── What is set, through the buttons of the page ──
const all = (group, name) => [...$(group).querySelectorAll(`[data-${name}]`)]
const choices = { vizMode: () => [...$('viz-style-select').options].map(o => o.value), recordingMode: () => all('rec-mode-group', 'value').map(b => b.dataset.value),
    videoBitsPerSecond: () => all('quality-group', 'value').map(b => Number(b.dataset.value)), layout: () => all('layout-group', 'value').map(b => b.dataset.value), audioSource: () => ['mic', 'screen', 'none'], mode: () => MODES }
const pick = (group, name, value) => all(group, name).find(b => b.dataset[name] === String(value)).click()
const useOf = mode => ({ screen: mode.includes('screen'), audio: mode.includes('audio'), cam: mode.includes('camera') ? 'camera' : mode.includes('viz') ? 'viz' : 'none' })
const supported = mode => !(useOf(mode).screen && !navigator.mediaDevices?.getDisplayMedia) && !(useOf(mode).cam === 'camera' && all('cam-opts', 'cam').find(b => b.dataset.cam === 'camera').title)

function live() { if (!on) throw fail('off', 'The JS API is off. The person turns it on, on this page.') }
function free() {
    live(); if (asking) throw fail('busy', 'The page is asking the person already.')
    if (starting || ['recording', 'paused', 'requesting-permissions'].includes(state.status)) throw fail('busy', 'It records, or it is about to.')
}
function set(changes) {
    free(); if (state.previewStream) throw fail('busy', 'The preview is on. Stop it first.')
    if (changes === null || typeof changes !== 'object') throw fail('wrong-value', 'setConfig takes an object.')
    for (const [k, v] of Object.entries(changes)) {          // everything is looked at before anything is changed
        if (!Object.hasOwn(choices, k)) throw fail('wrong-value', `There is no setting ${k}. There are: ${Object.keys(choices).join(', ')}.`)
        if (!choices[k]().includes(v)) throw fail('wrong-value', `${k} is one of: ${choices[k]().join(', ')}.`)
    }
    const mode = changes.mode ?? config.mode, use = useOf(mode), sound = !use.audio ? 'none' : changes.audioSource ?? (config.audioSource === 'screen' && use.screen ? 'screen' : 'mic')
    if (!supported(mode)) throw fail('unsupported', `This browser cannot record ${mode}.`)
    if (use.audio === (sound === 'none') || (!use.audio && (changes.audioSource ?? 'none') !== 'none')) throw fail('wrong-value', `audioSource does not fit ${mode}: with or without sound is part of the mode.`)
    if (sound === 'screen' && !use.screen) throw fail('wrong-value', 'audioSource screen needs a mode with the screen.')
    if (changes.layout && changes.layout !== 'landscape' && !(use.screen && use.cam === 'camera')) throw fail('wrong-value', `layout ${changes.layout} needs the screen and the camera.`)
    if ($('toggle-screen').classList.contains('mode-col__toggle--on') !== use.screen) $('toggle-screen').click()
    pick('cam-opts', 'cam', use.cam); pick('audio-opts', 'audio', sound)
    if (changes.vizMode) { $('viz-style-select').value = changes.vizMode; $('viz-style-select').dispatchEvent(new Event('change')) }
    if (changes.recordingMode) pick('rec-mode-group', 'value', changes.recordingMode)
    if (changes.videoBitsPerSecond) pick('quality-group', 'value', changes.videoBitsPerSecond)
    if (changes.layout) pick('layout-group', 'value', changes.layout)
}
const getConfig = () => ({ mode: config.mode, audioSource: config.mode.includes('audio') ? config.audioSource : 'none', vizMode: config.vizMode, layout: config.layout, recordingMode: config.recordingMode, videoBitsPerSecond: config.videoBitsPerSecond })

function getStatus() {
    live(); const running = state.status === 'recording' || state.status === 'paused'
    const paused = state.pausedDurationMs + (state.status === 'paused' && state.lastPausedAt ? Date.now() - state.lastPausedAt : 0)
    return { status: asking ? 'asking' : state.status, durationMs: Math.max(0, Math.round(running ? Date.now() - state.startedAt - paused : state.durationMs || 0)) }
}

// ── The question before anything starts ──
/** What would be recorded, in words of ours: a word that a script chose, such as the name of the recording, never stands in the question. */
function what() {
    const use = useOf(config.mode), l = []
    if (use.screen) l.push(t('the screen, window or tab that you choose')); if (use.cam === 'camera') l.push(t('your camera'))
    if (use.audio) l.push(t(config.audioSource === 'screen' ? 'the sound of what you share' : 'your microphone'))
    return l.length < 2 ? l.join('') : t('{} and {}', l.slice(0, -1).join(', '), l.at(-1))
}
/** Asks, and runs go() inside the person's own press: a browser opens its list of screens only then. */
function ask(title, does, yes, go) {
    return new Promise((done, no) => {
        const before = document.activeElement, stay = h('button', { type: 'button', class: 'rec-btn rec-btn--dl-primary', id: 'vr-ask-no', text: 'Not now' }), start = h('button', { type: 'button', class: 'rec-btn rec-btn--dl', id: 'vr-ask-yes', text: yes, disabled: '' })
        const off = h('button', { type: 'button', class: 'rec-btn rec-btn--dl', id: 'vr-ask-off', text: 'Turn the JS API off' })
        const d = h('dialog', { class: 'vr-dialog', id: 'vr-ask', 'aria-labelledby': 'vr-ask-title', 'aria-describedby': 'vr-ask-text' }, h('h2', { id: 'vr-ask-title', text: title }),
            h('p', { id: 'vr-ask-text', text: t(`A script in this tab asks for it, through the JS API. It would ${does} {}.`, what()) }), h('div', { class: 'vr-row' }, stay, start, off))
        let over = false
        const end = () => { if (over) return false; over = true; asking = null; d.close(); d.remove(); before?.focus?.(); return true }
        const refuse = (code, message) => { if (end()) no(fail(code, message)) }
        asking = { refuse }
        setTimeout(() => { start.disabled = false }, 600)          // so that a press meant for something else, a moment before, does not answer
        start.addEventListener('click', e => { if (e.isTrusted && end()) done(go()) })
        stay.addEventListener('click', () => refuse('declined', 'The person said: not now.'))
        off.addEventListener('click', () => turn(false))
        d.addEventListener('cancel', e => { e.preventDefault(); refuse('declined', 'The person said: not now.') })
        document.body.append(d); d.showModal(); stay.focus()
    })
}
/** Presses a button of the page, and waits for the event that says it happened, or for the one that says it did not. */
function press(id, event) {
    return new Promise((done, no) => {
        const end = () => { window.removeEventListener(event, good); window.removeEventListener(EV.ERROR, bad); starting = false }
        const good = () => { end(); done(on ? getStatus() : {}) }, bad = e => { end(); no(fail('not-started', String(e.detail?.message ?? 'It did not start.'))) }
        window.addEventListener(event, good); window.addEventListener(EV.ERROR, bad); starting = true; $(id).click()
    })
}

const tool = Object.freeze({
    name: 'video-recorder', version: VERSION,
    getStatus, getConfig: () => { live(); return getConfig() },
    setMode: ({ mode } = {}) => { set({ mode }); return getConfig() },
    setConfig: changes => { set(changes); return getConfig() },
    setRecordingName: ({ name } = {}) => { free(); $('rec-name').value = String(name ?? '').slice(0, 80); $('rec-name').dispatchEvent(new Event('input')); return {} },
    startPreview: async () => { free(); if (state.previewStream) return getStatus(); if (useOf(config.mode).cam !== 'camera') throw fail('wrong-value', `There is no preview for ${config.mode}: it needs the camera.`); return ask('Open the preview?', 'open', 'Open it', () => press('btn-preview', EV.PREVIEW_START)) },
    stopPreview: () => { live(); if (state.previewStream) $('btn-preview').click(); return getStatus() },
    startRecording: async () => { free(); return ask('Start recording?', 'record', 'Start recording', () => press('btn-record', EV.RECORD_START)) },
    pauseRecording: () => { live(); if (state.status !== 'recording') throw fail('not-recording', 'It does not record.'); $('btn-pause').click(); return getStatus() },
    resumeRecording: async () => { live(); if (asking) throw fail('busy', 'The page is asking the person already.'); if (state.status !== 'paused') throw fail('not-paused', 'It is not paused.'); return ask('Go on recording?', 'go on recording', 'Go on', () => press('btn-pause', EV.RECORD_RESUME)) },
    stopRecording: async () => {
        live(); if (state.status !== 'recording' && state.status !== 'paused') throw fail('not-recording', 'It does not record.')
        asking?.refuse('stopped', 'The recording was stopped.')
        await press('btn-stop', EV.RECORD_STOP); return { status: state.status, durationMs: Math.round(state.durationMs) }
    },
    meta: Object.freeze({ getMethods: () => Object.keys(tool).filter(k => typeof tool[k] === 'function'), getEvents: () => [...EVENTS], getVersion: () => VERSION, getChoices: () => { live(); return Object.fromEntries(Object.entries(choices).map(([k, f]) => [k, [...f()]])) } }),
})

// ── On and off ──
const box = h('input', { type: 'checkbox', id: 'vr-api-on' }), sign = h('span', { class: 'vr-api-sign', id: 'vr-api-sign', text: 'JS API on' })
function turn(to, keep = true) {
    on = to; box.checked = to; sign.hidden = !to
    if (keep) try { if (to) localStorage.setItem(KEY, 'on'); else localStorage.removeItem(KEY) } catch {}          // a browser that keeps nothing: on for this visit only
    if (to) { Object.defineProperty(window, '__tool', { value: tool, configurable: true, writable: false }); window.dispatchEvent(new CustomEvent('tool:ready', { detail: { tool: tool.name, version: VERSION } })) }
    else { delete window.__tool; asking?.refuse('off', 'The person turned the JS API off.') }
}

/** Is it on? For easy.js, which then shows the whole recorder. */
export const apiOn = () => on

/** The switch at the end of the controls, and the sign in the head of the page. */
export function initJsApi() {
    box.addEventListener('click', e => { if (!e.isTrusted) e.preventDefault() })          // the person's press, not a script's
    box.addEventListener('change', e => { if (e.isTrusted) turn(box.checked); else box.checked = on })
    document.querySelector('.ctrl-panel').append(h('details', { class: 'ctrl-options', id: 'vr-api' }, h('summary', { class: 'ctrl-options__summary', text: 'JS API' }), h('div', { class: 'ctrl-options__body' },
        h('label', { class: 'vr-api-switch' }, box, h('span', { text: 'Let scripts in this tab use the recorder' })),
        h('p', { class: 'vr-note', text: 'For a program that drives this page: a test, or an AI agent in your browser. While it is on, any script that runs in this tab can see whether it records and for how long, change the settings, pause and stop.' }),
        h('p', { class: 'vr-note', text: 'It starts nothing without your press, and it does not hand over the film. This browser remembers your choice until you turn it off here.' }),
        h('p', { class: 'vr-note' }, t('It is') + ' ', h('code', { text: 'window.__tool' }), '. ', h('a', { href: './SKILL.md', target: '_blank', rel: 'noopener', text: 'How a program uses it' })))))
    sign.hidden = true; document.querySelector('.vr-bar h1').after(sign)
    window.addEventListener('storage', e => { if ((e.key === KEY || e.key === null) && e.newValue !== 'on' && on) turn(false, false) })          // turned off in one tab: off in all of them
    let kept = false; try { kept = localStorage.getItem(KEY) === 'on' } catch {}
    turn(kept, false)
}
