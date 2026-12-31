import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { runInNewContext } from "node:vm";
import { setImmediate } from "node:timers/promises";

for (const position of [3, 4]) {
  test(`visible card ${position} loads its source title`, async () => {
    const html = readFileSync(
      new URL("../../release-board.html", import.meta.url),
      "utf8"
    );
    const script = html.slice(
      html.indexOf("function sourcePRs"),
      html.indexOf("async function load()")
    );
    const element = () => ({
      children: [],
      append(...items) {
        this.children.push(...items);
      },
      replaceChildren() {
        this.children = [];
      },
      addEventListener(event, fn) {
        this[event] = fn;
      }
    });
    const cards = element();
    const rows = {
      waiting: [1, 2, 3, 4].map((number) => ({
        issue: { number, labels: [], title: `Staging · frontend PR #${number}` }
      }))
    };
    const calls = [];
    await runInNewContext(`${script}\nloadSourceTitles()`, {
      rows,
      groups: ["waiting"],
      expanded: new Set(),
      initialCards: 3,
      sourceTitles: new Map(),
      safeGitHubLink: () => null,
      document: {
        createElement: element,
        createTextNode: String,
        getElementById: (id) => (id === "waiting-cards" ? cards : element())
      },
      get: async (url) => {
        const n = url.split("/").at(-1);
        calls.push(n);
        return { json: async () => ({ title: `Source ${n}` }) };
      }
    });
    assert.deepEqual(calls, ["1", "2", "3"]);
    if (position === 4) {
      cards.children.at(-1).click();
      await setImmediate();
    }
    assert.equal(
      cards.children[position - 1].children[0].textContent,
      `Source ${position}`
    );
  });
}
