# Calculation sheet

Owner: Chengye. The working copy lives in Google Sheets (linked below). Export it to `docs/calculation-sheet.xlsx` at each milestone.

Build it from `docs/spec.md` alone, without reading the engine code. It's our independent check: every saved scenario in `planner/src/scenarios/` must match it to 4 decimal places.

## Draft scenario references for #61

`docs/scenario-calculations.csv` contains both the illustrative worked-example set and the snapshot-based set. Open it in Excel or Google Sheets to inspect the inputs, formulas and expected answers. It is not an engine-generated answer sheet. Blank entrance fees in the snapshot set mean unknown, not zero. `planner/src/scenarios/README.md` explains the assumptions and maps every JSON to its CSV row.

The exported workbook, `docs/calculation-sheet.xlsx`, is supporting evidence. `planner/src/engine/sheet.test.js` checks the engine against both files.

The workbook's snapshot fingerprint (**Snapshot 13 Dec** B6) is for the snapshot file as it was before 25 Dec, in commit `82102e5`. Since then only a team member's name has changed in that file. No market figure has.

The CSV adds the missing worked-example settlement calculations, `dailyRange`, `liquidationRate`, `liquidationPenalty` and explicit constant-funding assumptions for the mark-shock presets.

Sheet link:
https://docs.google.com/spreadsheets/d/1hKzgypk346fkBldcYjU0gumYswiV3XiD/edit?usp=sharing&ouid=113482858327847924000&rtpof=true&sd=true
