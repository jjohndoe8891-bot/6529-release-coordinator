import assert from "node:assert/strict";
import test from "node:test";
import { serviceFixture } from "./service-fixture.mjs";
import { realProfile, validateProfileRequest } from "../src/profiles.mjs";
import { generateInboxPlan } from "../src/inbox-merge-plan.mjs";
import { batchMergePlan, realBatchPolicy } from "../src/batch-plan.mjs";
import { batchTicketResult, selectBatch } from "../src/batch-selection.mjs";

for (const reverse of [false, true]) {
  test(`healthy neighbour remains selectable (frontend prerequisite: ${reverse})`, async () => {
    const items = [];
    for (const number of [1, 2]) {
      const { entry } = serviceFixture();
      delete entry.request.profile;
      entry.issue_number = number;
      entry.request.schema_version = "0.000002";
      entry.request.request_id = `${number}2222222-2222-4222-8222-222222222222`;
      const [backend, frontend] = entry.request.release_parts;
      backend.repository = "6529seize-backend";
      backend.deploy_units = ["attachmentsProcessor"];
      frontend.repository = "6529seize-frontend";
      frontend.depends_on = [];
      if (number === 2) {
        frontend.pull_requests = [
          { number: 13, branch: "other", commit: "e".repeat(40) }
        ];
        entry.request.release_parts = [frontend];
      } else if (reverse) backend.depends_on = [frontend.id];
      const validation = validateProfileRequest(entry.request, realProfile);
      assert.ok(validation.ok, JSON.stringify(validation.errors));
      const input = await generateInboxPlan(entry, {
        profile: realProfile,
        github: {
          destination: async (role, branch) => ({
            repository: realProfile.repositories[role],
            branch,
            commit: "d".repeat(40)
          })
        }
      });
      items.push({ entry, input });
    }
    const result = await selectBatch({
      items,
      policy: realBatchPolicy,
      prepare: async (group) => {
        batchMergePlan(group, realProfile, realBatchPolicy);
        return { status: "passed" };
      },
      check: async () => ({ status: "passed" }),
      verify: async () => true,
      guard: async () => {},
      save: async () => {}
    });
    assert.equal(
      batchTicketResult(result, 2).code,
      "batch-selected",
      JSON.stringify({ stop: result.stop, selected: result.selected })
    );
  });
}
