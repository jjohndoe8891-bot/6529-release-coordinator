import test from "node:test";
import assert from "node:assert/strict";
import { harness } from "./inbox-batch-harness.mjs";
import { processInbox } from "../src/inbox-processor.mjs";

for (const interrupt of [false, "checks", "finished"]) {
  test(`solo deferral survives interrupted checks: ${interrupt}`, async () => {
    const h = harness(2, { databaseTickets: [1] });
    const options = { ...h.options };
    if (interrupt) {
      await assert.rejects(
        processInbox({
          ...options,
          batch: (opts) =>
            h.options.batch({
              ...opts,
              save: async (message) => {
                await opts.save(message);
                const batch = opts.state.batches?.[opts.run.batch_fingerprint];
                if (
                  interrupt === "finished"
                    ? batch?.status === "finished"
                    : batch?.attempts.at(-1)?.phase === "checks"
                )
                  throw new Error("interrupted checks");
              }
            })
        }),
        /interrupted checks/u
      );
      options.resume = h.f.state().lock.run_id;
    }
    const report = await processInbox(options);
    assert.deepEqual(report.batch.selected, [1]);
    assert.ok(h.f.issues[1].labels.includes("reason:batch-deferred"));
    const ticket = report.requests.find((item) => item.issue_number === 2);
    assert.match(
      ticket.batch.message,
      interrupt === "finished"
        ? /outside the saved batch/u
        : /Database-changing ticket #1/u
    );
    assert.ok(ticket.rehearsal.plan_hash);
  });
}
