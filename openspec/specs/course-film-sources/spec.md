# course-film-sources Specification

## Purpose

Общие файлы роликов хранятся один раз в video/_shared, раскладываются подготовкой и проверяются на дубли.

## Requirements

### Requirement: Shared film files have one source

Репозиторий SHALL хранить байтно одинаковые общие файлы роликов только в `video/_shared`. Копии в
`video/<ролик>/film/` SHALL NOT отслеживаться Git; их материализует `video/_shared/sync.ts`
(`npm run video:prepare`) из источника и манифестов `sketch-sets.json` и `terms-films.json`.

#### Scenario: Fresh clone

- **GIVEN** рабочая копия без материализованных общих файлов
- **WHEN** выполняется `npm run video:prepare`
- **THEN** каждый ролик получает свои инструменты, поддержку `kit`, шрифты, GSAP, скетчи, словарь и
  `hyperframes.json`
- **AND** `git status` не показывает изменений

#### Scenario: A shared file is edited only in one film

- **GIVEN** копия общего файла в ролике отличается от источника в `video/_shared`
- **WHEN** выполняется `npm run video:check`
- **THEN** проверка падает и называет ролик и файл

### Requirement: The agreed set has no tracked duplicates

`video/_shared/dedupe.ts` SHALL проверять Git-индекс и падать, если в согласованном наборе есть два
отслеживаемых файла с одинаковым SHA-256; символические ссылки не считаются. Правила, исключения и
команды проверки SHALL быть описаны в `video/_shared/SHARED.md`.

#### Scenario: A duplicate comes back to the index

- **GIVEN** одинаковый файл добавлен и в `_shared`, и в ролик
- **WHEN** запускается `npm test` или `npm run video:check`
- **THEN** проверка падает и называет оба пути

#### Scenario: Untracked generated outputs and voice inputs

- **GIVEN** совпадают неотслеживаемые порождаемые `kit.js` и `sketches.js` или файлы `assets/vo*`
- **WHEN** запускается проверка дублей
- **THEN** она смотрит только Git-индекс, не считает эти файлы нарушением и не требует дедупликации
