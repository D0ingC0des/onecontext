# Writing standards that agents find

Agents only follow a rule if their search returns it. These practices come from measuring searches on this project's datapacks.

## The style guide

One row per rule in `context/STYLE_GUIDE.md`:

| Id | Rule | ADR | Question |
|---|---|---|---|
| R01 | API errors are always `{ code, message }` | ADR-001 | How must the API return errors? |

- **Id:** short and stable. Agents, reviews and memories quote it.
- **Rule:** one sentence that can be checked.
- **ADR:** the decision behind it.
- **Question:** what an agent would ask before writing that code. `upload` turns each one into a section of `FAQ.md`.

You can add columns, such as "Check". Keep the names `Id`, `Rule`, `ADR` and `Question`, because the FAQ generator reads them.

## Decisions

One file per decision in `context/adr/`, with Context, Decision and Consequences. Put the rule id in the title and the decision in
one or two sentences. Say how it is checked: a lint rule, a test or a review.

## What makes a search score higher

- **A section title equal to the question.** Adding the FAQ took "How must the API return errors?" from 0.738 (mid) to 0.811 (high).
- **A short document title.** Meko puts it in front of every passage. A long title lowered the same search to 0.766, and
  "Team FAQ" raised it to 0.843.
- **One question per search.** A query listing five topics matches none of them well, so the protocol asks for one short question
  per topic.

Adding a "Typical questions" line inside an ADR did not change the score.

A *mid* score does not always mean something is missing. In our datapacks the right decision was usually the first result, with a
score between 0.66 and 0.74. Read the search log before writing more.

## Which rules are worth writing

The benefit is largest for choices nobody can guess: hook order, error codes, how booleans are sent. Rules that a careful agent
already follows cost a search and change little. The [benchmark](benchmark.md) shows both cases.

## Keeping it clean

- Change the guide, then run `upload`. Do not edit the datapack by hand.
- Use LF line endings. CRLF changes the file's hash and uploads it again. This repository forces LF in `.gitattributes`.
- Review memories from time to time. A note about a discarded attempt reads like a team decision to the next agent.
