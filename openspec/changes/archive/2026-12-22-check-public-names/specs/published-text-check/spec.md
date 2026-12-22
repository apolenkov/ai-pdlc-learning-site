## ADDED Requirements

### Requirement: The open repository carries no private tracker numbers, names or local paths

`npm test` SHALL проверять путь и текст каждого файла, который отслеживает Git, и падать на номере задачи или решения из закрытого трекера, на имени закрытого репозитория и на пути рабочей машины. Файлы, где имя пока нужно, SHALL быть перечислены с причиной рядом с проверкой, в `scripts/gates/public-names.ts`. Исключение SHALL действовать только на имя: номер задачи и локальный путь в таком файле остаются ошибкой.

#### Scenario: A tracker number in any case

- **WHEN** номер задачи записан заглавными или строчными буквами, в тексте или внутри пути к файлу
- **THEN** проверка падает и называет файл и правило

#### Scenario: An ordinary word with a number

- **WHEN** в тексте есть слово вроде `microtask-1`
- **THEN** проверка проходит

#### Scenario: An exception that is no longer needed

- **WHEN** файл из списка исключений удалён или больше не содержит имени
- **THEN** проверка падает и просит убрать файл из списка
