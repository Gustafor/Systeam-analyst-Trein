# Reveal.js — офлайн-настройка

По умолчанию презентации подключают Reveal.js с CDN. Если нужно работать **без
интернета**, скачай библиотеку локально и переключи слайды на локальный путь.

## 1. Скачать Reveal.js локально

В PowerShell (из корня репозитория):

```powershell
python - <<'PY' 2>$null
PY
```

Проще всего — скопировать нужные файлы вручную или через скрипт:

```powershell
# 1. Создать папку
New-Item -ItemType Directory -Force -Path assets/reveal | Out-Null

# 2. Скачать файлы (dist)
$base = "https://cdn.jsdelivr.net/npm/reveal.js@4.6.0"
Invoke-WebRequest -Uri "$base/dist/reveal.css"       -OutFile "assets/reveal/reveal.css"
Invoke-WebRequest -Uri "$base/dist/reveal.js"        -OutFile "assets/reveal/reveal.js"
Invoke-WebRequest -Uri "$base/dist/theme/white.css"  -OutFile "assets/reveal/white.css"
```

## 2. Переключить слайды на локальную копию

В файле `slides.html` замени пути:

```html
<!-- Было (CDN) -->
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/reveal.js@4.6.0/dist/reveal.css" />
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/reveal.js@4.6.0/dist/theme/white.css" />
<script src="https://cdn.jsdelivr.net/npm/reveal.js@4.6.0/dist/reveal.js"></script>

<!-- Стало (локально). Путь зависит от глубины папки модуля:
     из modules/junior/01-rol-analitika/ это ../../../assets/reveal/... -->
<link rel="stylesheet" href="../../../assets/reveal/reveal.css" />
<link rel="stylesheet" href="../../../assets/reveal/white.css" />
<script src="../../../assets/reveal/reveal.js"></script>
```

> **Внимание:** глубина вложенности `../` зависит от расположения `slides.html`.
> Из `modules/junior/01-rol-analitika/slides.html` до корня — три уровня вверх.

## 3. Проверка

Открой `slides.html` без интернета — презентация должна загрузиться.
