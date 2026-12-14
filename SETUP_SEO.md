# SEO設定 v0.9.26

対象URL: https://h15170009-hub.github.io/harukamikoto-fan-archive/

## GitHubへの反映
更新ZIPを展開し、既存リポジトリのルートにフォルダ階層を維持して上書き。`.github/workflows/youtube-pages.yml` と `scripts/validate_site.py` も更新する。GitHub Actions の YouTube update and deploy Pages が成功することを確認。既存のデータ・画像・Workersは変更不要。

## Google Search Console
1. https://search.google.com/search-console/ を開く。
2. URLプレフィックスを選択し、`https://h15170009-hub.github.io/harukamikoto-fan-archive/` を登録する。
3. HTMLファイル方式を選択し、Googleが発行する `google....html` をそのままリポジトリのルートに保存する（名前・内容を変更しない）。今回のActionsは該当するGoogle確認ファイルも公開する。HTMLタグ方式も利用可能。
4. Actionsのデプロイ完了後にGoogleの確認ファイルのURLが開けることを確認し、Search Consoleで確認を押す。確認ファイルは削除しない。
5. サイトマップから `sitemap.xml` を送信する。URLは `https://h15170009-hub.github.io/harukamikoto-fan-archive/sitemap.xml`。
6. 正式公開時にURL検査でHOMEを検査し、インデックス登録をリクエストする。登録・順位・表示内容はGoogleが決定する。

## 設計上の注意
- robots.txtはホストのルートに置く必要があるため、プロジェクトのサブディレクトリには作成しない。Search Consoleからサイトマップを送信する。
- 隠しページ2件は既存のnoindex,nofollowを維持し、サイトマップから除外。検索除外のための設定であり、アクセス制限ではない。
- 構造化データはWebSite/WebPage系のみ。公式サイトや本人の運営を示す情報は付与しない。Google検索の独立したサイト名表示はサブディレクトリでは非対応。
- 1月1日の公開前にSEO版を本番反映すると、検索に出る可能性がある。公開前に検索結果へ出したくない場合は本番反映・登録を正式公開時まで控える。
