# v0.9.86 公開モード切替

この版は auto 設定です。2027年1月1日 0:00（日本時間）より前のビルドは準備中、それ以降のビルドは通常公開です。実際の切替はデプロイ完了時です。誕生日企画の期間設定は別です。

## GitHubへの反映
1. 更新版ZIPを展開して階層を保ち、可能なら全変更を一度に main にコミットします。ZIPそのものはアップロードしません。
2. 隠しフォルダ内の .github/workflows/youtube-pages.yml も必ず更新します。個別に変更する場合は config/publication.json を最後に反映します。
3. Settings → Pages → Source は GitHub Actions。Actions → YouTube update and deploy Pages で最新の main の実行を確認します。実行がなければ Run workflow で main を選択します。
4. Build publish directory のログで公開前は Publication mode: preparing、公開後は Publication mode: live を確認し、Deploy to GitHub Pages の成功を確認します。YouTube取得失敗時は保存済みデータで公開します。公開後のJSON保存失敗は次の更新に影響するためログを確認してください。
5. 公開前は準備中画面、公開後は HOME、/about.html、/sitemap.xml を確認します。古い表示が続く場合は最新のデプロイ先と独自ドメインの向き先、ブラウザやCDNのキャッシュを確認します。

## 切替操作
`config/publication.json` の `mode` を変更し、main にコミットする。push による自動デプロイが完了すれば反映される。
- `auto`：launch_at より前は準備中、以降は通常公開。
- `preparing`：日付に関係なく準備中。公開日を過ぎていればメンテナンス表示。
- `live`：日付に関係なく通常公開。

`launch_at` は `2027-01-01T00:00:00+09:00`。1月1日午前0時JSTを目標に、12月31日15:00 UTCの予約実行を追加済み。既存の毎日03:17 JSTの実行も残している。GitHubのスケジュール開始やデプロイには遅延や失敗があり、0時ちょうどは保証されない。公開日を変える場合は設定だけで判定時刻は変わるが、自動実行時刻は別途cronを調整すること。予定日に間に合わなければ、Actions → YouTube update and deploy Pages → Run workflow（main）を手動実行する。早めたい場合は `live` をコミットする。

## SEOと公開範囲
準備中モードでは HOME と404に noindex,nofollow を付与。robots.txt はクロールを許可してGoogleがnoindexを読めるようにする。サイト本体の10 HTML、assets、data、sitemap.xml は配信物に含めない（任意のGoogle HTML認証ファイルのみ例外）。ソースは削除しない。Search Consoleでは送信済みサイトマップの取得エラーが一時的に出る場合がある。公開時に元の8ページのsitemap.xmlとrobots.txtが戻るため、再送信しHOMEのインデックス登録をリクエストする。検索結果の除外・掲載は即時ではない。検索結果に既に出ている場合は必要に応じてSearch Consoleの削除ツールを検討する（再公開時に解除が必要）。

GitHubリポジトリはPublicのため、リポジトリ内のHTML・画像・過去のコミットなどは引き続き閲覧可能。過去に配信されたキャッシュや外部サービスのAPIも遮断しない。この機能は一般のサイト閲覧を制御するものであり、秘密保持や完全なアクセス制限ではない。準備中もローカルで編集・プレビューでき、YouTube自動更新は継続する。公開後は本番の全ページ、動画、誕生日企画APIを確認する。

運用中のリポジトリにある最新のYouTubeデータは、全体版の初期JSONで上書きしないでください。
