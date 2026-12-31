---
name: video-recorder
description: "Drive the Video Recorder in a browser through its JavaScript API: choose what is recorded, ask to start, pause, stop, and save the film. Use it when you control a browser tab with this page open."
license: Apache-2.0
metadata:
  version: "0.2.4"
---

# Video Recorder v0.2.4: the JS API

The page: https://video-recorder.tool.sovereignweb.site/v0.2.4/?view=all

Without `?view=all` it opens with a first screen in plain words, and "More choices" (`#vr-more`) shows the rest. While the JS API is on, the whole recorder is shown at once. `?lang=en` or `?lang=pt` chooses the language; without it, the browser does.

It records the screen, the camera and sound in the browser. The film stays in the tab until the person saves it, or gives it to SGit Send with "Send it".

## Before you start

1. The person turns the API on. On the page, under "JS API", they tick "Let scripts in this tab use the recorder". Do not tick it for them unless they asked you to. The browser remembers it for this site.
2. `window.__tool` is there while it is on, and the event `tool:ready` tells you. While it is off, `window.__tool` is undefined.
3. A person has to agree to each start. `startRecording()` shows a question on the page, and a real press on "Start recording" answers it. Then the browser asks for the camera, the microphone or the screen. If you press buttons in the browser for the person, press this one only when they asked you to record.

## Record

```js
__tool.setConfig({ mode: 'screen+audio', videoBitsPerSecond: 5000000 })
__tool.setRecordingName({ name: 'Trip' })
const started = __tool.startRecording()     // a promise; the question is on the page now, so do not wait here if you are the one who presses
// the person presses "Start recording" (#vr-ask-yes; it takes a press after 0.6 seconds), then chooses a screen
await started                               // { status: 'recording', durationMs: 12 }
await __tool.stopRecording()                // { status: 'stopped', durationMs: 5012 }
```

To save, press the button in the new tab of the page: `#dl-btns button`. "Send it" beside it opens https://send.sgit.ai/take/ in a new tab, and there the person chooses to whom it goes; press it only when they asked you to send. The API has no method for either. The API does not hand over the film.

## Methods

| Method | What it does |
|---|---|
| `getStatus()` | `{ status, durationMs }`. status: `idle`, `asking`, `requesting-permissions`, `recording`, `paused`, `stopped` or `error` |
| `getConfig()` | what is set, without the name |
| `setMode({ mode })` | what is recorded |
| `setConfig({ … })` | one setting or more. If one is wrong, none is changed |
| `setRecordingName({ name })` | the name of the film, at most 80 characters |
| `startPreview()` | asks, then shows the camera. Only for modes with the camera |
| `stopPreview()` | closes the camera |
| `startRecording()` | asks, then records |
| `pauseRecording()` | at once |
| `resumeRecording()` | asks, then goes on |
| `stopRecording()` | at once |
| `meta.getChoices()` | every value that each setting takes |
| `meta.getMethods()`, `meta.getEvents()`, `meta.getVersion()` | what this version has |

`startPreview`, `startRecording`, `resumeRecording` and `stopRecording` give a promise. The others answer at once, or throw.

## Settings

- `mode`: `audio`, `camera`, `screen`, `camera+audio`, `screen+audio`, `camera+screen`, `camera+screen+audio`, `viz+audio`, `screen+viz+audio`. viz is a moving picture made from the sound.
- `audioSource`: `mic`, or `screen` for the sound of a shared tab. It needs a mode with sound.
- `recordingMode`: `combined` for one file, `combined+separate`, or `separate`.
- `videoBitsPerSecond`: 1000000, 2500000 or 5000000.
- `layout`: `landscape`, `shorts` or `infographic`. The last two need the screen and the camera.
- `vizMode`: see `meta.getChoices().vizMode`.

Nothing can be set while it records, while the preview is on, or while the page is asking.

## When it says no

An error has a `code`:

| Code | Why |
|---|---|
| `off` | the person turned the API off |
| `declined` | the person said "Not now". Do not ask again unless they tell you to |
| `busy` | it records, asks, or shows the preview |
| `wrong-value`, `unsupported` | the setting does not exist here, or this browser cannot do it |
| `not-recording`, `not-paused` | there is nothing to pause, stop or go on with |
| `not-started` | the browser or the person refused the camera, the microphone or the screen, or it failed. The message says which |
| `stopped` | the recording was stopped while the page was asking |

## Events on `window`

`tool:ready`, `tool:record:armed`, `tool:record:start`, `tool:record:pause`, `tool:record:resume`, `tool:record:stop`, `tool:error`. Speak only after `tool:record:start`.

## Tried

In Chromium, with a made-up camera, microphone and screen. Not in Safari or Firefox, and not on a phone.
