# VegaServer Inventory

[![CI](https://github.com/vegacom98/vega-server-inventory/actions/workflows/ci.yml/badge.svg)](https://github.com/vegacom98/vega-server-inventory/actions/workflows/ci.yml) · [Windows x64](https://github.com/vegacom98/vega-server-inventory/releases/latest) · [Сообщить об ошибке](https://github.com/vegacom98/vega-server-inventory/issues/new?template=bug.md)

[English](README.md) · [Демо в браузере](https://vega-open-tools.hazyfirefly16384.chatgpt.site/?lang=ru#server) · [Пример](examples/a.json) · [MIT](LICENSE)

Сводит данные [VegaClient Inventory](https://github.com/vegacom98/vega-client-inventory) в таблицу по игровым ПК. Самостоятельная версия логики VegaServer создаёт текстовый отчёт, JSON или автономную HTML-страницу. Сервер и база данных для запуска не нужны.

## Список задач по компьютерам

`--format tasks` выводит список задач с разбивкой по ПК и разделителями табуляции. Исправные установки пропускаются. Для устаревшего снимка достаточно одного повторного сканирования ПК. Несуществующие даты теперь отклоняются. Тест моделирует 45, 100 и 500 ПК по 40 игр на каждом.

```sh
node report.js --folder examples --format tasks --at 2026-12-01T10:00:00Z
```

## Отчёт по папке и выгрузка в таблицу

Параметр `--folder` читает файлы JSON из одной папки без подпапок. Храните там один актуальный снимок на ПК, отчёты сохраняйте отдельно. В CSV используются кодировка UTF-8 с BOM, кавычки и переносы строк Windows. Импортируйте номера сборок как текст, чтобы сохранить длинные значения.

```sh
node report.js --at 2026-12-01T10:00:00Z --folder examples --format csv --output games.csv
```

### Windows x64

В разделе [Releases](https://github.com/vegacom98/vega-server-inventory/releases/latest) скачайте архив с окончанием `-windows-x64.zip`. Распакуйте и дважды нажмите `Run demo.cmd`. Перетащите папку с данными на `Open report.cmd`. Отчёт HTML откроется в браузере. В архиве есть `vega-report.exe`. Установка интерпретатора и права администратора не нужны. Сборка без цифровой подписи.

## Быстрый старт

Нужен Node.js 22 или новее. Установка пакетов не требуется.

```sh
node report.js --at 2026-12-01T10:00:00Z examples/a.json examples/b.json
```

В примере время задано явно. Для игры 101 на desk-a найдена сборка 402, на desk-b — 399. Поэтому у desk-b стоит `behind`. Для игры 202 сам лаунчер на desk-b сообщил об обновлении, её статус — `update`.

## Построение отчёта

```sh
node report.js --at 2026-12-01T10:00:00Z --format html --output report.html examples/a.json examples/b.json
```

Откройте `report.html` в браузере. Страница работает без скриптов и внешних ресурсов. Для каждого отчёта задайте новое имя. При работе со свежими данными опустите `--at`, чтобы использовать текущее время.

```sh
node report.js --max-age 30 --format json desk-a.json desk-b.json
```

На один ПК нужен один файл `vega.inventory/1` размером до 4 МиБ. Обязательны уникальное имя ПК, метка времени `observedAt` с часовым поясом, число недоступных библиотек `unavailableLibraries` и объект `games` с ключами AppID. Номера сборок передаются строками цифр. В отчёте допускается до 200 000 ячеек.

## Чтение таблицы

| Статус | Значение |
| --- | --- |
| `installed` | Сборка совпадает с наибольшей среди свежих подтверждённых установок этой игры |
| `behind` | На другом ПК обнаружена более новая сборка |
| `update` | Об обновлении сообщил лаунчер на этом ПК |
| `missing` | Клиент проверил отсутствие игры |
| `unknown` | Нет данных об игре, результат неопределён или номер сборки несопоставим |
| `stale` | Данные старше заданного срока, по умолчанию 60 минут |

Сравнивайте ПК с одной и той же общедоступной веткой игры. Даже если все версии совпали, в Steam уже может быть обновление. Модуль не управляет компьютерами и не запускает обновления.

## Тесты и участие в разработке

```sh
node --test test.js
```

В сообщении об ошибке укажите версию среды, ожидаемый результат и пример с вымышленными данными. Для исправления добавьте тест, который можно запустить без сети.

## Другие открытые инструменты

[VegaClient Inventory](https://github.com/vegacom98/vega-client-inventory) · [AutoPilotVPN Selector](https://github.com/vegacom98/autopilotvpn-selector) · [Vega Network Monitor](https://github.com/vegacom98/vega-network-monitor) · [VQS Release Check](https://github.com/vegacom98/vqs-release-check)

## Как повторить автоматические проверки

GitHub Actions запускает тесты и сгенерированные сценарии на Linux и Windows при изменениях в main, в запросах на слияние и ежедневно в 00:27 UTC. Для повтора с той же версией среды укажите идентификатор запуска из отчёта в `VEGA_SEED`. Журналы упавших тестов хранятся 14 дней. Ежедневный запуск имеет доступ только на чтение и не публикует релизы.
