import assert from "node:assert/strict";
import test from "node:test";
import { createRehearsalGitHub } from "../src/rehearsal-github.mjs";
import { githubEnvironment } from "../src/rehearsal-process.mjs";

// GitHub CLI looks for its saved login in GH_CONFIG_DIR, XDG_CONFIG_HOME,
// AppData (Windows only), then HOME. On Windows its state, including the lock
// for renewing a login, is under LocalAppData. All values below are made up.
const locations = [
  "GH_CONFIG_DIR",
  "XDG_CONFIG_HOME",
  "HOME",
  "APPDATA",
  "LOCALAPPDATA"
];

for (const name of locations) {
  test(`GitHub CLI environment keeps ${name}`, () => {
    const env = githubEnvironment({ PATH: "made-up-path", [name]: "made-up" });
    assert.equal(env[name], "made-up");
  });

  test(`rehearsal login lookup passes ${name} to GitHub CLI`, async () => {
    const before = process.env[name];
    const calls = [];
    process.env[name] = "made-up";
    try {
      await createRehearsalGitHub(
        {},
        {
          execute: async (file, args, { env }) => {
            // Keep only the tested variable, never the caller's environment.
            calls.push({ file, args, value: env[name] });
            return { stdout: "made-up-login\n" };
          }
        }
      ).gitAuthentication();
    } finally {
      if (before === undefined) delete process.env[name];
      else process.env[name] = before;
    }
    assert.deepEqual(calls, [
      {
        file: "gh",
        args: ["auth", "token", "--hostname", "github.com"],
        value: "made-up"
      }
    ]);
  });
}

test("GitHub CLI environment leaves out unset locations and unrelated values", () => {
  const env = githubEnvironment({
    PATH: "made-up-path",
    HOME: "made-up-home",
    UNRELATED_VALUE: "made-up"
  });
  assert.equal(Object.hasOwn(env, "APPDATA"), false);
  assert.equal(Object.hasOwn(env, "LOCALAPPDATA"), false);
  assert.equal(Object.hasOwn(env, "UNRELATED_VALUE"), false);
});
