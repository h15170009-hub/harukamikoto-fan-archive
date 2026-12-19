# ACTIVITIES — v0.9.77

旧MUSICをACTIVITIESに変更。以前のURL（music.html）を維持するため、既存のリンクやSEOは引き継がれます。

## 3タブ
- 01 / MUSIC VIDEOS：既存のオリジナル曲と歌ってみたを一つのタブに統合。公式再生リスト・再生数TOP3の自動更新は従来どおり。
- 02 / FAN SELECT：従来の5カテゴリ・34作品と選曲理由をそのまま維持。
- 03 / ENTERTAINMENT：企画・バラエティ・ショート等。ユーザー選定の8動画＋公式ショート一覧の9枠を掲載。

## ENTERTAINMENTの動画追加
music.html 内の `<script type="application/json" id="entertainment-data">` を探し、その中の配列に動画情報を追加します。
項目は以下。1作品につき1オブジェクト、表示順は配列の順です。

- group は PICK UP、CHALLENGE、VARIETY、DAILY LIFE、VIRTUAL のいずれか。同じグループは連続して並べ、ショート一覧を最後に置きます。PICK UP は先頭の1件だけに指定します。
- id：YouTube動画ID（11文字。URLの v= の値、または youtu.be/・shorts/ の直後の値）
- title：動画タイトル（必須）
- note：動画の紹介文（任意）
- highlight：ファン目線のおすすめポイント（任意。短い1〜2文を推奨）
- category：表示ラベル（任意。例：企画配信、SHORTS、VARIETY）
- type：通常動画では省略可能。ライブ配信は `live`、公式ショート一覧は `shorts`（id不要・公式チャンネルの一覧URL固定）。

例（形式を示す架空のIDです。実際に登録しないでください）：
```json
[
  {"id":"XXXXXXXXXXX","title":"動画タイトル","note":"紹介文","highlight":"おすすめポイント","category":"企画配信"}
]
```
確認済みの動画のみ追加してください。未登録時は準備中と公式YouTubeへのリンクが表示されます。動画は公式YouTubeに移動して再生します。

## 互換性
- music.html#originals と #covers は統合タブ内の該当位置、#fan-select は従来の選曲タブへ。
- music.html#music-archive と HOMEの旧アーカイブリンクは music-archive.html に移動。
- MUSIC ARCHIVEのCSV、FAN SELECTの選定データ、誕生日企画は変更していません。
