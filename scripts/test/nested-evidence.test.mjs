import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import {
  readAdapterEvidence,
  validateAdapterEvidence
} from "../check-docs.mjs";
for (const folder of ["testing", "testing/archive"]) {
  test(`unlinked adapter record in ${folder} fails the docs check`, async (t) => {
    const root = await mkdtemp(path.join(tmpdir(), "docs-"));
    t.after(() => rm(root, { recursive: true, force: true }));
    const dir = path.join(root, "docs", folder);
    await mkdir(dir, { recursive: true });
    for (const file of ["progress.md", "merge-rehearsal-testing.md"])
      await writeFile(
        path.join(root, "docs", file),
        "`adapter-success-path-YYYY-MM-DD.md` `adapter-recovery-YYYY-MM-DD.md`"
      );
    validateAdapterEvidence(readAdapterEvidence(root));
    await writeFile(path.join(dir, "adapter-recovery-2026-09-22.md"), "");
    assert.throws(
      () => validateAdapterEvidence(readAdapterEvidence(root)),
      /Adapter acceptance/
    );
  });
}
