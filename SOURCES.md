# Источники и нормативные документы

Список первоисточников, на которые опирается курс. Используется для проверки
фактических утверждений в материалах.

## HTTP и веб

| Документ | Описание | Ссылка |
|---|---|---|
| RFC 9110 | HTTP Semantics — базовый документ по семантике HTTP (методы, статусы, заголовки). Заменяет RFC 7230–7235 | https://www.rfc-editor.org/rfc/rfc9110 |
| RFC 9112 | HTTP/1.1 | https://www.rfc-editor.org/rfc/rfc9112 |
| RFC 9113 | HTTP/2 | https://www.rfc-editor.org/rfc/rfc9113 |
| RFC 9111 | HTTP Caching (кэширование, ETag, Cache-Control) | https://www.rfc-editor.org/rfc/rfc9111 |
| RFC 7807 | Problem Details for HTTP APIs — стандартный формат ошибок | https://www.rfc-editor.org/rfc/rfc7807 |
| RFC 7234 | HTTP Caching (устарел, заменён RFC 9111) | https://www.rfc-editor.org/rfc/rfc7234 |

## REST и архитектура

| Документ | Описание | Ссылка |
|---|---|---|
| Roy T. Fielding, диссертация (2000) | Architectural Styles and the Design of Network-based Software Architectures — первоисточник REST | https://ics.uci.edu/~fielding/pubs/dissertation/top.htm |
| Martin Fowler (2010) | Richardson Maturity Model — уровни зрелости REST API | https://martinfowler.com/articles/richardsonMaturityModel.html |

## Спецификации и схемы

| Документ | Описание | Ссылка |
|---|---|---|
| OpenAPI Specification | Спецификация описания HTTP API (3.0 / 3.1) | https://spec.openapis.org/oas/latest.html |
| JSON Schema | Словарь для описания и валидации JSON | https://json-schema.org/ |
| AsyncAPI Specification | Спецификация асинхронных (event-driven) API | https://www.asyncapi.com/docs/specifications |
| GraphQL Specification | Спецификация GraphQL | https://spec.graphql.org/ |

## Безопасность и авторизация

| Документ | Описание | Ссылка |
|---|---|---|
| OWASP API Security Top 10 | Топ-10 рисков безопасности API | https://owasp.org/www-project-api-security/ |
| RFC 6749 | The OAuth 2.0 Authorization Framework | https://www.rfc-editor.org/rfc/rfc6749 |
| RFC 7519 | JSON Web Token (JWT) | https://www.rfc-editor.org/rfc/rfc7519 |

## RPC и сериализация

| Документ | Описание | Ссылка |
|---|---|---|
| gRPC | Документация gRPC | https://grpc.io/docs/ |
| Protocol Buffers | Документация Protobuf | https://protobuf.dev/ |

## Инструменты и стандарты разработки

| Документ | Описание | Ссылка |
|---|---|---|
| Semantic Versioning 2.0.0 | Семантическое версионирование | https://semver.org/lang/ru/ |
| Elasticsearch | Документация поискового движка | https://www.elastic.co/guide/en/elasticsearch/reference/current/ |
| Swagger Editor | Редактор OpenAPI | https://editor.swagger.io/ |
| Postman | Инструмент тестирования API | https://www.postman.com/ |

## Примечание

- В тексте модулей ключевые утверждения сверяются с этими источниками.
- Если заметил расхождение между материалом и первоисточником — правь материал
  (источники приоритетнее).
- Внутренние примеры и таблицы (например «таблица методов», «матрица ошибок»)
  являются авторскими обобщениями, но построены на указанных RFC и спецификациях.
