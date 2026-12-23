# Verify the offline release / 配布版のオフライン確認

## English

1. From a release, open the downloaded HTML or extract the distribution ZIP and open `dist/index.html`. From a source checkout, run `setup-assets.bat`, then `build-standalone.bat`, and confirm the app version and byte count in `dist/build-size-report.json`.
   To check the downloaded copy itself, open **?** and expand **App information** at the end of Help. The version should match the release and the UTC build timestamp should not change when you reopen the file.
2. Open the browser’s Network panel. Disconnect the network and reopen the local HTML. Check the console for ONNX Runtime initializer warnings. There should be none. Confirm the matching engine reaches its ready state and the app makes no HTTP or HTTPS requests for scripts, models, or participant data. Local `blob:` requests load the embedded WASM. The standalone CSP contains `connect-src blob:`.
3. Start a disposable session. Register a fictional name, record a manual check-in, export history, and save a password-protected `.popupface` roster. Check the CSV/JSON contains attendance and the encrypted roster can be imported into a fresh session without any history. Use **History → Finish session** to review and delete the test data. Remove the exported files separately.
4. Import a CSV of fictional guests with a blank name, a repeated name and a second column. Check the preview and cancel once with no change to the roster. Confirm on the second try. Only the selected names should appear; matching names should be separate entries. Reload the same tab and check the roster again.
5. If you have a consented test photo registration, record the test guest, choose **Switch to name only → Delete face data** in **People**, and reload the same tab. Check that the attendance record and name remain but no photo or samples remain attached to the guest. Save a new registration file and load it into a separate disposable session: the guest should be manual-only there, and the registration file should not carry any attendance records. An older registration file is not modified.
6. To verify the IndexedDB upgrade, use a disposable profile and a local test origin. Save a fictional roster in v1.1.x, then load v1.2.0 on the same origin. If the old tab blocks the update, close it; the existing roster and history should then load. With two upgraded tabs and a consented test registration, remove face data in one tab and try to save from the other without reloading. It should refuse the stale save and ask you to reload. Confirm after reloading that the person remains on the roster without face data.
7. For a camera test, use a compatible browser and grant permission. If camera access is restricted for local files, serve the standalone HTML on localhost. In a source checkout, `start-local.bat` starts a server after asset setup. Open `http://localhost:8765/dist/index.html` explicitly to test the built app. The default `/dev.html` page uses separate development assets. Use fictional or consented test material and keep personal face data out of public fixtures.

## 日本語

1. 配布版はダウンロードしたHTML、またはZIPを展開した中の `dist/index.html` を開きます。ソースから確認する場合は `setup-assets.bat`、`build-standalone.bat` の順に実行し、`dist/build-size-report.json` のバージョンとバイト数を確認します。
   配布されたHTML自体は、右上の「？」を押し、一番下の「アプリ情報」を開いて確認します。バージョンがリリースと一致し、開き直してもビルド日時（UTC）が変わらないことを確かめます。
2. ブラウザのネットワークパネルを開き、ネットワークを切断して、ローカルのHTMLを開き直します。コンソールにONNX Runtimeの初期値に関する警告が出ないことを確認します。顔照合の準備が完了し、スクリプト・モデルの取得や参加者情報の送信でHTTP/HTTPS通信が発生しないことを確認します。内包WASMの読み込みにはローカルの `blob:` を使用し、配布版のCSPには `connect-src blob:` が含まれます。
3. テスト用のセッションで架空の名前を登録し、手動受付、履歴出力、パスワード付き `.popupface` の保存を試します。CSV/JSONに受付記録が入り、登録ファイルを新しいセッションに読み込むと履歴が空であることを確認します。「履歴」→「受付を終了」で内容を確認して削除し、出力したテストファイルも別途削除します。
4. 架空の名簿CSVに、同じ名前、空欄、名前以外の列を用意します。名前の列を選んでプレビューし、一度取り消して名簿が変わらないことを確認します。続けて確定し、選んだ名前だけが追加され、同名の人は別々に登録されることを確認します。同じタブを再読み込みして名簿を見ます。
5. 同意を得た動作確認用の写真登録がある場合は、受付を記録してから「登録者」の「名前だけに切り替え」→「顔データを削除」を選びます。同じタブを再読み込みし、名前と履歴が残り、顔画像と照合用データは残らないことを確認します。新しく保存した登録ファイルを別のテスト用セッションに読み込むと、その人は手動受付のみになり、履歴は引き継がれません。保存済みの古い登録ファイルは変更されません。
6. IndexedDBの更新を確認するときは、テスト用のブラウザプロファイルとローカルのテスト用オリジンを使います。v1.1.xで架空の名簿を保存し、同じオリジンでv1.2.0を開きます。古いタブが更新を妨げる場合は閉じ、名簿と履歴が引き継がれることを確認します。更新済みの2つのタブで、動作確認用の顔データを片方から削除します。もう片方で再読み込みせずに保存すると、保存できず再読み込みを案内されることを確認します。再読み込み後、その人の名簿と履歴は残り、顔データは残りません。
7. カメラの確認には対応ブラウザで利用を許可します。ローカルファイルで利用できない場合は、配布用HTMLをlocalhostで開きます。ソースを取得した環境では、アセット準備後に `start-local.bat` を実行し、`http://localhost:8765/dist/index.html` を開きます。自動で開く `/dev.html` は別ファイルの開発用アセットを使います。テストには架空または同意を得た素材を使い、公開するテストデータに個人の顔画像を含めないでください。
