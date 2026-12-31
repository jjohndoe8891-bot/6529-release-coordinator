import test from "node:test";
import assert from "node:assert/strict";
import { harness } from "./inbox-batch-harness.mjs";
import { processInbox } from "../src/inbox-processor.mjs";

for (const changed of [false, true]) {
  test(`resume before first search record with changed gate: ${changed}`, async () => {
    const h = harness(1);
    await assert.rejects(
      processInbox({
        ...h.options,
        batch: (opts) =>
          h.options.batch({
            ...opts,
            save: async (message) => {
              await opts.save(message);
              if (opts.run.batch_fingerprint)
                throw new Error("interrupted after identity");
            }
          })
      }),
      /interrupted after identity/u
    );
    const state = h.f.state();
    assert.ok(state.lock.batch_fingerprint);
    assert.equal(state.batches?.[state.lock.batch_fingerprint], undefined);
    const report = await processInbox({
      ...h.options,
      resume: state.lock.run_id,
      observe: async (entry) => {
        const result = await h.options.observe(entry);
        if (changed)
          result.pull_requests[0].checks.find(
            (check) => check.id === "required_checks"
          ).status = "blocked";
        return result;
      }
    });
    assert.deepEqual(report.batch.selected, changed ? [] : [1]);
    assert.equal(h.f.state().lock, null);
  });
}
