# HARUKA MIKOTO FAN ARCHIVE v0.9.77 — YouTube自動取得・公開設定

対象リポジトリ：https://github.com/h15170009-hub/harukamikoto-fan-archive
公開URL：https://harukamikoto-fan-archive.com/

## LIVE MODE（v0.9.67以降）

配信連動演出には、別途Cloudflareの新規Workerを設定します。誕生日用Workerや既存GitHub Actionsの変更は不要です。詳しくは [SETUP_LIVE_MODE.md](SETUP_LIVE_MODE.md) を参照してください。

## 変更点

- HOME「今週のおすすめ3選」：公式再生リストの先頭から公開・埋め込み可能な3本を表示
- ACTIVITIES「歌ってみた再生数TOP3」：公式歌ってみた再生リストの全ページを取得し、累計再生数の降順で3本を表示
- GitHub Actions：毎日03:17（JST）に2種類のJSONを更新し、同じ実行でPagesへ再配信
- プレイリスト取得用のYouTube APIキーはサイトのHTMLや公開JSONに含めず、GitHub Actions Secretsで使用
- 取得失敗時には前回取得したJSONを保持します

## 手順（GitHub画面とGoogle Cloud画面だけで設定）

### 1. サイトファイルを更新
1. 同梱したサイト全体ZIPを展開する（ZIPそのものはアップロードしない）
2. GitHubリポジトリの「Code」→「Add file」→「Upload files」
3. ZIP内の `index.html`、`music.html` と、 `config`、`data`、`scripts`、`.github` の各フォルダを**フォルダ階層を保ったまま**追加する。
   - 既存ファイルの差し替え、追加分の保存を確認する
   - `assets` フォルダなど他の元サイトファイルは、全体ZIPで再アップロードしてもよい
4. `Commit changes` で main に保存する。
5. リポジトリの「Code」で `.github/workflows/youtube-pages.yml` が存在することを確認する。

### 2. YouTube Data API v3のキーを用意する
1. https://console.cloud.google.com/ にアクセスし、プロジェクトを作成または選択
2. 「APIとサービス」→「ライブラリ」から **YouTube Data API v3** を有効化
3. 「APIとサービス」→「認証情報」からAPIキーを作成
4. APIキーの「APIの制限」は **YouTube Data API v3** のみに設定する（推奨）
5. キーをWebページ、コード、README、チャットに貼らない

### 3. GitHub Actions Secretに登録する
1. https://github.com/h15170009-hub/harukamikoto-fan-archive/settings/secrets/actions
2. `New repository secret` を選択
3. Name: `YOUTUBE_API_KEY`
4. Secret: Google Cloudで作成したAPIキーを入力し、保存

### 4. PagesをGitHub Actions方式へ切り替える（重要）
1. https://github.com/h15170009-hub/harukamikoto-fan-archive/settings/pages
2. Build and deployment → Source → **GitHub Actions** に変更する
   - これまでの「Deploy from a branch」のままだと、毎日の自動コミットで公開処理が起動しないことがある
   - 設定変更後、こちらの `YouTube update and deploy Pages` ワークフローから公開する

### 5. 初回手動実行・実データの検証
1. https://github.com/h15170009-hub/harukamikoto-fan-archive/actions にアクセス
2. 左メニューから `YouTube update and deploy Pages` を開く
3. `Run workflow` → `Branch: main` → `Run workflow`
4. 緑のチェックが付けば成功。失敗したらログの **Get official YouTube playlists** / **Save updated JSON** / **Deploy to GitHub Pages** を確認する
5. 次のJSONリンクを開き、`"status": "ready"` になっているか確認する
   - https://harukamikoto-fan-archive.com/data/weekly_picks.json
   - https://harukamikoto-fan-archive.com/data/cover_top3.json
6. HOMEの「今週のおすすめ3選」に動画3本が表示されていること、ACTIVITIES「MUSIC VIDEOS / COVER SONGS」に再生数付きTOP3が表示されることを確認する
7. 更新日や実際のYouTube再生リストと対応を確認する。再生数は集計日時点の数値です

公開設定は SETUP_PUBLICATION.md を参照してください。動画取得に失敗した場合は保存済みJSONで公開します。リポジトリへのJSON保存は公開後に実行します。

## 失敗時の見方

- `YOUTUBE_API_KEY is not set`：Secret未設定。初回は `pending` のまま
- `HTTP 403`：YouTube Data API未有効、キー制限設定、またはクォータ上限を確認
- `HTTP 404`：再生リストの公開状況やIDを確認
- `Permission denied` (git push)：リポジトリの Settings → Actions → General → Workflow permissions で書き込み権限の設定を確認する（リポジトリや組織の権限による）
- Pagesデプロイ失敗：Settings → Pages が GitHub Actionsになっているか確認
- 画面が更新されない：対象JSONの状態を先に確認し、ブラウザの強制再読み込みを試す

## データの構造

- `config/playlists.json`：対象再生リストID
- `scripts/update_youtube_data.py`：YouTube API取得と再生数集計
- `data/weekly_picks.json`：HOMEの公開用JSON（初期状態はpending）
- `data/cover_top3.json`：ACTIVITIESの公開用JSON（初期状態はpending）
- `.github/workflows/youtube-pages.yml`：毎日の自動更新＆Pagesデプロイ

## 留意事項

Google CloudのAPIキーは手動で用意・設定する必要があります。実際のYouTubeデータの取得確認はSecret設定後の初回ワークフロー実行で行ってください。付属テストはダミーの動画データを使用しており、実際の再生数を示しません。
