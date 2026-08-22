# システムアーキテクチャ

## プロジェクト概要

Shadowing Practice は、ローカルでシャドーイング練習を行う軽量な Electron + React アプリケーションです。ユーザーは以下のことができます：
- MP4 お手本音声を読み込んで再生
- システムマイクで自分の声を録音
- 自分の録音とお手本を比較
- タイムコード同期字幕（SRT/VTT）またはプレーンテキスト（TXT）を表示

すべての処理はローカルで実行され、サーバーやクラウドへの依存はありません。

## システムアーキテクチャ図

```
┌─────────────────────────────────────────────────────┐
│      Shadowing Practice デスクトップアプリ            │
│      (Electron 39 + React 18 + Vite 6)              │
├─────────────────────────────────────────────────────┤
│                                                      │
│  ┌─────────────────────────────────────────┐       │
│  │   React フロントエンド (ShadowingApp)    │       │
│  │                                         │       │
│  │  ├─ 録音パネル                         │       │
│  │  │  ├─ マイク選択ドロップダウン        │       │
│  │  │  ├─ 録音開始/停止ボタン            │       │
│  │  │  └─ 録音再生                       │       │
│  │  │                                     │       │
│  │  └─ お手本パネル                      │       │
│  │     ├─ ビデオファイル読込            │       │
│  │     ├─ 保存済み URL ドロップダウン    │       │
│  │     ├─ 字幕/テキストファイル読込     │       │
│  │     ├─ 動画プレイヤー + オーバーレイ │       │
│  │     │  ├─ SRT/VTT タイムコード同期表示│       │
│  │     │  └─ TXT スクロール表示          │       │
│  │     └─ ステータス/エラーメッセージ    │       │
│  │                                         │       │
│  └─────────────────────────────────────────┘       │
│                    │                                 │
│                    ├─ IPC ブリッジ                   │
│                    │ (preload.cjs)                  │
│                    │                                 │
│            ┌───────┴────────┐                       │
│            │                │                       │
│  ┌─────────▼──────┐  ┌─────▼──────────┐            │
│  │ Electron メイン│  │ ブラウザ API    │            │
│  │ (shadowing-   │  │ - MediaRecorder│            │
│  │  main.js)     │  │ - getUserMedia │            │
│  │                │  │ - FileReader   │            │
│  │ ├─ ウィンドウ管理│ │ - Blob URL     │            │
│  │ ├─ IPC ハンドラ│ │                 │            │
│  │ ├─ ファイル I/O│ │                 │            │
│  │ └─ 許可設定   │ │                 │            │
│  └────────────────┘  └─────────────────┘            │
│         │                                            │
│    ┌────┴──────────────────┐                        │
│    │                       │                        │
│    ▼                       ▼                        │
│  ローカルファイル     システムデバイス              │
│  - source-           - マイク                      │
│    links.json        - オーディオ入力              │
│  - ユーザー userData                               │
│                                                      │
└─────────────────────────────────────────────────────┘
```

## 主要コンポーネント

### 1. フロントエンド（React コンポーネント）

**ファイル**: `src/ShadowingApp.jsx`（340+ 行）

**責務**:
- マイク列挙と選択
- MP4 ファイルアップロードと再生
- 字幕/テキストファイル解析と表示
- MediaRecorder API での音声録音
- IPC 経由での保存済み URL 管理
- リアルタイム UI 更新とエラーハンドリング

**状態管理**:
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

### 2. メインプロセス（Electron）

**ファイル**: `Desktop/electron/shadowing-main.js`（57 行）

**責務**:
- ウィンドウ生成とライフサイクル管理
- 保存済み URL の IPC ハンドラ（source-links:list, add, remove, open）
- JSON ファイル I/O による永続ストレージ
- マイクとメディアの許可設定ハンドリング
- シェル統合（ブラウザで URL を開く）

**IPC ハンドラ**:
```javascript
ipcMain.handle("source-links:list", async () => {...});
ipcMain.handle("source-links:add", async (_event, sourceLink) => {...});
ipcMain.handle("source-links:remove", async (_event, id) => {...});
ipcMain.handle("source-links:open", async (_event, sourceLink) => {...});
```

### 3. プリロードスクリプト

**ファイル**: `Desktop/electron/preload.cjs`（CommonJS）

**責務**:
- レンダラープロセスとメインプロセス間のセキュアな IPC ブリッジ
- React コンポーネント用の `window.sourceLinksApi` 公開
- コンテキスト分離が有効（`contextIsolation: true`）

**API**:
```javascript
window.sourceLinksApi = {
  list: () => ipcRenderer.invoke("source-links:list"),
  add: (sourceLink) => ipcRenderer.invoke("source-links:add", sourceLink),
  remove: (id) => ipcRenderer.invoke("source-links:remove", id),
  open: (sourceLink) => ipcRenderer.invoke("source-links:open", sourceLink)
};
```

### 4. 字幕パーサー

**ファイル**: `src/ShadowingApp.jsx`（組み込み関数）

**字幕形式対応**:

#### SRT / VTT（タイムコード形式）
- タイムコードブロックを解析: `00:00:00,500 --> 00:00:05,000`
- テキスト抽出と HTML タグ削除
- 戻り値: `{ type: "timed", cues: [{start, end, text}, ...] }`
- リアルタイム同期: `sourceCurrentTime` から `activeSubtitle` を計算

#### TXT（プレーンテキスト形式）
- タイムコード解析なし
- ファイル全体の内容を戻す: `{ type: "text", content: "..." }`
- 動画下部のスクロール可能領域に表示

**主要関数**:
```javascript
function parseSubtitleTimestamp(value) {
  // "HH:MM:SS.MS" または "HH:MM:SS,MS" を秒に変換
}

function parseSubtitles(content, fileName) {
  // ファイル拡張子に基づいて適切なパーサーにルーティング
  // { type, cues } または { type, content } を戻す
}
```

### 5. 音声録音

**テクノロジー**: MediaRecorder API + navigator.mediaDevices

**フロー**:
1. `loadMicrophones()` → `enumerateDevices()` → `audioinput` でフィルタリング
2. `startRecording()` → `getUserMedia({ audio: { deviceId: { exact: selectedId } } })`
3. `MediaRecorder(stream)` → WebM/WAV 形式で音声をキャプチャ
4. チャンクを `chunksRef` に保存、Blob に変換、Blob URL として再生

**エラーハンドリング**:
- `NotAllowedError` → OS でのアクセス拒否
- `NotFoundError` → マイクが利用不可
- `NotReadableError` → デバイスが排他的に使用中
- `OverconstrainedError` → 選択したデバイスが利用不可

## ディレクトリ構造

```
app-record-shadowing/
├── src/
│   ├── ShadowingApp.jsx          # メイン React コンポーネント（340+ 行）
│   └── styles/
│       └── shadowing.css          # コンポーネント スタイル
│
├── Desktop/electron/
│   ├── shadowing-main.js          # Electron メインプロセス（57 行）
│   └── preload.cjs                # IPC プリロードブリッジ（CommonJS）
│
├── doc/
│   ├── ARCHITECTURE.md            # このファイル（英語版）
│   ├── DEPLOYMENT.md              # ビルド & 配布ガイド
│   ├── DEVELOPMENT.md             # 開発ワークフロー
│   └── TROUBLESHOOTING.md         # トラブルシューティング
│
├── doc_jp/
│   ├── ARCHITECTURE_JP.md         # このファイル（日本語版）
│   └── ...（日本語版ドキュメント）
│
├── index.html                     # Vite エントリーポイント
├── vite.config.js                 # Vite 設定
├── package.json                   # 依存関係 & スクリプト
├── README.md                      # 日本語 README
└── README_EN.md                   # 英語 README
```

## データフロー

### 録音フロー
```
ユーザーが「録音を始める」をクリック
    ↓
getUserMedia(selectedMicId)
    ↓
MediaRecorder が音声ストリームのキャプチャを開始
    ↓
チャンクが chunksRef に蓄積
    ↓
ユーザーが「停止」をクリック
    ↓
チャンクから Blob を作成 → Blob URL
    ↓
setRecordingUrl(blobUrl)
    ↓
<audio> 要素が記録された WAV/WebM を再生
```

### 字幕表示フロー（SRT/VTT）
```
ユーザーが .srt または .vtt ファイルをアップロード
    ↓
parseSubtitles(content, fileName)
    ↓
{ type: "timed", cues: [...] } を戻す
    ↓
setSubtitleData(data)
    ↓
動画の onTimeUpdate → setSourceCurrentTime(currentTime)
    ↓
activeSubtitle = cues.find(c => 再生時間 >= c.start && 再生時間 < c.end)
    ↓
字幕テキストがビデオプレイヤーに重ねて表示される
```

### テキスト表示フロー（TXT）
```
ユーザーが .txt ファイルをアップロード
    ↓
parseSubtitles(content, fileName)
    ↓
{ type: "text", content: "..." } を戻す
    ↓
setSubtitleData(data)
    ↓
テキストが .text-display（スクロール可能領域）で表示される
    ↓
動画プレイヤーの下部に表示
```

### 保存済み URL フロー
```
ユーザーが「URL を追加」をクリック
    ↓
window.sourceLinksApi.add({id, label, url})
    ↓
メインプロセスへ IPC で送信
    ↓
URL を検証（HTTP/HTTPS のみ）
    ↓
userData/source-links.json に書き込み
    ↓
window.sourceLinksApi.list()
    ↓
ドロップダウンに保存済みリンクを入力
    ↓
ユーザーが URL を選択 → window.sourceLinksApi.open(link)
    ↓
shell.openExternal(url) → ブラウザで URL を開く
```

## 主要テクノロジー

| レイヤー | テクノロジー | バージョン | 目的 |
|---------|-----------|---------|------|
| フロントエンド | React | 18.3.1 | UI フレームワーク |
| ビルドツール | Vite | 6.4.2 | ES モジュールバンドリング |
| デスクトップ | Electron | 39.2.7 | クロスプラットフォーム デスクトップアプリ |
| 音声 API | MediaRecorder | ネイティブ | ローカル音声キャプチャ |
| ファイル I/O | Node.js fs | 組み込み | 永続ストレージ（IPC 経由） |
| CSS | バニラ CSS | — | レスポンシブ レイアウト |

## パフォーマンス考慮事項

- **バンドルサイズ**: ~157 kB gzip（React + Vite 最適化）
- **メモリ**: Blob URL はファイル変更時にクリーンアップされる（メモリリーク防止）
- **字幕同期**: onTimeUpdate 経由でリアルタイム（約 100ms ごと）
- **録音**: メモリに保存され、停止時に Blob にストリーミング
- **マイクリスト**: キャッシュされ、「再読込」ボタンクリック時に更新

## セキュリティとプライバシー

- すべてのファイル処理はブラウザ / Electron でローカルに実行
- マイクアクセスは OS レベルのユーザー許可が必要
- クラウドデータ送信なし
- 保存済み URL は HTTP/HTTPS のみに検証
- IPC コンテキスト分離により、レンダラープロセスが Node.js に直接アクセスすることを防止
