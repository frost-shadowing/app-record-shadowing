# Troubleshooting Guide

## Microphone Issues

### No microphone detected

**Symptom**: "Microphone not found" error or dropdown is empty

**Causes**:
1. No audio input device connected or enabled
2. Windows settings have disabled the device
3. Driver issues

**Solutions**:

1. Check Windows Sound settings:
   - Settings → Privacy & Security → Microphone → Check app is allowed
   - Settings → Sound → Volume mixer → Check input device

2. Enable a disabled device:
   - Right-click audio device in Sound settings → Enable
   - Restart the app

3. Refresh device list:
   - Click "再読込" (Refresh) button in the app

4. Update audio drivers:
   - Device Manager → Sound, video, game controllers → Right-click device → Update driver

### Microphone selected but no audio recorded

**Symptom**: Recording button works, but playback is silent or very quiet

**Causes**:
1. Microphone is muted or volume too low
2. Wrong input device selected
3. Microphone is exclusive mode (in-use by another app)
4. Hardware issue

**Solutions**:

1. Check microphone volume in Windows:
   - Settings → Sound → Volume mixer → Check mic input level
   - Increase volume slider if too low

2. Check microphone is not muted:
   - Some USB mics have hardware mute button
   - Check physical mute switches

3. Close apps using microphone:
   - Teams, Zoom, Discord, Skype
   - Restart the shadowing app and try again

4. Try different microphone:
   - Select from dropdown if multiple devices available
   - Test on another device if available

5. Check exclusive mode setting:
   - Sound settings → Advanced → App volume and device preferences
   - Disable exclusive mode for the microphone device

### "Microphone in use by another app" error

**Error Message**: "マイクを利用できません。別のマイクを選んでください..."

**Cause**: Device is held exclusively by another application or system process

**Solutions**:

1. **Close competing applications**:
   ```
   - Microsoft Teams
   - Zoom
   - Discord
   - Skype
   - OBS Studio
   - Any video conferencing app
   - Built-in voice recorder (Windows Voice Recorder)
   ```

2. **Try a different microphone**:
   - Use "再読込" button to refresh device list
   - Select alternate microphone from dropdown

3. **Disable exclusive mode** (Windows):
   - Settings → Sound → Advanced → App volume and device preferences
   - Find your microphone
   - Check "Allow applications to take exclusive control of this device"
   - Toggle it OFF

4. **Disable exclusive mode** (per application in Sound settings):
   - Right-click audio device
   - Properties → Advanced
   - Uncheck "Allow exclusive mode"

5. **Restart Windows**:
   - Last resort if nothing else works
   - Clears exclusive locks on devices

### Microphone appears in dropdown but "Overconstrained" error

**Error**: "選択したマイクでは録音を開始できません..."

**Cause**: Device is detected but constraints (sample rate, channels, etc.) cannot be met

**Solutions**:

1. Try a different microphone from dropdown

2. Update audio drivers

3. Check device isn't in exclusive use:
   - See "Microphone in use by another app" section above

4. If only one device: Try restarting app and Windows

---

## Subtitle / Text Issues

### Subtitles not displaying

**Symptom**: Subtitle file loads but text doesn't appear on video

**Checks**:

1. **Verify file format**:
   - SRT/VTT: Should have time format like `00:00:05,000 --> 00:00:10,000`
   - TXT: Should be plain text, no special encoding
   - Check file extension (.srt, .vtt, .txt)

2. **Check subtitle content**:
   - Open file in text editor (Notepad)
   - Verify time format: `HH:MM:SS,MS` or `HH:MM:SS.MS` (comma OR period, not both)
   - Ensure blank lines between subtitle blocks (for SRT/VTT)

3. **For SRT/VTT**: Verify playback timing
   - Subtitles only appear during their time range
   - If first subtitle starts at 00:00:05 and video just started, subtitle won't show
   - Play video and move to appropriate time

4. **For TXT**: Check text display area
   - TXT files display in scrollable area below video
   - Should show immediately after file loads

**Common file format issues**:

❌ **Wrong**:
```
00:00:05,000 --> 00:00:10,000
This is text
00:00:10,000 --> 00:00:15,000
This is more text
```

✅ **Correct** (SRT):
```
1
00:00:05,000 --> 00:00:10,000
This is text

2
00:00:10,000 --> 00:00:15,000
This is more text
```

### Subtitle file won't load

**Symptom**: "File could not be loaded" error after selecting subtitle file

**Causes**:
1. File is corrupted
2. Wrong file type selected
3. File encoding issue

**Solutions**:

1. **Check file is valid**:
   - Open in text editor (Notepad)
   - Verify content looks correct
   - Save as UTF-8 if using special characters

2. **Verify file extension**:
   - File must be .srt, .vtt, or .txt
   - Check "file extension" is shown in Windows (View → File name extensions)

3. **Try different file**:
   - Test with known-good SRT or TXT file
   - If test file works, original file may be corrupted

4. **Special characters encoding**:
   - If file has Japanese/Chinese characters, ensure UTF-8 encoding
   - In Notepad: File → Save As → Encoding: UTF-8

### SRT / VTT time codes don't sync with video

**Symptom**: Subtitles appear at wrong times or don't change

**Causes**:
1. Video and subtitle timings are from different edits
2. Time format in subtitle file is wrong
3. Video has non-zero start time in editor (rare)

**Solutions**:

1. **Check time format in subtitle file**:
   - Must be `HH:MM:SS,MS` or `HH:MM:SS.MS` (period or comma for decimal, not both)
   - ❌ Wrong: `00:00:05.5` (missing seconds)
   - ✅ Correct: `00:00:05,500`

2. **Verify subtitle times match video**:
   - Compare first subtitle timestamp with actual audio start in video
   - Manually adjust subtitle file if times are off

3. **Test with simple file**:
   - Create test SRT with single subtitle at 00:00:05 --> 00:00:10
   - Play video and check if subtitle appears at 5-10 second mark

### TXT file displays but with formatting issues

**Symptom**: Text displays but is hard to read (too small, cut off, etc.)

**Solutions**:

1. Text display area below video, scrollable
2. Font size is set by app (can't change per-file)
3. If text is cut off:
   - Widen app window
   - Some long lines may wrap

---

## Video Playback Issues

### Video won't play / "Playback error"

**Symptom**: "This format is not supported in this environment" error

**Causes**:
1. Video format not supported (not MP4 H.264)
2. Video codec issue
3. File is corrupted

**Solutions**:

1. **Verify video format**:
   - File must be MP4 with H.264 video codec
   - Use tools like MediaInfo to check

2. **Convert video if needed**:
   ```bash
   # Using ffmpeg (if installed)
   ffmpeg -i input.mkv -c:v libx264 -c:a aac output.mp4
   ```

3. **Try different video file**:
   - Test with known-good MP4 file
   - If works, original file may be corrupted

4. **Check file isn't too large**:
   - Very large files (>2 GB) may have playback issues
   - Try shorter clips for testing

### Video loads but playback is choppy / stutters

**Symptom**: Audio/video sync issues, freezing, jerky playback

**Causes**:
1. Video bit rate too high
2. Hard disk too slow
3. CPU overloaded

**Solutions**:

1. **Try smaller/lower-bitrate file**
2. **Close other apps** to free CPU/memory
3. **Move video to faster storage** (SSD if available)
4. **Try different video player** to test (VLC, etc.)

---

## Recording Issues

### Recording button doesn't respond

**Symptom**: Clicking record button does nothing, no error message

**Causes**:
1. Microphone not selected/available
2. Permission issue
3. App crashed silently

**Solutions**:

1. **Check microphone is selected**:
   - Dropdown should not be empty
   - If empty, click "再読込" to refresh

2. **Grant microphone permission**:
   - Windows may show permission dialog first time
   - Check it's allowed in Windows settings

3. **Restart app**:
   - Close and reopen app
   - Try recording again

### Recording is very quiet or inaudible

**Symptom**: Recording plays back but volume is too low to hear

**Solutions**:

1. **Check microphone input level in Windows**:
   - Settings → Sound → Volume mixer
   - Increase microphone input slider

2. **Speak closer to microphone**:
   - Get closer (3-6 inches)
   - Speak clearly and loudly

3. **Check physical mute switches** on microphone

4. **Try different microphone** (if available)

### Recording stops unexpectedly

**Symptom**: Recording stops after 10 seconds or random duration

**Likely cause**: Rare browser/OS issue

**Solutions**:

1. Try recording again (usually works second time)
2. Close and restart app
3. Restart Windows if issue persists

---

## General App Issues

### App won't start / shows blank window

**Symptom**: Electron window opens but is blank or shows error

**Solutions**:

1. **Check dist/ folder exists**:
   ```bash
   npm run react:build
   ```

2. **Restart app**:
   - Close window completely
   - Reopen app

3. **Reinstall dependencies**:
   ```bash
   npm install
   npm run react:build
   npm start
   ```

4. **Check console for errors**:
   - Press Ctrl+Shift+I to open DevTools
   - Check Console tab for error messages

### App crashes when loading file

**Symptom**: App crashes after selecting video or subtitle file

**Solutions**:

1. **Try smaller file** (< 100 MB)

2. **Check file format**:
   - Video: .mp4 only
   - Subtitles: .srt, .vtt, .txt only

3. **Restart app and try again**

4. **Check for recent Windows updates**:
   - Restart computer
   - Update to latest version

### Saved URLs not persisting

**Symptom**: URLs saved but don't appear when app restarts

**Causes**:
1. File permission issue
2. Corrupted JSON file

**Solutions**:

1. **Check file permissions**:
   - `C:\Users\<username>\AppData\Roaming\ShadowingPractice\`
   - Right-click folder → Properties → ensure user has write access

2. **Delete corrupted file and retry**:
   ```bash
   # Find and delete source-links.json
   # Windows: C:\Users\<username>\AppData\Roaming\ShadowingPractice\source-links.json
   # Restart app and try adding URL again
   ```

---

## Getting Help

### Before reporting an issue:

1. Check this troubleshooting guide first
2. Try the suggested solutions
3. Restart the app and Windows
4. Try with a different file (video, subtitle, or microphone)

### When reporting a bug:

Include:
- Windows version (Settings → System → About)
- What you were trying to do
- Exact error message (screenshot if helpful)
- Whether issue is reproducible

This helps developers diagnose and fix issues faster.
