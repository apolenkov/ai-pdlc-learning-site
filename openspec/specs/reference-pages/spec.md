# reference-pages Specification

## Purpose
Справочные страницы курса и место ступеней зрелости анализа: что сайт публикует, куда ведут старые адреса и какие
записи справки не допускаются.

## Requirements

### Requirement: Analysis maturity levels live in the course

Сайт SHALL NOT публиковать карту зрелости анализа. Её прежний адрес `analysis-maturity-map.html` SHALL быть
заглушкой-переадресацией на блок ступеней `guides/index.html#maturity-levels`. Главная курса анализа SHALL показывать блок
«Три ступени зрелости анализа» с тремя ступенями; каждая ступень SHALL ссылаться на свой шаг курса 1–3.
Блок SHALL быть свёрнут под картой и раскрываться при переходе по ссылке на него.

#### Scenario: Open the analysis stage from the landing

- **WHEN** читатель открывает раздел «02 · Анализ» на главной сайта
- **THEN** в разделе одна карточка — курс анализа, и ни одна страница сайта не ссылается на `analysis-maturity-map.html`

#### Scenario: Open the old map address

- **WHEN** читатель открывает старую ссылку `analysis-maturity-map.html`, в том числе с якорем
- **THEN** на главной курса раскрывается блок «Три ступени зрелости анализа»

#### Scenario: Pick a level inside the course

- **WHEN** читатель на главной курса выбирает ступень 2 «Перекрёстная проверка»
- **THEN** открывается шаг курса 2 «Проверяем и согласуем»

### Requirement: Reference pages hold no empty or retired entries

Страницы справки SHALL NOT содержать Wiki.js, строки таблиц из одних прочерков и термины глоссария, которые
определяют только снятую карту зрелости анализа.

#### Scenario: Search the built site

- **WHEN** проверка ищет в собранном сайте «Wiki.js», «Document Cloud», «HiveTrace» и коды ИТ0–ИТ4, ИБ0–ИБ4
- **THEN** совпадений нет

#### Scenario: Count glossary terms

- **WHEN** читатель открывает глоссарий
- **THEN** число терминов в сводке и в каждом разделе совпадает с числом определений в разделе

### Requirement: Generated reference sources fit the course file budget
The help generator SHALL write HTML shells and parts of at most 20,000 UTF-8 bytes each. The course build SHALL assemble both pages at their existing URLs with byte-identical content.

#### Scenario: Regenerate both pages
- **WHEN** an author runs the help build from the course catalog
- **THEN** the shells and parts match the tracked sources and each fits the file budget

#### Scenario: Publish the reference pages
- **WHEN** the site build assembles the roles page and glossary
- **THEN** readers receive complete static pages with the original navigation, role cards, terms and links

#### Scenario: Catalog content outgrows a source
- **WHEN** any planned shell or part exceeds 20,000 bytes
- **THEN** generation reports the file and its size before writing the output
