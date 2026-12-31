import test from "node:test";
import assert from "node:assert/strict";
import { harness } from "./inbox-batch-harness.mjs";
import { processInbox } from "../src/inbox-processor.mjs";

for (const moves of [false, true]) {
  test(`one row per issue when main moves: ${moves}`, async () => {
    const h = harness(2);
    const { plan, loadInbox } = h.options;
    const report = await processInbox({
      ...h.options,
      loadInbox: async () => {
        const inbox = await loadInbox();
        h.f.issues[1].state = "closed";
        return inbox;
      },
      plan: async (entry) => {
        const result = await plan(entry);
        if (moves && h.dispatches())
          result.repositories.find(
            (repo) => repo.role === "backend"
          ).destination.commit = "f".repeat(40);
        return result;
      }
    });
    assert.equal(h.dispatches(), moves ? 2 : 1);
    assert.deepEqual(
      report.requests.map((row) => row.issue_number).sort(),
      [1, 2]
    );
  });
}
