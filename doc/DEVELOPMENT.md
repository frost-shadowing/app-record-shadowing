# Development Guide

## Prerequisites

- **Node.js 20.0.0+** - JavaScript runtime
- **npm 10.0.0+** - Package manager
- **Git** - Version control

### Verify Installation

```bash
node --version      # Should be v20.0.0 or higher
npm --version       # Should be 10.0.0 or higher
```

## Initial Setup

### 1. Clone Repository

```bash
git clone <repository-url>
cd app-record-shadowing
```

### 2. Install Dependencies

```bash
npm install
```

## Development Workflow

### Start Development Server

```bash
npm run dev
```

This command runs two processes in parallel:
- **React dev server** (Vite) on `http://127.0.0.1:5173`
- **Electron** main window (opens automatically after ~3s)

The dev server includes:
- Hot module replacement (HMR) for React components
- Instant CSS updates
- Fast rebuild on file changes

### Build for Production

```bash
npm run react:build
```

Creates optimized production bundle in `dist/` directory.

### Create Installer

```bash
# Windows x64 + ia32
npm run dist:win:all

# Windows x64 only
npm run dist:win

# Windows ia32 only (32-bit)
npm run dist:win32
```

Installers are saved to `release/` directory.

## Key Scripts

| Script | Purpose |
|--------|---------|
| `npm run react:start` | Start Vite dev server only |
| `npm run react:build` | Build React production bundle |
| `npm run start` | Start Electron (requires dist/ built) |
| `npm run dev` | Concurrent: Vite + Electron dev |
| `npm run dist:win:all` | Build installers (x64 + ia32) |
| `npm run move:exe` | Copy .exe from release/ to root |

## Project Structure

```
src/
├── ShadowingApp.jsx              # Main React component
│   ├── Recording panel (left)
│   │   ├── Microphone selector
│   │   ├─ Record/stop button
│   │   └── Recording playback
│   └── Source panel (right)
│       ├── Video file upload
│       ├── Saved URLs dropdown
│       ├── Subtitle/text upload
│       ├── Video player
│       └── Subtitle/text display
│
└── styles/
    └── shadowing.css             # All styling

Desktop/electron/
├── shadowing-main.js             # Electron main process
│   ├── Window creation
│   ├── IPC handlers
│   ├── File I/O
│   └── Permissions
│
└── preload.cjs                   # IPC bridge (CommonJS)
    └── window.sourceLinksApi     # Exposed API
```

## Component Development

### Adding New Features

#### Step 1: Understand the State Model

All state is in `ShadowingApp.jsx`. Key hooks:
```javascript
const [sourceName, setSourceName] = useState("");           // Video file name
const [sourceUrl, setSourceUrl] = useState("");             // Video Blob URL
const [recordingUrl, setRecordingUrl] = useState("");       // Recording Blob URL
const [isRecording, setIsRecording] = useState(false);      // Recording state
const [subtitleData, setSubtitleData] = useState(null);    // Parsed subtitles
const [sourceCurrentTime, setSourceCurrentTime] = useState(0); // Playback position
```

#### Step 2: Add UI Element

```jsx
// Example: Add a new control button
<button onClick={handleNewAction}>New Feature</button>
```

#### Step 3: Implement Handler

```javascript
function handleNewAction() {
  // Your implementation
  setStatus("Action completed");
}
```

### Subtitle Format Support

To add a new subtitle format:

1. Extend the `parseSubtitles()` function to detect the new format
2. Create a format-specific parser function
3. Return either `{ type: "timed", cues: [...] }` or `{ type: "text", content: "..." }`
4. Update file input `accept` attribute with the new file extension

**Example: Adding PDF support**
```javascript
function parseSubtitles(content, fileName) {
  if (fileName?.match(/\.pdf$/i)) {
    // Use a PDF library to extract text
    // Return { type: "text", content: extractedText }
  }
  // ... existing formats
}
```

### Error Handling

Use the `showError()` helper for user-facing errors:

```javascript
function showError(userMessage, error) {
  setErrorText(userMessage);
  console.error("Internal error:", error);
  setTimeout(() => setErrorText(""), 8000);
}
```

Errors automatically clear after 8 seconds. User message is user-friendly Japanese text; error object is logged for debugging.

## Microphone Error Messages

The app provides device-specific error guidance for each failure type:

| Error Type | Root Cause | User Message |
|-----------|-----------|--------------|
| `NotAllowedError` | OS-level permission denied | Permission not granted in Windows settings |
| `NotFoundError` | No audio input device available | No microphone connected |
| `NotReadableError` | Device in exclusive use | Another app using microphone exclusively |
| `OverconstrainedError` | Selected device unavailable | Selected device is unavailable |

See `getMicrophoneErrorMessage()` for full messages.

## Saved URLs Storage

Saved URLs are stored in Electron's `userData` directory:
```
C:\Users\<username>\AppData\Roaming\ShadowingPractice\source-links.json
```

Format:
```json
[
  {
    "id": "unique-id-1726000000000-xxx",
    "label": "NHK World",
    "url": "https://www.nhk.or.jp/..."
  }
]
```

All URLs are validated to use HTTP or HTTPS only.

## Testing Locally

### Manual Testing Checklist

- [ ] App launches without errors
- [ ] Microphone dropdown populates with system devices
- [ ] Can select different microphone
- [ ] Can record audio (press button, talk, press button again)
- [ ] Recording playback works
- [ ] Can load MP4 video and play it
- [ ] Can load SRT/VTT file and see time-synced subtitles
- [ ] Can load TXT file and see scrollable text
- [ ] Can save a URL and see it in dropdown
- [ ] Can open saved URL in browser
- [ ] Can delete saved URL from dropdown

### Performance Testing

Monitor bundle size after changes:
```bash
npm run react:build
# Check dist/ files, especially index-*.js
```

Target: Keep gzipped JS under 160 kB

## Common Issues

### "Failed to compile React" in terminal
- Check for JSX syntax errors
- Ensure all imports are correct
- Try `npm install` to update dependencies

### Electron won't launch
- Ensure `npm run react:build` has been run first
- Check dist/ folder exists and contains index.html
- Check console for error messages: `npm run dev` shows errors

### Subtitle not displaying
- Verify file format is correct (check extension)
- For SRT/VTT: ensure time format is `HH:MM:SS,MS` or `HH:MM:SS.MS`
- For TXT: file should contain plain text (no special encoding)

### Microphone recording produces no audio
- Check Windows Sound settings (device should show as "Ready")
- Try refreshing device list (click "再読込" button)
- Try a different microphone from dropdown
- Check if another app has exclusive access (Teams, Zoom, etc.)

## Debugging

### Enable Debug Logging

Add this to `src/ShadowingApp.jsx`:
```javascript
console.log("State updated:", { sourceUrl, recordingUrl, subtitleData });
```

### Use Browser DevTools

In development mode, press `Ctrl+Shift+I` to open DevTools.

**Useful tabs**:
- **Console** - See logged messages
- **Application → Cookies → FileSystemAPI** - Check stored data
- **Network** - (Limited in Electron, mainly for IPC debugging)

### Check Electron IPC Communication

In preload.cjs, add logging:
```javascript
const sourceLinksApi = {
  list: async () => {
    console.log("[IPC] Calling source-links:list");
    return ipcRenderer.invoke("source-links:list");
  }
};
```

## Code Style

- Use **React hooks** (not class components)
- Use **functional components**
- Keep components small and focused
- Use **const** for variables (not let/var)
- Use **arrow functions** (`=>`)
- Add **JSDoc comments** for complex functions

## Commit Message Format

```
[feature|fix|docs|refactor] Brief description

Detailed explanation if needed.

Fixes #123 (if closing an issue)
```

Example:
```
[feature] Add TXT file support for subtitle display

Extended parseSubtitles() to handle plain text files without time codes.
TXT content displays in scrollable area below video player.

Resolves #15
```

## Building Release Installers

```bash
# 1. Build React production bundle
npm run react:build

# 2. Create installers
npm run dist:win:all

# 3. Installers are ready in root directory:
#    - ShadowingPractice-Setup-x64.exe
#    - ShadowingPractice-Setup-ia32.exe
```

The `move:exe` script runs automatically after `dist:win:all` completes, copying installers from `release/` to project root.

See [DEPLOYMENT.md](DEPLOYMENT.md) for full distribution guide.
