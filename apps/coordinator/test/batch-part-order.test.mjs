import assert from "node:assert/strict";
import test from "node:test";
import { serviceFixture } from "./service-fixture.mjs";
import { realProfile, validateProfileRequest } from "../src/profiles.mjs";
import { generateInboxPlan, inboxMergePlan } from "../src/inbox-merge-plan.mjs";
import { batchMergePlan, realBatchPolicy } from "../src/batch-plan.mjs";
import { inspectServiceGraph } from "../src/readiness-dependencies.mjs";

for (const dependentFirst of [false, true]) {
  test(`batch keeps backend service order (dependent first: ${dependentFirst})`, async () => {
    const { entry } = serviceFixture();
    delete entry.request.profile;
    entry.request.schema_version = "0.000002";
    const first = entry.request.release_parts[0];
    first.repository = "6529seize-backend";
    first.deploy_units = ["attachmentsOrchestrator"];
    const next = {
      ...first,
      id: "second",
      depends_on: [first.id],
      deploy_units: ["attachmentsProcessor"],
      pull_requests: [{ number: 12, branch: "next", commit: "b".repeat(40) }]
    };
    entry.request.release_parts = dependentFirst
      ? [next, first]
      : [first, next];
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
    const services = new Map(
      ["attachmentsOrchestrator", "attachmentsProcessor"].map((unit) => [
        unit,
        { environments: ["staging"] }
      ])
    );
    const single = inboxMergePlan(input, entry, realProfile);
    const batch = batchMergePlan(
      [{ entry, input }],
      realProfile,
      realBatchPolicy
    );
    for (const plan of [single, batch]) {
      const graph = inspectServiceGraph(plan.dependency_request, services);
      assert.equal(graph.status, "pass");
      assert.deepEqual(
        graph.order.map((node) => node.split("/").at(-1)),
        ["attachmentsOrchestrator", "attachmentsProcessor"]
      );
    }
  });
}
