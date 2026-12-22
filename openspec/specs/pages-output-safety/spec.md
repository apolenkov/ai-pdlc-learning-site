# pages-output-safety Specification

## Purpose

Требования к безопасности каталога результата сборки: физическая проверка пути до рекурсивного удаления и записи, без следования symlink.

## Requirements

### Requirement: Validate output before recursive deletion

Сборщик SHALL до рекурсивного удаления или создания output проверить, что путь
является строгим физическим потомком разрешённого dist/, .cache/ или системного
временного каталога. Существующие компоненты между output и доверенной границей
SHALL NOT быть symlink, включая конечный компонент. Отсутствующие компоненты SHALL
разрешаться через ближайшего существующего родителя. Ошибки файловой системы,
кроме отсутствующего компонента, SHALL прекращать операцию.

#### Scenario: Parent symlink points at an external directory

- **GIVEN** синтетический внешний каталог site содержит marker.txt, а разрешённый
  output проходит через родительский symlink на этот каталог
- **WHEN** вызывается настоящий сборщик
- **THEN** сборщик отклоняет output до удаления или записи
- **AND** marker.txt сохраняет исходное содержимое

#### Scenario: Create a new directory under an allowed physical root

- **GIVEN** разрешённый output не существует и его существующие компоненты не symlink
- **WHEN** проверяется output
- **THEN** проверка допускает строгий физически вложенный путь

Проверка выполняется перед операцией; атомарная защита от конкурентной подмены
родителей между проверкой и удалением не входит в это требование.

### Requirement: Published pages use only public addresses

The built site SHALL reference the course and its example repositories only through public addresses:
`github.com/apolenkov/<repository>` for the course repository and the six sample repositories, and
`apolenkov.github.io/ai-pdlc-learning-site/` for the site. The pre-rename repository address stays allowed
where GitHub redirects it. Corporate hosts and any other route of the owner's account SHALL NOT appear in
the output.

#### Scenario: Example repository link

- **WHEN** a page links an example repository
- **THEN** the link points to `https://github.com/apolenkov/<repository>` and the build check accepts it

#### Scenario: Private owner route

- **WHEN** a page references another repository of the owner's account or a corporate host
- **THEN** the build check lists the page as an offender and the test fails
