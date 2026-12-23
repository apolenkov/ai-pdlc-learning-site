## MODIFIED Requirements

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

## ADDED Requirements

### Requirement: One course menu with one map link

Каждая публичная страница курса SHALL показывать одно меню из пунктов Map, Intent and plan, Analysis, Reference и Language; на телефоне видны Map, Menu и язык, остальное — внутри Menu. Ссылка на карту в шапке SHALL быть одна; текущая страница SHALL иметь `aria-current="page"`, раздел — `aria-current="location"`.

#### Scenario: Read the menu on three languages

- **WHEN** a reader opens a course page in English, Russian or Hebrew at 1440 or 390 pixels
- **THEN** the menu shows the five items in order, contains exactly one link to the map, and marks the current page or section with aria-current
- **AND** menu links lead to the pages of the open page's language

#### Scenario: Open a page in the nested mode

- **WHEN** the site is built in the nested mode with the menu row `nested`
- **THEN** the menu has the same items and only the map address differs
