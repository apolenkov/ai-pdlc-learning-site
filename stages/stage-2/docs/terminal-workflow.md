# Через терминал · точные команды и восстановление

[Основной маршрут](practice.md) выполняется в браузере и VS Code. Команды ниже — для сверки состояния, восстановления и тех, кто сознательно работает в терминале.

<details><summary>Развернуть точные команды</summary>

Клонирование fork и проверка `origin` (замените `your_login` своим логином; в GitLab вместо этого адреса вставьте адрес проекта, созданного импортом):

```bash
git clone https://github.com/your_login/ai-pdlc-learning-stage-2.git
cd ai-pdlc-learning-stage-2
git remote get-url origin
git status --short --branch
```

Если импорт в GitLab назван иначе, используйте фактическое имя каталога в `cd`. Убедитесь, что `origin` показывает адрес вашего fork, прежде чем проверять ветку.

Baseline и личная ветка шага 1 (полный SHA `origin/main` — для `transfer.md`):

```bash
git rev-parse origin/main
git show origin/main:specification.md
git switch -c course/your_login/stage-1-error-result
```

Проверка, коммит и отправка шага 1:

```bash
git diff --check
git diff -- intents/clear-calculation-result.md specification.md transfer.md
git add intents/clear-calculation-result.md specification.md transfer.md
git diff --cached --check
git diff --cached -- intents/clear-calculation-result.md specification.md transfer.md
git commit -m "docs: clarify result after invalid input"
git status --short
git push -u origin course/your_login/stage-1-error-result
git ls-remote --heads origin course/your_login/stage-1-error-result
```

Ветка шага 2, проверка, коммит и отправка:

```bash
git switch -c course/your_login/stage-2-reset
git diff --check
git diff course/your_login/stage-1-error-result -- specification.md transfer.md
git add specification.md
git diff --cached --check
git diff --cached -- specification.md
git commit -m "docs: specify form reset behavior"
git push -u origin course/your_login/stage-2-reset
git ls-remote --heads origin course/your_login/stage-2-reset
git diff course/your_login/stage-1-error-result...HEAD -- specification.md transfer.md
```

Состояние и полный SHA по запросу (передача, происхождение, точный след в учебной задаче):

```bash
git status --short --branch
git branch --show-current
git rev-parse HEAD
```

Восстановление: сверьте локальный шаг 1 с опубликованным в fork — оба значения `rev-parse` должны совпасть, при расхождении остановитесь. Ветку шага 2 создавайте от опубликованного шага 1; не подставляйте `main` и не применяйте force:

```bash
git status --short --branch
git fetch origin
git rev-parse HEAD origin/course/your_login/stage-1-error-result
git switch -c course/your_login/stage-2-reset origin/course/your_login/stage-1-error-result
```

Ветка шага 3 от принятого head шага 2:

```bash
git switch -c course/your_login/stage-3-reset-years course/your_login/stage-2-reset
```

</details>

[К практике](practice.md)
