#!/usr/bin/env node

// src/cli.ts
import { appendFileSync } from "node:fs";
import { parseArgs } from "node:util";

// package.json
var package_default = {
  name: "fails-without",
  version: "1.0.0",
  description: "Checks that the test of a fix fails without the fix.",
  license: "MIT",
  repository: "github:tivogi/fails-without",
  type: "module",
  bin: {
    "fails-without": "dist/fails-without.mjs"
  },
  files: [
    "dist"
  ],
  engines: {
    node: ">=20"
  },
  scripts: {
    build: "esbuild src/cli.ts --bundle --platform=node --target=node20 --format=esm --outfile=dist/fails-without.mjs --log-level=warning",
    types: "tsc --noEmit",
    lint: "oxlint",
    test: "vitest run"
  },
  devDependencies: {
    "@types/node": "^22.20.8",
    esbuild: "^0.28.2",
    oxlint: "^1.100.0",
    typescript: "^7.1.2",
    vitest: "^5.1.2"
  }
};

// src/check.ts
import { existsSync, lstatSync, readFileSync as readFileSync2, rmSync as rmSync2, writeFileSync } from "node:fs";
import { posix, resolve } from "node:path";

// src/git.ts
import { execFileSync } from "node:child_process";
var GitError = class extends Error {
};
var git = (repo, ...args) => ask(repo, args, "");
function ask(repo, args, input) {
  try {
    return execFileSync("git", args, { cwd: repo, encoding: "utf8", maxBuffer: 1 << 28, input, stdio: ["pipe", "pipe", "pipe"] });
  } catch (error) {
    const said2 = String(error.stderr ?? error).trim();
    throw new GitError(`git ${args[0]}: ${said2}`);
  }
}
function changes(repo, before, after) {
  const parts = git(repo, "diff", "--name-status", "--no-renames", "-z", before, after).split("\0");
  const found = [];
  for (let i = 0; i + 1 < parts.length; i += 2) {
    const letter = parts[i];
    found.push({ path: parts[i + 1], kind: letter === "A" ? "added" : letter === "D" ? "deleted" : "modified" });
  }
  return found;
}
var commit = (repo, name) => git(repo, "rev-parse", "--verify", "--end-of-options", `${name}^{commit}`).trim();
var dirty = (repo) => git(repo, "status", "--porcelain", "--untracked-files=no", "-z").split("\0").filter(Boolean).map((line) => line.slice(3));
var untracked = (repo) => git(repo, "ls-files", "--others", "--exclude-standard", "-z").split("\0").filter(Boolean);
var hidden = (repo, paths) => git(repo, "--literal-pathspecs", "ls-files", "-v", "-z", "--", ...paths).split("\0").filter((row) => /^[a-zS] /.test(row)).map((row) => row.slice(2));
function restore(repo, source, paths) {
  ask(repo, ["--literal-pathspecs", "restore", `--source=${source}`, "--staged", "--worktree", "--pathspec-from-file=-", "--pathspec-file-nul"], paths.join("\0"));
}
function look(repo, paths) {
  ask(repo, ["--literal-pathspecs", "-c", "core.safecrlf=false", "add", "--pathspec-from-file=-", "--pathspec-file-nul"], paths.join("\0"));
}

// src/run.ts
import { spawn, spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

// src/junit.ts
var NAMED = { lt: "<", gt: ">", quot: '"', apos: "'", amp: "&" };
var plain = (text) => text.replace(/&(?:#x([0-9a-f]+)|#(\d+)|(\w+));/gi, (all, hex, dec, name) => name ? NAMED[name] ?? all : String.fromCodePoint(parseInt(hex ?? dec, hex ? 16 : 10)));
var attribute = (tag, name) => {
  const found = new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`).exec(tag);
  return plain(found?.[1] ?? found?.[2] ?? "");
};
var withoutText = (xml) => xml.replace(/<!\[CDATA\[[\s\S]*?\]\]>|<!--[\s\S]*?-->/g, "");
function readReport(xml) {
  const report = /* @__PURE__ */ new Map();
  const cases = withoutText(xml).matchAll(/<testcase\b((?:[^>"']|"[^"]*"|'[^']*')*?)(?:\/>|>([\s\S]*?)<\/testcase>)/g);
  for (const [, tag = "", inside = ""] of cases) {
    const bad = /<(failure|error|skipped)\b((?:[^>"']|"[^"]*"|'[^']*')*)>/.exec(inside);
    const outcome = !bad ? "passed" : bad[1] === "failure" ? "failed" : bad[1];
    const name = [attribute(tag, "classname"), attribute(tag, "name")].filter(Boolean).join(" > ");
    const before = report.get(name);
    if (!before || before.outcome === "passed" || before.outcome === "skipped") report.set(name, { outcome, type: attribute(bad?.[2] ?? "", "type"), message: attribute(bad?.[2] ?? "", "message") });
  }
  return report;
}

// src/run.ts
var TAIL = 4e3;
var quote = (path, windows = process.platform === "win32") => windows ? `"${path.replace(/["%]/g, "")}"` : `'${path.replaceAll("'", `'\\''`)}'`;
function stop(pid) {
  if (process.platform === "win32") spawnSync("taskkill", ["/pid", String(pid), "/t", "/f"]);
  else try {
    process.kill(-pid, "SIGKILL");
  } catch {
  }
}
var running = /* @__PURE__ */ new Set();
var stopAll = () => running.forEach(stop);
async function run(command, cwd, tests, timeoutMs) {
  const folder = mkdtempSync(join(tmpdir(), "fails-without-"));
  const reportFile = join(folder, "report.xml");
  const line = command.replaceAll("{tests}", () => tests.map((t) => quote(t)).join(" ")).replaceAll("{report}", () => quote(reportFile));
  try {
    return await new Promise((done, fail) => {
      const child = spawn(line, { cwd, shell: true, detached: process.platform !== "win32", stdio: ["ignore", "pipe", "pipe"] });
      if (child.pid) running.add(child.pid);
      let tail = "";
      let timedOut = false;
      const keep = (text) => {
        tail = (tail + text.toString()).slice(-TAIL);
      };
      child.stdout.on("data", keep);
      child.stderr.on("data", keep);
      const clock = setTimeout(() => {
        timedOut = true;
        stop(child.pid);
      }, timeoutMs);
      child.on("error", fail);
      child.on("close", (code) => {
        clearTimeout(clock);
        running.delete(child.pid);
        let report;
        try {
          report = readReport(readFileSync(reportFile, "utf8"));
        } catch {
        }
        done({ ok: code === 0 && !timedOut, timedOut, tail, ...report && { report } });
      });
    });
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

// src/check.ts
var Unusable = class extends Error {
};
var TEST_FOLDER = /(^|\/)(tests?|__tests__|specs?|e2e|testdata|__snapshots__|__fixtures__)\//;
var TEST_NAME = /[._-](test|tests|spec|specs|test-d)\.[^/]+$|(^|\/)test_[^/]+\.py$|(^|\/)(conftest\.py|[^/]+Tests?\.(java|kt|cs|swift))$/;
var DATA = /(^|\/)__snapshots__\/|\.(snap|json|txt|md|html|css|svg|png)$/;
var SHARED = /(^|\/)(__fixtures__|fixtures?|testdata|helpers?|utils?)\//;
var NOT_A_FIX = /\.(md|mdx|rst|adoc|txt)$|(^|\/)(package-lock\.json|pnpm-lock\.yaml|yarn\.lock|bun\.lockb?|uv\.lock|poetry\.lock|Cargo\.lock|go\.sum)$|^\.(github|changeset|vscode)\//;
var looksLikeTest = (path) => TEST_FOLDER.test(path) || TEST_NAME.test(path);
var NONSENSE = "}{ fails-without: this is not code )(\n";
var NEVER_READ = "The tests pass without the fix, and never read the files that it changed. They may be testing a compiled copy: say how to make it with --build.";
function split(all, chosen) {
  const isTest = chosen ?? looksLikeTest;
  const runs = (path) => isTest(path) && !DATA.test(path) && (!!chosen || TEST_NAME.test(path) || !SHARED.test(path));
  const tests = all.filter((c) => c.kind !== "deleted" && runs(c.path)).map((c) => c.path);
  return { tests, fix: all.filter((c) => !isTest(c.path) && !NOT_A_FIX.test(c.path)) };
}
var said = (run2, name) => run2.report?.get(name)?.outcome;
var steady = (runs) => [...runs[0]?.report?.keys() ?? []].filter((name) => runs.every((r) => said(r, name) === "passed"));
function judge(withFix, without) {
  const answer = (verdict, why, caught2 = []) => ({ verdict, why, caught: caught2 });
  const fine = withFix.every((r) => r.ok);
  const good = steady(withFix);
  if (!fine && !good.length) {
    return answer("cannot-tell", withFix.some((r) => r.ok) ? "With the fix in place, the tests pass on some runs and fail on others." : "The tests fail with the fix in place too.");
  }
  const caught = good.filter((name) => without.every((r) => said(r, name) === "failed"));
  if (caught.length) return answer("catches", "The tests fail without the fix, and pass with it.", caught.map((name) => {
    const { type, message } = without[0].report.get(name);
    return { name, type, message: message.slice(0, 300) };
  }));
  if (!fine) return answer("cannot-tell", "Some tests fail with the fix in place too, and the others pass without it.");
  if (without.every((r) => r.timedOut)) return answer("catches", "Without the fix, the tests never end.");
  if (without.every((r) => r.ok)) return answer("passes-anyway", "The tests pass without the fix.");
  if (without.some((r) => r.ok)) return answer("cannot-tell", "Without the fix, the tests pass on some runs and fail on others.");
  if (!good.length || without.some((r) => !r.report)) return answer("catches", "The tests fail without the fix. There was no report, so this could also be a test that does not load.");
  if (good.some((name) => without.some((r) => said(r, name) === "failed"))) return answer("cannot-tell", "Something fails without the fix, but not the same test every time.");
  return answer("does-not-load", "Without the fix, the test file does not load, so no test ran.");
}
var explain = (run2) => [...[...run2.report ?? []].filter(([, c]) => c.outcome === "failed" || c.outcome === "error").slice(0, 5).map(([name, c]) => `${name}${c.message && `: ${c.message}`}`), run2.tail].join("\n");
var CUT = "fails-without-running";
var BACK = "git restore --staged --worktree .";
async function check(options) {
  let tidy = () => {
  };
  const interrupted = () => {
    stopAll();
    tidy();
    process.exit(130);
  };
  const signals = ["SIGINT", "SIGTERM", "SIGHUP"];
  signals.forEach((signal) => process.once(signal, interrupted));
  try {
    return await examine(options, (todo) => {
      tidy = todo;
    });
  } finally {
    signals.forEach((signal) => process.off(signal, interrupted));
  }
}
async function examine(options, ifStopped) {
  const { cwd, test, build, runs = 2, timeoutMs = 6e5, onStep = () => {
  } } = options;
  const root = git(cwd, "rev-parse", "--show-toplevel").trim();
  const mark = resolve(root, git(root, "rev-parse", "--git-path", CUT).trim());
  const changed = dirty(root);
  if (existsSync(mark)) {
    if (changed.length) throw new Unusable(`The last run was cut, and your files are still without the fix. Do not commit them. This brings them back, from ${root}:
  ${BACK}`);
    rmSync2(mark);
  }
  if (changed.length) throw new Unusable(`Commit or stash your changes first: this puts files back as they were, and would lose them.
  ${changed.slice(0, 5).join("\n  ")}`);
  const after = commit(root, "HEAD");
  let before;
  try {
    before = commit(root, options.before);
  } catch (error) {
    if (error instanceof GitError) throw new Unusable(`There is no commit called ${options.before} here. In a CI job, download the history first (fetch-depth: 0).`);
    throw error;
  }
  const matched = options.globs?.length ? new Set(git(root, "diff", "--name-only", "--no-renames", "-z", before, after, "--", ...options.globs.map((g) => `:(top,glob)${g}`)).split("\0")) : void 0;
  const { tests, fix } = split(changes(root, before, after), matched && ((path) => matched.has(path)));
  const undone = fix.map((c) => c.path);
  if (!fix.length) throw new Unusable("This change only touches tests or documents: there is no fix to undo.");
  if (!tests.length) {
    const [loose] = split(untracked(root).map((path) => ({ path, kind: "added" }))).tests;
    return { verdict: "no-test", why: loose ? `The change has no test. Git does not follow ${loose}: commit it first.` : "The change has no test.", tests, undone, caught: [] };
  }
  const [unseen] = hidden(root, undone);
  if (unseen) throw new Unusable(`Git was told to ignore your changes in ${unseen}, and they would be lost. Undo that first: git update-index --no-skip-worktree --no-assume-unchanged`);
  const inTheWay = fix.find((c) => c.kind === "deleted" && existsSync(`${root}/${c.path}`));
  if (inTheWay) throw new Unusable(`The fix deleted ${inTheWay.path}, and there is a file of yours with that name. Move it first.`);
  const here = git(cwd, "rev-parse", "--show-prefix").trim();
  const names = tests.map((path) => posix.relative(here, path));
  const attempt = async (step, times = runs) => {
    if (build) {
      onStep(`${step}: building`);
      const built2 = await run(build, cwd, names, timeoutMs);
      if (!built2.ok) return { built: false, done: [built2] };
    }
    const done = [];
    for (let i = 1; i <= times; i++) {
      onStep(`${step}: run ${i} of ${times}`);
      done.push(await run(test, cwd, names, timeoutMs));
    }
    return { built: true, done };
  };
  const withFix = await attempt("With the fix");
  if (!withFix.built) return { verdict: "cannot-tell", why: "The build fails with the fix in place too.", tests, undone, caught: [], output: withFix.done[0].tail };
  const broken = withFix.done.find((r) => !r.ok);
  if (broken && !steady(withFix.done).length) return { ...judge(withFix.done, []), tests, undone, output: explain(broken) };
  const isFile = (path) => existsSync(path) && lstatSync(path).isFile();
  const found = new Map(undone.filter((path) => isFile(`${root}/${path}`)).map((path) => [path, readFileSync2(`${root}/${path}`)]));
  const putBack = () => {
    try {
      try {
        restore(root, after, undone);
      } catch {
        restore(root, after, undone);
      }
    } catch (error) {
      throw new Unusable(`Your files are still without the fix, because git could not bring them back. Do not commit them. Try this, from ${root}:
  ${BACK}
${error.message}`);
    }
    const other = [...found].filter(([path, bytes]) => !readFileSync2(`${root}/${path}`).equals(bytes));
    for (const [path, bytes] of other) writeFileSync(`${root}/${path}`, bytes);
    rmSync2(mark, { force: true });
    try {
      if (other.length) look(root, other.map(([path]) => path));
    } catch {
    }
  };
  let built = false;
  ifStopped(() => {
    putBack();
    if (built) console.error("Your files are back. Build again: the last build was without the fix.");
  });
  try {
    writeFileSync(mark, `${after}
`);
    restore(root, before, undone);
    built = !!build;
    const without = await attempt("Without the fix");
    if (!without.built) return { verdict: "does-not-load", why: "Without the fix, the tests do not build.", tests, undone, caught: [], output: without.done[0].tail };
    const answer = judge(withFix.done, without.done);
    if (answer.verdict === "does-not-load") return { ...answer, tests, undone, output: explain(without.done[0]) };
    if (answer.verdict === "cannot-tell" && broken) return { ...answer, tests, undone, output: explain(broken) };
    if (answer.verdict !== "passes-anyway") return { ...answer, tests, undone };
    for (const { path, kind } of fix) if (kind !== "added") writeFileSync(`${root}/${path}`, NONSENSE);
    const nonsense = await attempt("With nonsense instead", 1);
    const read = !nonsense.built || nonsense.done.some((r) => !r.ok);
    return { ...answer, ...!read && { verdict: "cannot-tell", why: NEVER_READ }, tests, undone };
  } finally {
    putBack();
    if (build && built) {
      onStep("Building again, with the fix");
      await run(build, cwd, names, timeoutMs);
    }
  }
}

// src/cli.ts
var HELP = `fails-without ${package_default.version}
${package_default.description}

  fails-without --test "npx vitest run --reporter=junit --outputFile={report} {tests}"

It undoes the fix, keeps the test, and runs the test again. Then it leaves your files as they were.

  --test <command>    how to run the tests. {tests} becomes the test files of the change, and
                      {report} a file for a JUnit report. Without it, a test that does not load
                      looks the same as one that catches the bug
  --build <command>   what to run before the tests, in languages that compile
  --before <commit>   the code without the fix. By default, where your branch left the main one,
                      or the previous commit if you are on the main one
  --tests <glob>      which files are tests, if their names are unusual. It can be repeated
  --runs <n>          times to run each side, to notice tests that change their mind (2)
  --timeout <min>     minutes for each run (10)
  --json              the result as JSON

It ends with 0 if the test catches the bug, 1 if it does not, and 2 if it could not find out.`;
var EXIT = { catches: 0, "passes-anyway": 1, "does-not-load": 1, "no-test": 1, "cannot-tell": 2 };
var HEADLINE = {
  catches: "The test catches the bug.",
  "passes-anyway": "The test does not catch the bug.",
  "does-not-load": "The test proves nothing.",
  "no-test": "This fix has no test.",
  "cannot-tell": "It is not possible to tell."
};
var NEXT = {
  "passes-anyway": "Undo the fix by hand and change the test until it fails. Then bring the fix back.",
  "does-not-load": "It probably imports something that the fix adds. Test the behaviour through something that existed before."
};
function whereItStarted(cwd) {
  try {
    const main2 = git(cwd, "rev-parse", "--abbrev-ref", "origin/HEAD").trim();
    const base = git(cwd, "merge-base", main2, "HEAD").trim();
    if (base !== git(cwd, "rev-parse", "HEAD").trim()) return base;
  } catch {
  }
  return "HEAD~1";
}
var some = (list, most) => list.length > most ? [...list.slice(0, most), `and ${list.length - most} more`] : list;
var headline = (r) => r.verdict === "catches" && !r.caught.length ? "The tests fail without the fix, as they should." : HEADLINE[r.verdict];
function words(r) {
  const part = (title, list) => list.length ? ["", title, ...some(list, 15).map((l) => `  ${l}`)] : [];
  return [
    headline(r),
    r.why,
    ...part("Fails without the fix:", r.caught.map((c) => c.name)),
    ...part("Tests that ran:", r.tests),
    ...part("Undone to find out:", r.undone),
    ...part("What it printed:", r.output?.trim().split("\n").slice(-15) ?? []),
    ...NEXT[r.verdict] ? ["", NEXT[r.verdict]] : []
  ].join("\n");
}
async function main() {
  const { values: o } = parseArgs({
    options: {
      test: { type: "string" },
      build: { type: "string" },
      before: { type: "string" },
      tests: { type: "string", multiple: true },
      runs: { type: "string", default: "2" },
      timeout: { type: "string", default: "10" },
      json: { type: "boolean" },
      help: { type: "boolean", short: "h" },
      version: { type: "boolean" }
    }
  });
  if (o.version) return console.log(package_default.version), 0;
  if (o.help) return console.log(HELP), 0;
  if (!o.test) throw new Unusable('Say how to run the tests: --test "npm test". See --help.');
  const [runs, timeout] = [Number(o.runs), Number(o.timeout)];
  if (!Number.isInteger(runs) || runs < 1) throw new Unusable("--runs takes a whole number, 1 or more.");
  if (!(timeout > 0)) throw new Unusable("--timeout takes minutes, more than 0.");
  const cwd = process.cwd();
  const result = await check({
    cwd,
    test: o.test,
    build: o.build || void 0,
    before: o.before || whereItStarted(cwd),
    globs: o.tests?.filter(Boolean) ?? [],
    runs,
    timeoutMs: timeout * 6e4,
    onStep: (step) => console.error(step)
  });
  console.log(o.json ? JSON.stringify(result, null, 2) : `
${words(result)}`);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### ${headline(result)}

\`\`\`
${words(result).replaceAll("```", "'''")}
\`\`\`
`);
  return EXIT[result.verdict];
}
try {
  process.exitCode = await main();
} catch (error) {
  const known = error instanceof Unusable || error instanceof GitError || error.code?.startsWith("ERR_PARSE_ARGS");
  console.error(known ? error.message : error);
  process.exitCode = 2;
}
