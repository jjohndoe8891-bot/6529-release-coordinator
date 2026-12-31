import assert from "node:assert/strict";
import test from "node:test";
import { serviceFixture } from "./service-fixture.mjs";
import { realProfile, validateProfileRequest } from "../src/profiles.mjs";
import {
  inspectPartGraph,
  inspectServiceGraph
} from "../src/readiness-dependencies.mjs";

import { buildServicePlan } from "../src/service-plan.mjs";

for (const indirect of [false, true]) {
  test(`sandbox frontend keeps API prerequisite (through monitoring: ${indirect})`, () => {
    const f = serviceFixture();
    const { request } = f.entry;
    request.schema_version = "0.000002";
    const [backend, frontend] = request.release_parts;
    const monitoring = {
      ...backend,
      id: "monitoring",
      depends_on: [backend.id],
      deploy_units: [],
      operational_deployments: ["monitoring"],
      pull_requests: [{ number: 12, branch: "alarms", commit: "b".repeat(40) }]
    };
    request.release_parts.push(monitoring);
    if (indirect) frontend.depends_on = [monitoring.id];
    const validation = validateProfileRequest(request, f.profile);
    assert.ok(validation.ok, JSON.stringify(validation.errors));
    const report = f.report();
    report.repositories[0].pull_requests = [
      ...backend.pull_requests,
      ...monitoring.pull_requests
    ];
    const plan = buildServicePlan(f.entry, report, f.profile, f.runtime);
    assert.equal(plan.steps.at(-1).unit, "frontend");
    assert.ok(plan.steps.at(-1).depends_on.includes("api"));
  });

  test(`service order respects prerequisites (through monitoring: ${indirect})`, () => {
    const { request } = serviceFixture().entry;
    delete request.profile;
    request.schema_version = "0.000002";
    const first = request.release_parts[0];
    first.repository = "6529seize-backend";
    first.deploy_units = ["attachmentsOrchestrator"];
    const monitoring = {
      ...first,
      id: "monitoring",
      depends_on: [first.id],
      deploy_units: [],
      operational_deployments: ["monitoring"],
      pull_requests: [{ number: 12, branch: "alarms", commit: "b".repeat(40) }]
    };
    const last = {
      ...first,
      id: "last",
      depends_on: [indirect ? monitoring.id : first.id],
      deploy_units: ["attachmentsProcessor"],
      pull_requests: [{ number: 13, branch: "jobs", commit: "c".repeat(40) }]
    };
    request.release_parts = [last, monitoring, first];
    const validation = validateProfileRequest(request, realProfile);
    assert.ok(validation.ok, JSON.stringify(validation.errors));
    assert.equal(inspectPartGraph(request).status, "pass");
    const services = new Map(
      ["attachmentsOrchestrator", "attachmentsProcessor"].map((unit) => [
        unit,
        { environments: ["staging"] }
      ])
    );
    const graph = inspectServiceGraph(request, services);
    assert.equal(graph.status, "pass");
    assert.deepEqual(graph.order, [
      "backend/attachmentsOrchestrator",
      "last/attachmentsProcessor"
    ]);
  });
}
