// Shows Git's own message for the calls in owned-branch-delete.mjs, with a local remote and made-up commits.
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { devNull, tmpdir } from "node:os";
import path from "node:path";
import { githubEnvironment } from "./apps/coordinator/src/rehearsal-process.mjs";

const git = (args, env, cwd) => {
  const r = spawnSync("git", args, { env, cwd, encoding: "utf8" });
  return { code: r.status, err: `${r.error ?? ""}${r.stderr}`.trim(), out: r.stdout.trim() };
};
console.log("node", process.version, git(["--version"], process.env).out, "devNull", JSON.stringify(devNull));
const names = { devNull, NUL: "NUL", slash: "/dev/null", emptyFile: path.join(mkdtempSync(path.join(tmpdir(), "p-")), "empty") };
writeFileSync(names.emptyFile, "");
const branch = "codex/release-11111111-1111-4111-8111-111111111111-staging-backend";
for (const [config, value] of Object.entries(names)) {
  if (process.platform !== "win32" && config === "NUL") continue;
  for (const full of [false, true]) {
    const base = mkdtempSync(path.join(tmpdir(), "probe-"));
    const work = path.join(base, "work");
    const remote = path.join(base, "remote.git");
    const id = ["-c", "user.name=Example", "-c", "user.email=example@example.invalid"];
    git(["init", "-q", work], process.env);
    git([...id, "-C", work, "commit", "-q", "--allow-empty", "-m", "one"], process.env);
    git(["init", "-q", "--bare", remote], process.env);
    git(["-C", work, "push", "-q", remote, `HEAD:refs/heads/${branch}`], process.env);
    const commit = git(["-C", work, "rev-parse", "HEAD"], process.env).out;
    const env = {
      ...(full ? process.env : githubEnvironment()),
      GIT_CONFIG_NOSYSTEM: "1", GIT_CONFIG_GLOBAL: value, GIT_TERMINAL_PROMPT: "0"
    };
    const dir = mkdtempSync(path.join(tmpdir(), "delete-"));
    const init = git(["init", "--bare", "--template=", dir], env);
    const push = git(["-C", dir, "-c", `core.hooksPath=${devNull}`, "-c", "credential.helper=", "push", "--porcelain",
      `--force-with-lease=refs/heads/${branch}:${commit}`, "--", remote, `:refs/heads/${branch}`], env);
    console.log(`PROBE config=${config} environment=${full ? "full" : "coordinator"} init=${init.code} push=${push.code}`);
    for (const [k, v] of [["init", init], ["push", push]]) if (v.code) console.log(`  ${k}: ${v.err.replaceAll(base, "BASE").slice(0, 500)}`);
  }
}
