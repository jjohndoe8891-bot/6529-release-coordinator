import test from "node:test";
import assert from "node:assert/strict";
import { harness } from "./inbox-batch-harness.mjs";
import { processInbox } from "../src/inbox-processor.mjs";

for (const count of [1, 2]) {
  test(`resume with ${count - 1} deferred tickets keeps the reservation`, async () => {
    const { f, options } = harness(count, { databaseTickets: [1] });
    await assert.rejects(
      processInbox({
        ...options,
        release: async () => {
          throw new Error("interrupted");
        }
      }),
      /interrupted/
    );
    const { lock, tickets } = f.state();
    assert.deepEqual(lock.reserved_tickets, [1]);
    await processInbox({ ...options, resume: lock.run_id });
    assert.ok(!f.state().lock);
    assert.deepEqual(f.state().tickets[2], tickets[2]);
  });
}
