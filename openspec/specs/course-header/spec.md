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
- **THEN** карточка называет, что нужно для урока, а обе ссылки назад в уроке ведут на четвёртую подготовку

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

Каждая публичная страница курса SHALL показывать одно меню из пунктов Map, Stages, Reference и Language; на телефоне видны Map, Menu и язык, остальное — внутри Menu. Ссылка на карту в шапке SHALL быть одна; текущая страница SHALL иметь `aria-current="page"`, раздел или курс вокруг урока — `aria-current="location"`, пункт Stages на страницах этапов — `aria-current="true"`.

#### Scenario: Read the menu on three languages

- **WHEN** a reader opens a course page in English, Russian or Hebrew at 1440 or 390 pixels
- **THEN** the menu shows the four items in order, contains exactly one link to the map, and marks the current page or section with aria-current
- **AND** menu links lead to the pages of the open page's language

#### Scenario: Open a page in the nested mode

- **WHEN** the site is built in the nested mode with the menu row `nested`
- **THEN** the menu has the same items and only the addresses of the map and the reference differ

### Requirement: Stages list with two parts of each stage

Пункт Stages SHALL открывать список: подготовка и семь этапов. У каждого этапа SHALL быть две одинаковые ссылки — Learning («Обучение») и Maturity level («Уровень зрелости»), обе на существующие страницы. У подготовки ссылка одна — на `guides/preparation.html`. Рядом с названием SHALL стоять число уроков или шагов цифрой, одинаково на трёх языках. Меню, главная, страницы зрелости и путь по сайту SHALL брать этапы из одного файла данных. Нажатие в любом месте строки этапа вне ссылки Maturity level SHALL открывать Learning этого этапа.

#### Scenario: Open a part of any stage

- **WHEN** читатель открывает Stages на компьютере или Menu на телефоне и выбирает часть этапа
- **THEN** открывается страница этой части на языке текущей страницы

#### Scenario: See the current stage

- **WHEN** список открыт на странице этапа, его уроке или его карте зрелости
- **THEN** строка этапа и открытая часть отмечены, а отмеченная ссылка в списке одна

#### Scenario: Use the list with a keyboard

- **WHEN** читатель открывает список клавишей Enter и нажимает Escape
- **THEN** список закрывается, фокус возвращается на кнопку, а Tab в открытом списке идёт по ссылкам сверху вниз

### Requirement: Switch between learning and maturity level

Каждая страница этапа SHALL показывать над заголовком переключатель из двух ссылок: Learning и Maturity level; открытая часть отмечена. Других ссылок между обучением этапа и его картой зрелости SHALL NOT быть ни на странице обучения, ни на карте. На телефоне урок внутри курса SHALL открываться без переключателя.

#### Scenario: Compare the team with the levels of a stage

- **WHEN** читатель на странице обучения этапа выбирает Maturity level
- **THEN** открывается карта зрелости того же этапа, и тот же переключатель ведёт обратно

#### Scenario: Read the switch with large text

- **WHEN** ширина экрана 360 px, а размер текста 160 %
- **THEN** ссылки стоят одна под другой, слова не разорваны

### Requirement: The route strip shows one part of the course

Полоса сверху урока SHALL показывать только его часть курса: четыре урока подготовки или шаги своего этапа. Счёт пройденного SHALL идти по этой части. Ниже 1024 px SHALL быть видны название этапа — ссылка на его страницу, где она есть, — и полное название урока без обрезки; якорь SHALL останавливаться ниже полосы и тогда, когда крупный текст делает её выше.

#### Scenario: Read the strip of a lesson of the preparation

- **WHEN** открыт урок подготовки
- **THEN** в полосе четыре знака подготовки и «0 из 4», шагов этапа нет

#### Scenario: Read the strip of a step

- **WHEN** открыт шаг этапа «Анализ требований»
- **THEN** в полосе шаги этого этапа и «0 из 6», уроков подготовки нет; стрелка назад на первом шаге ведёт в последний урок подготовки

### Requirement: Path names the stage

Путь по сайту SHALL вести от «All stages» («Все этапы») через этап к странице: у урока второе звено — этап или подготовка со ссылкой на страницу обучения, последнее — урок. На карте зрелости после первого звена SHALL стоять «Уровень зрелости: <этап>» без ссылки на обучение. Всё, кроме текущей страницы, SHALL быть ссылкой. У примера урока путь SHALL продолжать путь этого урока названием примера, а единственная кнопка под примером SHALL вести в тот же урок — первый по маршруту из ссылающихся на пример.

#### Scenario: Return from an example

- **WHEN** открыт пример, на который ссылается урок
- **THEN** путь и кнопка под примером ведут в этот урок

#### Scenario: Read the path of a lesson

- **WHEN** открыт урок курса «Намерение и план»
- **THEN** путь: «Все этапы», «Намерение и план», шаг и название урока
