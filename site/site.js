// Логика просмотра модуля: табы + интерактивные задания, тест и вариации.
(function () {
  "use strict";

  function getModulePath() {
    var params = new URLSearchParams(window.location.search);
    return (params.get("m") || "").replace(/\/+$/, "");
  }

  function h(tag, attrs, children) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        if (k === "class") node.className = attrs[k];
        else if (k === "text") node.textContent = attrs[k];
        else if (k === "html") node.innerHTML = attrs[k];
        else node.setAttribute(k, attrs[k]);
      });
    }
    (children || []).forEach(function (c) {
      if (c != null) node.appendChild(c);
    });
    return node;
  }

  function md(text) {
    if (window.marked && typeof window.marked.parse === "function") {
      return window.marked.parse(text);
    }
    var d = h("div");
    d.textContent = text;
    return d.innerHTML;
  }

  function markdownInto(el, text) {
    el.innerHTML = md(text);
  }

  // --- Табы ----------------------------------------------------------------

  var TABS = [
    { id: "lesson", label: "Урок", type: "markdown", file: "lesson.md" },
    { id: "slides", label: "Презентация", type: "slides" },
    { id: "tasks", label: "Задания", type: "tasks" },
    { id: "quiz", label: "Тест", type: "quiz" },
    { id: "variations", label: "Вариации", type: "variations" },
  ];

  function buildTabs() {
    var bar = document.getElementById("tabs");
    TABS.forEach(function (t) {
      var btn = h("button", { "data-tab": t.id, text: t.label });
      btn.addEventListener("click", function () { activateTab(t.id); });
      bar.appendChild(btn);
    });
  }

  function activateTab(id) {
    document.querySelectorAll(".tabs button").forEach(function (b) {
      b.classList.toggle("active", b.dataset.tab === id);
    });
    document.querySelectorAll(".tab-content").forEach(function (p) {
      p.classList.toggle("active", p.id === "tab-" + id);
    });
    if (id === "slides") initSlides();
  }

  // --- Слайды --------------------------------------------------------------

  var slidesInited = false;
  function initSlides() {
    if (slidesInited) return;
    slidesInited = true;
    var wrap = document.getElementById("tab-slides");
    var m = getModulePath();
    wrap.appendChild(h("iframe", { class: "slides-frame", src: "modules/" + m + "/slides.html" }));
    wrap.appendChild(h("br"));
    wrap.appendChild(h("a", { class: "slides-open", href: "modules/" + m + "/slides.html", target: "_blank", text: "Открыть презентацию в отдельной вкладке ↗" }));
  }

  // --- Урок (markdown) -----------------------------------------------------

  function loadLesson() {
    fetchFile("lesson.md").then(function (text) {
      markdownInto(document.getElementById("tab-lesson"), text);
    }).catch(function () {});
  }

  function setTitleFromLesson() {
    fetchFile("lesson.md").then(function (text) {
      var m2 = text.match(/^#\s+(.+)$/m);
      if (m2) {
        document.title = m2[1] + " · Курс API";
        var t = document.getElementById("module-title");
        if (t) t.textContent = m2[1];
      }
    }).catch(function () {});
  }

  function fetchFile(file) {
    var m = getModulePath();
    return fetch("modules/" + m + "/" + file).then(function (r) {
      if (!r.ok) throw new Error("404 " + file);
      var ct = r.headers.get("content-type") || "";
      if (file.slice(-5) === ".json" || ct.indexOf("json") !== -1) return r.json();
      return r.text();
    });
  }

  function notFound(el, file) {
    el.innerHTML = "";
    el.appendChild(h("p", { class: "muted", text: "Файл " + file + " ещё не создан." }));
  }

  // --- Задания (интерактивные) --------------------------------------------

  function parseSections(text) {
    var lines = text.split(/\r?\n/);
    var sections = [];
    var current = null;
    var re = /^##\s+Задание\s+(\d+)\s*[.:]?\s*(.*)$/;
    lines.forEach(function (line) {
      var m = line.match(re);
      if (m) {
        if (current) sections.push(current);
        current = { n: m[1], title: m[2].trim(), body: [] };
      } else if (current) {
        current.body.push(line);
      }
    });
    if (current) sections.push(current);
    sections.forEach(function (s) { s.body = s.body.join("\n").trim(); });
    return sections;
  }

  function taskStorageKey(n) {
    return "course-task:" + getModulePath() + ":" + n;
  }

  function loadTasks() {
    var m = getModulePath();
    Promise.all([
      fetch("modules/" + m + "/tasks.md").then(function (r) { return r.ok ? r.text() : Promise.reject(); }),
      fetch("modules/" + m + "/solutions.md").then(function (r) { return r.ok ? r.text() : Promise.reject(); }),
    ]).then(function (res) {
      var tasks = parseSections(res[0]);
      var sols = parseSections(res[1]);
      var solMap = {};
      sols.forEach(function (s) { solMap[s.n] = s.body; });

      var wrap = document.getElementById("tab-tasks");
      wrap.innerHTML = "";

      // Прогресс
      var progress = h("div", { class: "progress" });
      var bar = h("div", { class: "progress-bar" });
      var label = h("div", { class: "progress-label" });
      progress.appendChild(bar);
      progress.appendChild(label);
      wrap.appendChild(progress);

      function updateProgress() {
        var total = tasks.length;
        var done = tasks.filter(function (t) {
          return localStorage.getItem(taskStorageKey(t.n)) === "1";
        }).length;
        label.textContent = "Выполнено " + done + " из " + total;
        bar.style.width = (total ? Math.round(done / total * 100) : 0) + "%";
      }

      tasks.forEach(function (task) {
        var card = h("div", { class: "card task-card" });
        var head = h("div", { class: "task-head" });

        var cb = h("input", { type: "checkbox", class: "task-check" });
        cb.checked = localStorage.getItem(taskStorageKey(task.n)) === "1";
        cb.addEventListener("change", function () {
          localStorage.setItem(taskStorageKey(task.n), cb.checked ? "1" : "0");
          card.classList.toggle("done", cb.checked);
          updateProgress();
        });

        var title = h("span", { class: "task-title", text: "Задание " + task.n + (task.title ? ". " + task.title : "") });
        head.appendChild(cb);
        head.appendChild(title);
        card.appendChild(head);

        var body = h("div", { class: "task-body" });
        markdownInto(body, task.body);
        card.appendChild(body);

        if (solMap[task.n]) {
          var reveal = h("button", { class: "btn btn-reveal", text: "Показать решение" });
          var sol = h("div", { class: "solution", style: "display:none" });
          markdownInto(sol, solMap[task.n]);
          reveal.addEventListener("click", function () {
            var open = sol.style.display !== "none";
            sol.style.display = open ? "none" : "block";
            reveal.textContent = open ? "Показать решение" : "Скрыть решение";
          });
          card.appendChild(reveal);
          card.appendChild(sol);
        }

        wrap.appendChild(card);
      });

      if (tasks.length === 0) notFound(wrap, "tasks.md");
      else updateProgress();
    }).catch(function () {
      notFound(document.getElementById("tab-tasks"), "tasks.md");
    });
  }

  // --- Тест (интерактивный) ------------------------------------------------

  function parseQuiz(text) {
    var lines = text.split(/\r?\n/);
    var questions = [];
    var answers = {};
    var mode = "questions";
    var current = null;
    lines.forEach(function (line) {
      if (/^##\s*Ответы/.test(line)) { mode = "answers"; return; }
      if (mode === "questions") {
        var mq = line.match(/^\*\*(\d+)\.\s*(.*)\*\*\s*$/);
        if (mq) {
          current = { n: mq[1], text: mq[2], options: [] };
          questions.push(current);
          return;
        }
        var mo = line.match(/^-\s+([A-Z])\)\s*(.*)$/);
        if (mo && current) current.options.push({ letter: mo[1], text: mo[2] });
      } else {
        var ma = line.match(/^\|\s*(\d+)\s*\|\s*([A-Z])\s*\|\s*(.*?)\s*\|/);
        if (ma) answers[ma[1]] = { letter: ma[2], explanation: ma[3] };
      }
    });
    return { questions: questions, answers: answers };
  }

  function loadQuiz() {
    var m = getModulePath();
    fetch("modules/" + m + "/quiz.md").then(function (r) { return r.ok ? r.text() : Promise.reject(); })
      .then(function (text) {
        var data = parseQuiz(text);
        var wrap = document.getElementById("tab-quiz");
        wrap.innerHTML = "";

        if (data.questions.length === 0) { notFound(wrap, "quiz.md"); return; }

        var tool = h("div", { class: "quiz-toolbar" });
        var checkBtn = h("button", { class: "btn btn-primary", text: "Проверить ответы" });
        var resetBtn = h("button", { class: "btn", text: "Сбросить" });
        var score = h("span", { class: "score" });
        tool.appendChild(checkBtn);
        tool.appendChild(resetBtn);
        tool.appendChild(score);
        wrap.appendChild(tool);

        var selected = {}; // n -> letter

        data.questions.forEach(function (q) {
          var card = h("div", { class: "card qa" });
          card.appendChild(h("div", { class: "qa-question", text: q.n + ". " + q.text }));

          var opts = h("div", { class: "qa-options" });
          q.options.forEach(function (o) {
            var btn = h("button", { class: "option", "data-letter": o.letter });
            btn.appendChild(h("span", { class: "option-letter", text: o.letter }));
            btn.appendChild(h("span", { class: "option-text", text: o.text }));
            btn.addEventListener("click", function () {
              if (btn.parentNode.classList.contains("answered")) return;
              q.options.forEach(function (other) {
                var b = opts.querySelector('.option[data-letter="' + other.letter + '"]');
                b.classList.toggle("selected", other.letter === o.letter);
              });
              selected[q.n] = o.letter;
            });
            opts.appendChild(btn);
          });
          card.appendChild(opts);

          var expl = h("div", { class: "qa-explanation", style: "display:none" });
          card.appendChild(expl);
          wrap.appendChild(card);
        });

        checkBtn.addEventListener("click", function () {
          var correct = 0;
          data.questions.forEach(function (q) {
            var ans = data.answers[q.n];
            var card = wrap.querySelectorAll(".qa")[data.questions.indexOf(q)];
            var opts = card.querySelector(".qa-options");
            opts.classList.add("answered");
            var sel = selected[q.n];
            if (ans && sel === ans.letter) correct++;
            opts.querySelectorAll(".option").forEach(function (b) {
              var letter = b.dataset.letter;
              if (ans && letter === ans.letter) b.classList.add("correct");
              else if (sel === letter) b.classList.add("wrong");
            });
            var expl = card.querySelector(".qa-explanation");
            if (ans) {
              expl.style.display = "block";
              expl.innerHTML = "";
              expl.appendChild(h("strong", { text: "Правильный ответ: " + ans.letter + ". " }));
              expl.appendChild(h("span", { text: ans.explanation || "" }));
            } else {
              expl.style.display = "block";
              expl.appendChild(h("em", { text: "Для этого вопроса нет эталона." }));
            }
          });
          score.textContent = "Результат: " + correct + " из " + data.questions.length;
          checkBtn.disabled = true;
        });

        resetBtn.addEventListener("click", function () {
          selected = {};
          data.questions.forEach(function (q) {
            var card = wrap.querySelectorAll(".qa")[data.questions.indexOf(q)];
            card.querySelector(".qa-options").classList.remove("answered");
            card.querySelectorAll(".option").forEach(function (b) { b.classList.remove("selected", "correct", "wrong"); });
            card.querySelector(".qa-explanation").style.display = "none";
          });
          score.textContent = "";
          checkBtn.disabled = false;
        });
      })
      .catch(function () { notFound(document.getElementById("tab-quiz"), "quiz.md"); });
  }

  // --- Вариации (интерактивная генерация) ---------------------------------

  function sample(arr, n, rng) {
    var copy = arr.slice();
    for (var i = copy.length - 1; i > 0; i--) {
      var j = Math.floor(rng() * (i + 1));
      var t = copy[i]; copy[i] = copy[j]; copy[j] = t;
    }
    return copy.slice(0, Math.min(n, copy.length));
  }

  function renderVariations(pools, wrap) {
    wrap.innerHTML = "";

    var seed = Math.floor(Math.random() * 1e9);
    function rng() {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      return seed / 0x7fffffff;
    }

    var regen = h("button", { class: "btn btn-primary", text: "↻ Сгенерировать новые варианты" });
    regen.addEventListener("click", function () { renderVariations(pools, wrap); });

    var hint = h("p", { class: "muted", text: "Нажми «Показать ответ», чтобы свериться. Кнопка выше — новая случайная выборка." });

    var top = h("div", { class: "quiz-toolbar" });
    top.appendChild(regen);
    wrap.appendChild(top);
    wrap.appendChild(hint);

    pools.forEach(function (pool) {
      var items = sample(pool.items, pool.count || 5, rng);

      var card = h("div", { class: "card variation" });
      card.appendChild(h("h3", { text: pool.title }));
      card.appendChild(h("p", { class: "muted", text: pool.instruction }));

      // Таблица вопросов: вопрос | ?
      var qTable = h("table");
      var qHead = h("tr");
      qHead.appendChild(h("th", { text: pool.questionColumn }));
      qHead.appendChild(h("th", { text: "Ответ" }));
      var qTHead = h("thead");
      qTHead.appendChild(qHead);
      qTable.appendChild(qTHead);
      var qBody = h("tbody");
      items.forEach(function (it) {
        var tr = h("tr");
        tr.appendChild(h("td", { text: it.q }));
        tr.appendChild(h("td", { class: "cell-answer", text: "?" }));
        qBody.appendChild(tr);
      });
      qTable.appendChild(qBody);
      card.appendChild(qTable);

      // Ответы (скрыты)
      var reveal = h("button", { class: "btn btn-reveal", text: "Показать ответ" });
      var ansBox = h("div", { class: "solution", style: "display:none" });

      var aTable = h("table");
      var aHead = h("tr");
      pool.answerColumns.forEach(function (c) { aHead.appendChild(h("th", { text: c })); });
      var aTHead = h("thead");
      aTHead.appendChild(aHead);
      aTable.appendChild(aTHead);
      var aBody = h("tbody");
      items.forEach(function (it) {
        var tr = h("tr");
        tr.appendChild(h("td", { text: it.q }));
        tr.appendChild(h("td", { text: it.a }));
        if (it.why) tr.appendChild(h("td", { text: it.why }));
        aBody.appendChild(tr);
      });
      aTable.appendChild(aBody);
      ansBox.appendChild(aTable);

      reveal.addEventListener("click", function () {
        var open = ansBox.style.display !== "none";
        ansBox.style.display = open ? "none" : "block";
        reveal.textContent = open ? "Показать ответ" : "Скрыть ответ";
      });

      card.appendChild(reveal);
      card.appendChild(ansBox);
      wrap.appendChild(card);
    });
  }

  function loadVariations() {
    var m = getModulePath();
    fetch("modules/" + m + "/variations.json").then(function (r) {
      if (!r.ok) throw new Error("404");
      return r.json();
    }).then(function (data) {
      renderVariations(data.pools || [], document.getElementById("tab-variations"));
    }).catch(function () {
      notFound(document.getElementById("tab-variations"), "variations.json");
    });
  }

  // --- Инициализация -------------------------------------------------------

  document.addEventListener("DOMContentLoaded", function () {
    buildTabs();
    setTitleFromLesson();
    loadLesson();
    loadTasks();
    loadQuiz();
    loadVariations();
    activateTab("lesson");
  });
})();
