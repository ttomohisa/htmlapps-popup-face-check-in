# APP_SPEC.md

## 1. Product identity

- **Name:** Pop-up Face Check-in
- **Purpose:** イベント・受付・集まりで一時的に使う、端末内完結の顔照合受付ツール。
- **Primary users:** 飲み会・社内イベント・セミナー・学校/サークル・スポーツ大会・展示会などの受付担当者。
- **Release artifact:** `dist/index.html`（同内容の `popup-face-check-in.html` も生成）。配布用ZIPでは `dist/index.html` を開く。

## 2. Product principles

- 「本格的な顔認証基盤」ではなく、一時的な受付・入退場確認に限定する。
- 顔照合は本人確認を保証しない。重要な本人確認やセキュリティゲート用途には使わない。
- 顔画像・照合用データは端末内だけで処理し、実行時に外部へ送信しない。
- 生体情報として慎重に扱うことをUI上で明示し、不要になったら全削除できるようにする。
- ライトテーマのみ。スマートフォンを主要な利用環境として扱う。

## 3. Core user flow

1. 起動時に日本語・Englishを切り替え、利用方法（受付 / 入退場）と保存期間を選択する。
2. 生体情報の取扱い注意を確認してセッションを開始する。
3. 1人1枚の顔画像をまとめて登録し、必要に応じて各人にあと2枚まで追加する（合計最大3枚）。写真を使わない参加者は名前だけ登録し、手動受付する。
4. 受付画面でカメラを開始し、同じ人物が連続一致した場合のみ自動記録する。
5. カメラの利用権限や顔照合の準備状態にかかわらず、受付画面と事前確認から登録者検索を開き、手動で受付 / 入退場を記録する。
6. 履歴を確認し、必要なら確認ダイアログ付きで記録を取り消し、直後はUndoできる。
7. 利用終了時は履歴の「受付を終了」から全件数を確認し、必要に応じて全履歴CSVを保存する。端末データの削除は別途確認を経て実行する。

## 4. Functional requirements

- YuNet + SFace INT8をONNX Runtime Webで実行する。SFaceの入力は画像データだけとし、固定の重みや既存の登録データとの互換性を維持する。
- OpenCV.jsを使用せず、画像処理・顔位置合わせはCanvas / JavaScriptで行う。
- 顔写真で登録した人は1〜3件の照合用データを保持し、最大一致度を人物スコアとする。
- 保存期間は「今日だけ / ブラウザを閉じるまで / 手動で削除」。
- CSV一括登録は文字コードと見出し行の選択、名前の列の明示指定、プレビューを経て確定する。名前が空欄の行は登録しない。同じ名前の行は、既存の登録も含めて統合せず、別IDで保持する。UTF-8およびShift_JIS / Windows-31Jに対応する。1ファイルは2 MiB、データ1,000行、100列まで。選択列の名前はUTF-16コード単位で80までとし、長さ超過または制御文字がある場合は確定を止める。
- 写真登録から手動受付へ切り替えると、その人の代表画像と照合用データを削除し、同じ参加者ID、名前、補足情報、受付・入退場履歴を保持する。確認後に実行し、顔データの削除はUndoしない。
- 「登録者」に登録人数、受付済み人数（入退場では会場内人数）、照合データの合計件数を表示する。名前検索と状態フィルターは一覧の表示だけに適用する。
- 「参加者リスト」の「CSVを保存」で名前だけを保存する。「登録データ」の「保存」「読み込み」はパスワードで保護した `.popupface` を扱う。追加時は既存IDをスキップして履歴を保持し、置き換え時は現在の名簿と履歴を入れ替えて受付を新しく始める。
- 履歴は名前の部分一致（前後空白を除外、大文字小文字を区別しない）と記録方法（すべて / 手動 / 顔照合）を組み合わせて絞り込み、新しい順に表示する。表示件数 / 全件数、該当なし表示、絞り込み解除を提供する。
- 履歴の絞り込みは表示だけに適用し、セッション集計・直近の受付・CSV / JSONは全履歴を対象とする。出力ボタンと説明で全履歴を出力することを明示し、顔画像・照合用データを含めない。
- 履歴の絞り込みは言語変更・記録更新・Undoで維持し、新規開始・全削除・期限切れ・登録データの置き換えで解除する。
- 手動記録では同じ人の保存中の再操作を無視し、保存完了後の入退場と別の人の並行記録を許可する。
- 破壊的操作はアプリ内確認ダイアログを使う。
- 可逆操作はトーストのUndoを提供する。
- 日本語 / 英語をリロードなしで切り替えられる。
- スマートフォンではテンプレート標準の固定下部ナビゲーションを使う。

## 5. Data and privacy

保存対象: 名前、代表用の小さな顔画像、写真登録1人につき1〜3件の照合用データ、登録日時 / 保存期限、受付または入退場履歴。

名前だけで登録した人には顔画像・照合用データを保存しない。写真付き登録だけの `.popupface` は引き続き形式1、名前のみの登録を含む場合は形式2とする。どちらも履歴を含めない。同姓同名の区別用に任意の所属・受付番号（最大40文字）を暗号化名簿に保存し、参加者CSV・履歴CSV/JSONには出力しない。手動受付の検索で該当者がいない場合は名前で登録し、その後の操作で受付を記録する。直前の記録は同じ画面で取り消せる。

保存しないもの: 登録元画像、2枚目・3枚目の追加写真そのもの、カメラ映像 / 照合フレーム、取り込み元CSV、CSVで選択した名前以外の列。

手動受付へ切り替えた人の顔データは現在の名簿と今後の出力に含めない。過去に出力した `.popupface` や別端末の名簿には反映されない。切り替えでは受付・入退場履歴の記録方法や時刻を書き換えない。

「今日だけ」「手動で削除」ではIndexedDB v2を使用し、既存の `persons` の形、登録・履歴のレコード、配布用の登録ファイル形式は変更しない。初回起動時の更新では別のメタデータストアを追加する。顔データの個別削除と保存世代の更新は同じトランザクションで行い、更新前の古い名簿を表示している同一オリジンのタブでは、再読み込みするまで古い状態を書き戻せない。「ブラウザを閉じるまで」はタブ単位の保存で、他のタブを含むコピーの遠隔削除は行わない。

IndexedDBの更新が古い版で開いた接続に阻まれたときは、そのタブを閉じるよう案内する。更新済みの同じオリジンの保存領域は、v1.1.xから直接開けない。以前と同じ形式の登録ファイルは、既存世代どおり読み込める。

## 6. Non-goals

法的な本人確認、セキュリティゲート、恒久的なアクセス制御、クラウド同期、アカウント管理、長期的な生体情報データベース。

## 7. UX and accessibility

- 320px幅から操作できるモバイルファーストUI。
- ヘッダー右上から「使い方と注意事項」を開ける。
- キーボードフォーカスを可視化する。
- `prefers-reduced-motion` を尊重する。
- スマートフォンはテンプレート標準のsafe-area対応下部バーを使う。
- ステータス変更は `aria-live` で通知する。

## 8. Performance

- 受付中のUIを推論で固めない。
- カメラ推論は約0.8秒間隔。
- 単一HTMLはgzip内包により実用的なサイズを維持する（実測値は同じビルドの `dist/build-size-report.json`）。

## 9. Browser target

Current stable Chromium / Firefox / Safari on desktop and mobile. Camera use requires browser permission and a secure context. Use HTTPS or localhost when a browser restricts local-file camera access. Name registration and manual reception are available without a camera or a ready matching engine.

## 10. Acceptance criteria

- `setup-assets.bat` で固定バージョンの実行資産を取得できる。
- `build-standalone.bat` で `dist/index.html` を生成できる。
- 配布版のCSPはHTTP/HTTPSの実行時通信を遮断し、`connect-src blob:` で内包WASMを読み込める。
- `dist/build-size-report.json` に内包サイズの内訳を出力する。
- スマホ下部バー、ヘルプ、確認ダイアログ、Undo、safe areaが機能する。
- `assets/screenshot.png`、`assets/screenshot-en.png`、`assets/screenshot-mobile.png` が現在UIを表す。
- CSVの列選択とプレビューを取り消した場合、名簿を変更しない。確定後、選択列の名前だけが保持され、同名の人は別々に手動受付できる。
- 写真登録を手動受付に切り替えた場合、再読み込みしても顔照合の候補に戻らず、履歴・手動受付・新しい登録データの保存と読み込みが引き続き使える。
- ダークモードを追加しない。

## Shared shell and Help

- Keep the official app icon: `assets/favicon.svg` is the reference for the inline header and embedded favicon. Preserve its artwork, #16624f background and padding.
- Keep the complete app title readable in both languages, including at 320 px. Use the same type size and weight in Japanese and English. The header has no version.
- The language button indicates its destination (EN or JA). Switching languages does not restart the matching engine or reset the current session. Loading, ready and error messages follow the selected language.
- Help opens from the question-mark button. The close button, Escape and a click outside the dialog close it; clicking inside does not. The heading and close control stay in view as the body scrolls. Closing Help returns focus to its opener.
- At the end of Help, the expandable 「アプリ情報」 / “App information” section shows the app version, the MIT license of the app itself and the UTC timestamp set when this HTML was built. Keep the bundled third-party license notices available offline.
- The desktop local-processing label reads 「完全ローカル処理」 / “Fully local processing”. On phones, hide this label and the informational footer, not the navigation used to register people, run the desk and view records.

## 保存版のアプリ情報

- ヘッダーにはアプリ名、言語切替、ヘルプを置く。バージョン、本体ライセンス、GitHubリンクはPCのフッターに置き、幅820px以下ではこのフッターを隠す。編集や保存に使う操作は引き続き表示する。
- ヘルプの末尾には、最初は閉じた「アプリ情報」を置く。版、生成日時（UTC）、本体ライセンスの原文、ソースコードの入手先をオフラインで参照できるようにする。
- バージョン情報のコピーには公開情報だけを含める。入力内容とファイル名を除き、クリップボードが使えない場合は手動でコピーできるようにする。
- 配布する依存物を変更するときは著作権表示、原文、変更表示、ソース提供条件を確認する。`src/app-info.json` の同梱文書とハッシュを確認し、`scripts/expand-app-info.ps1` でビルド時に組み込む。
- 保存したHTMLをネットワークのない状態で開き、日英の切り替え、狭い幅での操作、ライセンスの末尾、キーボード操作、ヘルプを閉じた後のフォーカスを確認する。

## v1.2.1 — 操作要件

登録・照合写真の選択と再選択で、Tab移動が画面に見える選択操作だけに止まります。Enter・Spaceでファイルを選べます。

## v1.2.2 — 操作要件

操作結果の通知を支援技術で受け取れるようにしました。
