// Каталог курса: используется на главной (прогресс) и в навигации модуля.
window.COURSE = {
  title: "Проектирование API для системного аналитика",
  modules: [
    { n: 1, path: "junior/01-rol-analitika", level: "junior", title: "Роль системного аналитика в проектировании API", ready: true },
    { n: 2, path: "junior/02-http", level: "junior", title: "HTTP для аналитика: методы, статусы, заголовки, URL" },
    { n: 3, path: "junior/03-formats", level: "junior", title: "Форматы данных: JSON, XML, сериализация" },
    { n: 4, path: "junior/04-rest", level: "junior", title: "REST-стиль: ресурсы, stateless, HATEOAS" },
    { n: 5, path: "junior/05-uri", level: "junior", title: "Проектирование ресурсов и URI" },
    { n: 6, path: "junior/06-methods", level: "junior", title: "Семантика HTTP-методов" },
    { n: 7, path: "junior/07-status-codes", level: "junior", title: "Статус-коды и обработка ошибок" },
    { n: 8, path: "junior/08-versioning", level: "junior", title: "Версионирование API (базовое)" },
    { n: 9, path: "middle/09-openapi-intro", level: "middle", title: "OpenAPI/Swagger: введение и структура" },
    { n: 10, path: "middle/10-openapi-paths", level: "middle", title: "OpenAPI: paths и операции" },
    { n: 11, path: "middle/11-openapi-params", level: "middle", title: "OpenAPI: параметры и requestBody" },
    { n: 12, path: "middle/12-openapi-components", level: "middle", title: "OpenAPI: components и переиспользуемые схемы" },
    { n: 13, path: "middle/13-openapi-responses", level: "middle", title: "OpenAPI: ответы, ошибки, примеры" },
    { n: 14, path: "middle/14-json-schema", level: "middle", title: "Моделирование данных (JSON Schema)" },
    { n: 15, path: "middle/15-docs", level: "middle", title: "Документирование API" },
    { n: 16, path: "middle/16-validation", level: "middle", title: "Валидация: параметры и ограничения" },
    { n: 17, path: "middle/17-pagination", level: "middle", title: "Пагинация, фильтрация, сортировка, поиск" },
    { n: 18, path: "middle/18-elasticsearch", level: "middle", title: "Полнотекстовый поиск и Elasticsearch" },
    { n: 19, path: "middle/19-auth", level: "middle", title: "Аутентификация и авторизация" },
    { n: 20, path: "senior/20-idempotency", level: "senior", title: "Идемпотентность и безопасные повторы" },
    { n: 21, path: "senior/21-caching", level: "senior", title: "Кэширование (ETag, Cache-Control)" },
    { n: 22, path: "senior/22-async", level: "senior", title: "Долгие операции и асинхронные паттерны" },
    { n: 23, path: "senior/23-webhooks", level: "senior", title: "Webhooks и event-driven" },
    { n: 24, path: "senior/24-grpc", level: "senior", title: "gRPC и Protobuf" },
    { n: 25, path: "senior/25-asyncapi", level: "senior", title: "Асинхронные API и AsyncAPI" },
    { n: 26, path: "senior/26-versioning-deep", level: "senior", title: "Версионирование и обратная совместимость (углублённо)" },
    { n: 27, path: "senior/27-security", level: "senior", title: "Безопасность API (углублённо)" },
    { n: 28, path: "senior/28-performance", level: "senior", title: "Производительность и наблюдаемость" },
    { n: 29, path: "senior/29-graphql", level: "senior", title: "GraphQL (обзор)" },
    { n: 30, path: "senior/30-governance", level: "senior", title: "Управление жизненным циклом API и governance" },
  ],
  levels: {
    junior: "Junior — фундамент",
    middle: "Middle — спецификация и практика",
    senior: "Senior — продвинутое проектирование",
  },
};

// Хранилище прогресса (localStorage). Ключи:
//   course:module:<path>:done  -> "1"
//   course:quiz:<path>:score   -> "7/10"
//   course:task:<path>:<n>     -> "1"
window.Progress = {
  moduleDone: function (path) { return localStorage.getItem("course:module:" + path + ":done") === "1"; },
  setModuleDone: function (path, done) { localStorage.setItem("course:module:" + path + ":done", done ? "1" : "0"); },
  quizScore: function (path) { return localStorage.getItem("course:quiz:" + path + ":score") || ""; },
  setQuizScore: function (path, score) { localStorage.setItem("course:quiz:" + path + ":score", score); },
  taskDone: function (path, n) { return localStorage.getItem("course:task:" + path + ":" + n) === "1"; },
  setTaskDone: function (path, n, done) { localStorage.setItem("course:task:" + path + ":" + n, done ? "1" : "0"); },
  doneCount: function () {
    var c = 0;
    window.COURSE.modules.forEach(function (m) { if (this.moduleDone(m.path)) c++; }, this);
    return c;
  },
  nextUp: function () {
    for (var i = 0; i < window.COURSE.modules.length; i++) {
      if (!this.moduleDone(window.COURSE.modules[i].path)) return window.COURSE.modules[i];
    }
    return null;
  },
};
