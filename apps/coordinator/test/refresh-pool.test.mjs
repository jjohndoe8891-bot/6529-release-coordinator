import test from "node:test";
import assert from "node:assert/strict";
import { harness } from "./inbox-batch-harness.mjs";
import { processInbox } from "../src/inbox-processor.mjs";

for (const red of [false, true]) {
  test(`refresh after main moves with deferred check failing: ${red}`, async () => {
    const h = harness(2, { databaseTickets: [2] });
    let failed = false;
    const result = await processInbox({
      ...h.options,
      plan: async (entry) => {
        const plan = await h.options.plan(entry);
        if (h.dispatches())
          plan.repositories.find(
            (repo) => repo.role === "backend"
          ).destination.commit = "f".repeat(40);
        return plan;
      },
      observe: async (entry) => {
        const result = await h.options.observe(entry);
        if (red && entry.issue_number === 2 && h.dispatches()) {
          failed = true;
          result.pull_requests[0].checks.find(
            (check) => check.id === "required_checks"
          ).status = "blocked";
        }
        return result;
      }
    });
    assert.equal(failed, red);
    assert.equal(h.dispatches(), 2);
    assert.deepEqual(result.batch.selected, [1]);
    assert.equal(h.f.issues[1].state, "open");
  });
}
