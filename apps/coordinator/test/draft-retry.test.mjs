import assert from "node:assert/strict";
import test from "node:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fixture } from "./processing-fixture.mjs";
import { saveOrganizedReleaseRequestIssue } from "../src/ticket-presentation.mjs";
import { submitReleaseRequestRun } from "../../../packages/release-request/src/index.mjs";

for (const retry of ["saved request", "same draft"]) {
  test(`retry with the ${retry} reuses one Issue`, async (t) => {
    const f = fixture();
    f.issues.length = 0;
    const draft = structuredClone(f.request);
    for (const key of ["request_id", "created_at", "schema_version"])
      delete draft[key];
    draft.release_parts[0].operational_deployments = [];
    const projectDirectory = await mkdtemp(path.join(tmpdir(), "draft-"));
    t.after(() => rm(projectDirectory, { recursive: true, force: true }));
    const submitRequest = async ({ request }) => {
      const { issue } = await saveOrganizedReleaseRequestIssue({
        request,
        actor: f.actor.login,
        actorId: String(f.actor.id),
        workflowRunUrl: f.run.html_url,
        submittedAt: request.created_at,
        githubRequest: f.api
      });
      return { ok: true, status: "submitted", inboxIssue: issue };
    };
    const submit = () =>
      submitReleaseRequestRun({
        projectDirectory,
        readInput: async () => JSON.stringify(draft),
        now: () => new Date(f.request.created_at),
        submitRequest
      });
    const first = await submit();
    assert.equal(first.ok, true, JSON.stringify(first.run.errors));
    const second =
      retry === "saved request" ? await submitRequest(first) : await submit();
    assert.equal(second.ok, true);
    assert.equal(f.issues.length, 1);
  });
}
