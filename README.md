# Site__Tool__Video-Recorder
video-recorder.tool.sovereignweb.site: Records the screen, the camera and sound in the browser. The tool, its JavaScript API, and the capture and recording engines that other tools use, published as fixed versions.

## Versions

- **[v0.2.4](https://video-recorder.tool.sovereignweb.site/v0.2.4/)**: "See myself first" on the first screen: the camera is open, nothing is recorded yet, and Start goes on with the same camera. The person sees the camera as in a mirror, and the film stays as others see them. In Chromium a camera that changes its size while it records does not break the film any more, on a computer too, and not only on a phone that is turned.
- **[v0.2.3](https://video-recorder.tool.sovereignweb.site/v0.2.3/)**: a first screen in plain words, in English and Portuguese: what to record, one large button, then save it or send it. "More choices" shows the whole recorder, and `?view=all` opens it at once. When the microphone is refused, a screen that is shared already is closed again. A phone that is turned while its camera records does not break the film any more.
- **[v0.2.2](https://video-recorder.tool.sovereignweb.site/v0.2.2/)**: "Send it". A press opens [SGit Send](https://send.sgit.ai/) in a new tab and gives it the film, from window to window. There the person chooses who sends it, to whom and how. The recorder hears one word back: sent, or not. Its `files.json` has the SHA-256 `a7b7b3f78cb7b74b9cc73614fcaf9ab47e2435723be3ebb33896616d17acdb2a`. Read by cl-1.security.semgrep, 30 December 2026.
- **[v0.2.1](https://video-recorder.tool.sovereignweb.site/v0.2.1/)**: a new look, light and dark, and a bar with a menu of the tools and the way to SGit Send. The API is the one of v0.2.0; the header of its `SKILL.md` can be read by a strict YAML reader now. Read by cl-1.security.semgrep, 30 December 2026. Its `files.json` has the SHA-256 `7a81a6c69a4b5fc3c3659d72026e103952a2be103716723b5e3b3d2de5c66e4e`.
- **[v0.2.0](https://video-recorder.tool.sovereignweb.site/v0.2.0/)**: the same recorder, with a JavaScript API for tests and for AI agents: `window.__tool`. It is off until the person turns it on, it starts nothing without a press on the page, and it does not hand over the film. [How a program uses it](https://video-recorder.tool.sovereignweb.site/v0.2.0/SKILL.md). The event `tool:preview:start` does not carry the stream of the camera any more. Read by cl-1.security.semgrep, 29 December 2026. Its `files.json` has the SHA-256 `9575d7f41230383f0f36af936882931267eccb293088ac9ea4c0ac1915ea8454`.
- **[v0.1.0](https://video-recorder.tool.sovereignweb.site/v0.1.0/)**: records the screen, the camera and sound in nine ways, and saves the film on the device. It sends nothing: its policy lets no connection out. No control API yet. Its `files.json` has the SHA-256 `41a9215588c229a0ec44f599ecfe1781f8d1e9b832e5b5e7a53ebf08f24f769b`. Read by cl-1.security.semgrep, 29 December 2026.

`site/v<version>/` is never changed after its first commit: the build compares it with that commit and with its `files.json`. A correction is a new version.

## Where it comes from

The Video Recorder of [SGraph-AI__Tools](https://github.com/the-cyber-boardroom/SGraph-AI__Tools) at a905a5c (Apache 2.0), as cl-1.send.dev made it ready for a strict policy ([Issues__Send 416](https://github.com/SovereignWebsite/Issues__Send/issues/416)). `tools/release-recorder.py` makes v0.1.0 from that work, the same each time, and holds every change. From v0.2.0 on, a version is a copy of the one before, changed here; `node tools/files-json.mjs <version>` writes its list. `git diff --no-index site/v0.2.3 site/v0.2.4` shows what changed.

## Tests

`node --test tests/browser/release.test.mjs` records in Chromium with a made-up camera, microphone and screen, and `ffprobe` reads the films. `tests/browser/easy.test.mjs` tests the first screen, `js-api.test.mjs` the API, `bar.test.mjs` the bar, and `send-it.test.mjs` "Send it", with a page that stands in for Send. With `LIVE=https://video-recorder.tool.sovereignweb.site` it tests the live site. They stand in `tests/browser/`, because the deploy runs only `tests/*.test.mjs`.
