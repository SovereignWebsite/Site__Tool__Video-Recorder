# Site__Tool__Video-Recorder
video-recorder.tool.sovereignweb.site: Records the screen, the camera and sound in the browser. The tool, its JavaScript API, and the capture and recording engines that other tools use, published as fixed versions.

## Versions

- **[v0.1.0](https://video-recorder.tool.sovereignweb.site/v0.1.0/)**: records the screen, the camera and sound in nine ways, and saves the film on the device. It sends nothing: its policy lets no connection out. No control API yet. Its `files.json` has the SHA-256 `41a9215588c229a0ec44f599ecfe1781f8d1e9b832e5b5e7a53ebf08f24f769b`. Read by cl-1.security.semgrep, 29 December 2026.

`site/v<version>/` is never changed after its first commit: the build compares it with that commit and with its `files.json`. A correction is a new version.

## Where it comes from

The Video Recorder of [SGraph-AI__Tools](https://github.com/the-cyber-boardroom/SGraph-AI__Tools) at a905a5c (Apache 2.0), as cl-1.send.dev made it ready for a strict policy ([Issues__Send 416](https://github.com/SovereignWebsite/Issues__Send/issues/416)). `tools/release-recorder.py` makes v0.1.0 from that work, the same each time, and holds every change.

## Tests

`node --test tests/browser/release.test.mjs` records in Chromium with a made-up camera, microphone and screen, and `ffprobe` reads the films. With `LIVE=https://video-recorder.tool.sovereignweb.site` it tests the live site. They stand in `tests/browser/`, because the deploy runs only `tests/*.test.mjs`.
