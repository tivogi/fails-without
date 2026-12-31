# fails-without

A test only counts if it fails without the fix. This tool checks that for you, and the study behind it takes the same rule to 1,091 fixes of 17 well-known libraries, and to the exams that say how good an AI is at finding bugs.

```
npx github:tivogi/fails-without --test "npm test"
```

```
The test does not catch the bug.
The tests pass without the fix.

Undo the fix by hand and change the test until it fails. Then bring the fix back.
```

It takes your fix out, keeps your test, runs it again, and leaves your files as they were. It works with any language that has git and a command to run its tests.

## Use it

`{tests}` becomes the test files of your change. With `{report}`, a path for a JUnit report, it compares test by test and names the one that catches the bug.

| Language | Command |
|---|---|
| JavaScript | `--test "npx vitest run {tests}"` |
| Python | `--test "pytest {tests} --junitxml={report}"` |
| Go | `--test "go test ./..."` |
| C++ | `--build "cmake --build build" --test "ctest --test-dir build"` |

In every pull request, with GitHub Actions:

```yaml
- uses: actions/checkout@v7
  with: { fetch-depth: 0 }
- run: npm ci
- uses: tivogi/fails-without@v1
  with: { test: 'npx vitest run {tests}' }
```

It ends with 0 if the test catches the bug, 1 if it does not, and 2 if it could not find out. `fails-without --help` has the rest.

## What the study found

**The tests of these libraries do their job.** Of 1,091 fixes, 874 gave a clear answer, and in 868 the test fails without the fix. Five pass anyway: three of those bugs only exist on Windows and one only in Safari, and the study ran on Linux. The fifth fix moved a warning, and its test did not see the difference. One more does not even start.

**Undoing a fix is not the same as the bug that people met.** Some exams for AI reviewers make their bugs that way ([Sevra-Bench](https://arxiv.org/abs/2606.13757) says so: `git apply -R`). But the fix usually came with a comment, and undoing it leaves the comment in the change, as a deleted line that the model can read. That happens in 577 of 868. We read 40 of them, drawn at random: 30 say what goes wrong or what should happen.

## How it works

```mermaid
flowchart LR
  H[History of 17 libraries] --> C[collect<br/>1,091 fixes]
  C --> P[people<br/>does each test fail<br/>without its fix?]
  P --> O[origins<br/>which change brought<br/>the bug? run and see]
  O --> K[cases<br/>closed list]
  P & O & K --> R[report] --> W[Page and README]
```

The tool and the study share one piece, `src/check.ts`. It works in place, on a repository without pending changes, and puts everything back even if you stop it halfway.

- **It compares each test, and not the whole run.** Many files hold a test that is broken for its own reasons, and that must not hide the one that matters.
- **It runs everything twice.** A test that changes its mind proves nothing.
- **It doubts itself.** When a test passes without the fix, it fills the source files with nonsense and runs it once more. If it still passes, the test never read them, so the answer is *cannot tell*.
- **The code of other people only runs in GitHub Actions**, on a machine without secrets that can only read, and that is thrown away.

The origin of a bug is proved, not guessed: the test of the fix has to fail in the change that brought it and pass once corrected. How everything was measured, what changed on the way and when: [the method](docs/METHOD.md).

## Run it

Node 22.18 or later.

```
npm ci
node check.mjs              # everything that has to pass before a change is done
node study/report.ts        # rebuilds the numbers from the answers in study/data
cd web && npm ci && npm run dev
```

## Who did what

Claude Code wrote the code and ran the study. I asked for the project, turned down its first version and approved the plan of this one. Where these pages say that something was read one by one, an AI read it, unless they say that a person did.

The idea of running a test against the unfixed code is old: [SWE-bench](https://arxiv.org/abs/2310.06770) picks its tests that way. [CRBugBench](https://arxiv.org/abs/2610.13668) also starts from the change that brought each bug, and finds it by reading the history. What this adds is running a test to prove it, and the same bug in both forms, side by side.

[MIT](LICENSE). What comes from others: [NOTICE](NOTICE.md).
