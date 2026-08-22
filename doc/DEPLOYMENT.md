# Deployment Guide

## Build & Release

### Prerequisites

- Node.js 20+
- npm 10+
- Electron builder

### Build Setup

```bash
# Install dependencies
npm install

# Build React production bundle
npm run react:build

# Verify dist/ was created successfully
ls dist/
```

## Windows Desktop Build

### Create Installers

```bash
# Build for both x64 and ia32 (32-bit)
npm run dist:win:all
```

Output files:
```
ShadowingPractice-Setup-x64.exe      (Windows 10+ 64-bit)
ShadowingPractice-Setup-ia32.exe     (Windows 7-11 32-bit)
```

Files are also copied to `release/` directory by electron-builder.

### Build Options

```bash
# 64-bit only
npm run dist:win

# 32-bit only
npm run dist:win32
```

### Configuration

Build settings are in `package.json`:
```json
{
  "build": {
    "appId": "com.frost.shadowingpractice",
    "productName": "ShadowingPractice",
    "files": [
      "Desktop/electron/**/*",
      "dist/**/*",
      "package.json"
    ],
    "win": {
      "target": ["nsis", "portable"]
    }
  }
}
```

## Distribution

### Option 1: Direct Download (Recommended)

1. Build installers:
   ```bash
   npm run dist:win:all
   ```

2. Upload .exe files to GitHub Releases or your website

3. Users download and run installer directly

### Option 2: GitHub Releases

1. Create release on GitHub:
   - Tag: `v0.1.0`
   - Title: "Shadowing Practice v0.1.0"
   - Description: Include feature list and link to docs

2. Upload installer files (.exe) as release assets

3. Users download from GitHub Releases page

### Option 3: Host on Personal Website

1. Upload .exe files to web server:
   ```bash
   scp ShadowingPractice-Setup-*.exe user@server:/var/www/downloads/
   ```

2. Create download page with links

3. Users click and download

## Installation for Users

### First-Time Setup

1. Download `ShadowingPractice-Setup-x64.exe` (for Windows 10+)
   - Or `ShadowingPractice-Setup-ia32.exe` (for 32-bit Windows 7-11)

2. Run installer:
   - Double-click the .exe file
   - Windows may show security warning (SmartScreen)
   - Click "More info" → "Run anyway"

3. Follow installer wizard:
   - Accept license
   - Choose install location (default: `C:\Program Files\ShadowingPractice\`)
   - Click "Install"

4. Installer creates:
   - Start menu shortcut
   - Desktop shortcut (optional)

### First Run

1. Launch app from Start menu or desktop shortcut

2. Grant permissions:
   - Windows may ask for microphone access permission
   - Click "Yes" or check Settings > Privacy & Security > Microphone

3. Ready to use!

## Updates

### Manual Update

Users must download and install new version:

1. Download new installer (e.g., v0.2.0)
2. Run installer (old version automatically uninstalls)
3. Relaunch app

### Auto-Update (Future)

To implement auto-update:

1. Install electron-updater:
   ```bash
   npm install electron-updater
   ```

2. Configure in `Desktop/electron/shadowing-main.js`:
   ```javascript
   import { autoUpdater } from "electron-updater";
   
   autoUpdater.checkForUpdatesAndNotify();
   ```

3. Publish releases to GitHub Releases with auto-update server

## Troubleshooting

### Installer won't run

**Error: "SmartScreen protected your PC"**
- Click "More info"
- Click "Run anyway"
- This is normal for new/unsigned apps

**Error: "installer corrupted"**
- Re-download installer file
- Check file size matches expectation
- Try different browser

### App won't start after installation

- Restart Windows
- Uninstall and reinstall
- Check Windows Defender hasn't quarantined app

### Uninstall

Users can uninstall like any Windows program:
- Settings → Apps → Apps & features
- Search "ShadowingPractice"
- Click "Uninstall"

## Code Signing (Optional)

For enterprise or trust purposes, you can code-sign the installer:

1. Get certificate (self-signed or from CA)

2. Sign in package.json:
   ```json
   {
     "win": {
       "certificateFile": "path/to/certificate.pfx",
       "certificatePassword": "password"
     }
   }
   ```

3. Rebuild:
   ```bash
   npm run dist:win:all
   ```

Note: Users won't see security warning for signed apps.

## Release Checklist

- [ ] All features working (test locally)
- [ ] npm run react:build succeeds
- [ ] npm run dist:win:all succeeds
- [ ] Both .exe files created (x64 and ia32)
- [ ] Version bumped in package.json
- [ ] CHANGELOG.md updated
- [ ] Commit pushed to main branch
- [ ] GitHub Release created with .exe files
- [ ] Download link tested
- [ ] Documentation up-to-date

## Performance

### Bundle Size

Target: Keep gzipped JS under 160 kB

Check after build:
```bash
npm run react:build
# Check dist/assets/index-*.js file size
```

If too large:
- Run webpack-bundle-analyzer to find large deps
- Remove unused dependencies
- Lazy-load large components

### Installer Size

Typical: 150-200 MB

Breakdown:
- Electron runtime: ~100 MB
- Node modules: ~40 MB
- React bundle: ~160 kB
- Assets: ~5 MB

## Security

- All code runs locally
- No data sent to servers
- Microphone access requires OS permission
- IPC context isolation enabled
- No node integration in renderer

## Support

For user issues:
- Point to [TROUBLESHOOTING.md](TROUBLESHOOTING.md)
- Ask for Windows version and error message
- Request reproduction steps

## Related Documentation

- [README.md](../README.md) - Quick start
- [DEVELOPMENT.md](DEVELOPMENT.md) - Development workflow
- [ARCHITECTURE.md](ARCHITECTURE.md) - System design
- [TROUBLESHOOTING.md](TROUBLESHOOTING.md) - Problem solving
