#!/usr/bin/env python3
"""
Mock-сервер по OpenAPI-спецификации.

Загружает спецификацию (YAML или JSON) и отдаёт сгенерированные ответы для каждого
эндпоинта — чтобы можно было «дёргать» свой API до написания реального бэкенда.

Ответы строятся из `example`/`examples` ответов, а при их отсутствии — из JSON Schema
(значения по умолчанию, enum, форматы). Path-параметры подставляются в ответ.

Запуск:
    python scripts/mock.py path/to/openapi.yaml
    python scripts/mock.py path/to/openapi.yaml --port 9000

Зависимости: PyYAML (pip install pyyaml). Без него работает только с JSON-спецификациями.
"""

import argparse
import datetime
import http.server
import json
import re
import sys
import uuid

try:
    import yaml  # type: ignore
    HAS_YAML = True
except ImportError:
    HAS_YAML = False


def load_spec(path):
    with open(path, "r", encoding="utf-8") as f:
        text = f.read()
    if path.lower().endswith((".yaml", ".yml")):
        if not HAS_YAML:
            sys.exit("Нужен PyYAML для YAML-спецификаций: pip install pyyaml")
        return yaml.safe_load(text)
    return json.loads(text)


def first_value(seq):
    return seq[0] if seq else None


def schema_example(schema, path_params=None):
    """Генерирует пример значения из JSON Schema (OpenAPI 3.x)."""
    path_params = path_params or {}
    if not isinstance(schema, dict):
        return schema

    if "example" in schema:
        return schema["example"]
    if "examples" in schema and schema["examples"]:
        ex = first_value(list(schema["examples"].values()))
        return ex.get("value", ex) if isinstance(ex, dict) else ex
    if "default" in schema:
        return schema["default"]
    if "enum" in schema and schema["enum"]:
        return schema["enum"][0]

    typ = schema.get("type")
    fmt = schema.get("format")

    if typ == "string":
        if fmt == "uuid":
            return str(uuid.uuid4())
        if fmt in ("date-time", "datetime"):
            return datetime.datetime.now(datetime.timezone.utc).isoformat()
        if fmt == "date":
            return datetime.date.today().isoformat()
        if fmt == "email":
            return "user@example.com"
        if fmt == "uri":
            return "https://example.com/resource"
        return "string"
    if typ == "integer":
        return 0
    if typ == "number":
        return 0.0
    if typ == "boolean":
        return True
    if typ == "array":
        item = schema_example(schema.get("items", {}), path_params)
        return [item] if schema.get("minItems", 0) > 0 or item is not None else []
    if typ == "object" or "properties" in schema:
        out = {}
        for name, prop in schema.get("properties", {}).items():
            out[name] = schema_example(prop, path_params)
        return out

    # oneOf / allOf / anyOf — берём первую ветку
    for key in ("oneOf", "allOf", "anyOf"):
        if key in schema and schema[key]:
            merged = {}
            for sub in schema[key]:
                if isinstance(sub, dict):
                    merged.update(schema_example(sub, path_params))
            return merged
    return None


def resolve_ref(spec, ref):
    if not ref or not ref.startswith("#/"):
        return {}
    node = spec
    for part in ref[2:].split("/"):
        part = part.replace("~1", "/").replace("~0", "~")
        if isinstance(node, dict) and part in node:
            node = node[part]
        else:
            return {}
    return node


def find_example(spec, operation, method):
    """Ищет пример ответа 2xx (приоритетно 200/201)."""
    responses = operation.get("responses", {})
    preferred = ["200", "201", "202", "204", "default"]
    status = None
    for p in preferred:
        if p in responses:
            status = p
            break
    if status is None:
        for s in responses:
            if str(s).startswith("2"):
                status = s
                break
    if status is None and responses:
        status = first_value(list(responses.keys()))

    if status is None:
        return 200, {}

    resp = responses[status]
    content = resp.get("content", {})
    media = first_value(list(content.keys())) if content else None
    if media:
        c = content[media]
        if "example" in c:
            return int(str(status)[:3]) if str(status)[:3].isdigit() else 200, c["example"]
        if "examples" in c and c["examples"]:
            ex = first_value(list(c["examples"].values()))
            val = ex.get("value", ex) if isinstance(ex, dict) else ex
            return int(str(status)[:3]) if str(status)[:3].isdigit() else 200, val
        schema = c.get("schema", {})
        if "$ref" in schema:
            schema = resolve_ref(spec, schema["$ref"])
        return (int(str(status)[:3]) if str(status)[:3].isdigit() else 200), schema_example(schema)

    return (int(str(status)[:3]) if str(status)[:3].isdigit() else 200), {}


def path_to_regex(path):
    names = re.findall(r"{([^}]+)}", path)
    pattern = re.sub(r"{[^}]+}", "([^/]+)", path)
    return re.compile("^" + pattern + "$"), names


def build_routes(spec):
    routes = []
    for path, methods in spec.get("paths", {}).items():
        for method, op in methods.items():
            if method.lower() not in ("get", "post", "put", "patch", "delete", "head", "options"):
                continue
            rx, names = path_to_regex(path)
            routes.append({"method": method.upper(), "path": path, "rx": rx, "names": names, "op": op})
    return routes


class MockHandler(http.server.BaseHTTPRequestHandler):
    spec = None
    routes = None

    def log_message(self, fmt, *args):
        sys.stderr.write("[mock] " + fmt % args + "\n")

    def _respond(self, status, body, content_type="application/json"):
        data = json.dumps(body, ensure_ascii=False, indent=2).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", content_type + "; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        self._handle("GET")

    def do_POST(self):
        self._handle("POST")

    def do_PUT(self):
        self._handle("PUT")

    def do_PATCH(self):
        self._handle("PATCH")

    def do_DELETE(self):
        self._handle("DELETE")

    def _handle(self, method):
        path = self.path.split("?", 1)[0]
        for route in self.routes:
            if route["method"] != method:
                continue
            m = route["rx"].match(path)
            if not m:
                continue
            params = {}
            for i, name in enumerate(route["names"]):
                params[name] = m.group(i + 1)
            status, body = find_example(self.spec, route["op"], method)
            if isinstance(body, dict) and params:
                body = dict(body)
                for k, v in params.items():
                    body.setdefault(k, v)
            self._respond(status, body)
            return

        # Индекс эндпоинтов
        if method == "GET" and path in ("/", "/_endpoints"):
            eps = [{"method": r["method"], "path": r["path"]} for r in self.routes]
            self._respond(200, {"endpoints": eps})
            return

        self._respond(404, {"code": "NOT_FOUND", "message": "Эндпоинт не найден: " + method + " " + path})


def main():
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[1])
    parser.add_argument("spec", help="путь к OpenAPI-спецификации (YAML или JSON)")
    parser.add_argument("--port", "-p", type=int, default=9000)
    parser.add_argument("--host", default="127.0.0.1")
    args = parser.parse_args()

    spec = load_spec(args.spec)
    routes = build_routes(spec)
    if not routes:
        sys.exit("В спецификации не найдено ни одного эндпоинта.")

    MockHandler.spec = spec
    MockHandler.routes = routes

    server = http.server.ThreadingHTTPServer((args.host, args.port), MockHandler)
    print(f"Mock-сервер запущен: http://{args.host}:{args.port}")
    print(f"Эндпоинтов: {len(routes)}. Список: GET http://{args.host}:{args.port}/_endpoints")
    print("Остановка: Ctrl+C")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nСервер остановлен.")


if __name__ == "__main__":
    main()
