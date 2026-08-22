]# Shadowing Practice

A local practice app where you can listen to MP4 model audio, record your own voice, and immediately play it back. Files and recording data are handled only on your device.

## Key Features

- **Model Playback** — Select and play MP4 video
- **Microphone Selection** — Choose from multiple microphone devices
- **Recording** — Record your voice in WAV/WebM format using the selected microphone
- **Playback** — Immediately play back your latest recording
- **Re-recording** — Recording again replaces the previous take with the new one
- **Subtitles / Text Display** — Support for SRT / VTT time-synced subtitles or TXT plain text display
- **Saved URLs** — Save and quickly access frequently-used model audio websites

## Supported Subtitle Formats

| Format | Description | Display Method |
|--------|-------------|-----------------|
| SRT    | SubRip format | Subtitles change at each timestamp, synchronized with video playback |
| VTT    | WebVTT format | Like SRT, subtitles are time-synced |
| TXT    | Plain text file | Display entire file content in a scrollable text area |

## Development Setup

```bash
npm install
npm run dev
```

## Workflow

### Basic Steps

1. **Load Model Audio**
   - Click `Select File` on the right side to choose an MP4, or
   - Open a saved URL from the dropdown

2. **Select Microphone**
   - Choose your microphone from the "Input Device" dropdown on the left
   - Click `Refresh` to update the device list (e.g., after plugging in a new microphone)

3. **Load Subtitles / Text (Optional)**
   - Drag & drop or click to load an SRT / VTT / TXT file in the "Subtitles / Text" section
   - SRT/VTT displays time-synced subtitles, TXT shows scrollable text

4. **Play Model and Record**
   - Play the model audio in the player
   - Click `Start Recording` to begin recording
   - Click the same button to stop when finished

5. **Listen Back**
   - Play your recording in the left-side player

6. **Re-record**
   - Click `Start Recording` again to record a new take (replaces the previous one)

## Troubleshooting

### Microphone Not Found
- Check if your input device is enabled in Windows Sound settings
- Ensure no other app (Teams, Zoom, etc.) is using the microphone exclusively
- Try switching to a different microphone

### Subtitles Not Displaying
- For SRT/VTT files, verify the timestamp format is correct (HH:MM:SS,MS or HH:MM:SS.MS)
- For TXT files, check the text display area at the bottom of the screen

## Architecture

- **Frontend**: React 18 + Vite 6
- **Desktop**: Electron 39
- **Audio Recording**: MediaRecorder API (WebM/WAV)
- **File Storage**: Electron userData directory
- **Subtitle Parsing**: Custom TypeScript parser (SRT/VTT/TXT support)

See [ARCHITECTURE.md](doc/ARCHITECTURE.md) for details.
