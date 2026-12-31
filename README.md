# VegaServer Inventory

[![CI](https://github.com/vegacom98/vega-server-inventory/actions/workflows/ci.yml/badge.svg)](https://github.com/vegacom98/vega-server-inventory/actions/workflows/ci.yml) · [Windows x64](https://github.com/vegacom98/vega-server-inventory/releases/latest) · [Report a bug](https://github.com/vegacom98/vega-server-inventory/issues/new?template=bug.md)

[По-русски](README.ru.md) · [Interactive demo](https://vega-open-tools.hazyfirefly16384.chatgpt.site/?lang=en#server) · [Sample input](examples/a.json) · [MIT](LICENSE)

Compare Steam builds on shared PCs using snapshots from [VegaClient Inventory](https://github.com/vegacom98/vega-client-inventory). This standalone version of the VegaServer comparison logic produces a text table, JSON or a self-contained HTML page. No database or running server is required.

## Generate a station checklist

`--format tasks` prints a tab-separated checklist grouped by station. Healthy cells are omitted. Each stale station gets a single rescan task. The parser now rejects impossible calendar dates instead of rolling them into the following month. The generated test covers 45, 100 and 500 synthetic stations with 40 games each.

```sh
node report.js --folder examples --format tasks --at 2026-12-01T10:00:00Z
```

## Compare a folder of snapshots and export to a spreadsheet

Use `--folder` to read the JSON files in a single directory. Keep one current file per PC and put reports outside this directory. The CSV export includes a UTF-8 BOM, quoted fields and CRLF rows. Import build columns as text to preserve long identifiers in spreadsheet applications. The built-in report highlights PCs that need attention.

```sh
node report.js --at 2026-12-01T10:00:00Z --folder examples --format csv --output games.csv
```

### Windows x64

Extract the `-windows-x64.zip` package from [Releases](https://github.com/vegacom98/vega-server-inventory/releases/latest) and double-click `Run demo.cmd`. Drop a folder of snapshots onto `Open report.cmd` to open a local HTML report in your default browser. Use `vega-report.exe --help` for all options. The unsigned portable build needs neither admin rights nor an installed runtime.

## Try the example

Use Node.js 22 or later. No package installation is required.

```sh
node report.js --at 2026-12-01T10:00:00Z examples/a.json examples/b.json
```

The fixed reference time keeps the sample repeatable. For app 101, desk-a has build 402 and desk-b has 399. Desk-b is marked `behind`. For app 202, the launcher on desk-b reports `update`.

## Build a report

```sh
node report.js --at 2026-12-01T10:00:00Z --format html --output report.html examples/a.json examples/b.json
```

Open `report.html` locally. It uses no scripts or outside assets. Supply a new filename for each report. For current scans, omit `--at` to use the current time.

```sh
node report.js --max-age 30 --format json desk-a.json desk-b.json
```

Use one `vega.inventory/1` JSON file per station, up to 4 MiB each. Every file needs a unique station alias, `observedAt` with a time zone, an `unavailableLibraries` count and a `games` object keyed by AppID. Send build IDs as decimal strings to preserve large values. Reports are limited to 200,000 cells.

## Read the comparison

| Result | Meaning |
| --- | --- |
| `installed` | The build matches the highest fresh installed build observed for this AppID |
| `behind` | A higher build appeared on another station |
| `update` | The launcher on this station flagged an update |
| `missing` | The client explicitly reported the game as absent |
| `unknown` | The app was omitted, evidence was inconclusive or an installed build could not be compared |
| `stale` | The scan passed the age limit, which defaults to 60 minutes |

The reference is local. Steam may have a newer version even when all stations agree. Compare the same public branch across stations. The tool has no remote control or update commands.

## Tests and contributions

```sh
node --test test.js
```

For a bug report, include the runtime version, the expected result and a small synthetic example. Add an offline regression test with a fix.

## Related open-source tools

[VegaClient Inventory](https://github.com/vegacom98/vega-client-inventory) · [AutoPilotVPN Selector](https://github.com/vegacom98/autopilotvpn-selector) · [Vega Network Monitor](https://github.com/vegacom98/vega-network-monitor) · [VQS Release Check](https://github.com/vegacom98/vqs-release-check)

## Replaying CI checks

GitHub Actions runs the regression suite and generated scenarios on Linux and Windows on pull requests, pushes to main and daily at 00:27 UTC. Set `VEGA_SEED` to the run ID in the job summary to reproduce a generated case with the same runtime. Failed test logs are retained for 14 days. The scheduled job has read-only access and never publishes a release.
