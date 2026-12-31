/* steady.js: one size for the film, also when the camera changes its size while it records (Issues__Send #1129, a turned phone, found by cl-1.send.qa, 31 December 2026; #1087, a computer).
 * A turned phone gives a tall picture where it gave a wide one. The MP4 that Chromium records cannot change its size: from there on the film did not play. So the
 * camera is drawn into a frame that keeps the size of the first picture, whole, with bars at its sides after a turn. The drawing and its ticker are those of sg-capture.js for the screen with the camera.
 * A camera of a computer can do the same, for example a phone that is used as one. Only where that was seen: Chromium with MP4. Other browsers record as before. */
import { captureCanvasStream, startBackgroundSafeTicker } from '../engines/sg-capture/sg-capture.js'
import { getBestMimeType } from '../engines/sg-video-recorder/sg-video-recorder.js'

const needed = () => !!navigator.userAgentData && getBestMimeType().startsWith('video/mp4')
const seen = video => new Promise((ok, no) => { if (video.videoWidth) return ok(); const slow = setTimeout(() => no(new Error('The camera gave no picture.')), 5000); video.addEventListener('resize', () => { if (video.videoWidth) { clearTimeout(slow); ok() } }) })

/** The tracks of the camera's picture to record, and stop(). Sound is not in them. */
export async function steady(camera, fps = 30) {
    if (!needed()) return { tracks: camera.getVideoTracks(), stop() {} }
    const video = Object.assign(document.createElement('video'), { muted: true, playsInline: true, srcObject: new MediaStream(camera.getVideoTracks()) }); video.play().catch(() => {}); await seen(video)
    const canvas = Object.assign(document.createElement('canvas'), { width: video.videoWidth & ~1, height: video.videoHeight & ~1 }), pen = canvas.getContext('2d', { alpha: false })
    const draw = () => {
        const w = video.videoWidth, h = video.videoHeight; if (!w || !h) return
        const k = Math.min(canvas.width / w, canvas.height / h), x = (canvas.width - w * k) / 2, y = (canvas.height - h * k) / 2
        if (x > 1 || y > 1) pen.fillRect(0, 0, canvas.width, canvas.height); pen.drawImage(video, x, y, w * k, h * k)
    }
    const { videoTrack, pushFrame } = captureCanvasStream(canvas, fps); draw(); pushFrame(); const stop = startBackgroundSafeTicker(fps, () => { draw(); pushFrame() })
    return { tracks: [videoTrack], stop() { stop(); videoTrack.stop(); video.srcObject = null } }
}
