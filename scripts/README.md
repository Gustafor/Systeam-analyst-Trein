# Скрипты

## `serve.py` — локальный сервер сайта

Запускает сайт курса (нужен для корректной работы `index.html` / `module.html`,
которые загружают Markdown через `fetch()`):

```powershell
python scripts/serve.py
# открой http://localhost:8000
```

## `mock.py` — mock-сервер по OpenAPI

Поднимает живой мок по спецификации (генерирует ответы из `example`/схемы):

```powershell
python scripts/mock.py path/to/openapi.yaml
# → http://localhost:9000, список эндпоинтов: GET /_endpoints
```

Зависимость: `pip install pyyaml` (для YAML-спецификаций; JSON работает без него).

## `generate_tasks.py` — генератор практических заданий

Скрипт создаёт рандомизированные практические задания по темам курса — чтобы можно
было тренироваться на «свежих» примерах.

## Запуск

```powershell
# список доступных тем
python scripts/generate_tasks.py --list

# 3 задания по проектированию URI
python scripts/generate_tasks.py --module uri --count 3

# 2 задания по HTTP-методам, с ответами, фиксированный сид
python scripts/generate_tasks.py --module methods --count 2 --seed 42 --answers

# по одному заданию из каждой темы
python scripts/generate_tasks.py --module all --count 1
```

## Параметры

| Параметр | Назначение |
|---|---|
| `--module`, `-m` | тема задания (`uri`, `methods`, `json`, `status`, `http`, `versioning`, `all`) |
| `--count`, `-c` | количество заданий на тему |
| `--seed`, `-s` | сид для воспроизводимости (одинаковый сид = одинаковые задания) |
| `--answers`, `-a` | показать эталонный ответ/ориентир |
| `--list` | список тем |

## Требования

Только стандартная библиотека Python 3 (3.8+).

## Расширение

Чтобы добавить новую тему:

1. Напиши функцию-генератор вида `def gen_xxx(rng): return task_str, answers_str`.
2. Добавь её в словарь `GENERATORS` и название в `LABELS`.
