# Spec for cdn-meditation-downloads

branch: claude/feature/cdn-meditation-downloads
figma_component (if used): n/a

## Summary
Slim down the app bundle by removing the predefined meditation audio files from `assets/audios/` and hosting them on GitHub Releases instead. On first launch the app downloads the full set of predefined meditation audios to the device's persistent storage and then loads them locally from there for every subsequent session. Bell sounds and any other non-predefined audio are out of scope and remain bundled. The user must never lose a downloaded file across app restarts, and the predefined meditations feature ([[predefined-meditations-audio]]) must continue to work end-to-end once the download has completed.

## Functional Requirements

### Asset hosting
- The 12 predefined meditation audio files currently in `assets/audios/` are removed from the repo and the app bundle:
  - `Short-Instr_English_GroupSitting_GroupSitting_Janani_2001.mp3`
  - `Long-Instr_English_GroupSitting_GroupSitting_Setu_2000.mp3`
  - `Day01_Morning_Chantings_Chanting_10day.mp3` through `Day10_Morning_Chantings_Chanting_10day.mp3`
- These files are uploaded as assets to a GitHub Release on the project's repository. The release acts as the CDN — files are fetched over HTTPS from the public release asset URLs.
- The release is versioned (e.g. `audio-v1`) so that future changes to the audio set can be published as a new release without breaking existing installs.
- Bell sounds and any other small UI audio remain bundled with the app — only predefined meditation audios move to the CDN.

### Catalog manifest
- The app holds a static, code-level manifest mapping each predefined meditation `id` to:
  - Its remote URL on GitHub Releases.
  - The expected local filename to store it under.
  - The release version it belongs to.
- This manifest is the single source of truth used by both the downloader and the session player.

### First-launch download
- On first launch (no audios present locally), the app shows a dedicated full-screen "Downloading meditations" state before the Home screen becomes interactive.
- The screen visually matches the app's calm, warm, minimal style (cream background, warm-brown text, terracotta accent) and includes:
  - A brief, friendly explanation ("Preparing your meditations…").
  - Overall progress indication (e.g. "3 of 12" and/or a progress bar).
  - A retry control that appears only if a download fails.
- Downloads run in parallel with a small concurrency cap (e.g. 3 at a time) so the user is not waiting on a strictly serial queue.
- Each file is written atomically to the app's persistent document directory under a dedicated subfolder (e.g. `meditation-audio/`). A partially written file from a failed download must never be presented as complete.
- Once all files are present locally, the download screen dismisses itself and the Home screen renders normally.

### Subsequent launches
- On every launch after the first, the app checks that every file declared in the manifest exists locally. If they all exist, no network call is made and the Home screen renders immediately.
- If one or more files are missing (user cleared storage, file deleted, partial first-launch download survived a crash), only the missing files are downloaded. The same download screen is shown but it indicates exactly how many files are missing.

### Playback integration
- The session player no longer references bundled `require('…mp3')` paths for predefined meditations. Instead, it resolves a local file URI from the catalog manifest and the device's documents directory and passes that URI to `expo-av`.
- All existing predefined meditation behavior from [[predefined-meditations-audio]] (audio scheduling, bell suppression, pause/resume, early stop, partial sessions) continues to work unchanged once playback is wired to local files.

### Storage and retention
- Downloaded files live in the app's persistent document directory and survive app updates and restarts (they only disappear if the OS clears app data, the user uninstalls, or the user manually clears storage).
- The app does not need to expose a "delete downloads" UI in this spec.

### Network failure handling
- If a download fails (network error, non-2xx response, file integrity issue), the file is treated as missing. The download screen shows an inline error message ("Couldn't download some meditations") and a Retry button.
- Retry re-attempts only the missing/failed files.
- The user cannot bypass the download screen while files are missing — the app is not usable without the full catalog (predefined meditations are the core feature).

### Telemetry / logging
- No analytics. Standard `console.warn`/`console.error` for failures is sufficient.

## Figma Design Reference (only if referenced)
- Not applicable. The download screen is a new lightweight screen styled to match the existing palette and tone; no Figma reference is required.

## Possible Edge Cases
- App is killed mid-download: on relaunch, partial files must not be treated as complete. The atomic write strategy (download to a temp path, rename on success) handles this.
- Device is offline on first launch: the download screen surfaces a clear "No connection" error with a Retry button. The user cannot proceed past it.
- Device runs out of disk space mid-download: surface a clear "Not enough space" error; do not leave broken files on disk.
- GitHub Releases asset URL returns a redirect: the downloader must follow redirects (GitHub uses 302 to a signed S3 URL for release assets).
- The file already exists locally but is corrupted/zero-byte from a prior crash: a size check after download (and ideally a non-empty check at load time) catches this; a corrupted file is re-downloaded.
- A future audio-set update (new release version) is published: existing installs still find their previous files locally and continue to work. Version migration is out of scope for this spec — it can be handled in a follow-up if/when needed.
- The user backgrounds the app mid-download: downloads should resume or restart gracefully on return; the screen should reflect actual current state, not stale progress.
- Storage permission prompts: not expected since the app's document directory does not require runtime permissions, but confirm during implementation.

## Acceptance Criteria
- The repo no longer contains the 12 predefined meditation audio files under `assets/audios/`, and the production app bundle is correspondingly smaller.
- A fresh install of the app shows the "Downloading meditations" screen on first launch and downloads all 12 audio files to the device's persistent document directory.
- After the first-launch download completes, the user lands on Home and can start any predefined meditation; audio playback works exactly as specified in [[predefined-meditations-audio]].
- Quitting and relaunching the app after a successful first-launch download goes straight to Home with no network calls.
- If a file is missing on launch, only that file is re-downloaded.
- A failed download leaves no partial file on disk and surfaces a Retry control.
- Bell sounds and other bundled audio continue to play normally and were not affected by the change.
- Manual (non-predefined) meditation sessions are not affected by this change in any way.

## Open Questions
- Which exact GitHub release tag / naming convention should be used for the audio assets (e.g. `audio-v1` vs. tying it to an app version tag)?
- Should the file integrity check rely only on a non-zero file size, or should the manifest also ship a checksum (e.g. SHA-256) per file for stronger validation? Checksums add safety at the cost of extra bytes in the manifest.
- Should the download screen show per-file progress, or only an aggregate "N of 12 + overall bar"? Aggregate is simpler and probably enough.
- Is there an acceptable maximum total size we should warn the user about before starting the download on metered connections, or do we just start unconditionally?
- Should a small "Audio downloaded" indicator appear anywhere on the Home/Stats screens for the user's awareness, or stay invisible? (Default assumption: invisible.)
- For the in-progress state on subsequent launches with missing files, should the screen wording differ from the first-launch wording, or is the same screen acceptable?

## Testing Guidelines
Create a test file (or files) in the `./tests` folder for the new feature, and create meaningful tests for the following cases, without going too heavy:
- Given an empty document directory, the launcher reports all manifest files as missing and triggers a download of every entry.
- Given a document directory where every manifest file exists, no download is attempted and the app proceeds straight to Home.
- Given a document directory where some files exist and some are missing, only the missing files are downloaded.
- A download that fails (simulated network error) does not leave a file on disk, marks the entry as failed, and surfaces the Retry path.
- Retry after a partial failure only re-attempts the failed files, not the ones that already succeeded.
- The session player, when given a predefined meditation id, resolves to the correct local file URI (built from the document directory + manifest filename) and not to a bundled `require(…)` reference.
- Bell sounds continue to load and play correctly (sanity check that the bundled-audio path is unaffected).
