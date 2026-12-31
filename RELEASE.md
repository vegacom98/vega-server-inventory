## Compare a folder of snapshots and export to a spreadsheet

Use `--folder` to read the JSON files in a single directory. Keep one current file per PC and put reports outside this directory. The CSV export includes a UTF-8 BOM, quoted fields and CRLF rows. Import build columns as text to preserve long identifiers in spreadsheet applications. The built-in report highlights PCs that need attention.

## Windows x64

Download `vega-server-inventory-0.2.0-windows-x64.zip`, extract it and double-click `Run demo.cmd`. Drop a folder of snapshots onto `Open report.cmd` to open a local HTML report in your default browser. The unsigned portable build includes `vega-report.exe` and runs without a separate interpreter. No administrator access is required.

## По-русски

Параметр `--folder` читает файлы JSON из одной папки без подпапок. Храните там один актуальный снимок на ПК, отчёты сохраняйте отдельно. В CSV используются кодировка UTF-8 с BOM, кавычки и переносы строк Windows. Импортируйте номера сборок как текст, чтобы сохранить длинные значения.

Распакуйте архив для Windows x64 и запустите `Run demo.cmd`. Перетащите папку с данными на `Open report.cmd`. Отчёт HTML откроется в браузере. Сборка без цифровой подписи. [Инструкция на русском](https://github.com/vegacom98/vega-server-inventory/blob/v0.2.0/README.ru.md).

## Verification

The attached Windows and source packages contain VQS file manifests. Compare the downloaded ZIP against `SHA256SUMS` before use. The manifest checks consistency. It cannot authenticate the publisher. [Build and test history](https://github.com/vegacom98/vega-server-inventory/actions/workflows/ci.yml).
