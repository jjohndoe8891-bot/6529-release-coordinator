import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { runInNewContext } from "node:vm";
import { ticketTitle } from "../../apps/coordinator/src/ticket-presentation.mjs";
import { validateReleaseRequest } from "../../packages/release-request/src/index.mjs";

const html = readFileSync(
  new URL("../../release-board.html", import.meta.url),
  "utf8"
);
const script = html.slice(
  html.indexOf("function sourcePRs"),
  html.indexOf("async function load()")
);
for (const size of [80, 100]) {
  test(`board reads only complete references with ${size} characters in the last unit`, () => {
    const request = JSON.parse(
      readFileSync(
        new URL(
          "../../packages/release-request/release-request.example.json",
          import.meta.url
        ),
        "utf8"
      )
    );
    request.release_parts[0].deploy_units = ["a".repeat(90), "b".repeat(size)];
    request.release_parts[1].pull_requests[0].number = 12345;
    assert.equal(validateReleaseRequest(request).ok, true);
    const title = ticketTitle(request);
    const refs = runInNewContext(`${script}\nsourcePRs({issue:{title}})`, {
      title
    });
    for (const ref of refs)
      if (ref.repository.endsWith("frontend"))
        assert.equal(ref.number, "12345", title);
    if (size === 80) assert.equal(refs.length, 2);
  });
}
