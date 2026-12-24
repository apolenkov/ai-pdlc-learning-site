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

### Requirement: Glossary terms are found by a word

Страница глоссария SHALL отбирать термины по набранным словам без перезагрузки: по названию, английскому названию и определению,
без учёта регистра и вида апострофа. Набранное SHALL совпадать с началом слова, а не с его серединой (на иврите — и после
слитных приставок); от трёх букв подходит и часть слитного названия термина: «gpt» находит ChatGPT.
Если ничего не найдено, страница SHALL сказать это строкой на своём языке. Без скриптов поле SHALL NOT показываться, и виден весь список.

#### Scenario: Narrow the list from the keyboard

- **WHEN** читатель набирает слово в поле отбора
- **THEN** остаются только термины с этим словом; клавиша Escape очищает поле и возвращает весь список
- **AND** пока идёт отбор, пустые разделы, их счётчики и указатель разделов скрыты

#### Scenario: Type an abbreviation of two letters

- **WHEN** читатель набирает две буквы, а глоссарий пишет такое слово заглавными, например `PR`
- **THEN** набранное читается как сокращение: остаются только термины с этим словом

#### Scenario: Type the English name on a translated page

- **WHEN** читатель русского или ивритского глоссария набирает английское название термина, например `AI`
- **THEN** термин остаётся в списке

#### Scenario: Nothing matches

- **WHEN** ни один термин не подходит
- **THEN** под полем появляется строка «ничего не нашлось» с тем, что сделать дальше

#### Scenario: Read without scripts

- **WHEN** скрипты отключены
- **THEN** поля нет, виден весь список

### Requirement: Every glossary term has a permanent link

Каждый термин SHALL иметь свой якорь, построенный из английского названия и общий для всех языков; название термина SHALL
быть ссылкой на него.

#### Scenario: Share one term

- **WHEN** читатель открывает адрес глоссария с якорем термина
- **THEN** страница открывается на этом термине, и он выделен

### Requirement: Reading list of the course

Сайт SHALL публиковать страницу `reading.html` «Что почитать» на трёх языках и ссылаться на неё из раздела «Справка»
главной. Сверху страница SHALL давать по три статьи аналитику, разработчику и руководителю, ниже — статьи по шагам курса:
название шага со ссылкой на урок, у каждой статьи строка о пользе и дата. Названия статей SHALL оставаться на английском,
и страница SHALL говорить об этом читателю.
#### Scenario: Open the reading list from the reference section

- **WHEN** читатель открывает на главной раздел «Справка» и выбирает «Что почитать»
- **THEN** открывается список чтения на языке страницы, названия статей — на английском

#### Scenario: Go from a step to its lesson

- **WHEN** читатель нажимает название шага в списке чтения
- **THEN** открывается урок этого шага

### Requirement: A task after reading

У каждой статьи верхнего списка страница SHALL давать одно действие после чтения и ссылку на урок, где его сделать:
урок её шага, а если там делать негде — другой урок. На обзорную страницу без шагов эта ссылка SHALL NOT вести. Статьи
каждого шага SHALL быть свёрнуты, пока читатель их не откроет.

#### Scenario: Act on an article of your role

- **WHEN** читатель смотрит статью в верхнем списке своей роли
- **THEN** под ней видно действие и ссылка на урок, где его сделать

#### Scenario: Open the articles of a step

- **WHEN** читатель открывает список статей под названием шага
- **THEN** видны статьи этого шага
