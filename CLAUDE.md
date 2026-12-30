# Pibbolo

Solo virtual pet game in the browser. The full plan is imported here:

@PLAN.md

## How we work

1. **Read first.** Read these rules and `PLAN.md` before any work.
2. **Confirm once, at the start.** List everything that will be done, which files change and the expected result. After the user says yes, do it all without asking at every step. If something not on the list comes up, stop and ask.
3. **The baseline is locked.** The baseline is Vue 3, TypeScript, Vite, Vitest, `localStorage` and GitHub Pages. It can change, but only after a **BIG WARNING** that says what breaks and what must be rewritten, and a clear yes from the user.
4. **Report every change.** Say what changed, in which file, and why.
5. **Review at the end.** Compare what was expected with what really happened, say what was tested and what wasn't, and tell the user what to look at.
6. **Keep the rules and docs up to date.** If a decision changes, show the new wording, get a yes, then update them.
7. **Document the code.** Every file starts with a comment that says what it does. Every function has a comment that says what it does and how to use it. Tricky lines get a comment that says why. `README.md` explains how to run, test and use the project, and is updated together with the code.

## Files

- `PLAN.md` is the master copy. If files disagree, it wins.
- `design/design.html` is the master design: pixel art, colors, fonts, buttons and screens. Reuse its sprite data and CSS in the game. The PNG files beside it are pictures of the same page, except `use-cases.png`, which is the use case diagram.
- `Pibbolo-Design.docx` and `Pibbolo-Design.xlsx` are copies for people. When a decision changes, update `PLAN.md` first, then say that these two are out of date.
- The user tracks progress in the Tasks sheet of the workbook. Don't overwrite their Status values.

## Rules

- Build only V1, in the order of section 7. No login, cloud or sync code until the user asks for V2.
- `src/game.ts` stays free of browser and Vue code. Only `src/save.ts` touches storage.
- Every rule in `game.ts` has a test. Pass the current time in as a value, never read the clock inside a rule.
- All art and creature designs are original. Never copy Tamagotchi characters, names or art.
