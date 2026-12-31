import test from "node:test";
import assert from "node:assert/strict";
import { harness } from "./inbox-batch-harness.mjs";
import { processInbox } from "../src/inbox-processor.mjs";

for (const moved of [false, true]) {
  test(`resume presents completed staging when head moved: ${moved}`, async () => {
    const { f, options } = harness(1);
    await assert.rejects(
      processInbox({
        ...options,
        release: async (input) => {
          await options.release(input);
          throw new Error("interrupted before presentation");
        }
      }),
      /interrupted before presentation/
    );
    const { lock, batches } = f.state();
    assert.equal(batches[lock.batch_fingerprint].execution.status, "completed");
    const report = await processInbox({
      ...options,
      resume: lock.run_id,
      observe: async (entry) => {
        const result = await options.observe(entry);
        const check = result.pull_requests[0].checks.find(
          (item) => item.id === "requested_code"
        );
        const pr = entry.request.release_parts[0].pull_requests[0];
        check.status = moved ? "blocked" : "pass";
        check.evidence = {
          requested_commit: pr.commit,
          current_commit: moved ? "e".repeat(40) : pr.commit
        };
        return result;
      }
    });
    assert.equal(report.batch.status, "completed");
    assert.equal(f.issues[0].state_reason, "completed");
    assert.ok(f.issues[0].labels.includes("status:completed"));
  });
}
