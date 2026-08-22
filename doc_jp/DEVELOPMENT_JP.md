# 開発ガイド

## 前提条件

- **Node.js 20.0.0+** - JavaScript ランタイム
- **npm 10.0.0+** - パッケージマネージャー
- **Git** - バージョン管理

### インストール確認

```bash
node --version      # v20.0.0 以上
npm --version       # 10.0.0 以上
```

## 初期セットアップ

### 1. リポジトリをクローン

```bash
git clone <repository-url>
cd app-record-shadowing
```

### 2. 依存関係をインストール

```bash
npm install
```

## 開発ワークフロー

### 開発サーバーを起動

```bash
npm run dev
```

このコマンドは 2 つのプロセスを並行実行：
- **React 開発サーバー**（Vite）: `http://127.0.0.1:5173`
- **Electron** メインウィンドウ（~3 秒後に自動起動）

開発サーバーの機能：
- ホットモジュール置換（HMR）for React コンポーネント
- CSS リアルタイム更新
- ファイル変更時の高速ビルド

### 本番環境用にビルド

```bash
npm run react:build
```

最適化された本番環境バンドルを `dist/` ディレクトリに生成

### インストーラーを作成

```bash
# Windows x64 + ia32
npm run dist:win:all

# Windows x64 のみ
npm run dist:win

# Windows ia32 のみ（32 ビット）
npm run dist:win32
```

インストーラーは `release/` ディレクトリに保存される

## 主なスクリプト

| スクリプト | 目的 |
|-----------|------|
| `npm run react:start` | Vite 開発サーバーのみ起動 |
| `npm run react:build` | React 本番環境バンドルをビルド |
| `npm run start` | Electron を起動（dist/をビルド済みと想定） |
| `npm run dev` | 並行実行: Vite + Electron 開発 |
| `npm run dist:win:all` | インストーラーをビルド（x64 + ia32） |
| `npm run move:exe` | .exe を release/ からルートにコピー |

## プロジェクト構成

```
src/
├── ShadowingApp.jsx              # メイン React コンポーネント
│   ├── 録音パネル（左）
│   │   ├─ マイク選択
│   │   ├─ 録音/停止ボタン
│   │   └── 録音再生
│   └── お手本パネル（右）
│       ├── ビデオファイルアップロード
│       ├── 保存済み URL ドロップダウン
│       ├── 字幕/テキストアップロード
│       ├── 動画プレイヤー
│       └── 字幕/テキスト表示
│
└── styles/
    └── shadowing.css             # 全スタイル

Desktop/electron/
├── shadowing-main.js             # Electron メインプロセス
│   ├── ウィンドウ作成
│   ├── IPC ハンドラ
│   ├── ファイル I/O
│   └── 許可設定
│
└── preload.cjs                   # IPC ブリッジ（CommonJS）
    └── window.sourceLinksApi     # 公開 API
```

## コンポーネント開発

### 新機能の追加

#### ステップ 1: 状態モデルを理解

すべての状態は `ShadowingApp.jsx` 内。主要フック：
```javascript
const [sourceName, setSourceName] = useState("");           // ビデオファイル名
const [sourceUrl, setSourceUrl] = useState("");             // ビデオ Blob URL
const [recordingUrl, setRecordingUrl] = useState("");       // 録音 Blob URL
const [isRecording, setIsRecording] = useState(false);      // 録音状態
const [subtitleData, setSubtitleData] = useState(null);    // 解析済み字幕
const [sourceCurrentTime, setSourceCurrentTime] = useState(0); // 再生位置
```

#### ステップ 2: UI 要素を追加

```jsx
// 例：新しいコントロールボタンを追加
<button onClick={handleNewAction}>新機能</button>
```

#### ステップ 3: ハンドラーを実装

```javascript
function handleNewAction() {
  // 実装
  setStatus("実行完了");
}
```

### 字幕形式対応

新しい字幕形式を追加するには：

1. `parseSubtitles()` 関数を拡張して新形式を検出
2. 形式固有のパーサー関数を作成
3. `{ type: "timed", cues: [...] }` または `{ type: "text", content: "..." }` を戻す
4. ファイル入力の `accept` 属性に新しい拡張子を追加

**例：PDF サポートを追加**
```javascript
function parseSubtitles(content, fileName) {
  if (fileName?.match(/\.pdf$/i)) {
    // PDF ライブラリを使用してテキストを抽出
    // { type: "text", content: extractedText } を戻す
  }
  // ... 既存の形式
}
```

### エラーハンドリング

ユーザーが見やすいエラーには `showError()` ヘルパーを使用：

```javascript
function showError(userMessage, error) {
  setErrorText(userMessage);
  console.error("内部エラー:", error);
  setTimeout(() => setErrorText(""), 8000);
}
```

エラーは 8 秒後に自動的にクリア。ユーザーメッセージは日本語の分かりやすいテキスト、エラーオブジェクトはデバッグ用にログされます。

## マイクエラーメッセージ

アプリは各エラータイプに対してデバイス固有のエラーガイダンスを提供：

| エラータイプ | 根本原因 | ユーザーメッセージ |
|-----------|--------|-----------------|
| `NotAllowedError` | OS レベルの許可拒否 | Windows 設定でアクセスを許可 |
| `NotFoundError` | オーディオ入力デバイスなし | マイクが接続されていない |
| `NotReadableError` | デバイス排他的使用中 | 別のアプリがマイクを使用中 |
| `OverconstrainedError` | 選択デバイス利用不可 | デバイスが利用できない |

詳細は `getMicrophoneErrorMessage()` を参照。

## 保存済み URL ストレージ

保存済み URL は Electron の `userData` ディレクトリに保存：
```
C:\Users\<username>\AppData\Roaming\ShadowingPractice\source-links.json
```

フォーマット：
```json
[
  {
    "id": "unique-id-1726000000000-xxx",
    "label": "NHK World",
    "url": "https://www.nhk.or.jp/..."
  }
]
```

すべての URL は HTTP または HTTPS のみに検証

## ローカルテスト

### 手動テストチェックリスト

- [ ] アプリが起動してエラーがない
- [ ] マイクドロップダウンがシステムデバイスで入力される
- [ ] 別のマイクを選択できる
- [ ] 音声を録音できる（ボタン押す → 話す → ボタン押す）
- [ ] 録音再生が動作する
- [ ] MP4 ビデオを読み込んで再生できる
- [ ] SRT/VTT ファイルを読み込んで時刻同期字幕が表示される
- [ ] TXT ファイルを読み込んでスクロール可能なテキストが表示される
- [ ] URL を保存してドロップダウンに表示される
- [ ] 保存済み URL をブラウザで開ける
- [ ] ドロップダウンから保存済み URL を削除できる

### パフォーマンステスト

ファイル変更後のバンドルサイズを監視：
```bash
npm run react:build
# dist/ ファイルを確認、特に index-*.js
```

目標：gzip JS を 160 kB 以下に保つ

## よくある問題

### 「Failed to compile React」がターミナルに表示
- JSX 構文エラーをチェック
- すべてのインポートが正しいことを確認
- `npm install` を試して依存関係を更新

### Electron が起動しない
- `npm run react:build` が事前に実行されていることを確認
- dist/ フォルダが存在し、index.html を含むことを確認
- エラーメッセージをコンソールで確認：`npm run dev` でエラーが表示される

### 字幕が表示されない
- ファイル形式が正しいことを確認（拡張子をチェック）
- SRT/VTT の場合：時間形式が `HH:MM:SS,MS` または `HH:MM:SS.MS` であることを確認
- TXT の場合：プレーンテキストを含むべき（特殊なエンコーディングなし）

### マイク録音で音が出ない
- Windows サウンド設定をチェック（デバイスが「使用可能」と表示）
- デバイスリストを更新（「再読込」ボタンをクリック）
- ドロップダウンから別のマイクを試す
- 別のアプリが排他的にアクセスしていないか確認（Teams、Zoom など）

## デバッグ

### デバッグログを有効化

`src/ShadowingApp.jsx` にこれを追加：
```javascript
console.log("状態更新:", { sourceUrl, recordingUrl, subtitleData });
```

### ブラウザ DevTools を使用

開発モードで `Ctrl+Shift+I` を押して DevTools を開く

**役立つタブ**:
- **Console** - ログメッセージを表示
- **Application → Cookies → FileSystemAPI** - 保存データをチェック
- **Network** - （Electron では制限され、IPC デバッグが中心）

### Electron IPC 通信をチェック

preload.cjs にログを追加：
```javascript
const sourceLinksApi = {
  list: async () => {
    console.log("[IPC] source-links:list を呼び出し");
    return ipcRenderer.invoke("source-links:list");
  }
};
```

## コードスタイル

- **React フック** を使用（クラスコンポーネントではない）
- **機能コンポーネント** を使用
- コンポーネントを小さく集中させる
- 変数に **const** を使用（let/var ではない）
- **アロー関数** (`=>`) を使用
- 複雑な関数に **JSDoc コメント** を追加

## コミットメッセージフォーマット

```
[feature|fix|docs|refactor] 簡潔な説明

詳細な説明が必要な場合。

Fixes #123（Issue を閉じる場合）
```

例：
```
[feature] TXT ファイル対応で字幕表示を拡張

parseSubtitles() を拡張してタイムコードなしのプレーンテキストを処理。
TXT コンテンツは動画プレイヤー下のスクロール可能領域に表示。

#15 を解決
```

## リリースインストーラーのビルド

```bash
# 1. React 本番環境バンドルをビルド
npm run react:build

# 2. インストーラーを作成
npm run dist:win:all

# 3. インストーラーはプロジェクトルートに準備完了：
#    - ShadowingPractice-Setup-x64.exe
#    - ShadowingPractice-Setup-ia32.exe
```

`move:exe` スクリプトは `dist:win:all` 完了後に自動実行され、インストーラーを `release/` からプロジェクトルートにコピー。

詳細は [DEPLOYMENT.md](DEPLOYMENT.md) を参照。
