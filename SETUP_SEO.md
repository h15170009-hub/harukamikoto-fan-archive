# SEO設定 v0.9.29 — 独自ドメイン対応

正規URL: https://harukamikoto-fan-archive.com/

## 1. GitHubへの反映
- 既存リポジトリのルートを対象とする。新しいリポジトリは不要。
- 運用中のサイトには **SEO差分ZIP** の内容だけを、フォルダ階層を維持して上書きする。全体版ZIPは保管用・新規環境用。
- `.github/workflows/youtube-pages.yml` と `scripts/validate_site.py` も忘れず更新する。Windowsの隠しフォルダ表示にも注意。
- `data/weekly_picks.json`、`data/cover_top3.json` は同梱元では pending の初期データ。運用中の取得済みJSONを上書きしない。
- Google/GitHub所有権確認用DNSレコード、Cloudflare DNS設定、GitHub PagesのCustom domain/Enforce HTTPS、Actions Secretsは変更不要。
- GitHub Actions の YouTube update and deploy Pages が成功することを確認する。

## 2. 本番の確認
- https://harukamikoto-fan-archive.com/ （HTTPS警告がないこと）
- https://harukamikoto-fan-archive.com/sitemap.xml （新ドメインの公開7ページ）
- https://harukamikoto-fan-archive.com/robots.txt （クロール許可・新サイトマップURL）
- https://harukamikoto-fan-archive.com/assets/ogp/ogp.png （OGP画像）
- 旧GitHub Pages URLから新URLへの転送、wwwありからのアクセス、各ページ・動画・画像を確認。
- 誕生日企画のWorkers側CORS許可オリジンとTurnstile許可ホストに新ドメインが必要か確認。API実装・Turnstile設定はこのZIPに含まれないため変更していない。テスト投稿やカウンター加算は本番データを汚さないように実施する。

## 3. Google Search Console
所有権認証済みのドメインプロパティ `harukamikoto-fan-archive.com` を利用する。TXTレコードを削除しない。
1. https://search.google.com/search-console/ を開き、対象プロパティを選ぶ。
2. サイトマップを開き、`https://harukamikoto-fan-archive.com/sitemap.xml` を送信する（URL入力欄に接頭辞がある場合は残りを入力）。
3. URL検査にHOMEの正規URLを入力し、「公開URLをテスト」で取得可能か確認する。
4. 検索公開のタイミングに合わせ「インデックス登録をリクエスト」。必要に応じて他の公開ページも検査する。
5. ページのインデックス登録・検索パフォーマンスを後日確認する。送信は掲載・順位・表示内容を保証しない。

## 4. 正式公開と検索除外
- 正式公開目標は2027年1月1日。v0.9.30以降は `config/publication.json` で公開状態を切り替える（詳細は `SETUP_PUBLICATION.md`）。通常公開7ページは既存の index,follow を維持する。準備中はnoindexの専用ページと404を配信し、サイトマップは一時的に配信しない。
- 正式公開まで検索除外が必要な場合は公開7ページのnoindex対応（検証スクリプトも整合させる）を別途実施し、正式公開時に解除する。robots.txtでブロックしない。確実な非公開にはアクセス制限が必要。
- 隠しページ2件は既存noindex,nofollowのまま、サイトマップから除外。robots.txtではブロックしない。noindexはアクセス制限ではない。
- WebSite/WebPage系の構造化データのみ使用。公式サイトや本人の運営を示す情報は付与しない。
- ページ本文、CSS、JavaScript、画像は変更していない。既存のタイトル・説明文・altは維持。

Google公式資料:
- https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls
- https://developers.google.com/search/docs/crawling-indexing/block-indexing
- https://developers.google.com/search/docs/appearance/site-names
