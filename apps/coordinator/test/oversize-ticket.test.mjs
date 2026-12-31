import test from "node:test";
import assert from "node:assert/strict";
import { harness } from "./inbox-batch-harness.mjs";
import { processInbox } from "../src/inbox-processor.mjs";
import { validateProfileRequest } from "../src/profiles.mjs";

for (const count of [10, 11]) {
  test(`one ticket explains its own limit with ${count} PRs`, async () => {
    const h = harness(1);
    const request = h.samples[0].entry.request;
    const part = request.release_parts.find((item) =>
      item.repository.includes("frontend")
    );
    const [pr] = part.pull_requests;
    part.pull_requests = Array.from({ length: count }, (_, i) => ({
      ...pr,
      number: pr.number + i,
      branch: `feature/change-${i}`,
      commit: (i + 1).toString(16).repeat(40)
    }));
    const validation = validateProfileRequest(request, h.options.profile);
    assert.equal(validation.ok, true, JSON.stringify(validation));
    h.f.issues[0].body = JSON.stringify(request);
    const report = await processInbox(h.options);
    assert.deepEqual(report.batch.selected, count > 10 ? [] : [1]);
    if (count > 10) {
      const { batch, rehearsal } = report.requests[0];
      assert.equal(batch.code, "batch-deferred");
      assert.ok(h.f.issues[0].labels.includes("reason:merge-plan-invalid"));
      assert.ok(h.f.issues[0].labels.includes("status:action-needed"));
      assert.match(rehearsal.message, /10 PRs per repository/u);
    }
  });
}
