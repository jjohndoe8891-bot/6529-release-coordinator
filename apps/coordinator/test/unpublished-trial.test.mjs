import test from "node:test";
import assert from "node:assert/strict";
import { fixture } from "./batch-github-fixture.mjs";
import { realProfile } from "../src/profiles.mjs";

for (const moved of [false, true]) {
  test(`recheck removed frontend trial with main moved before publication: ${moved}`, async () => {
    const f = fixture({ profile: realProfile, role: "frontend" });
    if (moved) f.moveMain();
    const open = f.client.open(f.record, f.patch, f.save);
    if (moved) {
      await assert.rejects(open, /main changed/u);
      assert.ok(!f.record.number && !f.record.commit);
    } else await open;
    const cleanup = await f.client.cleanup(f.record);
    assert.equal(cleanup.status, "removed");
    f.record.cleanup = cleanup.status;
    assert.deepEqual(await f.client.verifyRemoved(f.record), {
      status: "removed"
    });
  });
}
