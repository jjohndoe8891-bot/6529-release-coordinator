import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtemp, mkdir, rm, writeFile, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
for (const folder of ["scripts", "ops/scripts"]) {
  test(`format check includes ${folder}`, async (t) => {
    const cwd = await mkdtemp(path.join(tmpdir(), "format-"));
    t.after(() => rm(cwd, { recursive: true, force: true }));
    await mkdir(path.join(cwd, folder), { recursive: true });
    await writeFile(path.join(cwd, folder, "sample.mjs"), "const   example=1");
    const { scripts } = JSON.parse(
      await readFile(new URL("../../package.json", import.meta.url), "utf8")
    );
    const globs = Array.from(
      scripts["format:check"].matchAll(/"([^"]+)"/g),
      (match) => match[1]
    );
    const result = spawnSync(
      process.execPath,
      [
        fileURLToPath(
          new URL(
            "../../node_modules/prettier/bin/prettier.cjs",
            import.meta.url
          )
        ),
        "--check",
        "--no-error-on-unmatched-pattern",
        ...globs
      ],
      { cwd, encoding: "utf8" }
    );
    assert.equal(result.status, 1, result.stdout + result.stderr);
    assert.match(result.stderr, /sample\.mjs/);
  });
}
