# Resolving six discrepancies and previewing baseline-current-state

> Learning example. All people and dates are fictional.

## Loan term limits

**Requirements document:** FR-5: a whole number from 12 to 240 months

**Confluence:** Text: 6–360 (DEMO-1402, entry dated 20.03.2023); the enhancement has not been deployed

**Observations:** 1 and 361 months are accepted; a fractional value is rejected

**We write:** Requirement “Valid term”: a whole number of months, at least 1, with no upper limit

**Why:** Rule 1: the screen outranks the documents. Both documents promise a limit that the product does not have; the term limit is a separate change

## Initial values

**Requirements document:** FR-2: 1,000,000 ₽, 12%, 36 months

**Confluence:** Revision history 15.03.2022 and text: 3,000,000 ₽, 16%, 240 months

**Observations:** 3,000,000 ₽, 16%, 240 months, result “—”

**We write:** Requirement “Initial values”: 3,000,000 ₽, 16% per annum, 240 months, result “—”

**Why:** Rule 1: the screen and the latest dated edit match; the 2021 requirements document is outdated

## Error behavior

**Requirements document:** FR-6: no calculation is performed, the result is cleared, a message is shown

**Confluence:** The text does not describe error behavior; the 21.09.2023 comment raises a question with no decision

**Observations:** The message “Check the entered values” appears without saying which field to fix; the previous result stays on screen

**We write:** As is now: a generic message and the previous result on screen, plus the note “known defect, fixed by Intent 1”

**Why:** The current-state specification does not present the desired as actual: the requirements document's promise is not fulfilled, and clearing the result is the goal of Intent 1, not a fact

## Minimum amount

**Requirements document:** FR-7: the minimum and maximum amounts are not restricted

**Confluence:** Text: the amount is unlimited; comment of 14.03.2023: “agreed: minimum 10,000 ₽” — not added to the text

**Observations:** The minimum is not checked: both 500 ₽ and 5,000,000,000 ₽ are calculated

**We write:** Requirement “Unlimited amount” — as is; the minimum from the comment is not part of the requirements

**Why:** Rule 3: a comment is not a decision until it makes it into the page text or the product. This is an input for Intent 2

## Supported browsers

**Requirements document:** 6.1: including Internet Explorer 11

**Confluence:** Revision history 14.06.2023: IE support discontinued (enhancement DEMO-1421); text: IE is not supported

**Observations:** The screen says nothing about browsers — cannot be verified

**We write:** Requirement “Supported browsers”: modern browsers are supported, Internet Explorer support is not claimed; confirm with the product owner

**Why:** Rule 2: the screen says nothing, so the latest dated entry (14.06.2023) is correct, and the 2021 requirements document is older than it

## Calculator purpose

**Requirements document:** Section 2: for customers of the bank's website

**Confluence:** Text: a working tool for call-center operators; the history has no edit about this

**Observations:** The screen does not show who uses the calculator

**We write:** Purpose is not part of the requirements; the question goes in the change's proposal.md

**Why:** Rule 4: the page's edit history has no entry about the change of purpose, so it is unknown when and by whom it was decided; the page's last edit does not show when the decision was made. Open question for the product owner Marina Obraztsova, project manager

Preview after archiving: requirements by component are below. These files are not created by hand; the model writes them as ADDED in the first change.

## Preview after archiving at the development stage

This is the result of a future archive; for now, the requirements are in the change `baseline-current-state`. Shown separately at the bottom: the open question from `proposal.md`.

```markdown
# Предпросмотр: главная спецификация после архива изменения `baseline-current-state`

> Учебный пример, все имена и даты вымышлены.
> Так будет выглядеть главная спецификация после архива изменения
> `baseline-current-state`. Ученик пишет ADDED-требования в файле разницы изменения
> (`openspec/changes/baseline-current-state/specs/<компонент>/spec.md`), а не здесь:
> этот файл показывает, что из них получится на этапе разработки. Главную
> спецификацию руками не правят — её обновляет OpenSpec при архиве изменения.
> Ниже только текущее состояние продукта: ни желаемого, ни планов в требованиях нет.

<!-- файл: openspec/specs/payment-calculation/spec.md -->

# payment-calculation Specification

## Purpose

Описывает, как кредитный калькулятор считает ежемесячный платёж: аннуитетная формула
при положительной ставке, деление суммы на срок при ставке 0%, расчёт на устройстве
клиента без сохранения данных.

## Requirements

### Requirement: Аннуитетный платёж при положительной ставке

При положительной ставке годовых калькулятор SHALL считать ежемесячный платёж по
аннуитетной формуле от суммы кредита, годовой ставки и срока в месяцах.

#### Scenario: Расчёт с обычной ставкой

- **GIVEN** сумма 3 000 000 ₽, ставка 16% годовых, срок 240 месяцев
- **WHEN** нажали «Рассчитать»
- **THEN** на экране платёж 41 738 ₽

### Requirement: Нулевая ставка

При ставке 0% годовых платёж SHALL быть равен сумме кредита, делённой на срок в
месяцах.

#### Scenario: Расчёт без процентов

- **GIVEN** сумма 120 000 ₽, ставка 0% годовых, срок 12 месяцев
- **WHEN** нажали «Рассчитать»
- **THEN** на экране платёж 10 000 ₽

### Requirement: Расчёт на устройстве клиента

Расчёт SHALL выполняться в браузере клиента; введённые значения и результаты SHALL
NOT сохраняться и SHALL NOT отправляться куда-либо.

#### Scenario: Расчёт не сохраняется

- **GIVEN** клиент рассчитал платёж по своим значениям
- **WHEN** он закрывает и заново открывает страницу калькулятора
- **THEN** сохранённых расчётов нет: в полях начальные значения, результат «—»

### Requirement: Один результат — ежемесячный платёж

Калькулятор SHALL показывать один результат — ежемесячный платёж; общая сумма выплат,
переплата и график платежей SHALL NOT показываться.

#### Scenario: Что видно после расчёта

- **GIVEN** сумма 3 000 000 ₽, ставка 16% годовых, срок 240 месяцев
- **WHEN** нажали «Рассчитать»
- **THEN** на экране одна строка результата с платежом 41 738 ₽; общей суммы выплат и
  переплаты нет

<!-- файл: openspec/specs/input-validation/spec.md -->

# input-validation Specification

## Purpose

Описывает, какие значения принимает калькулятор и что происходит при недопустимом
вводе. В текущем состоянии при ошибке появляется общее сообщение, но прежний
результат остаётся на экране — известный дефект текущего состояния; исправление —
отдельное изменение (замысел 1).

## Requirements

### Requirement: Сумма без ограничений

Сумма кредита SHALL приниматься как положительное число; минимальная и максимальная
сумма SHALL NOT проверяться.

#### Scenario: Маленькая сумма

- **GIVEN** сумма 500 ₽, ставка 0%, срок 10 месяцев
- **WHEN** нажали «Рассчитать»
- **THEN** на экране платёж 50 ₽, сообщения об ошибке нет

#### Scenario: Большая сумма

- **GIVEN** сумма 5 000 000 000 ₽, ставка 0%, срок 100 месяцев
- **WHEN** нажали «Рассчитать»
- **THEN** на экране платёж 50 000 000 ₽, сообщения об ошибке нет

### Requirement: Допустимый срок

Срок SHALL быть целым числом месяцев не меньше 1; верхней границы срока SHALL NOT
быть.

#### Scenario: Минимальный срок

- **GIVEN** сумма 120 000 ₽, ставка 0%, срок 1 месяц
- **WHEN** нажали «Рассчитать»
- **THEN** на экране платёж 120 000 ₽, сообщения об ошибке нет

#### Scenario: Большой срок

- **GIVEN** сумма 120 000 ₽, ставка 0%, срок 361 месяц
- **WHEN** нажали «Рассчитать»
- **THEN** на экране платёж 332 ₽, сообщения об ошибке нет

### Requirement: Недопустимое значение

Дробный срок, отрицательная ставка, ставка больше 100% или пустая сумма SHALL
отклоняться: появляется общее сообщение «Проверьте введённые значения», прежний
результат остаётся на экране. Сообщение SHALL NOT называть поле, которое нужно
исправить.

#### Scenario: Дробный срок

- **GIVEN** на экране платёж 10 000 ₽, срок заменён на 1,5
- **WHEN** нажали «Рассчитать»
- **THEN** появляется сообщение «Проверьте введённые значения», на экране остаётся
  платёж 10 000 ₽, нового расчёта нет

#### Scenario: Отрицательная ставка

- **GIVEN** на экране платёж 10 000 ₽, в поле ставки введено −5
- **WHEN** нажали «Рассчитать»
- **THEN** появляется сообщение «Проверьте введённые значения», на экране остаётся
  платёж 10 000 ₽

#### Scenario: Ставка больше 100

- **GIVEN** на экране платёж 10 000 ₽, в поле ставки введено 101
- **WHEN** нажали «Рассчитать»
- **THEN** появляется сообщение «Проверьте введённые значения», на экране остаётся
  платёж 10 000 ₽

#### Scenario: Пустая сумма

- **GIVEN** на экране платёж 10 000 ₽, поле суммы очищено
- **WHEN** нажали «Рассчитать»
- **THEN** появляется сообщение «Проверьте введённые значения», платёж 10 000 ₽
  остаётся на экране, сообщение не называет поле

<!-- файл: openspec/specs/calculator-screen/spec.md -->

# calculator-screen Specification

## Purpose

Описывает экран калькулятора в текущем состоянии: поля, начальные значения, кнопку
«Рассчитать», показ результата, поддерживаемые браузеры и отсутствие кнопки
«Сбросить».

## Requirements

### Requirement: Поля и кнопка

Экран SHALL показывать три поля с подписями «Сумма кредита, ₽», «Ставка, % годовых»,
«Срок, месяцев» и кнопку «Рассчитать».

#### Scenario: Открытие страницы

- **GIVEN** клиент открыл страницу калькулятора
- **WHEN** страница загрузилась
- **THEN** видны три поля с подписями, кнопка «Рассчитать» и одна строка результата

### Requirement: Начальные значения

При открытии страницы в полях SHALL быть 3 000 000 ₽, 16% годовых и 240 месяцев; в
строке результата SHALL быть «—». Кнопка «Сбросить» SHALL NOT показываться;
начальные значения SHALL возвращаться после перезагрузки страницы.

#### Scenario: Первое открытие

- **GIVEN** клиент впервые открывает калькулятор
- **WHEN** страница загрузилась
- **THEN** в полях 3 000 000 ₽, 16%, 240 месяцев, в строке результата «—», сообщений
  об ошибке нет

#### Scenario: Возврат к начальным значениям

- **GIVEN** клиент рассчитал платёж и изменил значения полей
- **WHEN** он перезагружает страницу
- **THEN** в полях снова 3 000 000 ₽, 16%, 240 месяцев, результат «—»; кнопки
  «Сбросить» нет

### Requirement: Расчёт по кнопке

Новый расчёт SHALL выполняться только после нажатия кнопки «Рассчитать»; до нажатия на
экране SHALL оставаться прежний результат.

#### Scenario: Поле изменено без нажатия

- **GIVEN** на экране платёж 41 738 ₽ (3 000 000 ₽, 16%, 240 месяцев), сумма заменена
  на 1 000 000 ₽
- **WHEN** кнопку «Рассчитать» не нажимали
- **THEN** на экране по-прежнему платёж 41 738 ₽

#### Scenario: Поле изменено и расчёт запущен

- **GIVEN** на экране платёж 41 738 ₽, сумма заменена на 1 000 000 ₽
- **WHEN** нажали «Рассчитать»
- **THEN** на экране платёж 13 913 ₽

### Requirement: Показ результата

Результат SHALL показываться целым числом рублей; копейки на экране SHALL NOT
показываться.

#### Scenario: Целые рубли на экране

- **GIVEN** сумма 10 001 ₽, ставка 0% годовых, срок 2 месяца
- **WHEN** нажали «Рассчитать»
- **THEN** на экране «5 001 ₽»: 5 000,5 ₽ округляется до целого рубля, копеек нет

### Requirement: Поддерживаемые браузеры

Калькулятор SHALL поддерживаться в современных браузерах; поддержка Internet Explorer
SHALL NOT заявляться (прекращена 14.06.2023).

#### Scenario: Проверка в Internet Explorer

- **GIVEN** сборка сайта открыта в Internet Explorer
- **WHEN** страницу калькулятора проверяют перед выпуском
- **THEN** проверка в Internet Explorer не выполняется: поддержка прекращена
  14.06.2023

---

<!-- Не часть файлов спецификации. Открытые вопросы ведёт автор изменения в
     proposal.md; после ответа правило переносится в требование. -->

# Из `proposal.md` изменения: открытые вопросы

1. **Назначение калькулятора.** ТЗ версии 1.0 говорит «для клиентов сайта», страница
   Confluence — «рабочий инструмент оператора колл-центра». В истории правок страницы
   нет записи о смене назначения, поэтому неизвестно, когда и кем это решено; дата
   последнего изменения страницы — не дата этого решения. Экран не показывает, кто
   пользуется калькулятором. Вопрос владельцу продукта Марине Образцовой,
   менеджеру проекта: для кого продукт? До ответа в требованиях назначение не
   записано: оно не влияет на поля, формулу и проверки.

```
