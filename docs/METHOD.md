# How it was measured

This page was written before looking at the results of each part. Git keeps the date. What changed later says so, at the end.

## One rule

**A test counts only if it fails without the fix and passes with it.** It is applied to people first, and to an AI model later, by the same program: `src/check.ts`.

## Part 1. People

**Question.** Somebody fixes a bug in a well-known library and adds a test. How often does that test pass without the fix?

**Fixes.** 18 libraries in JavaScript and TypeScript, all MIT and tested with vitest (`study/libraries.ts`, each with the commit up to where it was read). From each one, the 20 most recent changes of the main branch between 1 October and 30 December 2026 that meet all of this:

- its title says that it is a fix (`fix:`, `Fixed…`), and not of the documentation, the types, the build or the tests;
- it touches at least one test file and between 1 and 5 files of source code, 200 lines at most.

`node study/collect.ts` finds them again.

**Left out, each with its reason written down:**

- changes that, without types and comments, leave the same program: no test that runs could notice them;
- changes whose tests belong to several packages;
- versions that could not be installed.

**What is done to each one.** Install the library as it was that day. Run the test files that the fix touched, twice. They must pass. Put the source back as it was before the fix, keep the tests, and run them twice more.

| Answer | When |
|---|---|
| Catches the bug | Some test passes with the fix, and fails without it both times |
| Passes anyway | Everything passes without the fix |
| Does not load | Without the fix the test file does not start, so it says nothing about behaviour |
| Cannot tell | It fails with the fix too, or it changes its mind |

When a test passes anyway, the source files are filled with nonsense and the test runs again. If it still passes, it never read them (it may be testing a compiled copy), and the case counts as *cannot tell* and not as a finding.

**What is counted.** The share is *passes anyway* over *catches* plus *passes anyway* plus *does not load*. Each case that passes anyway is then read, because the program knows that a test passed and not why: the fix may only show in a browser, in another system, or in speed.

**What will lead the report.** The fixes have a fixed order that depends on nothing but their identifiers. If among the first 60 that could be answered 2 or more pass anyway (3%), this number leads. If not, part 2 leads.

**What this cannot say.** These are libraries that take tests seriously, with titles that name their fixes. It says nothing about private code or other languages. Only the test files that the fix touched run: a bug could be noticed by another test.
