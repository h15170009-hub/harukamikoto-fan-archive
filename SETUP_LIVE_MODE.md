# LIVE MODE — v0.9.68 導入手順

## 機能
- HOME、ABOUT、CHARM、HISTORY、ACTIVITIES、FAN GUIDE、MUSIC ARCHIVE、BIRTHDAY の8ページに対応。
- 公開準備画面・ことみの隠しページには演出を追加していません。
- 春歌みこと個人の公式YouTubeチャンネル `@mikoto_songs` の公開動画のみを対象にします。他チャンネルの出演枠は対象外です。
- **配信予定**：公式の公開待機所を取得し、開始予定15分以内になるとカウントダウン。開始時刻を過ぎても配信が始まっていなければ「開始待ち」（最長3時間）になります。配信が確認できるまではLIVEにしません。
- **配信開始**：YouTube APIの実際の開始時刻と配信中ステータスを確認。虹色のLIVE START!（約4.25秒）を1タブ・配信につき1回表示。ページ移動では繰り返しません。
- **配信中**：赤い発光の枠、ヘッダー下の配信リンク。直接YouTubeに移動できます。
- **配信終了**：閲覧中に確認していた配信の終了時刻がYouTubeから返った場合のみTHANK YOU!を表示します。
- 演出OFF/ONの設定はブラウザに保存。OSのアニメーション軽減設定にも対応。
- API障害や古いデータでは誤った開始・終了を演出せず、最終確認から7分を超えるデータは非表示にします。

## 1. GitHubサイトを更新

全体ZIPまたは差分ZIPを展開し、フォルダ階層を保って既存リポジトリにコミットします。ZIPそのものをアップロードしないでください。

今回の差分：8 HTML、assets/live-mode.css、assets/live-mode.js、worker-live-status/（新規）、テスト、導入手順、サイト検証スクリプト。
公開設定 `config/publication.json`、MUSIC ARCHIVEのデータ、誕生日用Worker/D1、YouTube定期更新ワークフローは変更していません。
GitHub Pagesは従来の公開設定・ビルドに従います。Workerのソースや設定は公開サイトにコピーされません。

**GitHubへのアップロードだけでは、実際の配信連動は有効になりません。次のCloudflare設定が必要です。**
Workerが未設定の場合は通常のページ表示のままです。

## 2. Cloudflareに新しいWorkerを作成（既存の誕生日用Workerを変更しない）

既存のCloudflareアカウントで作業してください。

### ダッシュボードから（おすすめ）
1. Workers & Pagesから、新しいWorkerを `mikoto-live-status` という名前で作成します。
2. コード編集画面でサンプルコードを、同梱の `worker-live-status/worker.mjs` の全文に置き換え、保存・デプロイします。
3. Workers KV（KV namespaces）で新しい名前空間を作成します（例：`mikoto-live-status`）。
4. 新WorkerのBindingsでKV namespaceを追加し、変数名を **LIVE_STATUS** に設定。手順3で作った名前空間を選択します。
5. 新WorkerのVariables and Secretsで **YOUTUBE_API_KEY** をSecretとして追加します。
   - すでにGitHub用に取得済みのYouTube Data API v3のキーが利用可能なら、その値を再利用できます。
   - API制限はYouTube Data API v3を推奨。既存キーのアプリ制限がCloudflareでのサーバー側取得を許可しない場合は、Google Cloudで許可されたサーバー用キーを作ってください。
   - APIキーはHTML、GitHubのファイル、チャット、公開JSONには貼らないでください。
6. Trigger Events / Cron Triggers で **`*/2 * * * *`** を追加（2分間隔、UTC）。
7. デプロイ後、Workerの実際の公開URLを確認してください。

※ ダッシュボードの項目名はCloudflareのUI更新によって異なる場合があります。

### Wranglerを使う場合
同梱の `worker-live-status` フォルダで実行します。
```sh
npx wrangler login
npx wrangler kv namespace create LIVE_STATUS
```
返されたnamespace IDを `wrangler.toml` の `REPLACE_WITH_KV_NAMESPACE_ID` に記入します。
```sh
npx wrangler deploy
npx wrangler secret put YOUTUBE_API_KEY
```
キーの入力はCLIの非公開入力で行います。Secret設定後に2分間隔のCronが有効か確認してください。

## 3. 動作確認

既存のWorker URLのアカウント名を参考に、サイト側の既定URLを下記にしています（新Workerは未デプロイなので現時点で実在確認はできていません）。

`https://mikoto-live-status.h15170009.workers.dev/api/live-status`

実際のWorker URLが異なる場合は、`assets/live-mode.js` の冒頭の `API_ENDPOINT` を実際のURLに変えてGitHubへ再コミットしてください。

ブラウザで上記の /api/live-status を開きます。
- 初回同期前やエラー時：HTTP 503、`state: "unknown"`
- 配信なし：HTTP 200、`state: "idle"`
- 予定あり：HTTP 200、`state: "upcoming"` と `video.scheduledAt`
- 配信中：HTTP 200、`state: "live"` と `video.startedAt`

サイトは正常な応答を取得できれば、条件に合うときだけ自動表示します。
検証には実際に公式チャンネルの配信予定または配信中の状態が必要です。プレビュー版は引き続きボタンで演出を確認できます。

## 4. 更新頻度・利用枠

- Workerは2分ごとに最近のアップロードと発見済みの配信IDの詳細を確認。未発見の配信枠の補助検索は配信中30分間隔、配信予定60分間隔（通常最大72 search.list呼び出し/日）。
- サイトは表示中60秒ごとにキャッシュ済みの状態を取得。非表示タブから戻るときも再取得。ページ内移動では親ページから状態を共有します。
- 公開GETはYouTube APIを発行しません。サイト閲覧者が増えてもYouTube APIの呼び出し頻度は上がりません。
- KV書き込みは通常720回/日。YouTube・Cloudflareの無料枠の範囲を想定していますが、同じGoogle Cloudプロジェクト、Cloudflareアカウントの他の使用量も合算して確認してください。
- 発見済み配信の開始・終了の反映は通常数分遅れる可能性があります。待機所のない突発配信、検索インデックスやAPIの遅延によっては発見に30分以上かかる場合があります。プレミア公開もAPIが配信イベントと返した場合は対象となる可能性があります。
- 予定時刻で自動でLIVEに移行することはありません。

公式資料：
- https://developers.google.com/youtube/data/determine_quota_cost
- https://developers.google.com/youtube/data/reference/rest/v3/videos
- https://developers.cloudflare.com/workers/configuration/cron-triggers/
- https://developers.cloudflare.com/kv/get-started/
- https://developers.cloudflare.com/kv/platform/limits/
