/* recorder-api.js: ours, in place of their en-gb/video-recorder/api/recorder-api.js (Issues__Send #416, security round 118). The same calls for the
 * controls, with these differences:
 *   - SgToolApi and its registry are not loaded, and the controls get a plain object. The control API on window is js-api.js, and it is off until the person turns it on
 *   - no upload, no token and no hand-off to other tools: a recording is saved, or given to SGit Send by the person's own press (ui-recording-tab.js, send-it.js)
 *   - the page does not run inside a frame
 *   - pagehide stops every track and recorder. Not visibilitychange: recording another tab is the point of the tool
 *   - who leaves the page while it records, or with a recording that is not saved, is asked first (beforeunload) */
import { config, state, startPipeline, stopPipeline, pausePipeline, resumePipeline, startPreview, stopPreview, resetPipeline } from '../engines/sg-recorder/recorder-pipeline.js'
import { init as initShell } from '../ui/ui-shell.js'
import { unsaved } from './ui-recording-tab.js'
import { initJsApi } from './js-api.js'
import { initEasy } from './easy.js'
import { t, translate, lang } from './words.js'
import './menu.js'
import '../engines/sg-recording-size/sg-recording-size.js'          // their manifest loader loaded these two; we import them
import '../engines/sg-video-player/sg-video-player.js'

const emit = (name, detail = {}) => window.dispatchEvent(new CustomEvent(name, { detail }))
const api = Object.freeze({
    startPreview: async () => { await startPreview(); return {} },
    stopPreview: () => { stopPreview(); return {} },
    startRecording: async ({ format } = {}) => { if (format) config.format = format; await startPipeline(); return {} },
    stopRecording: () => stopPipeline(),
    pauseRecording: () => { pausePipeline(); return {} },
    resumeRecording: () => { resumePipeline(); return {} },
    newRecording: () => { resetPipeline(); return {} },
})

/** Every track that this page holds, and every recorder: stopped. */
export function stopEverything() {
    try { if (state.mediaRecorder && state.mediaRecorder.state !== 'inactive') state.mediaRecorder.stop() } catch {}
    try { if (state.status === 'recording' || state.status === 'paused') stopPipeline().catch(() => {}) } catch {}
    try { stopPreview() } catch {}
    for (const stream of [state.stream, state.previewStream, ...Object.values(state.streams ?? {})]) for (const track of stream?.getTracks?.() ?? []) track.stop()
}

document.documentElement.lang = lang === 'pt' ? 'pt-PT' : 'en-GB'; document.title = t(document.title); translate(document.body)
if (window.top !== window.self) {
    const p = document.createElement('p'), a = document.createElement('a'); p.className = 'vr-from vr-framed'; p.textContent = t('The recorder does not work inside another page.') + ' '
    a.href = location.origin + location.pathname; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.textContent = t('Open it on its own'); p.append(a); document.body.replaceChildren(p)
}
else {
    window.addEventListener('pagehide', stopEverything)
    window.addEventListener('beforeunload', e => { if (state.status === 'recording' || state.status === 'paused' || [...unsaved].some(el => el.isConnected)) { e.preventDefault(); e.returnValue = '' } })          // a closed tab is a recording let go
    await initShell(state, config, api, emit)
    initJsApi(); initEasy()
}
