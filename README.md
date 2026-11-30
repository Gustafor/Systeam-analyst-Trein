# Проектирование API для системного аналитика

Личный курс для системного аналитика: от фундамента до уровня Senior в проектировании API.

## Что внутри

- **30 модулей** + сквозной проект.
- **3 уровня:** Junior → Middle → Senior.
- **Стили API:** REST, OpenAPI/Swagger, gRPC, асинхронные (event-driven), GraphQL (обзор), Elasticsearch (поиск).
- **Формат:** Markdown-уроки + презентации Reveal.js.
- **Практика:** задания + эталонные решения + тесты + кейсы.
- **Инструменты:** Swagger Editor, Postman.

## Быстрый старт

1. Прочитай **[план курса](PLAN.md)**.
2. Начни с модуля `01` уровня Junior и иди последовательно.
3. В каждом модуле: `lesson.md` → `slides.html` → `tasks.md` → `solutions.md` → `quiz.md`.

## Навигация

| Уровень | Модули | Описание |
|---|---|---|
| **Junior** | `modules/junior/` | Фундамент: HTTP, REST, ресурсы, методы, ошибки, версионирование |
| **Middle** | `modules/middle/` | OpenAPI, моделирование данных, документация, поиск (Elasticsearch), авторизация |
| **Senior** | `modules/senior/` | Идемпотентность, асинхронность, gRPC, AsyncAPI, безопасность, governance |
| **Проект** | `project/` | Сквозной проект: API от ТЗ до спецификации |

## Структура модуля

Каждый модуль содержит:
- `lesson.md` — теоретический урок.
- `slides.html` — презентация Reveal.js.
- `tasks.md` — практические задания.
- `solutions.md` — эталонные решения.
- `quiz.md` — тест с ответами.

## Дополнительные материалы

- `templates/` — шаблоны модулей и артефактов (OpenAPI, схема ошибки, словарь данных и др.).
- `scripts/generate_tasks.py` — генератор дополнительных практических заданий:

```powershell
python scripts/generate_tasks.py --list
python scripts/generate_tasks.py --module uri --count 3 --answers
```

## Статус

Курс в активной разработке. Актуальный прогресс — в [PLAN.md](PLAN.md).
