/* ui-recording-tab.js: ours, in place of their en-gb/video-recorder/ui/ui-recording-tab.js (Issues__Send #416, security round 118). What one
 * recording shows: its name, length and size, the player, and Save for each track. Written with elements and textContent: the name is a word from
 * the person, never markup. Their upload, their token kept in the browser, the copy of a link and the hand-offs to other tools are not here; "send it"
 * comes when the recorder has its own address. A file is saved with a clean name of our own, as one download: no folder is asked for. */
import { sendButton } from './send-it.js'
import { t } from './words.js'
const VIZ_MODES = [['smooth-eq', 'Smooth EQ'], ['mirror-eq', 'Mirror EQ'], ['mirror-wave', 'Mirror Wave'], ['bars', 'Bars'], ['mirror-bars', 'Mirror Bars'], ['waveform', 'Waveform'], ['circular-wave', 'Circular Wave'], ['circular-bars', 'Circular Bars'], ['blob', 'Blob']]
const SPEEDS = [['1', '1× (real-time)'], ['2', '2× faster'], ['4', '4× faster'], ['8', '8× faster']]

function h(tag, props = {}, ...kids) {
    const el = document.createElement(tag)
    for (const [k, v] of Object.entries(props)) { if (k === 'class') el.className = v; else if (k === 'text') el.textContent = v; else el.setAttribute(k, v) }
    el.append(...kids.filter(k => k != null)); return el
}

/** A name for a file: letters, digits, - and _ only, at most 80, never empty. */
export function cleanName(name) {
    const clean = String(name ?? '').normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/[\s_]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '').toLowerCase().slice(0, 80)
    return clean || 'recording'
}

/** The recordings on this page that are not saved yet: recorder-api.js asks before the page is left while one of them is still on the page. */
export const unsaved = new Set()

/** #483: before a clip that is not saved is closed. Keep clip comes first and has the focus; Escape keeps it too. Gives true to discard. */
export function askDiscard(name) {          // no name: from the first screen, which has one recording and calls it that
    return new Promise(done => {
        const keep = h('button', { type: 'button', class: 'rec-btn rec-btn--dl-primary', id: 'vr-keep', text: t(name ? 'Keep clip' : 'Keep it') }), drop = h('button', { type: 'button', class: 'rec-btn rec-btn--dl', id: 'vr-discard', text: t(name ? 'Discard clip' : 'Discard it') })
        const d = h('dialog', { class: 'vr-dialog', id: 'vr-discard-dialog', 'aria-labelledby': 'vr-discard-title' }, h('h2', { id: 'vr-discard-title', text: name ? t('Discard ‘{}’?', name) : t('Discard this recording?') }),
            h('p', { text: t(name ? 'It is not saved, and a clip that is discarded cannot be brought back.' : 'It is not saved, and it cannot be brought back.') }), h('div', { class: 'vr-row' }, keep, drop))
        let over = false
        const end = discard => { if (over) return; over = true; d.close(); d.remove(); done(discard) }
        keep.addEventListener('click', () => end(false)); drop.addEventListener('click', () => end(true)); d.addEventListener('cancel', e => { e.preventDefault(); end(false) })
        document.body.append(d); d.showModal(); keep.focus()
    })
}

function save(blob, filename) {
    const a = h('a', { download: filename }); a.href = URL.createObjectURL(blob); a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 10_000)
}

export function initRecordingTab(container, primaryBlob, blobs, durationMs, sizeBytes, name, opts = {}) {
    const { vizWasHidden = false, vizMode = 'smooth-eq', onRegenerate = null, audioSource = 'mic', back = null, simple = false } = opts, safe = cleanName(name)
    const player = h('sg-video-player', { id: 'rec-player', label: simple ? '' : String(name) }), buttons = h('div', { class: 'rec-dl-btns', id: 'dl-btns' })
    const ext = blob => blob.type.includes('mp4') ? 'mp4' : 'webm'
    const parts = Object.entries(blobs ?? {}).filter(([, b]) => b); let film = blobs?.combined ? ['combined', blobs.combined] : parts.length === 1 ? parts[0] : null          // what "Send it" gives: the whole film. In parts, with no whole one, there is no "Send it": one part would go, and the others would seem to have gone too
    let note = null; const send = film && sendButton(() => new File([film[1]], `${safe}${film[0] === 'combined' ? '' : '-' + film[0]}.${ext(film[1])}`, { type: film[1].type.split(';')[0] }), () => { unsaved.delete(container); if (simple) note.hidden = true })
    if (simple && send) send.button.classList.add('rec-btn--dl-primary')          // #1129: on the first screen, sending comes first
    const toRecording = back && h('button', { type: 'button', class: 'rec-btn rec-btn--dl vr-back vr-narrow-only', id: 'vr-back', text: t('← Back to Recording') })          // #480: on a phone, the named way back; this recording stays in its tab
    if (toRecording) toRecording.addEventListener('click', () => back())
    const sections = [h('div', { class: 'rec-tab__section' }, h('div', { class: 'rec-tab__section-title', text: t(send ? 'Save or send' : 'Save') }), h('div', { class: 'vr-hand' }, ...(simple ? [send?.button, buttons] : [buttons, send?.button])), send?.says, toRecording,
        note = h('p', { class: 'vr-note vr-wide-only', role: 'status', text: t(simple ? 'Close this page and it is gone.' : send ? 'The film is only in this browser until you save it or send it.' : 'The film is only in this browser until you save it.') }))]
    let regen = null
    if (vizWasHidden) {
        const mode = h('select', { id: 'regen-mode', class: 'vr-select' }, ...VIZ_MODES.map(([v, l]) => { const o = h('option', { value: v, text: t(l) }); if (v === vizMode) o.selected = true; return o }))
        const speed = h('select', { id: 'regen-speed', class: 'vr-select' }, ...SPEEDS.map(([v, l]) => h('option', { value: v, text: t(l) })))
        const go = h('button', { id: 'regen-btn', class: 'rec-btn rec-btn--dl', type: 'button', text: t('↺ Regenerate Viz') }), says = h('div', { id: 'regen-status', class: 'vr-note' })
        says.hidden = true; regen = { mode, speed, go, says }
        sections.push(h('div', { class: 'rec-tab__section', id: 'regen-section' }, h('div', { class: 'rec-tab__section-title vr-warn-title', text: t('⚠ Visualisation') }),
            h('p', { class: 'vr-note', text: t('You switched tabs during recording, so the visualisation may be frozen in places. Make it again from the sound (it plays back in real time; nothing is sent).') }),
            h('div', { class: 'vr-row' }, mode, speed, go), says))
    }
    container.replaceChildren(h('div', { class: 'rec-tab' },
        h('div', { class: 'rec-tab__header' }, h('span', { class: 'rec-tab__name', text: String(name) }), h('span', { class: 'rec-tab__meta', text: `${formatMs(durationMs)} · ${formatBytes(sizeBytes)}` })),
        h('div', { class: `rec-tab__player${film?.[0] === 'audio' ? ' rec-tab__player--sound' : ''}` }, player), h('div', { class: 'rec-tab__actions' }, ...sections)))
    if (primaryBlob) unsaved.add(container)
    if (primaryBlob) player.whenReady().then(() => player.setBlob(primaryBlob)).catch(() => {})

    const add = (blob, label, file, primary, first = false) => {
        const b = h('button', { type: 'button', class: `rec-btn rec-btn--dl${primary && !(simple && send) ? ' rec-btn--dl-primary' : ''}`, text: simple ? t('Save it') : `${t(label)}  ${formatBytes(blob.size)}` })
        b.addEventListener('click', () => { save(blob, file); unsaved.delete(container); if (simple) { note.hidden = false; note.textContent = t('Your browser saves it with your downloads.') } }); if (first) buttons.prepend(b); else buttons.append(b)
    }
    for (const [key, label, primary] of [['combined', Object.values(blobs ?? {}).filter(Boolean).length > 1 ? '⬇ Combined' : '⬇ Save the film', true], ['screen', '⬇ Screen', false], ['camera', '⬇ Camera', false], ['audio', audioSource === 'screen' ? '⬇ Audio (tab)' : '⬇ Audio (mic)', false]]) {
        const blob = blobs?.[key]; if (blob) add(blob, label, `${safe}-${key}.${ext(blob)}`, primary)
    }
    if (!buttons.children.length) buttons.append(h('span', { class: 'vr-note', text: t('No files available.') }))
    if (regen && onRegenerate) regen.go.addEventListener('click', async () => {
        const speed = parseFloat(regen.speed.value) || 1; regen.go.disabled = true; regen.says.hidden = false; regen.says.className = 'vr-note'
        regen.says.textContent = speed > 1 ? t('Making it at {}× speed (the picture only; save the sound on its own for clean sound)…', speed) : t('Making it… (the sound plays back in real time)')
        try {
            const blob = await onRegenerate(regen.mode.value, speed); player.whenReady().then(() => player.setBlob(blob)).catch(() => {})
            add(blob, '⬇ Regenerated Viz', `${safe}-viz-regen.${ext(blob)}`, true, true); film = ['viz-regen', blob]; regen.says.textContent = t('✓ Done: the player, Save and Send have the new one.'); regen.says.className = 'vr-note vr-good'
        } catch (err) { regen.says.textContent = t('It did not work: {}', err?.message ?? err); regen.says.className = 'vr-note vr-bad' }
        finally { regen.go.disabled = false; regen.go.textContent = t('↺ Regenerate Again') }
    })
}

function formatMs(ms) { const s = Math.max(0, Math.round((ms || 0) / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` }
function formatBytes(n) { n = n || 0; return n < 1024 ? `${n} B` : n < 1024 * 1024 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1024 / 1024).toFixed(1)} MB` }
