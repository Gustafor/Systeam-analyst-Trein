#!/usr/bin/env python3
"""
Генератор практических заданий для курса «Проектирование API для системного аналитика».

Создаёт рандомизированные задания по темам курса, чтобы можно было тренироваться
на «свежих» примерах, а не только на заданиях из modules/.

Примеры запуска:
    python scripts/generate_tasks.py --list                  # список тем
    python scripts/generate_tasks.py --module uri --count 3  # 3 задания по URI
    python scripts/generate_tasks.py --module methods --count 2 --seed 42 --answers
    python scripts/generate_tasks.py --module all --count 1  # по одному из каждой темы

Зависимости: только стандартная библиотека Python 3.
"""

import argparse
import random
import sys

# ---------------------------------------------------------------------------
# Данные для генерации
# ---------------------------------------------------------------------------

DOMAINS = [
    ("интернет-магазин (e-commerce)", ["товар", "заказ", "корзина", "клиент", "категория", "отзыв", "скидка", "оплата"]),
    ("банк / финтех", ["клиент", "счёт", "транзакция", "карта", "платёж", "перевод", "кредит"]),
    ("логистика и доставка", ["заказ", "груз", "маршрут", "склад", "водитель", "машина", "точка выдачи"]),
    ("медицина (клиника)", ["пациент", "врач", "запись", "приём", "рецепт", "анализ", "клиника"]),
    ("образование", ["курс", "урок", "студент", "преподаватель", "группа", "оценка", "задание"]),
    ("туризм и путешествия", ["бронирование", "отель", "рейс", "билет", "тур", "экскурсия"]),
    ("недвижимость", ["объект", "объявление", "агент", "клиент", "сделка", "просмотр"]),
    ("IoT / умный дом", ["устройство", "датчик", "показание", "сценарий", "комната", "дом"]),
]

OPERATIONS = [
    ("создать", "создание новой сущности"),
    ("получить список", "чтение коллекции с фильтрацией"),
    ("получить по id", "чтение одного экземпляра"),
    ("обновить полностью", "замена всех полей"),
    ("обновить частично", "изменение части полей"),
    ("удалить", "удаление экземпляра"),
]

# Операции для задания «назначь метод»: (описание, ожидаемый метод, пояснение)
METHOD_TASKS = [
    ("Получить список всех товаров", "GET", "чтение коллекции — GET"),
    ("Создать новый заказ", "POST", "создание — POST"),
    ("Получить заказ по идентификатору", "GET", "чтение одного — GET"),
    ("Заменить все поля профиля пользователя", "PUT", "полное обновление — PUT"),
    ("Изменить только email пользователя", "PATCH", "частичное обновление — PATCH"),
    ("Удалить аккаунт", "DELETE", "удаление — DELETE"),
    ("Получить только заголовки ответа без тела", "HEAD", "метаданные без тела — HEAD"),
    ("Узнать доступные методы ресурса", "OPTIONS", "разрешения — OPTIONS"),
    ("Запустить процедуру пересчёта стоимости корзины", "POST", "действие, не вписывающееся в CRUD — POST"),
    ("Отменить заказ", "POST", "действие/переход состояния — POST (или PATCH status)"),
]

STATUS_TASKS = [
    ("Запрос выполнен, данные возвращены", "200 OK", "успешное чтение"),
    ("Ресурс успешно создан", "201 Created", "создание"),
    ("Запрос принят, но обработка продолжится асинхронно", "202 Accepted", "долгая операция"),
    ("Запрос выполнен, тело не возвращается (например удаление)", "204 No Content", "нет тела"),
    ("Ресурс не найден", "404 Not Found", "не существует"),
    ("Ресурс был удалён и больше не вернётся", "410 Gone", "удалён навсегда"),
    ("Нет аутентификации или она неверна", "401 Unauthorized", "не авторизован"),
    ("Аутентификация есть, но прав не хватает", "403 Forbidden", "нет прав"),
    ("Входные данные не прошли валидацию", "422 Unprocessable Entity", "валидация"),
    ("Конфликт: ресурс уже изменён (оптимистичная блокировка)", "409 Conflict", "конфликт"),
    ("Слишком много запросов", "429 Too Many Requests", "rate limiting"),
    ("Внутренняя ошибка сервера", "500 Internal Server Error", "ошибка сервера"),
    ("Сервис временно недоступен", "503 Service Unavailable", "недоступен"),
]

JSON_ENTITIES = [
    {
        "name": "товар",
        "fields": [
            ("id", "string uuid", "уникальный идентификатор"),
            ("title", "string", "название товара"),
            ("price", "integer (копейки)", "цена в минимальных единицах"),
            ("available", "boolean", "в наличии или нет"),
            ("tags", "array<string>", "список тегов"),
            ("createdAt", "string date-time", "дата создания"),
        ],
    },
    {
        "name": "клиент",
        "fields": [
            ("id", "string uuid", "уникальный идентификатор"),
            ("email", "string email", "электронная почта"),
            ("age", "integer", "возраст"),
            ("isActive", "boolean", "активен ли"),
            ("addresses", "array<object>", "список адресов"),
        ],
    },
    {
        "name": "платёж",
        "fields": [
            ("id", "string uuid", "уникальный идентификатор"),
            ("amount", "integer (копейки)", "сумма"),
            ("currency", "string enum", "валюта (RUB, USD, EUR)"),
            ("status", "string enum", "статус (pending, paid, failed)"),
            ("paidAt", "string date-time", "дата оплаты (может отсутствовать)"),
        ],
    },
]

VERSIONING_SCENARIOS = [
    "публичный API, который используют внешние партнёры",
    "внутренний API между своими микросервисами",
    "мобильное приложение и сервер одной компании",
    "API, который продаётся как продукт (монетизация)",
]

# Задания «кто отвечает»: (ситуация, роль, почему)
ROLE_TASKS = [
    ("Определить, какие операции должен поддерживать API", "Системный аналитик", "что делает API"),
    ("Выбрать стиль API (REST или gRPC)", "Архитектор", "стиль и технологии"),
    ("Реализовать кэширование внутри сервиса", "Разработчик", "как реализовать"),
    ("Проверить, что реализация соответствует спецификации", "QA-инженер", "соответствие контракту"),
    ("Спроектировать единый формат ошибок", "Системный аналитик", "поведение и данные"),
    ("Решить, как масштабировать сервис под нагрузку", "Архитектор", "масштабирование"),
    ("Составить словарь данных", "Системный аналитик", "модель данных"),
    ("Написать код эндпоинта", "Разработчик", "реализация"),
    ("Описать требования к rate limiting", "Системный аналитик", "требования к безопасности"),
    ("Выбрать способ версионирования API", "Системный аналитик (согласуя с архитектором)", "контракт и эволюция"),
]

# Задания «какой артефакт»: (цель, артефакт)
ARTIFACT_TASKS = [
    ("Описать все эндпоинты, параметры и ответы", "Спецификация OpenAPI"),
    ("Описать типы, обязательность и ограничения полей", "Словарь данных (data dictionary)"),
    ("Зафиксировать, какой код и тело возвращать при каждой ошибке", "Матрица ошибок"),
    ("Описать схему адресов ресурсов", "Схема ресурсов и URI"),
    ("Описать механизмы авторизации и scopes", "Требования к безопасности"),
    ("Описать сценарии использования и их отражение в операциях", "Сценарии использования (use cases)"),
    ("Проверить API перед релизом по критериям", "Checklist ревью"),
]

# Задания «бизнес-требование → требование к API»: (требование, ориентир)
REQUIREMENT_TASKS = [
    ("Пользователь может просматривать список своих заказов", "GET /orders с фильтром по текущему пользователю и пагинацией"),
    ("Менеджер может менять статус заказа", "PATCH /orders/{id} (статус), доступ только роли менеджера"),
    ("Только авторизованный видит свои данные", "Аутентификация на всех операциях, доступ только к своим ресурсам"),
    ("Клиент может отменить заказ, пока он не отправлен", "POST /orders/{id}/cancel с проверкой текущего статуса"),
    ("Пользователь ищет товары по названию", "GET /products?q=... (поиск) или отдельный search-эндпоинт"),
    ("Администратор может блокировать пользователей", "POST /users/{id}/block, доступ только роли администратора"),
    ("Клиент оставляет отзыв после покупки", "POST /orders/{id}/review с проверкой факта покупки"),
    ("Пользователь обновляет свой профиль", "PATCH /users/{id} (только свои поля), аутентификация"),
]

# ---------------------------------------------------------------------------
# Генераторы заданий
# ---------------------------------------------------------------------------

def _title(module, label):
    return f"### Тема: {label}\n"


def gen_uri(rng):
    domain, entities = rng.choice(DOMAINS)
    subset = rng.sample(entities, k=min(4, len(entities)))
    e1 = rng.choice(subset)
    lines = [
        _title("uri", "Проектирование ресурсов и URI"),
        f"**Домен:** {domain}.",
        "",
        f"Спроектируй URI для ресурсов: **{', '.join(subset)}**.",
        "",
        "Учти:",
        "- ресурсы — существительные во множественном числе;",
        "- вложенность — не глубже 2 уровней;",
        "- действия, не вписывающиеся в CRUD, оформляй отдельно.",
        "",
        f"В том числе предложи URI для операции «отменить {e1}» и обоснуй выбор.",
    ]
    answers = [
        "Ориентир (может отличаться):",
        "- коллекция: `/<resource>` (например `/orders`);",
        "- экземпляр: `/<resource>/{id}`;",
        "- вложенный ресурс: `/<resource>/{id}/<subresource>`;",
        "- действие: `POST /<resource>/{id}/cancel` или `POST /<resource>/{id}/actions/cancel`.",
    ]
    return "\n".join(lines), "\n".join(answers)


def gen_methods(rng):
    tasks = rng.sample(METHOD_TASKS, k=rng.randint(4, 6))
    lines = [_title("methods", "Семантика HTTP-методов"),
             "Назначь HTTP-метод каждой операции и кратко обоснуй.",
             "",
             "| Операция | Метод |",
             "|---|---|"]
    for desc, _method, _why in tasks:
        lines.append(f"| {desc} | ? |")
    lines.append("")
    answers = ["| Операция | Метод | Обоснование |", "|---|---|---|"]
    for desc, method, why in tasks:
        answers.append(f"| {desc} | {method} | {why} |")
    return "\n".join(lines), "\n".join(answers)


def gen_json(rng):
    entity = rng.choice(JSON_ENTITIES)
    lines = [_title("json", "Моделирование данных (JSON)"),
             f"Смоделируй объект **«{entity['name']}»** в JSON с корректными типами.",
             "",
             "Поля:",
             "| Поле | Тип | Описание |",
             "|---|---|---|"]
    for name, typ, desc in entity["fields"]:
        lines.append(f"| {name} | {typ} | {desc} |")
    lines += [
        "",
        "Требования:",
        "- реши, какие поля обязательные;",
        "- укажи, как представить отсутствующее/необязательное поле (`null` или отсутствие);",
        "- для денег используй целые числа в минимальных единицах.",
    ]
    answers = [
        "Ключевые моменты:",
        "- обязательные поля — в `required` (обычно `id`, ключевые атрибуты);",
        "- необязательное поле — отсутствует в объекте, а не `null` (если иное не оговорено);",
        "- деньги — целые числа (копейки/центы);",
        "- даты — ISO 8601 с таймзоной (`2026-11-30T10:00:00Z`);",
        "- enum — закрытый набор значений строкой.",
    ]
    return "\n".join(lines), "\n".join(answers)


def gen_status(rng):
    tasks = rng.sample(STATUS_TASKS, k=rng.randint(4, 6))
    lines = [_title("status", "Статус-коды и ошибки"),
             "Подбери HTTP-код ответа для каждого сценария.",
             "",
             "| Сценарий | Код |",
             "|---|---|"]
    for scenario, _code, _why in tasks:
        lines.append(f"| {scenario} | ? |")
    lines.append("")
    answers = ["| Сценарий | Код | Обоснование |", "|---|---|---|"]
    for scenario, code, why in tasks:
        answers.append(f"| {scenario} | {code} | {why} |")
    return "\n".join(lines), "\n".join(answers)


def gen_http(rng):
    method = rng.choice(["GET", "POST", "PUT", "PATCH", "DELETE"])
    domain, _ = rng.choice(DOMAINS)
    has_body = method in ("POST", "PUT", "PATCH")
    lines = [_title("http", "Чтение HTTP-запросов"),
             f"Разбери запрос к API ({domain}).",
             "",
             "```http",
             f"{method} /orders/42?expand=items&lang=ru HTTP/1.1",
             "Host: api.example.com",
             "Content-Type: application/json",
             "Accept: application/json",
             "Authorization: Bearer eyJhbGciOi...",
             ""]
    if has_body:
        lines.append('{"status": "paid"}')
    lines += ["```", "", "Ответь:"]
    lines.append("1. Какой HTTP-метод и что он означает?")
    lines.append("2. Что такое `42` в пути? Это query- или path-параметр?")
    lines.append("3. Какие query-параметры переданы и что они делают?")
    lines.append("4. Какие заголовки описывают формат данных и авторизацию?")
    if has_body:
        lines.append("5. Что находится в теле запроса и какой у него формат?")
    answers = [
        f"1. Метод `{method}`.",
        "2. `42` — path-параметр (`{id}`), идентификатор ресурса.",
        "3. `expand=items` (раскрыть вложенные данные), `lang=ru` (язык ответа).",
        "4. `Content-Type: application/json` — формат тела; `Accept` — ожидаемый формат ответа; `Authorization: Bearer ...` — авторизация.",
    ]
    if has_body:
        answers.append('5. Тело в формате JSON — данные запроса.')
    return "\n".join(lines), "\n".join(answers)


def gen_versioning(rng):
    scenario = rng.choice(VERSIONING_SCENARIOS)
    lines = [_title("versioning", "Версионирование API"),
             f"**Контекст:** {scenario}.",
             "",
             "Выбери стратегию версионирования (URI, заголовок, query, media type) и обоснуй:",
             "- почему эта стратегия;",
             "- какие у неё минусы в данном контексте.",
    ]
    answers = [
        "Ориентир:",
        "- публичные/партнёрские API чаще версионируют в URI (`/v1/...`) — просто и наглядно;",
        "- media type (content negotiation) — «правильнее» по REST, но сложнее для потребителей;",
        "- внутренние API часто не версионируют явно, а эволюционируют без ломки (non-breaking changes).",
    ]
    return "\n".join(lines), "\n".join(answers)


def gen_role(rng):
    tasks = rng.sample(ROLE_TASKS, k=min(5, len(ROLE_TASKS)))
    lines = [_title("role", "Роли и зоны ответственности"),
             "Определи, кто отвечает за каждую ситуацию, и кратко обоснуй.",
             "",
             "| Ситуация | Роль |",
             "|---|---|"]
    for situation, _role, _why in tasks:
        lines.append(f"| {situation} | ? |")
    lines.append("")
    answers = ["| Ситуация | Роль | Почему |", "|---|---|---|"]
    for situation, role, why in tasks:
        answers.append(f"| {situation} | {role} | {why} |")
    return "\n".join(lines), "\n".join(answers)


def gen_artifacts(rng):
    tasks = rng.sample(ARTIFACT_TASKS, k=min(5, len(ARTIFACT_TASKS)))
    lines = [_title("artifacts", "Артефакты аналитика"),
             "Какой артефакт нужно создать, чтобы решить задачу?",
             "",
             "| Задача | Артефакт |",
             "|---|---|"]
    for goal, _artifact in tasks:
        lines.append(f"| {goal} | ? |")
    lines.append("")
    answers = ["| Задача | Артефакт |", "|---|---|"]
    for goal, artifact in tasks:
        answers.append(f"| {goal} | {artifact} |")
    return "\n".join(lines), "\n".join(answers)


def gen_requirements(rng):
    tasks = rng.sample(REQUIREMENT_TASKS, k=rng.randint(2, 3))
    lines = [_title("requirements", "Перевод бизнес-требований в требования к API"),
             "Переведи каждое бизнес-требование в конкретное требование к API (операция, данные, ограничение).",
             "",
             "| Бизнес-требование | Требование к API |",
             "|---|---|"]
    for req, _hint in tasks:
        lines.append(f"| {req} | ? |")
    lines.append("")
    answers = ["| Бизнес-требование | Ориентир |", "|---|---|"]
    for req, hint in tasks:
        answers.append(f"| {req} | {hint} |")
    return "\n".join(lines), "\n".join(answers)


GENERATORS = {
    "uri": gen_uri,
    "methods": gen_methods,
    "json": gen_json,
    "status": gen_status,
    "http": gen_http,
    "versioning": gen_versioning,
    "role": gen_role,
    "artifacts": gen_artifacts,
    "requirements": gen_requirements,
}

# Человекочитаемые названия тем для --list
LABELS = {
    "uri": "Проектирование ресурсов и URI (модуль 5)",
    "methods": "Семантика HTTP-методов (модуль 6)",
    "json": "Моделирование данных JSON (модули 3, 14)",
    "status": "Статус-коды и ошибки (модуль 7)",
    "http": "Чтение HTTP-запросов (модуль 2)",
    "versioning": "Версионирование API (модуль 8)",
    "role": "Роли и зоны ответственности (модуль 1)",
    "artifacts": "Артефакты аналитика (модуль 1)",
    "requirements": "Бизнес-требования → API (модуль 1)",
}


def _configure_encoding():
    # Windows-консоль по умолчанию использует cp1251; переводим вывод в UTF-8,
    # чтобы русский текст и спецсимволы не падали с UnicodeEncodeError.
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, "reconfigure"):
            try:
                stream.reconfigure(encoding="utf-8")
            except Exception:
                pass


def main(argv=None):
    _configure_encoding()
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[1])
    parser.add_argument("--module", "-m", default="all",
                        help="тема задания (или 'all' для всех)")
    parser.add_argument("--count", "-c", type=int, default=1,
                        help="количество заданий на тему")
    parser.add_argument("--seed", "-s", type=int, default=None,
                        help="сид для воспроизводимости")
    parser.add_argument("--answers", "-a", action="store_true",
                        help="показывать эталонные ответы/ориентиры")
    parser.add_argument("--list", action="store_true",
                        help="показать список доступных тем")
    parser.add_argument("--output", "-o", default=None,
                        help="записать результат в файл (UTF-8) вместо stdout")
    args = parser.parse_args(argv)

    if args.list:
        print("Доступные темы:\n")
        for key, label in LABELS.items():
            print(f"  {key:12} {label}")
        return 0

    if args.module not in GENERATORS and args.module != "all":
        print(f"Неизвестная тема: {args.module}", file=sys.stderr)
        print("Используй --list для списка тем.", file=sys.stderr)
        return 1

    rng = random.Random(args.seed)

    modules = list(GENERATORS.keys()) if args.module == "all" else [args.module]

    sep = "\n\n" + "=" * 60 + "\n\n"
    output_parts = []
    for mod in modules:
        for _ in range(args.count):
            task, answers = GENERATORS[mod](rng)
            block = task
            if args.answers:
                block += "\n\n<details><summary>Эталонный ответ / ориентир</summary>\n\n" + answers + "\n</details>"
            output_parts.append(block)

    result = sep.join(output_parts) + "\n"
    if args.output:
        with open(args.output, "w", encoding="utf-8") as f:
            f.write(result)
        print(f"Сгенерировано {sum(args.count for _ in modules)} заданий → {args.output}")
    else:
        print(result)
    return 0


if __name__ == "__main__":
    sys.exit(main())
