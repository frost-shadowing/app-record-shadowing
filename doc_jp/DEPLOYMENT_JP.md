# デプロイメントガイド

## ビルド & リリース

### 前提条件

- Node.js 20+
- npm 10+
- Electron builder

### ビルドセットアップ

```bash
# 依存関係をインストール
npm install

# React 本番環境バンドルをビルド
npm run react:build

# dist/ が正常に作成されたか確認
ls dist/
```

## Windows デスクトップビルド

### インストーラーを作成

```bash
# x64 と ia32（32 ビット）の両方をビルド
npm run dist:win:all
```

出力ファイル：
```
ShadowingPractice-Setup-x64.exe      (Windows 10+ 64 ビット)
ShadowingPractice-Setup-ia32.exe     (Windows 7-11 32 ビット)
```

ファイルは `release/` ディレクトリにも electron-builder によってコピーされます。

### ビルドオプション

```bash
# 64 ビットのみ
npm run dist:win

# 32 ビットのみ
npm run dist:win32
```

### 設定

ビルド設定は `package.json` にあります：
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

## 配布

### オプション 1：直接ダウンロード（推奨）

1. インストーラーをビルド：
   ```bash
   npm run dist:win:all
   ```

2. .exe ファイルを GitHub Releases または自分の Web サイトにアップロード

3. ユーザーがインストーラーを直接ダウンロードして実行

### オプション 2：GitHub Releases

1. GitHub でリリースを作成：
   - タグ：`v0.1.0`
   - タイトル：「Shadowing Practice v0.1.0」
   - 説明：機能リストとドキュメントへのリンクを含める

2. リリースアセットとしてインストーラーファイル（.exe）をアップロード

3. ユーザーが GitHub Releases ページからダウンロード

### オプション 3：個人の Web サイトでホスト

1. .exe ファイルを Web サーバーにアップロード：
   ```bash
   scp ShadowingPractice-Setup-*.exe user@server:/var/www/downloads/
   ```

2. ダウンロードページを作成してリンクを追加

3. ユーザーがクリックしてダウンロード

## ユーザー向けインストール

### 初回セットアップ

1. `ShadowingPractice-Setup-x64.exe` をダウンロード（Windows 10+ 用）
   - または `ShadowingPractice-Setup-ia32.exe`（32 ビット Windows 7-11 用）

2. インストーラーを実行：
   - .exe ファイルをダブルクリック
   - Windows がセキュリティ警告を表示する場合があります（SmartScreen）
   - 「詳細情報」をクリック → 「実行」をクリック

3. インストーラーウィザードに従う：
   - ライセンス条項に同意
   - インストール場所を選択（デフォルト：`C:\Program Files\ShadowingPractice\`）
   - 「インストール」をクリック

4. インストーラーが以下を作成：
   - スタートメニュー ショートカット
   - デスクトップ ショートカット（オプション）

### 初回実行

1. スタートメニューまたはデスクトップ ショートカットからアプリを起動

2. 許可を付与：
   - Windows がマイクアクセスの許可を求める場合があります
   - 「はい」をクリック、または設定 > プライバシーとセキュリティ > マイク

3. 使用可能！

## 更新

### 手動更新

ユーザーは新しいバージョンをダウンロードしてインストールする必要があります：

1. 新しいインストーラーをダウンロード（例：v0.2.0）
2. インストーラーを実行（古いバージョンは自動的にアンインストール）
3. アプリを再起動

### 自動更新（将来）

自動更新を実装するには：

1. electron-updater をインストール：
   ```bash
   npm install electron-updater
   ```

2. `Desktop/electron/shadowing-main.js` で設定：
   ```javascript
   import { autoUpdater } from "electron-updater";
   
   autoUpdater.checkForUpdatesAndNotify();
   ```

3. GitHub Releases にリリースを公開して自動更新サーバーで設定

## トラブルシューティング

### インストーラーが実行されない

**エラー：「SmartScreen がお使いの PC を保護しました」**
- 「詳細情報」をクリック
- 「実行」をクリック
- これは新規/未署名アプリでは正常です

**エラー：「インストーラーが破損しています」**
- インストーラーファイルを再度ダウンロード
- ファイルサイズが期待値と一致するか確認
- 別のブラウザで試す

### インストール後にアプリが起動しない

- Windows を再起動
- アンインストールして再インストール
- Windows Defender がアプリを隔離していないか確認

### アンインストール

ユーザーは他の Windows プログラムと同じようにアンインストール：
- 設定 → アプリ → アプリと機能
- 「ShadowingPractice」を検索
- 「アンインストール」をクリック

## コード署名（オプション）

エンタープライズまたは信頼目的でインストーラーに署名できます：

1. 証明書を取得（自己署名または CA から）

2. package.json で署名：
   ```json
   {
     "win": {
       "certificateFile": "path/to/certificate.pfx",
       "certificatePassword": "password"
     }
   }
   ```

3. 再度ビルド：
   ```bash
   npm run dist:win:all
   ```

注：署名されたアプリについて、ユーザーにはセキュリティ警告が表示されません。

## リリースチェックリスト

- [ ] すべての機能が動作している（ローカルでテスト）
- [ ] npm run react:build が成功
- [ ] npm run dist:win:all が成功
- [ ] 両方の .exe ファイルが作成されている（x64 と ia32）
- [ ] package.json でバージョンが更新されている
- [ ] CHANGELOG.md が更新されている
- [ ] メインブランチにコミットをプッシュ
- [ ] GitHub Release が .exe ファイルで作成されている
- [ ] ダウンロードリンクをテスト
- [ ] ドキュメントが最新

## パフォーマンス

### バンドルサイズ

目標：gzip JS を 160 kB 以下に保つ

ビルド後に確認：
```bash
npm run react:build
# dist/assets/index-*.js ファイルサイズを確認
```

大きすぎる場合：
- webpack-bundle-analyzer を実行して大きな依存関係を見つける
- 未使用の依存関係を削除
- 大きなコンポーネントを遅延ロード

### インストーラーサイズ

一般的：150～200 MB

内訳：
- Electron ランタイム：~100 MB
- Node モジュール：~40 MB
- React バンドル：~160 kB
- アセット：~5 MB

## セキュリティ

- すべてのコードはローカルで実行
- サーバーにデータを送信しない
- マイクアクセスは OS の許可が必要
- IPC コンテキスト分離が有効
- レンダラーで node 統合なし

## サポート

ユーザーの問題について：
- [TROUBLESHOOTING_JP.md](TROUBLESHOOTING_JP.md) を参照するように指示
- Windows バージョンとエラーメッセージを要求
- 再現手順を要求

## 関連ドキュメント

- [README.md](../README.md) - クイックスタート
- [DEVELOPMENT_JP.md](DEVELOPMENT_JP.md) - 開発ワークフロー
- [ARCHITECTURE_JP.md](ARCHITECTURE_JP.md) - システム設計
- [TROUBLESHOOTING_JP.md](TROUBLESHOOTING_JP.md) - 問題解決
