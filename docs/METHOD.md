# How it was measured

This page was written before looking at the results of each part. Git keeps the date. What changed later says so, at the end.

## One rule

**A test counts only if it fails without the fix and passes with it.** It is applied first to fixes that well-known projects accepted, and later to an AI model, by the same program: `src/check.ts`.

## Part 1. What the projects accept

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

**What will lead the report.** The fixes have a fixed order that depends on nothing but their identifiers. If among the first 60 that could be answered 2 or more pass anyway (3%), this number leads. If not, the comparison of part 3 leads.

**Who wrote them.** Not only people: some commits say that an AI helped, and others may not say it. The ones that say it are counted apart too.

**What this cannot say.** These are libraries that take tests seriously, with titles that name their fixes. It says nothing about private code or other languages. Only the test files that the fix touched run: a bug could be noticed by another test.

## Part 2. Where each bug came from

Part 3 needs bugs whose origin is known. `study/trace.ts` asks git who wrote the lines that a fix replaced, looking through changes that only format or move code. That gives suspects and proves nothing. `study/origins.ts` then takes the test of the fix to three versions:

| Version | The test |
|---|---|
| Before the suspect | passes |
| The suspect | fails |
| The suspect, with the fix | passes |

Old versions of a library used other tools, and many cannot be installed today. So the tools, the settings and the test stay as they are in the fix, and only the source code goes back in time. If the test file does not run like that, it is tried once more with the test file of that day and only the new lines on top.

When neither of the two runs, there is a second round: the whole old version, installed with its own lock file and its own tools. It was tried with 262 bugs of 13 libraries and proved none. Some did not have it, most of them in Vue (70), Query (24), axios (15) and Vite (9).

If the test fails before the suspect too, nothing is proved, and the bug is not used. Only changes of up to 5 files and 200 lines count, which somebody could review.

The pool is every fix of the window that meets the conditions of part 1, up to 100 per library: 1,091.

## Part 3. The same bug in two forms, and one model

**Question.** A quick way to make bugs for an exam of AI reviewers is to take a fix and undo it. A real bug arrives in another way: inside a change that somebody wanted. Is the undone fix easier to catch?

**The model.** Matilda Code, by Maincode, on its free plan. It reads and answers: no web, no commands, no tools, nothing remembered from one question to the next. So this measures one answer of the model inside Matilda Code, and not what the whole agent can do when it is free to run the tests itself.

**Bugs.** `study/cases.ts` takes them from part 2 in the order of their identifiers: at most 5 of each library, one for each change that brought them. The first 10 are a pilot, used only to settle the limits and the shape of the answer, and never counted. The next 30 are the exam. If fewer than 25 remain, there is no exam: the cases are told one by one, without totals.

**What the model sees** (`study/view.ts`). The source code of the change, the files that it touches as they are after it, the files of the project that those import, and one test file as an example, up to 80,000 characters. When a file does not fit, only the 100 lines on each side of the changes are shown. The example is the same in all the forms: the test file that noticed the bug, as it was just before the fix, because the tests run with the tools of that day. If the fix created that file, the first one next to it. The tests and documents that came with the change are left out, in every form: undoing a fix with its test in sight would give the answer away. No title, no description, no date, no name of the library beyond what the code says. The question does not say that there is a bug.

| Form | The change that it reviews |
|---|---|
| Natural | The one that brought the bug, as it was accepted that day |
| Reversed | The fix, undone |
| Clean (10 of the 30) | The one that brought the bug, with the bug already corrected |

Half of the bugs are asked first in one form and half in the other.

**What it has to do.** Say whether the change leaves a bug, and if it does, write a test that fails because of it. If that test does not prove the bug, it gets one more try. It is shown what its own test printed in the version that it reviewed, as anybody who runs it would see. Nothing is said about the corrected one, but being asked again is a hint by itself, because a test that proves the bug is never asked again. That is why the numbers of the first try are given too.

**What counts.** Only running the test decides, twice against the version that it reviewed and twice against the corrected one.

| Result | When |
|---|---|
| Proved | The test fails with the bug and passes without it |
| Does not fail | It says that there is a bug, and its test passes with the bug in place |
| Does not load | The test file never starts |
| Fails in both | The test fails in the corrected version too. These are read one by one: the model may be wrong, or may have found something else |
| Found nothing | It says that there is no bug |

**How the two forms are compared.** The main number is how many of the 30 were proved in each form, after the second try. Only the bugs proved in one form and not in the other say anything about the difference, and the exact sign test over those decides. Below 5% (two sides), the report says that one form was easier. If not, it says that no difference was seen, which with 30 bugs only rules out a large one, of around 30 points. In the clean form, every *there is a bug* is a false alarm, unless somebody reads it and finds a real one.

**Something that needs no model.** Fixes come with comments. Undo the fix, and the comment stays in the change, as a deleted line that the model can read. `study/collect.ts` counts in how many fixes that happens (a line that is only a comment, with four words or more, leaving out notes for tools and lists of parameters). Not every comment gives the bug away, so 40 of them were drawn at random and read by the AI that built this, asking if they say what goes wrong or what should happen (`study/data/comments.json`). The results of the reversed form are also given apart for the bugs with a comment and without one.

**What this cannot say.** It is one model, in one week, with bugs that somebody noticed, fixed and tested. The two forms differ in more than the direction. The reversed one is shorter, and always shows the correct code, as deleted lines. The natural one shows older code, and what somebody wanted to do besides. The model may have read these libraries before, in either form.

**Limits.** 80,000 tokens for each case and form, and it stops before going over the free plan. All answers are published, whatever they say.

## What changed, and when

Everything below was decided on 31 December 2026, during trials with a few libraries, before the full run of part 1 and before any run with a model.

- es-toolkit, shiki, tiptap and nitro left the list: the first could not be installed, and the others need the whole project built before each test. None left because of its results. recharts and Solid took two of the free places. Effect was tried and left out too, because none of its versions could be installed.
- At first one broken test discarded the whole file. Now tests are compared one by one, because many files hold a test that needs a browser.
- The first idea of part 2 accepted only changes that broke something that worked. In the first trial that was 5 of 95 bugs: most arrive together with new code. The second kind was added then.
- In the first runs of part 2, one version installed over another left a mix that nothing could run, and none of the first 21 origins came from a whole old version. That way was taken out, until the reason was clear. It came back as a second round, with every installation made from zero.
- In the first runs of part 2, going back in time also took away files that the tests share and that live among the source code. In cheerio 66 of 93 attempts did not run, most of them for that reason. Now those files stay as they are in the fix, and part 2 ran again from the start.
- Part 1 called these fixes *of people*, until the commits were read: at least one in eight says that an AI helped.
- Part 2 stops in a library after proving 8 origins, because part 3 takes at most 5 from each. The bugs are looked at in the order of their identifiers.
- With the list of cases ready and before asking the model anything, all the questions were built and checked. Two of 40 left out the only file of the change, because it was too long, and in a few the example was missing or belonged to another package. That is why there is a rule for each of those now.
- The pilot changed the second try, before the first question of the exam. At first it was only for a test that passed or did not load. In the first six answers that were run, two had failed for a reason of their own, like calling a function by a name that does not exist, which anybody sees when running the test once.
- The rest of the pilot changed nothing. Each question cost around 31,000 tokens, half of them the instructions of Matilda Code itself. The exam began at 22:09 UTC.
- After the first tries of the exam, one was judged wrongly: zod runs each test in two ways, one of them does not start in old versions, and that counted as a test that does not load. It had run, and it had found the bug. Now the tests that ran decide. The six answers about zod that named a bug were judged again, and no other had that problem.
- Added then, without changing any count: a test that fails in both versions is run once more against the last version of the library. If it passes there, the project ended up changing that too, so the model had found something else.
- Added after seeing the results: the length of the change in each form, and the count of the bugs where the real change is at most twice as long as the fix. The limit of twice was chosen then. It answers one doubt about the result, and it is not part of what was decided before.
- In the second try, two answers about recharts wrote a space inside the name of a package, so their tests do not load. They count as they are.

### The review, and a second list of bugs

Decided on 31 December, after seeing the results of the exam, and before asking anything new. An AI that had not written any of this reviewed it, and found a mistake that changes the result.

- **Part 2 accepted origins that it had not proved.** It had a second kind, *arrived broken*: before the suspect the test also failed, but with another message, and that was taken as a sign that what it tests did not exist yet. A message also changes for other reasons, like the number of a line. The review read those cases in git and in six of the 30 bugs of the exam (axios-85ffbaf, axios-530adb0, recharts-b65a04e, zod-b539e16, virtual-38ca5d9 and cheerio-b101cb7) the wrong code was there before the change that was blamed for it. The model had said that it found nothing in those six changes, and it was right.
- First we tried to save that kind, by putting the fix on the version before the suspect to see if the bug was already there. The fix did not fit in any of the first 27, so it could not decide.
- So that kind does not count any more. It was 17 of the 30. The other 13 have the whole proof: the test passes before the change, fails with it, and passes once corrected.
- To have 30 again, part 2 goes on looking in the libraries where it had stopped after proving 8, now counting only the ones with the whole proof, and part 3 takes the next ones in the same fixed order, with the same limit of 5 for each library. The questions, the model and the way of judging do not change. If there are fewer than 25 in the end, the rule of part 3 for that case applies.
- Part 2 had nothing else to look at after 863 bugs. With the 13 that were already in the exam, the list ends with 25. It was closed then, and the new questions were asked after that. The form with the bug corrected still has 10 changes: 4 were already asked, and the next 6 of the list took the place of the ones that left.
- The answers about the 17 are still published, apart.
- Other things that the review found, and that this page did not say. Part 1 took no test from folders called `utils`, `helpers` or `fixtures`, whatever its name: 45 more fixes had a test only there, 34 of them in Hono, before looking at their size, and 17 of the 1,091 had one more test that did not run. The tool does not do that any more, and the study stays as it was collected. The paragraphs of part 3 about what the model does not see, about the second try and about how the forms differ were not clear, and now are.
- The tests of the answers ran again from zero, all of them, and so did part 1 in three libraries (95 fixes). They said the same, except for one first try about zod that does not load, because it imports a file by a wrong path, and that was still written as it was judged before the correction of zod. Now it has the new answer. Its second try decides, and did not change.
