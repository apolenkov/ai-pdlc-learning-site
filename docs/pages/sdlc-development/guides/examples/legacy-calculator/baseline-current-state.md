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
# Preview: main specification after the `baseline-current-state` change is archived

> Learning example. All people and dates are fictional.
> This is how the main specification will look after the `baseline-current-state` change
> is archived. The learner writes ADDED requirements in the delta file of the change
> (`openspec/changes/baseline-current-state/specs/<component>/spec.md`), not here:
> this file shows what they become at the development stage. The main specification
> is not edited by hand: OpenSpec updates it when the change is archived.
> It holds only the current state of the product: no wishes and no plans.

<!-- file: openspec/specs/payment-calculation/spec.md -->

# payment-calculation Specification

## Purpose

Describes how the credit calculator computes the monthly payment: the annuity formula
for a positive rate, the amount divided by the term at a rate of 0%, and calculation on
the customer's device without saving data.

## Requirements

### Requirement: Annuity payment at a positive rate

At a positive annual rate, the calculator SHALL compute the monthly payment with the
annuity formula from the loan amount, the annual rate, and the term in months.

#### Scenario: Calculation at a usual rate

- **GIVEN** the amount is 3,000,000 ₽, the annual rate is 16%, the term is 240 months
- **WHEN** the user clicks “Calculate”
- **THEN** the screen shows a payment of 41,738 ₽

### Requirement: Zero rate

At an annual rate of 0%, the payment SHALL equal the loan amount divided by the term in
months.

#### Scenario: Calculation without interest

- **GIVEN** the amount is 120,000 ₽, the annual rate is 0%, the term is 12 months
- **WHEN** the user clicks “Calculate”
- **THEN** the screen shows a payment of 10,000 ₽

### Requirement: Calculation on the customer's device

The calculation SHALL run in the customer's browser; the entered values and the results
SHALL NOT be saved and SHALL NOT be sent anywhere.

#### Scenario: The calculation is not saved

- **GIVEN** the customer has calculated a payment for their own values
- **WHEN** they close the calculator page and open it again
- **THEN** there are no saved calculations: the fields hold the initial values, the result is “—”

### Requirement: One result — the monthly payment

The calculator SHALL show one result, the monthly payment; the total paid, the
overpayment, and the payment schedule SHALL NOT be shown.

#### Scenario: What is visible after the calculation

- **GIVEN** the amount is 3,000,000 ₽, the annual rate is 16%, the term is 240 months
- **WHEN** the user clicks “Calculate”
- **THEN** the screen shows one result line with a payment of 41,738 ₽; there is no total
  paid and no overpayment

<!-- file: openspec/specs/input-validation/spec.md -->

# input-validation Specification

## Purpose

Describes which values the calculator accepts and what happens on invalid input. In the
current state, an error brings up a generic message, but the previous result stays on
the screen. This is a known defect of the current state; the fix is a separate change
(intent 1).

## Requirements

### Requirement: Unlimited amount

The loan amount SHALL be accepted as a positive number; the minimum and maximum amount
SHALL NOT be checked.

#### Scenario: Small amount

- **GIVEN** the amount is 500 ₽, the rate is 0%, the term is 10 months
- **WHEN** the user clicks “Calculate”
- **THEN** the screen shows a payment of 50 ₽ and no error message

#### Scenario: Large amount

- **GIVEN** the amount is 5,000,000,000 ₽, the rate is 0%, the term is 100 months
- **WHEN** the user clicks “Calculate”
- **THEN** the screen shows a payment of 50,000,000 ₽ and no error message

### Requirement: Valid term

The term SHALL be a whole number of months, at least 1; there SHALL NOT be an upper limit
for the term.

#### Scenario: Minimum term

- **GIVEN** the amount is 120,000 ₽, the rate is 0%, the term is 1 month
- **WHEN** the user clicks “Calculate”
- **THEN** the screen shows a payment of 120,000 ₽ and no error message

#### Scenario: Long term

- **GIVEN** the amount is 120,000 ₽, the rate is 0%, the term is 361 months
- **WHEN** the user clicks “Calculate”
- **THEN** the screen shows a payment of 332 ₽ and no error message

### Requirement: Invalid value

A fractional term, a negative rate, a rate above 100%, or an empty amount SHALL be
rejected: the generic message “Check the entered values” appears, and the previous
result stays on the screen. The message SHALL NOT name the field that needs
correction.

#### Scenario: Fractional term

- **GIVEN** the screen shows a payment of 10,000 ₽, the term is replaced with 1.5
- **WHEN** the user clicks “Calculate”
- **THEN** the message “Check the entered values” appears, the screen keeps the
  payment of 10,000 ₽, and there is no new calculation

#### Scenario: Negative rate

- **GIVEN** the screen shows a payment of 10,000 ₽, −5 is entered in the rate field
- **WHEN** the user clicks “Calculate”
- **THEN** the message “Check the entered values” appears, the screen keeps the
  payment of 10,000 ₽

#### Scenario: Rate above 100

- **GIVEN** the screen shows a payment of 10,000 ₽, 101 is entered in the rate field
- **WHEN** the user clicks “Calculate”
- **THEN** the message “Check the entered values” appears, the screen keeps the
  payment of 10,000 ₽

#### Scenario: Empty amount

- **GIVEN** the screen shows a payment of 10,000 ₽, the amount field is cleared
- **WHEN** the user clicks “Calculate”
- **THEN** the message “Check the entered values” appears, the payment of 10,000 ₽
  stays on the screen, and the message does not name the field

<!-- file: openspec/specs/calculator-screen/spec.md -->

# calculator-screen Specification

## Purpose

Describes the calculator screen in its current state: the fields, the initial values,
the “Calculate” button, the result line, the supported browsers, and the missing
“Reset” button.

## Requirements

### Requirement: Fields and button

The screen SHALL show three fields labelled “Loan amount, ₽”, “Annual rate, %”, and
“Term, months”, and a “Calculate” button.

#### Scenario: Opening the page

- **GIVEN** the customer has opened the calculator page
- **WHEN** the page has loaded
- **THEN** three labelled fields, the “Calculate” button, and one result line are visible

### Requirement: Initial values

When the page opens, the fields SHALL hold 3,000,000 ₽, 16% per annum, and 240 months; the
result line SHALL show “—”. A “Reset” button SHALL NOT be shown; the initial values
SHALL return after the page is reloaded.

#### Scenario: First opening

- **GIVEN** the customer opens the calculator for the first time
- **WHEN** the page has loaded
- **THEN** the fields hold 3,000,000 ₽, 16%, 240 months, the result line shows “—”, and
  there are no error messages

#### Scenario: Return to the initial values

- **GIVEN** the customer has calculated a payment and changed the fields
- **WHEN** they reload the page
- **THEN** the fields hold 3,000,000 ₽, 16%, 240 months again, the result is “—”; there is
  no “Reset” button

### Requirement: Calculation on click

A new calculation SHALL run only after the “Calculate” button is clicked; until then the
previous result SHALL stay on the screen.

#### Scenario: A field is changed without a click

- **GIVEN** the screen shows a payment of 41,738 ₽ (3,000,000 ₽, 16%, 240 months), the amount
  is replaced with 1,000,000 ₽
- **WHEN** the “Calculate” button has not been clicked
- **THEN** the screen still shows a payment of 41,738 ₽

#### Scenario: A field is changed and the calculation is run

- **GIVEN** the screen shows a payment of 41,738 ₽, the amount is replaced with 1,000,000 ₽
- **WHEN** the user clicks “Calculate”
- **THEN** the screen shows a payment of 13,913 ₽

### Requirement: Displaying the result

The result SHALL be shown as a whole number of rubles; kopecks SHALL NOT be shown on the
screen.

#### Scenario: Whole rubles on the screen

- **GIVEN** the amount is 10,001 ₽, the annual rate is 0%, the term is 2 months
- **WHEN** the user clicks “Calculate”
- **THEN** the screen shows “5,001 ₽”: 5,000.5 ₽ is rounded to a whole ruble, no kopecks

### Requirement: Supported browsers

The calculator SHALL be supported in modern browsers; support for Internet Explorer
SHALL NOT be claimed (discontinued 14.06.2023).

#### Scenario: Check in Internet Explorer

- **GIVEN** the site build is open in Internet Explorer
- **WHEN** the calculator page is checked before a release
- **THEN** no check is done in Internet Explorer: support was discontinued
  14.06.2023

---

<!-- Not part of the specification files. The author of the change keeps open questions in
     proposal.md; once answered, the rule moves to a requirement. -->

# From `proposal.md` of the change: open questions

1. **Purpose of the calculator.** The requirements document, version 1.0, says “for customers
   of the website”; the Confluence page says “a working tool for call-center operators”. The
   edit history of the page has no entry about a change of purpose, so it is unknown when and
   by whom it was decided; the date of the last edit is not the date of that decision. The
   screen does not show who uses the calculator. Question for the product owner Marina
   Obraztsova, project manager: who is the product for? Until there is an answer, the purpose
   is not in the requirements: it does not affect the fields, the formula, or the checks.
```
