# reference-pages Specification

## Purpose
Справочные страницы курса и место уровней зрелости анализа: что сайт публикует, куда ведут старые адреса и какие
записи справки не допускаются.

## Requirements

### Requirement: Analysis maturity levels live on their own map

Этап «Анализ требований» SHALL иметь карту зрелости `analysis-maturity-map.html` того же вида, что у других этапов: три уровня стоят на ней один раз. На странице обучения анализа и в уроках перечня уровней SHALL NOT быть.

#### Scenario: Open the analysis stage from the landing

- **WHEN** читатель выбирает «Уровень зрелости» у этапа 2 на главной сайта
- **THEN** открывается `analysis-maturity-map.html` с тремя уровнями, а переключатель ведёт с неё на обучение анализу

#### Scenario: Learn without the levels

- **WHEN** читатель проходит обучение анализу
- **THEN** страница и уроки не сравнивают его с уровнями зрелости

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
