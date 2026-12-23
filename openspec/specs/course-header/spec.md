# course-header Specification

## Purpose

Задаёт проверяемое поведение адаптивной навигации курса и воспроизводимого источника сгенерированных страниц.

## Requirements

### Requirement: Phone header leaves space for course content

Шапка курса SHALL занимать не больше 112 px при ширине 390 px; полоса на 1440 px SHALL быть не выше 64 px, а её статус SHALL занимать не больше двух строк по 18 px. Ниже 1024 px меню SHALL уезжать, а липкой остаётся только полоса 48 px. Элементы шапки SHALL быть доступны с клавиатуры: Tab идёт в видимом порядке, Escape закрывает меню или язык и возвращает фокус, цели в шапке — не меньше 44 px.

#### Scenario: Read a course page on a phone

- **WHEN** a page with global navigation is opened at a viewport width of 320 or 390 pixels
- **THEN** the menu is 56 pixels tall and scrolls away, the route strip sticks at the top, the menu and strip together take at most 104 pixels, controls remain reachable, and the page has no horizontal overflow

#### Scenario: Read the slide position in the collapsed deck header

- **WHEN** the analytics deck is opened on a phone with More closed
- **THEN** the complete slide counter remains visible without clipping, and secondary slide commands remain available through More

#### Scenario: Close the expanded menu with a keyboard

- **WHEN** a reader opens the menu or the language list with a keyboard and presses Escape
- **THEN** the menu or list closes, aria-expanded is false, and focus returns to its button

#### Scenario: Menu without JavaScript on a phone

- **WHEN** the phone menu is opened without JavaScript
- **THEN** its links are shown as a row below the header

### Requirement: Generated course sources are reproducible

Generated HTML SHALL be updated only by the course reference generator (`npm run help:build`) and the course navigation updater.

#### Scenario: Build the accepted source

- **WHEN** the course is built from the committed exported source
- **THEN** the build writes only generated output and leaves tracked source unchanged

#### Scenario: Rebuild the reference pages

- **WHEN** a contributor runs `npm run help:build` and then `npm run site-nav:update` on a clean checkout
- **THEN** `roles.html` and `glossary.html` come out byte for byte as committed and `git status` stays clean

### Requirement: Шапки и маршрут курса при ширине 1440 px

На ширине 1440 px курс ДОЛЖЕН (SHALL) показывать один текущий кружок и название шага в том же ряду. В шапке каждого курса и четвёртой подготовки виден результат обучения.

#### Scenario: Ученик открывает раздел подготовки по Git

- **WHEN** ученик переходит из оглавления или другого урока
- **THEN** номер в ссылке, ID раздела и видимый номер совпадают для всех 14 разделов

#### Scenario: Повторная приёмка страницы при ширине 1440 px

- **WHEN** проверяющий открывает страницу по тегу первого пакета правок приёмки (K-1)
- **THEN** шапка, подсказки и элементы управления соответствуют критерию тега либо отчёт указывает противоречащее ему требование курса

### Requirement: Переходы и подсказки в учебном маршруте

Курс ДОЛЖЕН (SHALL) вести по одному порядку переходов из общего пути курса во всех местах: нижнее меню урока, стрелки полосы, последняя ссылка урока, окончание ролика, страница метарепозитория и финал. Подсказка о подготовке ДОЛЖНА (SHALL) показываться отдельно от ссылки назад.

#### Scenario: Ученик открывает шаг 1 курса о намерении

- **WHEN** ученик читает карточку, а затем открывает урок
- **THEN** карточка называет подготовку по Git и две необязательные части, а обе ссылки назад в уроке ведут на четвёртую подготовку

#### Scenario: Ученик завершает шаг 5

- **WHEN** читатель открывает меню, стрелку, последнюю ссылку и окончание ролика после шага 5
- **THEN** все они ведут к шагу 7, а рядом названы необязательные ветви 6а и 6б

#### Scenario: Все обязательные уроки отмечены

- **WHEN** читатель прошёл все обязательные уроки, не выбирая ветвь шестого шага
- **THEN** маршрут считается завершённым, а финал стоит после последнего урока

#### Scenario: Ученик завершает курс «Намерение и план»

- **WHEN** читатель отметил последний урок курса «Намерение и план»
- **THEN** финал предлагает подготовку к анализу и переход к шагу 1 с проверкой замысла

### Requirement: Вёрстка учебных примеров при 1440 px

Курс ДОЛЖЕН (SHALL) показывать текст и элементы управления второго пакета правок приёмки (K-2) в состояниях, описанных в его ведомости.

#### Scenario: Проверяющий повторяет состояние кадра

- **WHEN** проверяющий открывает страницу и повторяет действия для тега
- **THEN** текст, схема и навигация соответствуют критерию тега либо отчёт объясняет расхождение со ссылкой на исходный fix

### Requirement: One course menu with one map link

Каждая публичная страница курса SHALL показывать одно меню из пунктов Map, Intent and plan, Analysis, Reference и Language; на телефоне видны Map, Menu и язык, остальное — внутри Menu. Ссылка на карту в шапке SHALL быть одна; текущая страница SHALL иметь `aria-current="page"`, раздел — `aria-current="location"`.

#### Scenario: Read the menu on three languages

- **WHEN** a reader opens a course page in English, Russian or Hebrew at 1440 or 390 pixels
- **THEN** the menu shows the five items in order, contains exactly one link to the map, and marks the current page or section with aria-current
- **AND** menu links lead to the pages of the open page's language

#### Scenario: Open a page in the nested mode

- **WHEN** the site is built in the nested mode with the menu row `nested`
- **THEN** the menu has the same items and only the map address differs
