import { describe, expect, test } from "bun:test";
import { join } from "node:path";
import { detect } from "../src/detect/index.ts";
import { loadConfig } from "../src/config.ts";
import { planUp, portOf, portPlaceholder } from "../src/up/plan.ts";
import { runArgs, withPorts } from "../src/up/run.ts";

const root = join(import.meta.dir, "fixtures", "pier-folders");

const fakeUrl = (name: string, prefix: string): string =>
  `https://${prefix ? `${prefix.replaceAll("/", "-")}.` : ""}${name}.localhost`;

describe("detect with nfp.json apps outside the workspaces", () => {
  const report = detect(root);

  test("adds the listed folders next to the workspace packages and says where each came from", () => {
    expect(report.stacks.map((stack) => [stack.directory, stack.origin, stack.script])).toEqual([
      ["packages/docs", "workspace", "dev"],
      ["packages/relay", "workspace", "start"],
      ["deck", "nfp.json", "dev"],
      ["deck-react", "nfp.json", "start:dev"],
    ]);
  });

  test("reports packages it cannot launch instead of dropping them", () => {
    expect(report.skipped).toEqual([
      { directory: "packages/kit", origin: "workspace", reason: "no dev, start:dev, serve or start script" },
      { directory: "ghost", origin: "nfp.json", reason: "directory does not exist" },
    ]);
  });
});

describe("planUp with skips and port templates", () => {
  const plan = planUp(detect(root), "feat/tide", fakeUrl, undefined, loadConfig(root));
  const launch = (name: string) => plan.launches.find((entry) => entry.name === name);

  test("starts the fronts from plain folders and the back, and skips the rest with a reason", () => {
    expect(plan.launches.map((entry) => [entry.name, entry.role, entry.script])).toEqual([
      ["pier", "front", "dev"],
      ["deck-react.pier", "front", "start:dev"],
      ["relay.pier", "back", "start"],
    ]);
    expect(plan.skipped).toEqual([
      { name: "@pier/docs", directory: "packages/docs", reason: "skip: true in nfp.json" },
      { name: "packages/kit", directory: "packages/kit", reason: "no dev, start:dev, serve or start script" },
      { name: "ghost", directory: "ghost", reason: "directory does not exist" },
    ]);
  });

  test("gives a referenced back its own port and hands that port to the fronts", () => {
    expect(launch("relay.pier")?.appPort).toBe(true);
    expect(launch("pier")?.appPort).toBe(false);
    expect(launch("pier")?.env.DECK_BACKEND_PORT).toBe(portOf("relay.pier"));
    expect(launch("deck-react.pier")?.env.DECK_BACKEND_PORT).toBe(portOf("relay.pier"));
    expect(launch("deck-react.pier")?.env.DECK_BACKEND_URL).toBe("https://feat-tide.relay.pier.localhost");
    const ports = new Map([["relay.pier", 4512]]);
    expect(withPorts(launch("pier")?.env ?? {}, null, ports).DECK_BACKEND_PORT).toBe("4512");
    expect(withPorts({ OWN: portPlaceholder, OTHER: portOf("relay.pier") }, 4100, ports)).toEqual({
      OWN: "4100",
      OTHER: "4512",
    });
  });

  test("tells portless which script to run", () => {
    const relay = launch("relay.pier");
    expect(relay && runArgs(relay, 4512)).toEqual(["--script", "start", "run", "--name", "relay.pier", "--app-port", "4512"]);
  });
});
