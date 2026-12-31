import test from "node:test";
import assert from "node:assert/strict";
import { harness } from "./inbox-batch-harness.mjs";
import { processInbox } from "../src/inbox-processor.mjs";

for (const transient of [false, true]) {
  test(`fresh run after a pending check during selection: ${transient}`, async () => {
    const h = harness(1);
    let reads = 0;
    const first = await processInbox({
      ...h.options,
      observe: async (entry) => {
        const result = await h.options.observe(entry);
        if (++reads === (transient ? 3 : 1))
          result.pull_requests[0].checks.find(
            (check) => check.id === "required_checks"
          ).status = "blocked";
        return result;
      }
    });
    if (transient) {
      assert.equal(first.batch.stop.status, "stale");
      assert.equal(first.batch.attempts.length, 0);
    }
    assert.equal(h.dispatches(), 0);
    const second = await processInbox(h.options);
    if (transient && !second.batch.selected.length) {
      assert.equal(second.batch.fingerprint, first.batch.fingerprint);
      assert.equal(second.batch.stop.status, "stale");
      assert.equal(h.events.includes("combined-git"), false);
      assert.equal(h.dispatches(), 0);
    }
    assert.deepEqual(second.batch.selected, [1]);
    assert.equal(h.dispatches(), 1);
  });
}
