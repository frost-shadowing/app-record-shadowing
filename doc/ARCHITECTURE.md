# System Architecture

## Project Overview

Shadowing Practice is a lightweight Electron + React application for local shadowing practice. The app enables users to:
- Load and play MP4 model audio
- Record their own voice using the system microphone
- Compare their recording with the model audio
- Display time-synced subtitles (SRT/VTT) or plain text (TXT)

All processing occurs locally with no server or cloud dependencies.

## System Architecture Diagram

```
┌─────────────────────────────────────────────────────┐
│           Shadowing Practice Desktop App             │
│         (Electron 39 + React 18 + Vite 6)           │
├─────────────────────────────────────────────────────┤
│                                                      │
│  ┌─────────────────────────────────────────┐       │
│  │       React Frontend (ShadowingApp)     │       │
│  │                                         │       │
│  │  ├─ Recording Panel                   │       │
│  │  │  ├─ Microphone Picker              │       │
│  │  │  ├─ Record / Stop Button           │       │
│  │  │  └─ Recording Playback             │       │
│  │  │                                     │       │
│  │  └─ Source Panel                      │       │
│  │     ├─ Video File Upload              │       │
│  │     ├─ Saved URLs Dropdown            │       │
│  │     ├─ Subtitle/Text File Upload      │       │
│  │     ├─ Video Player + Overlay         │       │
│  │     │  ├─ SRT/VTT Time-Synced Display │       │
│  │     │  └─ TXT Scrollable Display      │       │
│  │     └─ Status / Error Messages        │       │
│  │                                         │       │
│  └─────────────────────────────────────────┘       │
│                    │                                 │
│                    ├─ IPC Bridge                    │
│                    │ (preload.cjs)                  │
│                    │                                 │
│            ┌───────┴────────┐                       │
│            │                │                       │
│  ┌─────────▼──────┐  ┌─────▼──────────┐            │
│  │  Electron Main │  │  Browser APIs   │            │
│  │  (shadowing-   │  │  - MediaRecorder│            │
│  │   main.js)     │  │  - getUserMedia │            │
│  │                │  │  - FileReader   │            │
│  │  ├─ Window Mgmt│  │  - Blob URL     │            │
│  │  ├─ IPC Handler│  │                 │            │
│  │  ├─ File I/O   │  │                 │            │
│  │  └─ Permissions│  │                 │            │
│  └────────────────┘  └─────────────────┘            │
│         │                                            │
│    ┌────┴──────────────────┐                        │
│    │                       │                        │
│    ▼                       ▼                        │
│  Local Files         System Devices                │
│  - source-          - Microphones                  │
│    links.json       - Audio Capture                │
│  - User userData                                   │
│                                                      │
└─────────────────────────────────────────────────────┘
```

## Key Components

### 1. Frontend (React Component)

**File**: `src/ShadowingApp.jsx` (340+ lines)

**Responsibilities**:
- Microphone enumeration and selection
- MP4 file upload and playback
- Subtitle/text file parsing and display
- Audio recording with MediaRecorder API
- Saved URLs management via IPC
- Real-time UI updates and error handling

**State Management**:
```javascript
const [sourceName, setSourceName] = useState("");
const [sourceUrl, setSourceUrl] = useState("");
const [recordingUrl, setRecordingUrl] = useState("");
const [isRecording, setIsRecording] = useState(false);
const [recordingSeconds, setRecordingSeconds] = useState(0);
const [microphones, setMicrophones] = useState([]);
const [selectedMicId, setSelectedMicId] = useState("");
const [sourceLinks, setSourceLinks] = useState([]);
const [subtitleData, setSubtitleData] = useState(null);
const [subtitleName, setSubtitleName] = useState("");
const [sourceCurrentTime, setSourceCurrentTime] = useState(0);
const [status, setStatus] = useState("");
const [errorText, setErrorText] = useState("");
```

### 2. Main Process (Electron)

**File**: `Desktop/electron/shadowing-main.js` (57 lines)

**Responsibilities**:
- Window creation and lifecycle
- IPC handlers for saved URLs (source-links:list, add, remove, open)
- JSON file I/O for persistent storage
- Permission handling for microphone and media
- Shell integration (open URLs in browser)

**IPC Handlers**:
```javascript
ipcMain.handle("source-links:list", async () => {...});
ipcMain.handle("source-links:add", async (_event, sourceLink) => {...});
ipcMain.handle("source-links:remove", async (_event, id) => {...});
ipcMain.handle("source-links:open", async (_event, sourceLink) => {...});
```

### 3. Preload Script

**File**: `Desktop/electron/preload.cjs` (CommonJS)

**Responsibilities**:
- Secure IPC bridge between renderer and main process
- Exposes `window.sourceLinksApi` for React component
- Context isolation enabled (`contextIsolation: true`)

**API**:
```javascript
window.sourceLinksApi = {
  list: () => ipcRenderer.invoke("source-links:list"),
  add: (sourceLink) => ipcRenderer.invoke("source-links:add", sourceLink),
  remove: (id) => ipcRenderer.invoke("source-links:remove", id),
  open: (sourceLink) => ipcRenderer.invoke("source-links:open", sourceLink)
};
```

### 4. Subtitle Parser

**File**: `src/ShadowingApp.jsx` (embedded functions)

**Subtitle Format Support**:

#### SRT / VTT (Timed Format)
- Parses time-code blocks: `00:00:00,500 --> 00:00:05,000`
- Extracts text and removes HTML tags
- Returns: `{ type: "timed", cues: [{start, end, text}, ...] }`
- Real-time sync: `activeSubtitle` computed from `sourceCurrentTime`

#### TXT (Plain Text Format)
- No time-code parsing
- Returns entire content: `{ type: "text", content: "..." }`
- Displayed in scrollable area below video

**Key Functions**:
```javascript
function parseSubtitleTimestamp(value) {
  // Converts "HH:MM:SS.MS" or "HH:MM:SS,MS" to seconds
}

function parseSubtitles(content, fileName) {
  // Routes to correct parser based on file extension
  // Returns { type, cues } or { type, content }
}
```

### 5. Audio Recording

**Technology**: MediaRecorder API + navigator.mediaDevices

**Flow**:
1. `loadMicrophones()` → `enumerateDevices()` → filters `audioinput`
2. `startRecording()` → `getUserMedia({ audio: { deviceId: { exact: selectedId } } })`
3. `MediaRecorder(stream)` → captures audio in WebM/WAV format
4. Chunks stored in `chunksRef`, converted to Blob, then Blob URL for playback

**Error Handling**:
- `NotAllowedError` → Permission denied in OS
- `NotFoundError` → No microphone available
- `NotReadableError` → Device in exclusive use
- `OverconstrainedError` → Selected device unavailable

## Directory Structure

```
app-record-shadowing/
├── src/
│   ├── ShadowingApp.jsx          # Main React component (340+ lines)
│   └── styles/
│       └── shadowing.css          # Component styling
│
├── Desktop/electron/
│   ├── shadowing-main.js          # Electron main process (57 lines)
│   └── preload.cjs                # IPC preload bridge (CommonJS)
│
├── doc/
│   ├── ARCHITECTURE.md            # This file
│   ├── DEPLOYMENT.md              # Build & distribution guide
│   ├── DEVELOPMENT.md             # Development workflow
│   └── TROUBLESHOOTING.md         # Troubleshooting guide
│
├── doc_jp/
│   ├── ARCHITECTURE_JP.md         # Japanese architecture
│   └── ... (Japanese versions)
│
├── index.html                     # Vite entry
├── vite.config.js                 # Vite configuration
├── package.json                   # Dependencies & scripts
├── README.md                      # Japanese readme
└── README_EN.md                   # English readme
```

## Data Flow

### Recording Flow
```
User clicks "Start Recording"
    ↓
getUserMedia(selectedMicId)
    ↓
MediaRecorder starts capturing audio stream
    ↓
Chunks accumulated in chunksRef
    ↓
User clicks "Stop Recording"
    ↓
Blob created from chunks → Blob URL
    ↓
setRecordingUrl(blobUrl)
    ↓
<audio> element plays recorded WAV/WebM
```

### Subtitle Display Flow (SRT/VTT)
```
User uploads .srt or .vtt file
    ↓
parseSubtitles(content, fileName)
    ↓
Returns { type: "timed", cues: [...] }
    ↓
setSubtitleData(data)
    ↓
Video onTimeUpdate → setSourceCurrentTime(currentTime)
    ↓
activeSubtitle = cues.find(c => now >= c.start && now < c.end)
    ↓
Subtitle text overlaid on video player
```

### Text Display Flow (TXT)
```
User uploads .txt file
    ↓
parseSubtitles(content, fileName)
    ↓
Returns { type: "text", content: "..." }
    ↓
setSubtitleData(data)
    ↓
Text rendered in .text-display (scrollable area)
    ↓
Display beneath video player
```

### Saved URLs Flow
```
User clicks "Add URL"
    ↓
window.sourceLinksApi.add({id, label, url})
    ↓
IPC sends to main process
    ↓
Validates URL (HTTP/HTTPS only)
    ↓
Writes to userData/source-links.json
    ↓
window.sourceLinksApi.list()
    ↓
Populate dropdown with saved links
    ↓
User selects URL → window.sourceLinksApi.open(link)
    ↓
shell.openExternal(url) → opens in browser
```

## Key Technologies

| Layer | Technology | Version | Purpose |
|-------|-----------|---------|---------|
| Frontend | React | 18.3.1 | UI framework |
| Build Tool | Vite | 6.4.2 | ES module bundling |
| Desktop | Electron | 39.2.7 | Cross-platform desktop app |
| Audio API | MediaRecorder | Native | Local audio capture |
| File I/O | Node.js fs | Built-in | Persistent storage (IPC-proxied) |
| CSS | Vanilla CSS | — | Responsive layout |

## Performance Considerations

- **Bundle Size**: ~157 kB gzipped (React + Vite optimizations)
- **Memory**: Blob URLs cleaned up on file change to prevent leaks
- **Subtitle Sync**: Realtime via onTimeUpdate (every ~100ms)
- **Recording**: Stored in memory, streamed to Blob on stop
- **Microphone List**: Cached, refreshed on "Refresh" button click

## Security & Privacy

- All file processing occurs locally in the browser / Electron
- Microphone access requires user permission (OS-level)
- No cloud data transmission
- Saved URLs validated to HTTP/HTTPS only
- IPC context isolation prevents renderer from accessing Node.js directly
