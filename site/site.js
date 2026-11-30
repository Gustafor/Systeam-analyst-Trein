// Логика просмотра модуля: табы + интерактивные задания, тест, упражнения, кейсы, карточки.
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
    (children || []).forEach(function (c) { if (c != null) node.appendChild(c); });
    return node;
  }

  function md(text) {
    if (window.marked && typeof window.marked.parse === "function") return window.marked.parse(text);
    var d = h("div"); d.textContent = text; return d.innerHTML;
  }
  function markdownInto(el, text) { el.innerHTML = md(text); }

  function fetchFile(file) {
    var m = getModulePath();
    return fetch("modules/" + m + "/" + file).then(function (r) {
      if (!r.ok) throw new Error("404 " + file);
      if (file.slice(-5) === ".json") return r.json();
      return r.text();
    });
  }
  function notFound(el, file) {
    el.innerHTML = "";
    el.appendChild(h("p", { class: "muted", text: "Файл " + file + " ещё не создан." }));
  }

  function shuffle(arr, rng) {
    for (var i = arr.length - 1; i > 0; i--) {
      var j = Math.floor(rng() * (i + 1));
      var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  }

  // --- Табы -----------------------------------------------------------------

  var TABS = [
    { id: "lesson", label: "Урок", type: "markdown", file: "lesson.md" },
    { id: "slides", label: "Презентация", type: "slides" },
    { id: "tasks", label: "Задания", type: "tasks" },
    { id: "quiz", label: "Тест", type: "quiz" },
    { id: "cases", label: "Кейсы", type: "cases" },
    { id: "cards", label: "Карточки", type: "cards" },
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

  // --- Навигация и прогресс модуля -----------------------------------------

  function buildNav() {
    var m = getModulePath();
    var nav = document.getElementById("module-nav");
    if (!nav) return;
    var idx = -1;
    for (var i = 0; i < window.COURSE.modules.length; i++) {
      if (window.COURSE.modules[i].path === m) { idx = i; break; }
    }
    if (idx === -1) return;

    var left = h("div", { class: "nav-side" });
    if (idx > 0) {
      var p = window.COURSE.modules[idx - 1];
      left.appendChild(h("a", { class: "btn", href: "module.html?m=" + p.path, text: "← " + p.title }));
    }

    var center = h("div", { class: "nav-side nav-center" });
    var doneBtn = h("button", { class: "btn btn-primary", id: "module-done" });
    function syncDone() {
      var done = window.Progress.moduleDone(m);
      doneBtn.textContent = done ? "✓ Модуль пройден" : "Отметить модуль пройденным";
      doneBtn.classList.toggle("btn-done", done);
    }
    doneBtn.addEventListener("click", function () {
      window.Progress.setModuleDone(m, !window.Progress.moduleDone(m));
      syncDone();
    });
    center.appendChild(doneBtn);
    syncDone();

    var right = h("div", { class: "nav-side nav-right" });
    if (idx < window.COURSE.modules.length - 1) {
      var nx = window.COURSE.modules[idx + 1];
      right.appendChild(h("a", { class: "btn", href: "module.html?m=" + nx.path, text: nx.title + " →" }));
    }

    nav.appendChild(left);
    nav.appendChild(center);
    nav.appendChild(right);
  }

  // --- Слайды ---------------------------------------------------------------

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

  // --- Урок -----------------------------------------------------------------

  function loadLesson() {
    var el = document.getElementById("tab-lesson");
    el.innerHTML = "";
    fetchFile("lesson.md").then(function (text) {
      var lessonDiv = h("div");
      markdownInto(lessonDiv, text);
      el.appendChild(lessonDiv);
      el.appendChild(h("hr"));
      el.appendChild(h("h2", { text: "Проверь себя" }));
      el.appendChild(h("p", { class: "muted", text: "Интерактивные вопросы по теме урока. Выбирай вариант — проверка мгновенная." }));
      var ex = h("div", { id: "lesson-exercises" });
      el.appendChild(ex);
      loadVariations(ex);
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

  // --- Задания (аккордеон + пошаговый мастер + автопроверка) ----------------

  function loadTasks() {
    var m = getModulePath();
    fetchFile("tasks.json").then(function (data) {
      var wrap = document.getElementById("tab-tasks");
      wrap.innerHTML = "";
      var tasks = data.tasks || [];
      if (tasks.length === 0) { notFound(wrap, "tasks.json"); return; }
      renderTasks(tasks, wrap, m);
    }).catch(function () { notFound(document.getElementById("tab-tasks"), "tasks.json"); });
  }

  function renderTasks(tasks, wrap, m) {
    var progress = h("div", { class: "progress" });
    var bar = h("div", { class: "progress-bar" });
    var label = h("div", { class: "progress-label" });
    progress.appendChild(bar); progress.appendChild(label);
    wrap.appendChild(progress);

    function updateProgress() {
      var done = tasks.filter(function (t) { return window.Progress.taskDone(m, t.id); }).length;
      label.textContent = "Выполнено " + done + " из " + tasks.length;
      bar.style.width = Math.round(done / tasks.length * 100) + "%";
    }

    var acc = h("div", { class: "accordion" });
    wrap.appendChild(acc);

    tasks.forEach(function (task) {
      var item = h("div", { class: "acc-item" });
      var head = h("div", { class: "acc-head" });

      var cb = h("input", { type: "checkbox", class: "task-check" });
      cb.checked = window.Progress.taskDone(m, task.id);
      cb.addEventListener("click", function (e) { e.stopPropagation(); });
      cb.addEventListener("change", function () {
        window.Progress.setTaskDone(m, task.id, cb.checked);
        head.classList.toggle("done", cb.checked);
        updateProgress();
      });

      var title = h("span", { class: "acc-title", text: "Задание " + task.id + ". " + task.title });
      var chev = h("span", { class: "acc-chev", text: "▾" });
      head.appendChild(cb); head.appendChild(title); head.appendChild(chev);
      if (cb.checked) head.classList.add("done");

      var body = h("div", { class: "acc-body", style: "display:none" });
      var wizardRendered = false;

      head.addEventListener("click", function () {
        var open = body.style.display !== "none";
        acc.querySelectorAll(".acc-item").forEach(function (it) {
          it.querySelector(".acc-body").style.display = "none";
          it.querySelector(".acc-head").classList.remove("open");
        });
        if (!open) {
          body.style.display = "block";
          head.classList.add("open");
          if (!wizardRendered) {
            renderWizard(task, body, m, function () {
              cb.checked = true;
              window.Progress.setTaskDone(m, task.id, true);
              head.classList.add("done");
              updateProgress();
            });
            wizardRendered = true;
          }
        }
      });

      item.appendChild(head); item.appendChild(body);
      acc.appendChild(item);
    });

    updateProgress();
  }

  function renderWizard(task, container, m, onComplete) {
    var steps = task.steps || [];
    var stepIndex = 0;

    function answerKey(i) { return "course:taskanswer:" + m + ":" + task.id + ":" + i; }

    var stepLabel = h("div", { class: "wizard-step" });
    var prompt = h("div", { class: "wizard-prompt" });

    var ta = h("textarea", { class: "task-answer" });
    ta.addEventListener("input", function () { localStorage.setItem(answerKey(stepIndex), ta.value); });

    var checkResult = h("div", { class: "check-result", style: "display:none" });
    var hintBox = h("div", { class: "solution", style: "display:none" });
    var solBox = h("div", { class: "solution", style: "display:none" });

    var actions = h("div", { class: "quiz-toolbar" });
    var checkBtn = h("button", { class: "btn btn-primary", text: "Проверить" });
    var hintBtn = h("button", { class: "btn", text: "Подсказка" });
    var solBtn = h("button", { class: "btn btn-reveal", text: "Решение" });
    actions.appendChild(checkBtn); actions.appendChild(hintBtn); actions.appendChild(solBtn);

    var nav = h("div", { class: "wizard-nav" });
    var prevBtn = h("button", { class: "btn", text: "← Назад" });
    var nextBtn = h("button", { class: "btn btn-primary", text: "Далее →" });
    nav.appendChild(prevBtn); nav.appendChild(nextBtn);

    function show() {
      var step = steps[stepIndex];
      stepLabel.textContent = "Шаг " + (stepIndex + 1) + " из " + steps.length;
      prompt.textContent = step.prompt;
      ta.value = localStorage.getItem(answerKey(stepIndex)) || "";
      ta.placeholder = step.placeholder || "Напиши свой ответ…";
      checkResult.style.display = "none";
      checkResult.innerHTML = "";
      hintBox.style.display = "none";
      hintBox.innerHTML = "";
      solBox.style.display = "none";
      solBox.innerHTML = "";
      hintBtn.textContent = "Подсказка";
      solBtn.textContent = "Решение";
      prevBtn.style.display = stepIndex === 0 ? "none" : "inline-block";
      nextBtn.textContent = stepIndex === steps.length - 1 ? "Завершить задание ✓" : "Далее →";
    }

    checkBtn.addEventListener("click", function () {
      var kws = steps[stepIndex].keywords || [];
      var lower = (ta.value || "").toLowerCase();
      var results = kws.map(function (k) { return { k: k, found: lower.indexOf(k) !== -1 }; });
      var found = results.filter(function (r) { return r.found; }).length;
      checkResult.innerHTML = "";
      checkResult.appendChild(h("div", { class: "check-summary", text: "Найдено " + found + " из " + kws.length + " ключевых моментов" }));
      var list = h("ul", { class: "check-list" });
      results.forEach(function (r) {
        list.appendChild(h("li", { class: r.found ? "found" : "missed", text: (r.found ? "✓ " : "✗ ") + r.k }));
      });
      checkResult.appendChild(list);
      checkResult.style.display = "block";
    });

    hintBtn.addEventListener("click", function () {
      if (hintBox.style.display === "none") {
        hintBox.innerHTML = "";
        hintBox.appendChild(h("strong", { text: "Подсказка: " }));
        hintBox.appendChild(h("span", { text: steps[stepIndex].hint || "" }));
        hintBox.style.display = "block";
        hintBtn.textContent = "Скрыть подсказку";
      } else {
        hintBox.style.display = "none";
        hintBtn.textContent = "Подсказка";
      }
    });

    solBtn.addEventListener("click", function () {
      if (solBox.style.display === "none") {
        solBox.innerHTML = "";
        markdownInto(solBox, steps[stepIndex].solution || "");
        solBox.style.display = "block";
        solBtn.textContent = "Скрыть решение";
      } else {
        solBox.style.display = "none";
        solBtn.textContent = "Решение";
      }
    });

    function goNext() {
      if (stepIndex < steps.length - 1) { stepIndex++; show(); }
      else {
        if (onComplete) onComplete();
        container.innerHTML = "";
        var done = h("div", { class: "done-screen" });
        done.appendChild(h("h3", { text: "✅ Задание выполнено" }));
        done.appendChild(h("p", { class: "muted", text: "Ты прошёл все шаги задания " + task.id + ". Ответы сохранены." }));
        container.appendChild(done);
      }
    }
    nextBtn.addEventListener("click", goNext);
    prevBtn.addEventListener("click", function () { if (stepIndex > 0) { stepIndex--; show(); } });

    container.appendChild(stepLabel);
    container.appendChild(prompt);
    container.appendChild(ta);
    container.appendChild(checkResult);
    container.appendChild(hintBox);
    container.appendChild(solBox);
    container.appendChild(actions);
    container.appendChild(nav);
    show();
  }

  // --- Тест -----------------------------------------------------------------

  function parseQuiz(text) {
    var lines = text.split(/\r?\n/);
    var questions = [], answers = {}, mode = "questions", current = null;
    lines.forEach(function (line) {
      if (/^##\s*Ответы/.test(line)) { mode = "answers"; return; }
      if (mode === "questions") {
        var mq = line.match(/^\*\*(\d+)\.\s*(.*)\*\*\s*$/);
        if (mq) { current = { n: mq[1], text: mq[2], options: [] }; questions.push(current); return; }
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
    fetchFile("quiz.md").then(function (text) {
      var data = parseQuiz(text);
      var wrap = document.getElementById("tab-quiz");
      wrap.innerHTML = "";
      if (data.questions.length === 0) { notFound(wrap, "quiz.md"); return; }

      var tool = h("div", { class: "quiz-toolbar" });
      var checkBtn = h("button", { class: "btn btn-primary", text: "Проверить ответы" });
      var resetBtn = h("button", { class: "btn", text: "Сбросить" });
      var score = h("span", { class: "score" });
      tool.appendChild(checkBtn); tool.appendChild(resetBtn); tool.appendChild(score);
      wrap.appendChild(tool);

      var selected = {};
      data.questions.forEach(function (q) {
        var card = h("div", { class: "card qa" });
        card.appendChild(h("div", { class: "qa-question", text: q.n + ". " + q.text }));
        var opts = h("div", { class: "qa-options" });
        q.options.forEach(function (o) {
          var btn = h("button", { class: "option", "data-letter": o.letter });
          btn.appendChild(h("span", { class: "option-letter", text: o.letter }));
          btn.appendChild(h("span", { class: "option-text", text: o.text }));
          btn.addEventListener("click", function () {
            if (opts.classList.contains("answered")) return;
            q.options.forEach(function (other) {
              opts.querySelector('.option[data-letter="' + other.letter + '"]').classList.toggle("selected", other.letter === o.letter);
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
          expl.style.display = "block";
          expl.innerHTML = "";
          if (ans) {
            expl.appendChild(h("strong", { text: "Правильный ответ: " + ans.letter + ". " }));
            expl.appendChild(h("span", { text: ans.explanation || "" }));
          }
        });
        score.textContent = "Результат: " + correct + " из " + data.questions.length;
        window.Progress.setQuizScore(m, correct + "/" + data.questions.length);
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
    }).catch(function () { notFound(document.getElementById("tab-quiz"), "quiz.md"); });
  }

  // --- Упражнения (интерактивные) ------------------------------------------

  function makeRng() {
    var seed = Math.floor(Math.random() * 1e9);
    return function () {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      return seed / 0x7fffffff;
    };
  }

  function renderVariations(pools, wrap) {
    wrap.innerHTML = "";

    var regen = h("button", { class: "btn btn-primary", text: "↻ Сгенерировать новые варианты" });
    regen.addEventListener("click", function () { renderVariations(pools, wrap); });
    var top = h("div", { class: "quiz-toolbar" });
    var scoreEl = h("span", { class: "score" });
    top.appendChild(regen);
    top.appendChild(scoreEl);
    wrap.appendChild(top);

    var total = 0, correct = 0, answered = 0;
    function updateScore() {
      scoreEl.textContent = "Правильно " + correct + " из " + answered;
    }

    pools.forEach(function (pool) {
      var rng = makeRng();
      var items = shuffle(pool.items.slice(), rng).slice(0, pool.count || 5);

      var card = h("div", { class: "card variation" });
      card.appendChild(h("h3", { text: pool.title }));
      card.appendChild(h("p", { class: "muted", text: pool.instruction }));

      items.forEach(function (item) {
        total++;
        var q = h("div", { class: "ex-item" });
        q.appendChild(h("div", { class: "ex-question", text: item.q }));

        var opts = h("div", { class: "qa-options" });
        // варианты: правильный + до 3 дистракторов из этого же пула
        var dist = pool.items.map(function (i) { return i.a; })
          .filter(function (a) { return a !== item.a; });
        dist = shuffle(Array.from(new Set(dist)), rng).slice(0, 3);
        var options = shuffle([item.a].concat(dist), rng);

        options.forEach(function (optText) {
          var b = h("button", { class: "option", text: optText });
          b.addEventListener("click", function () {
            if (opts.classList.contains("answered")) return;
            opts.classList.add("answered");
            answered++;
            var ok = optText === item.a;
            if (ok) { b.classList.add("correct"); correct++; }
            else {
              b.classList.add("wrong");
              opts.querySelectorAll(".option").forEach(function (o) {
                if (o.textContent === item.a) o.classList.add("correct");
              });
            }
            updateScore();
          });
          opts.appendChild(b);
        });
        q.appendChild(opts);
        card.appendChild(q);
      });

      wrap.appendChild(card);
    });

    if (pools.length === 0) notFound(wrap, "variations.json");
  }

  function loadVariations(container) {
    container = container || document.getElementById("lesson-exercises");
    if (!container) return;
    fetchFile("variations.json").then(function (data) {
      renderVariations(data.pools || [], container);
    }).catch(function () { notFound(container, "variations.json"); });
  }

  // --- Кейсы «найди ошибку» ------------------------------------------------

  function renderCase(c, wrap) {
    var card = h("div", { class: "card case-card" });
    card.appendChild(h("h3", { text: c.title }));
    card.appendChild(h("p", { class: "muted", text: c.description }));

    var errorLines = {};
    (c.errors || []).forEach(function (e) { errorLines[e.line] = e.explanation; });

    var code = h("div", { class: "code-block" });
    var marked = {};
    (c.code || "").split("\n").forEach(function (line, i) {
      var lineNo = i + 1;
      var row = h("div", { class: "code-line", "data-line": lineNo });
      row.appendChild(h("span", { class: "code-num", text: lineNo }));
      row.appendChild(h("span", { class: "code-text", text: line || " " }));
      row.addEventListener("click", function () {
        marked[lineNo] = !marked[lineNo];
        row.classList.toggle("suspect", marked[lineNo]);
      });
      code.appendChild(row);
    });
    card.appendChild(code);

    var tool = h("div", { class: "quiz-toolbar" });
    var checkBtn = h("button", { class: "btn btn-primary", text: "Проверить" });
    var resetBtn = h("button", { class: "btn", text: "Сбросить" });
    var score = h("span", { class: "score" });
    tool.appendChild(checkBtn); tool.appendChild(resetBtn); tool.appendChild(score);
    card.appendChild(tool);

    var result = h("div", { class: "case-result" });
    card.appendChild(result);

    checkBtn.addEventListener("click", function () {
      var errList = c.errors || [];
      var found = 0, falsePos = 0;
      var lines = code.querySelectorAll(".code-line");
      result.innerHTML = "";

      errList.forEach(function (e) {
        var row = code.querySelector('.code-line[data-line="' + e.line + '"]');
        if (marked[e.line]) {
          found++;
          if (row) row.classList.add("found");
          result.appendChild(h("div", { class: "case-note correct", html: "<strong>Строка " + e.line + " — верно найдено.</strong> " + e.explanation }));
        } else {
          if (row) row.classList.add("missed");
          result.appendChild(h("div", { class: "case-note missed", html: "<strong>Пропущено: строка " + e.line + ".</strong> " + e.explanation }));
        }
      });

      Object.keys(marked).forEach(function (ln) {
        if (marked[ln] && !errorLines[ln]) {
          falsePos++;
          var row = code.querySelector('.code-line[data-line="' + ln + '"]');
          if (row) row.classList.add("false-positive");
        }
      });

      score.textContent = "Найдено " + found + " из " + errList.length + (falsePos ? " (ложных: " + falsePos + ")" : "");
      checkBtn.disabled = true;
      if (result.innerHTML === "") result.appendChild(h("p", { class: "muted", text: "В кейсе нет ошибок — нечего искать." }));
    });

    resetBtn.addEventListener("click", function () {
      marked = {};
      code.querySelectorAll(".code-line").forEach(function (r) {
        r.classList.remove("suspect", "found", "missed", "false-positive");
      });
      result.innerHTML = "";
      score.textContent = "";
      checkBtn.disabled = false;
    });

    wrap.appendChild(card);
  }

  function loadCases() {
    fetchFile("cases.json").then(function (data) {
      var wrap = document.getElementById("tab-cases");
      wrap.innerHTML = "";
      if (!data.cases || data.cases.length === 0) { notFound(wrap, "cases.json"); return; }
      var grid = h("div", { class: "case-grid" });
      data.cases.forEach(function (c) {
        var tile = h("div", { class: "case-tile" });
        tile.appendChild(h("div", { class: "case-tile-title", text: c.title }));
        tile.appendChild(h("div", { class: "case-tile-meta", text: (c.errors || []).length + " ошибок" }));
        tile.appendChild(h("div", { class: "case-tile-hint", text: "Нажми, чтобы открыть" }));
        tile.addEventListener("click", function () { openCaseModal(c); });
        grid.appendChild(tile);
      });
      wrap.appendChild(grid);
    }).catch(function () { notFound(document.getElementById("tab-cases"), "cases.json"); });
  }

  function openCaseModal(c) {
    var overlay = h("div", { class: "modal-overlay" });
    var modal = h("div", { class: "modal" });
    var head = h("div", { class: "modal-head" });
    head.appendChild(h("h3", { text: c.title }));
    var close = h("button", { class: "modal-close", text: "✕" });
    head.appendChild(close);
    modal.appendChild(head);
    var body = h("div", { class: "modal-body" });
    renderCase(c, body);
    modal.appendChild(body);
    overlay.appendChild(modal);
    document.body.appendChild(overlay);
    function closeModal() { overlay.remove(); }
    close.addEventListener("click", closeModal);
    overlay.addEventListener("click", function (e) { if (e.target === overlay) closeModal(); });
  }

  // --- Карточки терминов ----------------------------------------------------

  // Загружаем термины из всех готовых модулей — получаем общий пул курса.
  function loadCards() {
    var wrap = document.getElementById("tab-cards");
    wrap.innerHTML = "";
    var readyMods = window.COURSE.modules.filter(function (m) { return m.ready; });
    Promise.all(readyMods.map(function (m) {
      return fetch("modules/" + m.path + "/terms.json")
        .then(function (r) { return r.ok ? r.json() : { terms: [] }; })
        .catch(function () { return { terms: [] }; });
    })).then(function (results) {
      var all = [];
      results.forEach(function (res, i) {
        var mod = readyMods[i];
        (res.terms || []).forEach(function (t) {
          all.push({ term: t.term, def: t.def, module: mod.n, moduleTitle: mod.title });
        });
      });
      if (all.length === 0) { notFound(wrap, "terms.json"); return; }
      renderCards(all, wrap);
    });
  }

  function renderCards(all, wrap) {
    var state = { filter: "all", mode: "learn", direction: "forward" };

    // Список модулей, у которых есть термины
    var mods = [];
    var seen = {};
    all.forEach(function (t) { if (!seen[t.module]) { seen[t.module] = true; mods.push({ n: t.module, title: t.moduleTitle }); } });
    mods.sort(function (a, b) { return a.n - b.n; });

    // Панель управления
    var toolbar = h("div", { class: "cards-toolbar" });

    var filter = h("select", { class: "filter-select" });
    filter.appendChild(h("option", { value: "all", text: "Все модули (" + all.length + ")" }));
    mods.forEach(function (m) {
      var cnt = all.filter(function (t) { return t.module === m.n; }).length;
      filter.appendChild(h("option", { value: String(m.n), text: "Модуль " + m.n + " (" + cnt + ")" }));
    });
    toolbar.appendChild(filter);

    var modeBox = h("div", { class: "seg" });
    var learnBtn = h("button", { class: "btn seg-btn active", text: "Обучение" });
    var testBtn = h("button", { class: "btn seg-btn", text: "Проверка" });
    modeBox.appendChild(learnBtn); modeBox.appendChild(testBtn);
    toolbar.appendChild(modeBox);

    var dirBox = h("div", { class: "seg" });
    var fwdBtn = h("button", { class: "btn seg-btn active", text: "Термин → Опред." });
    var revBtn = h("button", { class: "btn seg-btn", text: "Опред. → Термин" });
    dirBox.appendChild(fwdBtn); dirBox.appendChild(revBtn);
    toolbar.appendChild(dirBox);

    wrap.appendChild(toolbar);
    var content = h("div", { class: "cards-content" });
    wrap.appendChild(content);

    function pool() {
      return all.filter(function (t) { return state.filter === "all" || t.module === Number(state.filter); });
    }

    function render() {
      content.innerHTML = "";
      learnBtn.classList.toggle("active", state.mode === "learn");
      testBtn.classList.toggle("active", state.mode === "test");
      fwdBtn.classList.toggle("active", state.direction === "forward");
      revBtn.classList.toggle("active", state.direction === "reverse");
      var terms = pool();
      if (state.mode === "learn") renderLearn(terms, content, state.direction);
      else renderTest(terms, content, state.direction);
    }

    filter.addEventListener("change", function () { state.filter = filter.value; render(); });
    learnBtn.addEventListener("click", function () { state.mode = "learn"; render(); });
    testBtn.addEventListener("click", function () { state.mode = "test"; render(); });
    fwdBtn.addEventListener("click", function () { state.direction = "forward"; render(); });
    revBtn.addEventListener("click", function () { state.direction = "reverse"; render(); });

    render();
  }

  function renderLearn(terms, container, direction) {
    if (terms.length === 0) {
      container.appendChild(h("p", { class: "muted", text: "В выбранном модуле нет терминов." }));
      return;
    }
    var rng = makeRng();
    var queue = shuffle(terms.map(function (_, i) { return i; }), rng);

    function frontText(t) { return direction === "forward" ? t.term : t.def; }
    function backText(t) { return direction === "forward" ? t.def : t.term; }

    // Прогресс изучения (сохраняется в браузере)
    var knownSet = {};
    terms.forEach(function (t) { knownSet[t.term] = localStorage.getItem("course:card:known:" + t.term) === "1"; });

    var progress = h("div", { class: "card-progress" });
    var barWrap = h("div", { class: "progress" });
    var bar = h("div", { class: "progress-bar" });
    var label = h("div", { class: "progress-label" });
    barWrap.appendChild(bar); barWrap.appendChild(label);
    var dots = h("div", { class: "card-dots" });
    var dotEls = terms.map(function () { return h("span", { class: "card-dot" }); });
    dotEls.forEach(function (d) { dots.appendChild(d); });
    progress.appendChild(barWrap); progress.appendChild(dots);

    function updateProgress() {
      var known = terms.filter(function (t) { return knownSet[t.term]; }).length;
      label.textContent = "Освоено " + known + " из " + terms.length;
      bar.style.width = Math.round(known / terms.length * 100) + "%";
      terms.forEach(function (t, i) { dotEls[i].classList.toggle("known", !!knownSet[t.term]); });
    }
    function markKnown(t, val) {
      knownSet[t.term] = val;
      localStorage.setItem("course:card:known:" + t.term, val ? "1" : "0");
      updateProgress();
    }

    var card = h("div", { class: "flashcard" });
    var front = h("div", { class: "flash-front" });
    var frontTerm = h("div", { class: "flash-term" });
    var frontHint = h("div", { class: "flash-hint", text: "кликни, чтобы перевернуть" });
    front.appendChild(frontTerm); front.appendChild(frontHint);
    var back = h("div", { class: "flash-back" });
    var backTerm = h("div", { class: "flash-term" });
    back.appendChild(backTerm);
    card.appendChild(front); card.appendChild(back);

    var actionBar = h("div", { class: "cards-actions" });
    var knowBtn = h("button", { class: "btn btn-know", text: "✓ Знаю" });
    var dontBtn = h("button", { class: "btn btn-dont", text: "✗ Не знаю" });
    actionBar.appendChild(dontBtn); actionBar.appendChild(knowBtn);

    var queueStatus = h("div", { class: "muted cards-queue" });

    function show() {
      if (queue.length === 0) {
        container.innerHTML = "";
        var done = h("div", { class: "card done-screen" });
        done.appendChild(h("h3", { text: "🎉 Все карточки выучены" }));
        var mastered = terms.filter(function (t) { return knownSet[t.term]; }).length;
        done.appendChild(h("p", { text: "Освоено " + mastered + " из " + terms.length + " терминов." }));
        var again = h("button", { class: "btn btn-primary", text: "Начать заново" });
        again.addEventListener("click", function () { renderLearn(terms, container, direction); });
        done.appendChild(again);
        container.appendChild(done);
        return;
      }
      var t = terms[queue[0]];
      frontTerm.textContent = frontText(t);
      backTerm.textContent = backText(t);
      card.classList.remove("flipped");
      actionBar.style.display = "none";
      queueStatus.textContent = "Осталось в очереди: " + queue.length;
    }

    function flip() {
      var flipped = card.classList.contains("flipped");
      card.classList.toggle("flipped", !flipped);
      actionBar.style.display = flipped ? "none" : "flex";
    }
    card.addEventListener("click", flip);

    knowBtn.addEventListener("click", function () {
      markKnown(terms[queue[0]], true);
      queue.shift();
      show();
    });
    dontBtn.addEventListener("click", function () {
      markKnown(terms[queue[0]], false);
      queue.push(queue.shift());
      show();
    });

    container.appendChild(progress);
    container.appendChild(card);
    container.appendChild(actionBar);
    container.appendChild(queueStatus);
    updateProgress();
    show();
  }

  function renderTest(terms, container, direction) {
    if (terms.length < 2) {
      container.appendChild(h("p", { class: "muted", text: "Нужно минимум 2 термина для проверки." }));
      return;
    }
    var rng = makeRng();
    var order = shuffle(terms.map(function (_, i) { return i; }), rng);
    var qi = 0, score = 0;

    var status = h("div", { class: "score" });
    var prompt = h("div", { class: "ex-question" });
    var opts = h("div", { class: "qa-options" });
    var feedback = h("div", { class: "qa-explanation", style: "display:none" });
    var nextBtn = h("button", { class: "btn btn-primary", text: "Следующий →" });
    var bar = h("div", { class: "quiz-toolbar" });
    bar.appendChild(nextBtn); bar.appendChild(status);

    function showQuestion() {
      if (qi >= order.length) {
        container.innerHTML = "";
        var done = h("div", { class: "card done-screen" });
        done.appendChild(h("h3", { text: "Проверка завершена" }));
        done.appendChild(h("p", { text: "Результат: " + score + " из " + order.length + "." }));
        var again = h("button", { class: "btn btn-primary", text: "Пройти ещё раз" });
        again.addEventListener("click", function () { renderTest(terms, container, direction); });
        done.appendChild(again);
        container.appendChild(done);
        return;
      }
      var t = terms[order[qi]];
      var promptText = direction === "forward" ? t.term : t.def;
      var correctText = direction === "forward" ? t.def : t.term;
      var pool2 = direction === "forward"
        ? terms.map(function (x) { return x.def; })
        : terms.map(function (x) { return x.term; });
      var dist = shuffle(pool2.filter(function (x) { return x !== correctText; }), rng).slice(0, 3);
      var options = shuffle([correctText].concat(dist), rng);

      prompt.textContent = (direction === "forward" ? "Что означает: " : "Какой термин означает: ") + promptText;
      opts.innerHTML = "";
      opts.classList.remove("answered");
      feedback.style.display = "none";

      options.forEach(function (optText) {
        var b = h("button", { class: "option", text: optText });
        b.addEventListener("click", function () {
          if (opts.classList.contains("answered")) return;
          opts.classList.add("answered");
          var ok = optText === correctText;
          if (ok) { b.classList.add("correct"); score++; }
          else {
            b.classList.add("wrong");
            opts.querySelectorAll(".option").forEach(function (o) { if (o.textContent === correctText) o.classList.add("correct"); });
          }
          feedback.style.display = "block";
          feedback.innerHTML = "";
          feedback.appendChild(h("strong", { text: ok ? "Верно." : "Неверно." }));
          feedback.appendChild(h("span", { text: " Ответ: " + correctText }));
          status.textContent = "Счёт: " + score;
        });
        opts.appendChild(b);
      });
      status.textContent = "Вопрос " + (qi + 1) + " / " + order.length;
    }

    nextBtn.addEventListener("click", function () { qi++; showQuestion(); });

    container.appendChild(prompt);
    container.appendChild(opts);
    container.appendChild(feedback);
    container.appendChild(bar);
    showQuestion();
  }

  // --- Инициализация --------------------------------------------------------

  document.addEventListener("DOMContentLoaded", function () {
    buildTabs();
    buildNav();
    setTitleFromLesson();
    loadLesson();
    loadTasks();
    loadQuiz();
    loadCases();
    loadCards();
    activateTab("lesson");
  });
})();
