# JARVIS — Personal AI Interface

A mobile-first assistant dashboard with Groq chat through Render, browser-based speech input, and Fish Audio voice output behind Render `/speak`. Built with plain HTML, CSS, and vanilla JavaScript; the existing JARVIS interface and animations are preserved. No provider API key is included in the frontend.

## Chat backend

The page sends its recent conversation to the existing Render `/chat` route. A system instruction asks JARVIS to address the user respectfully as “sir” when natural. The endpoint is:

```text
POST https://jarvis-backend-p5n6.onrender.com/chat
Content-Type: application/json
```

Request body:

```json
{
  "messages": [
    { "role": "system", "content": "Address the user respectfully as sir when natural." },
    { "role": "user", "content": "Hello" }
  ]
}
```

Successful responses are read from `choices[0].message.content`. The browser never receives the Groq API key; keep it in Render's server-side environment settings. The frontend origin must be allowed by the backend's CORS configuration.

**Live status (2026-12-11):** a direct `POST /chat` check returned HTTP 200 from `openai/gpt-oss-20b`; its short test reply addressed the user as “sir” under the system instruction. The latest `POST /speak` check returned HTTP 500 with `{"error":"Fish Audio voice generation failed."}`. The frontend request reached Render, but the backend did not return audio on that check. The generic server error does not reveal its cause; inspect the Render backend logs/provider configuration. Do not put provider credentials in this frontend.

## Voice output backend

When the Voice assistant switch is on, the frontend sends JARVIS speech text to:

```text
POST https://jarvis-backend-p5n6.onrender.com/speak
Content-Type: application/json

{"text":"Hello, sir. How can I help you?"}
```

The response is expected to be `audio/mpeg`. The browser plays that audio using an HTML audio element and a temporary object URL; browser `speechSynthesis` is not used. The wake acknowledgement also uses `/speak`. The voice-output panel shows loading and playback states; if Chrome blocks autoplay it exposes a tap-to-play retry. HTTP, CORS, invalid-content-type, empty-audio, timeout, and playback failures are reported while the text remains in chat.

The frontend contains no Groq, Fish Audio, or other provider API key. The browser sends text only to Render `/speak`; Fish Audio and its credentials stay behind the backend. Both `/chat` and `/speak` must allow the deployed frontend origin through CORS.

## Voice controls

- **Microphone button:** on the tap, the page calls `getUserMedia({audio:true})` synchronously before awaiting anything, so the browser permission prompt is tied to the user action. It stops the short permission-check stream after access is granted, then starts a fresh Web Speech recognition instance. Tap again to stop push-to-talk. If Chrome reports an existing mic grant, recognition starts directly from the tap; otherwise the page requests access first.
- **Voice assistant switch:** requests microphone access and listens for “Hey JARVIS” while this page is visible. It sends the acknowledgement to Render `/speak`, then opens a one-shot command capture. The wake phrase is foreground-only, not an OS hotword.
- **Voice responses:** with the switch on, JARVIS response text is posted to `/speak` and the returned MPEG audio is played. Browser `speechSynthesis` is not used for replies.
- Recognized commands and typed messages use the same Render `/chat` request. Spoken output is controlled by the existing voice switch.
- Permission-prompt waits time out after 15 seconds; a recognition session that never starts times out after 10 seconds; a `/speak` request times out after 60 seconds. The interface distinguishes permission, recognition, speech-generation, playback, autoplay-blocked, and failure states. If Android Chrome denies recognition after a permission prompt, tap the mic once more for a direct user-gesture retry.
- If voice was enabled before a refresh, the switch preference is restored but wake-word listening is not started silently; tap the microphone to resume it.

## Installable Android APK with Capacitor

The Android package wraps the existing `index.html`; it does not replace or redesign the JARVIS interface. Capacitor 8.5.2 uses `www/` as its staged asset directory. The build script copies the existing page there and adds a bundled native speech adapter only to the APK copy. Normal browser speech recognition remains unchanged. Android System WebView does not provide the browser Web Speech API, so the APK uses Android's native SpeechRecognizer through `@capacitor-community/speech-recognition` 8.0.0.

`capacitor.config.json` sets the display name to **JARVIS**, the initial package ID to `com.jarvis.assistant`, and the local WebView scheme to HTTPS. No external `server.url` is configured. Android permissions are limited to Internet and audio input/settings; no Groq, Fish Audio, or other provider keys are added. The existing `/chat`, `/speak`, and `localStorage` conversation behavior remain in the bundled page. Live preflights for both backend routes returned HTTP 204 with `Access-Control-Allow-Origin: *` for Capacitor's `https://localhost` origin. App-local conversation history persists between launches but is separate from Chrome's website storage; it is not automatically migrated from the browser into the first APK install. `localStorage` is not a secure vault or backup, and uninstalling/clearing app data removes it. The APK's WebView storage is separate from Chrome's website storage; chat history is not automatically migrated from the browser into the first APK install, but remains saved within the app between launches while its app data is retained.

### Build and download from your phone

This project includes `.github/workflows/android-apk.yml` for a cloud build; Android Studio is not required on your phone or computer.

1. Download and extract `JARVIS-Android-cloud-source.zip` from this workspace. Upload these files into your **existing** GitHub repository; do not create a new repository just for this wrapper. If the JARVIS project belongs at the repository root, extract the bundle there. If your existing JARVIS project is in a `jarvis-assistant/` subfolder, place the app files there and put `.github/workflows/android-apk.yml` at the repository root under `.github/workflows/`. The workflow detects either supported location. Commit and push the files. This workspace itself is not connected to a Git repository, so the cloud workflow cannot run until you do this from GitHub in your phone's browser.
2. In the repository, open **Actions → Build JARVIS Android APK → Run workflow**. The workflow also runs automatically on pushes to `main` or `master` that touch the root project files, the `jarvis-assistant/` subfolder, or the workflow.
3. After the run succeeds, download the **JARVIS-debug-APK** artifact from that workflow run and extract `app-debug.apk` from the downloaded ZIP.
4. On your Android phone, allow your browser or file manager to install unknown apps when prompted, open `app-debug.apk`, and tap **Install**.

The artifact is a debug-signed APK for direct installation/testing, not a Play Store release. Keep `com.jarvis.assistant` unchanged for future APK updates to install over the same app; changing the ID makes Android treat it as a different app. A Play Store/release build needs a separate release-signing key and workflow secrets; none are needed or included for this debug APK.

GitHub Actions uses Node 22, Java 21, and Android SDK 36. The current workspace has Node 20 and no Android SDK, and it is not linked to the existing GitHub repository, so **no APK has been built or device-tested here**. The cloud workflow must complete successfully before an APK can be called ready. Android speech recognition also depends on a speech service being available/enabled on the phone and should be tested on-device after installation.

## Open directly instead of the Arena preview

The current Arena workspace preview reports the microphone as blocked by Permissions Policy. That is a host-frame restriction, not a JARVIS setting: the child page cannot grant itself access, and Chrome's site permission cannot override the parent policy. Arena would have to delegate the microphone to the preview frame (for example, an iframe `allow="microphone"` plus a compatible top-level `Permissions-Policy` header). If Arena does not expose those host settings, this preview cannot be used for mic testing.

To host this unchanged static project directly on Render:

1. Use the existing Git repository if it already contains this folder. Otherwise, upload the existing `index.html` and `README.md` to a Git repository; do not add any API key.
2. In the Render Dashboard choose **New → Static Site**, connect that repository, and select the branch to publish.
3. If the two JARVIS files are at the repository root, leave **Root Directory** blank. Set **Build Command** to `echo "No build step required"` and **Publish Directory** to `.`. If they are inside a `jarvis-assistant` subfolder, set **Root Directory** to `jarvis-assistant` and keep **Publish Directory** as `.`.
4. Deploy. Render assigns an `https://<site-name>.onrender.com` URL and provides managed TLS. Open that URL as a top-level page in Android Chrome, not inside Arena's preview iframe.
5. If that direct page still reports a policy block, inspect the static site's response headers. Remove conflicting restrictive microphone policies; if necessary, set `Permissions-Policy: microphone=(self)` for `/*` in Render's custom-header settings.
6. Ensure the Render backend's CORS allowlist includes the new static-site origin for both `/chat` and `/speak`. This does not change either endpoint or expose its server-side provider keys.

Render's official guide documents free static hosting and managed TLS: https://render.com/docs/static-sites. Static-site response headers can be configured in the Dashboard: https://render.com/docs/static-site-headers.

## Android and browser troubleshooting

1. Open the deployed page directly in Chrome at its **HTTPS** URL. Do not use a downloaded `file://` page, plain HTTP, or an embedded/preview iframe. `getUserMedia()` requires a secure context; a containing frame may also block microphone access through Permissions Policy.
2. Tap the microphone and respond to Chrome's prompt. If no prompt appears, use Chrome's site controls (lock/tune icon or menu → Site settings → Microphone) for this exact origin. Also check Android **Settings → Apps → Chrome → Permissions → Microphone**, then reload the page.
3. Keep the tab in the foreground. Background tabs, locked screens, and closed browsers cannot be relied on to keep the wake listener active. If speech recognition reports a network error, check connectivity: Chromium's recognition service may rely on the browser vendor's online service.
4. If the page is embedded, open its HTTPS URL directly. The parent must explicitly delegate microphone access; allowing Chrome's site permission cannot override an embedding policy or a restricted preview sandbox.
5. If recognition still reports `not-allowed`, `audio-capture`, `network`, or `language-not-supported`, the UI now shows an error-specific explanation. A `getUserMedia()` grant does not prove the separate Web Speech recognition service will start successfully.

Speech recognition remains a browser feature. If `SpeechRecognition`/`webkitSpeechRecognition` is missing, speech input and wake-word listening are marked unsupported; typed chat and server-generated audio playback remain separate. Recognition may send audio to the browser provider and is not guaranteed offline. Fish Audio speech output is requested only from Render `/speak`; playback also requires correct CORS and browser audio permission.

## Verification status

Using Node 22, `npm ci` and `npm run android:sync` passed; Capacitor generated the Android shell and detected `@capacitor-community/speech-recognition` 8.0.0. The workspace's default Node 20 is below the pinned Capacitor CLI requirement of Node 22, which is why the cloud workflow is configured for Node 22. JavaScript syntax checks, browser/native mock checks, staging injection checks, and generated-manifest permission/app-label checks passed. Live preflights for `/chat` and `/speak` from `https://localhost` returned HTTP 204 with wildcard CORS. A live `/chat` test returned HTTP 200 and “Hello, sir.” The latest live `/speak` test returned HTTP 500 with `Fish Audio voice generation failed`; an earlier test had returned `audio/mpeg`, so current speech generation remains unverified. No Android Gradle APK assembly was run because this workspace has no Android SDK, and no APK was installed or tested on a phone. This workspace is not linked to the existing Git repository, so no cloud workflow has been run.

The Arena preview may block microphone access or cross-origin network requests. Use a normal HTTPS deployment for device testing.

## Conversation and preference storage

The page stores the last 80 user/assistant messages from successful `/chat` turns and the voice-assistant switch preference in this site's `localStorage`. Restored messages are re-rendered safely as text and included in later `/chat` requests. This storage is local to the same browser profile and site origin; it is not encrypted or synced between devices. Clear the site's browser storage to remove it. Microphone permission is managed by the browser and is not stored by the page.

Image tools, long-term memory beyond the saved chat history, internet search, cybersecurity tools, and Android/device automation remain unimplemented.
