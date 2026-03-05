# 📰 記事ライブラリ PWA

スマホのホーム画面に追加して使えるニュースライブラリアプリです。

## Vercelへのデプロイ手順（5分）

### 1. GitHubにアップロード
1. [github.com](https://github.com) でアカウント作成・ログイン
2. 「New repository」で新しいリポジトリを作成（名前は `news-library` など）
3. このフォルダの中身をすべてアップロード（「uploading an existing file」から）

### 2. Vercelにデプロイ
1. [vercel.com](https://vercel.com) にアクセス
2. 「Continue with GitHub」でログイン
3. 「New Project」→ 先ほどのリポジトリを選択
4. 「Deploy」ボタンを押すだけ！

→ `https://あなたのプロジェクト名.vercel.app` のURLが発行されます

### 3. スマホにインストール
**iPhoneの場合：**
1. SafariでURLを開く
2. 下の共有ボタン（□↑）をタップ
3. 「ホーム画面に追加」をタップ

**Androidの場合：**
1. ChromeでURLを開く
2. 「ホーム画面に追加」の通知が自動で出る

## 機能
- ✅ localStorage でデータ永続保存（リロードしても消えない）
- ✅ URL重複チェック
- ✅ タグで分類・フィルタリング
- ✅ 感想・メモの記入
- ✅ オフライン対応（Service Worker）
- ✅ スマホUI最適化
