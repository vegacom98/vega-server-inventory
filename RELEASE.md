## Generate a station checklist

`--format tasks` prints a tab-separated checklist grouped by station. Healthy cells are omitted. Each stale station gets a single rescan task. The parser now rejects impossible calendar dates instead of rolling them into the following month. The generated test covers 45, 100 and 500 synthetic stations with 40 games each.

```sh
node report.js --folder examples --format tasks --at 2026-12-01T10:00:00Z
```

## Windows x64

Download `vega-server-inventory-0.3.0-windows-x64.zip`, extract it and double-click `Run demo.cmd`. Drop a folder of snapshots onto `Open report.cmd` to open a local HTML report in your default browser. The unsigned portable build includes `vega-report.exe` and runs without a separate interpreter. No administrator access is required.

## По-русски

`--format tasks` выводит список задач с разбивкой по ПК и разделителями табуляции. Исправные установки пропускаются. Для устаревшего снимка достаточно одного повторного сканирования ПК. Несуществующие даты теперь отклоняются. Тест моделирует 45, 100 и 500 ПК по 40 игр на каждом.

Распакуйте архив для Windows x64 и запустите `Run demo.cmd`. Перетащите папку с данными на `Open report.cmd`. Отчёт HTML откроется в браузере. Сборка без цифровой подписи. [Инструкция на русском](https://github.com/vegacom98/vega-server-inventory/blob/v0.3.0/README.ru.md).

## Verification

The attached Windows and source packages contain VQS file manifests. Compare the downloaded ZIP against `SHA256SUMS` before use. The manifest checks consistency. It cannot authenticate the publisher. [Build and test history](https://github.com/vegacom98/vega-server-inventory/actions/workflows/ci.yml).
