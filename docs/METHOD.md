# How it was measured

This page was written before looking at the results of each part. Git keeps the date. What changed later says so, at the end.

## One rule

**A test counts only if it fails without the fix and passes with it.** It is applied to people first, and to an AI model later, by the same program: `src/check.ts`.

## Part 1. People

**Question.** Somebody fixes a bug in a well-known library and adds a test. How often does that test pass without the fix?

**Fixes.** 17 libraries in JavaScript and TypeScript, all MIT and tested with vitest (`study/libraries.ts`, each with the commit up to where it was read). From each one, the 20 most recent changes of the main branch between 1 October and 30 December 2026 that meet all of this:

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
| Catches the bug | Some test passes with the fix and fails without it, both times. Others may be broken for reasons of their own |
| Passes anyway | Everything passes without the fix |
| Does not load | Without the fix the test file does not start, so it says nothing about behaviour |
| Cannot tell | It fails with the fix too, or it changes its mind |

When a test passes anyway, the source files are filled with nonsense and the test runs again. If it still passes, it never read them (it may be testing a compiled copy), and the case counts as *cannot tell* and not as a finding.

**What is counted.** The share is *passes anyway* over *catches* plus *passes anyway* plus *does not load*. Each case that passes anyway is then read, because the program knows that a test passed and not why: the fix may only show in a browser, in another system, or in speed.

**What will lead the report.** The fixes have a fixed order that depends on nothing but their identifiers. If among the first 60 that could be answered 2 or more pass anyway (3%), this number leads. If not, part 2 leads.

**What this cannot say.** These are libraries that take tests seriously, with titles that name their fixes. It says nothing about private code or other languages. Only the test files that the fix touched run: a bug could be noticed by another test.

## Part 2. Where each bug came from

Part 3 needs bugs whose origin is known. `study/trace.ts` asks git who wrote the lines that a fix replaced, looking through changes that only format or move code. That gives suspects and proves nothing. `study/origins.ts` then takes the test of the fix to three versions:

| Version | It broke something | It arrived broken |
|---|---|---|
| Before the suspect | passes | fails in another way, because what it tests did not exist |
| The suspect | fails | fails |
| The suspect, with the fix | passes | passes |

Old versions of a library used other tools, and many cannot be installed today. So the tools, the settings and the test stay as they are in the fix, and only the source code goes back in time. If the test file does not run like that, it is tried once more with the test file of that day and only the new lines on top.

If the test fails in the same way before the suspect, the bug is older and the suspect is innocent. Only changes of up to 5 files and 200 lines count, which somebody could review. The two kinds are always counted apart.

The pool is every fix of the window that meets the conditions of part 1, up to 100 per library: 1,091.

## What changed, and when

Everything below was decided on 31 December 2026, during trials with a few libraries, before the full run of part 1 and before any run with a model.

- es-toolkit, shiki, tiptap and nitro left the list: the first could not be installed, and the others need the whole project built before each test. None left because of its results. recharts and Solid took two of the free places. Effect was tried and left out too, because none of its versions could be installed.
- At first one broken test discarded the whole file. Now tests are compared one by one, because many files hold a test that needs a browser.
- The first idea of part 2 accepted only changes that broke something that worked. In the first trial that was 5 of 95 bugs: most arrive together with new code. The second kind was added then.
- Part 2 also tried to install the whole old version when today's tools could not run the test. None of the first 21 origins came from there, and one version installed over another broke the ones that followed. That way was removed and part 2 ran again from the start.
- Part 2 stops in a library after proving 8 origins, because part 3 takes at most 5 from each. The bugs are looked at in the order of their identifiers.
