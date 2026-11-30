// Логика просмотра модуля: табы, загрузка Markdown, рендеринг.
(function () {
  "use strict";

  // Список файлов модуля, отображаемых по вкладкам.
  var TABS = [
    { id: "lesson", file: "lesson.md", label: "Урок" },
    { id: "slides", file: null, label: "Презентация" },
    { id: "tasks", file: "tasks.md", label: "Задания" },
    { id: "solutions", file: "solutions.md", label: "Решения" },
    { id: "quiz", file: "quiz.md", label: "Тест" },
    { id: "variations", file: "variations.md", label: "Вариации" },
  ];

  function getModulePath() {
    var params = new URLSearchParams(window.location.search);
    return (params.get("m") || "").replace(/\/+$/, "");
  }

  function el(tag, attrs, children) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        if (k === "class") node.className = attrs[k];
        else if (k === "text") node.textContent = attrs[k];
        else if (k === "html") node.innerHTML = attrs[k];
        else node.setAttribute(k, attrs[k]);
      });
    }
    (children || []).forEach(function (c) { node.appendChild(c); });
    return node;
  }

  function renderMarkdown(md) {
    if (window.marked && typeof window.marked.parse === "function") {
      return window.marked.parse(md);
    }
    // Запасной вариант: экранируем и показываем как текст.
    return "<pre>" + md.replace(/[&<>]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c];
    }) + "</pre>";
  }

  function activateTab(id) {
    document.querySelectorAll(".tabs button").forEach(function (b) {
      b.classList.toggle("active", b.dataset.tab === id);
    });
    document.querySelectorAll(".tab-content").forEach(function (p) {
      p.classList.toggle("active", p.id === "tab-" + id);
    });
    // Ленивая инициализация слайдов при первом открытии вкладки.
    if (id === "slides") initSlides();
  }

  var slidesInited = false;
  function initSlides() {
    if (slidesInited) return;
    slidesInited = true;
    var wrap = document.getElementById("tab-slides");
    var m = getModulePath();
    var frame = el("iframe", { class: "slides-frame", src: "modules/" + m + "/slides.html" });
    wrap.appendChild(frame);
    var open = el("a", { class: "slides-open", href: "modules/" + m + "/slides.html", target: "_blank", text: "Открыть презентацию в отдельной вкладке ↗" });
    wrap.appendChild(document.createElement("br"));
    wrap.appendChild(open);
  }

  function buildTabs() {
    var bar = document.getElementById("tabs");
    TABS.forEach(function (t) {
      var btn = el("button", { "data-tab": t.id, text: t.label });
      btn.addEventListener("click", function () { activateTab(t.id); });
      bar.appendChild(btn);
    });
  }

  function loadMarkdown(file, container) {
    var m = getModulePath();
    fetch("modules/" + m + "/" + file)
      .then(function (r) {
        if (!r.ok) throw new Error("404");
        return r.text();
      })
      .then(function (text) {
        container.innerHTML = renderMarkdown(text);
      })
      .catch(function () {
        container.innerHTML = "<p class='note'>Файл <code>" + file + "</code> ещё не создан.</p>";
      });
  }

  function setTitleFromLesson() {
    var m = getModulePath();
    fetch("modules/" + m + "/lesson.md")
      .then(function (r) { return r.ok ? r.text() : Promise.reject(); })
      .then(function (text) {
        var m2 = text.match(/^#\s+(.+)$/m);
        if (m2) {
          document.title = m2[1] + " · Курс API";
          var t = document.getElementById("module-title");
          if (t) t.textContent = m2[1];
        }
      })
      .catch(function () {});
  }

  document.addEventListener("DOMContentLoaded", function () {
    buildTabs();
    setTitleFromLesson();
    loadMarkdown("lesson.md", document.getElementById("tab-lesson"));
    loadMarkdown("tasks.md", document.getElementById("tab-tasks"));
    loadMarkdown("solutions.md", document.getElementById("tab-solutions"));
    loadMarkdown("quiz.md", document.getElementById("tab-quiz"));
    loadMarkdown("variations.md", document.getElementById("tab-variations"));
    activateTab("lesson");
  });
})();
