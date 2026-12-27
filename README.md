# Pop-up Face Check-in

[![GitHub Pages](https://github.com/ttomohisa/htmlapps-popup-face-check-in/actions/workflows/deploy-pages.yml/badge.svg)](https://github.com/ttomohisa/htmlapps-popup-face-check-in/actions/workflows/deploy-pages.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Single HTML](https://img.shields.io/badge/distribution-single%20HTML-0ea5e9)](https://ttomohisa.github.io/htmlapps-popup-face-check-in/)

[日本語版 README](README.ja.md)

Keep an attendance list for a short event. Check guests in by name, or register a photo to use the camera at the door. You can record a single arrival or track people coming and going.

Face matching runs locally in the browser. The app does not upload registration photos or camera frames to a server.

## Live demo

### [Open Pop-up Face Check-in on GitHub Pages](https://ttomohisa.github.io/htmlapps-popup-face-check-in/)

GitHub Pages delivers the initial HTML. After it loads, face detection, feature extraction, matching, registration, history, and export are processed locally on your device. Runtime/model assets are embedded in the generated standalone HTML.

[![Preview of names before importing a CSV](assets/screenshot-en.png)](https://ttomohisa.github.io/htmlapps-popup-face-check-in/)

[Registration in Japanese](assets/screenshot.png) · [Check-in on a phone](assets/screenshot-mobile.png). The examples use fictional guests with no face data.

## Features

- **Run reception without a server** — Face detection and matching stay in the browser, with no account, backend, analytics, or cloud database required.
- **Bring your roster** — Import names from one CSV column, add people by name, or register photos for camera check-in. People with the same name can stay on separate rows.
- **Choose check-in or entry/exit tracking** — Record one-time attendance or repeated entry, exit, and re-entry events from the same app.
- **Recover from mistakes safely** — Check-in cancellation, participant deletion, and matching-data removal use clear confirmation and Undo where recovery is safe.
- **Carry registration data between devices** — Save encrypted `.popupface` registration files with password protection, then import them on another device without including attendance history.
- **Keep control of face data** — Choose how long to keep the roster. If a guest no longer wants face matching, remove their face data without losing their attendance history.

## Quick start

### Use the web demo

Open the [GitHub Pages demo](https://ttomohisa.github.io/htmlapps-popup-face-check-in/). No installation or account is required.

Camera access requires a secure context. GitHub Pages uses HTTPS, so modern browsers can request camera permission normally.

### Use an offline release

Download the versioned `.html` file from [GitHub Releases](https://github.com/ttomohisa/htmlapps-popup-face-check-in/releases/latest) and open it in your browser. If you downloaded the distribution ZIP, extract it and open `dist/index.html`. Both contain the runtime and models. For camera use, grant permission when prompted. If your browser restricts the camera for local files, open the standalone HTML through localhost or HTTPS. Name-only registration and manual check-in work without a camera.

### Build a fully standalone HTML file

1. Download or clone this repository.
2. Double-click `setup-assets.bat` on Windows once to download the pinned runtime and models.
3. Double-click `build-standalone.bat`.
4. Copy `dist/index.html` wherever you need it.
5. Open that single HTML file in a current browser.

Python and Node.js are not required. The setup/build scripts use Windows PowerShell. They keep the original SFace model and prepare a copy for development and distribution with duplicate inputs for fixed weights removed.

### Local development

From a source checkout, run `setup-assets.bat` once. To serve the editable source and local assets, run

```bat
start-local.bat
```

Then open the local URL printed by the script. `localhost` is treated as a secure context by modern browsers, so camera access is available during development.

## Usage

1. Select Japanese or English in the setup dialog, then choose **Check-in** or **Entry / exit**.
2. Choose **Today only**, **Until the browser is closed**, or **Delete manually**. Review the handling precautions, select the acknowledgement, and start the session. Select the current retention period to change it later.
3. Choose **By photo** or **By name** in Register. When adding a name that already exists, enter a group or ticket number to distinguish the guests. A participant registered with photos can have up to three matching samples; original registration photos are not retained by the app after processing.
4. Open **Check in**. To use face matching, register at least one person by photo and start the camera. The app requires two consecutive matches before recording attendance. **Reception mode** opens a preflight check for the roster, matching engine, and camera.
5. Choose **Find by name** to record an attendee without the camera. If the name is missing, add the guest and then check them in. Choose Undo in the same dialog to correct the last record.
6. Review recent activity and history. Search history by name, filter by All / Manual / Face matching, and check the shown/total count. Check-in or entry/exit records can be cancelled after confirmation, with Undo immediately afterward.
7. Export all attendance history as CSV or JSON when needed. History filters affect only the displayed list; both exports always include every record in the session. These exports do not include face thumbnails or face-matching data.
8. Open **History → Finish session** to review the full record count and optionally save a CSV. **Review data to delete** opens a separate confirmation for deleting the local roster and history. The app cannot delete exported files. Remove any CSV, JSON, or `.popupface` files you no longer need.

Use the **?** in the header for instructions, data handling and app information. Expand **About this app** at the end of Help for the version, app license and UTC build time. On a phone, use the bottom navigation to move between registration, the desk and the roster.

### Import a list of names

1. In **Register → By name**, choose **Import names from CSV** and select a CSV file.
2. Check the encoding and whether the first row contains column titles, then select the column with attendee names. If an Excel CSV displays garbled Japanese, try Shift_JIS / Windows-31J.
3. Review the preview and skipped rows before adding the names. Blank names are not imported. Identical names, including names already on the roster, stay separate rather than being merged. Add a group or ticket number afterward if staff need to tell people apart.

The limit is 2 MiB, 1,000 data rows and 100 columns per file. Correct invalid names in the CSV before importing; names are not silently shortened.

Only the selected name column is imported. The file and other columns, such as email or phone number, are not saved. Importing does not check anyone in or create face-matching data.

### Stop face matching for one guest

In **People**, find the guest and choose **Switch to name only**. Check the name in the confirmation. Choose **Delete face data** to continue. This removes their face thumbnail and all matching samples from the current roster, without removing their name, distinguishing detail, or attendance history. It can't be undone. You can still find and record them by name.

New `.popupface` exports from this roster no longer contain that guest’s face data. Previously saved copies and copies on another device are unchanged. Remove outdated files where appropriate; replacing the roster with an earlier backup can restore face data from that file. Adding a backup skips IDs already on the current roster, but can restore face data for a guest who was removed from it.

If another tab still shows the old roster, close it or reload it. A tab using the same browser storage cannot save an older roster over the removal. The change does not erase copies that are open or saved elsewhere.

### Check-in and Entry / Exit modes

**Check-in** stores the first attendance time for each person and does not overwrite it on later matches.

**Entry / Exit** records repeated entry, exit, and re-entry events in chronological order. After recording a person, automatic matching for that same person is temporarily locked until their face leaves the camera view, preventing an immediate entry → exit pair from one continuous appearance.

Manual entry/exit ignores repeated activations for the same person while their save is pending. You can still record another person, or record a later exit after the entry finishes saving.

### Matching settings

Choose **Easier match**, **Standard**, or **Stricter**. Open the advanced settings to adjust the similarity threshold and the minimum difference between the two best candidates.

The default behavior uses:

- Similarity threshold: `0.50`
- Top1 − Top2 margin: `0.06`
- Automatic check-in: the same person must match `2 consecutive times`
- Camera inference interval: approximately `0.8 seconds`

Test with the actual cameras, lighting, and registration photos you plan to use before a real event.

## Registration data files

Open **People** to see how many people are registered, how many have checked in (or are currently inside), and how many matching samples are stored. Choose **Name list → Save CSV** for the names CSV. Under **Registration file**, choose **Load** or **Save** for an encrypted roster.

### Participant list CSV

The CSV from **People → Name list** contains names only. It does **not** include face thumbnails, matching data, or attendance history. To add the names to another desk, use **Register → By name → Import names from CSV**.

### Encrypted `.popupface` registration file

The file carries participant names, IDs, registration times, optional group or ticket details, and model compatibility information. Each photo registration includes a small thumbnail and up to three matching samples. A photo-only roster uses file format 1. A roster containing any name-only registrations uses format 2 and requires v1.1.0 or later to import. Both formats exclude attendance history and retention settings.

Choose a password of at least eight characters. The app uses Web Crypto to encrypt the file and does not store the password. On import, enter the password, check the preview, and select the retention period. **Add to current registration** keeps the current history and skips matching participant IDs. **Replace current registration** replaces the roster and clears its attendance history. Export any history you need first.

Because `.popupface` files contain data that can be used to identify people, treat them as sensitive files. Avoid unnecessary sharing or long-term storage, and delete them when they are no longer needed.

### Updating from v1.1.x

On first launch, v1.2.0 updates the browser’s IndexedDB database without replacing existing roster records. If the app asks you to close other tabs, close any tabs running the older version and let the update finish. An older app cannot open the upgraded database in the same browser profile and origin.

If you need to keep using v1.1.x, save an encrypted registration file from your current roster and export attendance separately before updating. In a separate browser profile, open the older version and import the registration file. The registration file formats have not changed; attendance exports are for reference, not for restoration.

## Publish with GitHub Pages

Set **Settings → Pages → Build and deployment → Source** to **GitHub Actions**. Merging a PR into `main` starts the Pages build and deployment. If the PR changes the version in `app.config.json`, a separate workflow verifies the build, tags the merged commit and publishes the HTML, distribution ZIP and `SHA256SUMS.txt` in GitHub Releases. PR checks alone do not publish a release.

## Development and build layout

The repository follows [`ttomohisa/htmlapps-template`](https://github.com/ttomohisa/htmlapps-template) and keeps the application source separate from generated output.

```text
.
├─ src/index.template.html       # Application source
├─ app.config.json               # App/build configuration
├─ dependencies.json             # Runtime/model metadata
├─ setup-assets.bat              # Download pinned ORT/model assets
├─ build-standalone.bat          # Windows build entry point
├─ build-standalone.ps1          # Standalone HTML builder
├─ scripts/                      # Setup, verification, and template tooling
├─ components/                   # Reusable htmlapps-template UI references
├─ assets/
│  ├─ screenshot.png
│  ├─ screenshot-en.png
│  └─ screenshot-mobile.png
└─ dist/index.html               # Generated single-HTML artifact
```

Do not edit generated files in `dist/` directly. Update `src/index.template.html`, configuration, or build scripts instead.

### Update runtime and models

Runtime/model versions are pinned by the repository configuration and setup script. Run:

```bat
setup-assets.bat
```

The setup verifies the official YuNet and SFace model files before use. The current runtime is ONNX Runtime Web 1.22.0; OpenCV.js is not included at runtime.

### Standalone build

```bat
build-standalone.bat
```

The build embeds ONNX Runtime Web, WASM, YuNet, and SFace into `dist/index.html`. Large assets are gzip-packed when it materially reduces size and are expanded locally with `DecompressionStream` at startup.

The build also writes `dist/build-size-report.json` so size regressions can be reviewed.

## Privacy and runtime network protection

Face thumbnails and face-derived matching data can identify people and should be handled carefully.

The app is designed so that:

- Registration source photos are processed locally and not retained after registration. For skipped photos, the page keeps the file name and reason so you can choose replacements.
- Additional second/third registration photos are discarded after their matching data is created.
- Camera frames and live matching frames are not saved.
- Face matching data is not sent to an application server.
- Attendance CSV/JSON exports exclude face thumbnails and matching data.
- `.popupface` exports are password-protected and exclude attendance history.
- A complete face-data deletion action removes registered people, thumbnails, matching data, and attendance state from the app's local/session storage.

The standalone build blocks normal HTTP/HTTPS runtime connections. `blob:` is allowed by Content Security Policy because ONNX Runtime must load the WASM module that is already embedded in the HTML. This does not permit the app to fetch remote HTTP/HTTPS resources.

Before using the app, confirm the purpose, necessity, consent requirements, and organizational rules that apply to handling face-related data in your environment.

## Limitations

- This tool is for temporary event reception and attendance workflows. It is **not** intended for legal identity verification, access-control security gates, or other high-assurance authentication.
- Face matching can produce false matches or missed matches. Manual check-in is provided as a fallback.
- Accuracy depends on lighting, camera quality, face angle, expression, registration photos, and threshold settings.
- A participant's second and third registration photos improve matching variety but do not guarantee recognition in all conditions.
- Browser storage can be cleared by the user, browser, device policy, or private-browsing behavior. Export registration data when you need a portable backup.
- `Until the browser closes` uses browser session storage semantics; session-restore features can affect when that data disappears. Use explicit deletion when certainty matters.
- Camera behavior and available camera devices vary by browser and operating system.

## Dependencies

| Component | Version | License | Purpose |
| --- | ---: | --- | --- |
| ONNX Runtime Web | 1.22.0 | MIT | Browser-side ONNX inference |
| YuNet | 2026may | MIT | Face detection and landmarks |
| SFace INT8 | 2021dec-int8 | Apache-2.0 | Face feature extraction for matching |

Face alignment, YuNet post-processing, cosine matching, storage, encryption, and the application UI are implemented directly in browser JavaScript/Canvas APIs. See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) for details.

## Contributing

Bug reports and feature proposals are welcome through GitHub Issues. See [CONTRIBUTING.md](CONTRIBUTING.md) for development guidance and [APP_SPEC.md](APP_SPEC.md) for the product contract.

## License

Copyright © 2026 ttomohisa

Licensed under the [MIT License](LICENSE).

## Regression validation

Use Node.js 22 or later and PowerShell for repository validation. After building both `dist/index.html` and `popup-face-check-in.html`, run `node scripts/test-regressions.cjs`. The gate runs all source tests and the application regressions against both release copies, failing on any test or missing prerequisite. `--source-only` runs the complete source suite without rebuilding. The standalone build remains Node-free. Verify scrolling, touch, focus, and camera behavior in a real browser. For offline release checks, follow [VERIFY_OFFLINE.md](VERIFY_OFFLINE.md).

## Version and licensing

In Help, open **About this app** for the version, UTC build time, full app license and source address. This works even in a saved HTML file with no connection. **Copy version info** copies only public build details. Input and filenames stay out of the clipboard. Review the separate credits and licenses for bundled software or assets.

## v1.2.1

Choosing and retrying registration or check-in photos now uses the visible picker for keyboard input. Tab skips invisible controls. Enter or Space opens the picker once.

## v1.2.2

Assistive technology can announce status messages.
