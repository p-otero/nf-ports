import { existsSync } from "node:fs";
import { join, resolve } from "node:path";
import type { DetectReport, SkippedPackage, Stack, StackOrigin } from "./types.ts";
import { firstExisting } from "./files.ts";
import { detectE2e } from "./e2e.ts";
import { detectStack, procfileStack } from "./stack.ts";
import { detectOrchestrators, detectPackageManager, findPackageDirectories, readProcfile } from "./workspace.ts";
import { loadConfig, type NfpConfig } from "../config.ts";

type Candidate = { readonly directory: string; readonly origin: StackOrigin };

const configDirectory = (key: string): string => (key === "." ? "" : key);

const candidatesFor = (root: string, workspaces: readonly string[], config: NfpConfig): Candidate[] => {
  const detected: Candidate[] =
    workspaces.length > 0
      ? workspaces.map((directory) => ({ directory, origin: "workspace" }))
      : [{ directory: "", origin: "root" }];
  const known = new Set(detected.map((candidate) => candidate.directory));
  const declared = Object.keys(config.apps)
    .map(configDirectory)
    .filter((directory) => !known.has(directory))
    .map((directory): Candidate => ({ directory, origin: "nfp.json" }));
  return [...detected, ...declared].filter(
    (candidate) => candidate.origin !== "root" || existsSync(join(root, "package.json")),
  );
};

export const detect = (rootInput: string, configInput?: NfpConfig): DetectReport => {
  const root = resolve(rootInput);
  const config = configInput ?? loadConfig(root);
  const workspaces = findPackageDirectories(root);
  const stacks: Stack[] = [];
  const skipped: SkippedPackage[] = [];
  for (const candidate of candidatesFor(root, workspaces, config)) {
    const found = existsSync(join(root, candidate.directory))
      ? detectStack(root, candidate.directory, candidate.origin)
      : { reason: "directory does not exist" };
    if ("reason" in found) {
      skipped.push({ directory: candidate.directory === "" ? "." : candidate.directory, origin: candidate.origin, reason: found.reason });
    } else {
      stacks.push(found);
    }
  }
  const orchestrators = detectOrchestrators(root);
  if (orchestrators.includes("procfile")) stacks.push(...readProcfile(root).map(procfileStack));
  const declared = Object.keys(config.apps).map(configDirectory);
  const e2eDirectories = [...new Set(["", ...workspaces, ...declared])].filter((directory) =>
    existsSync(join(root, directory)),
  );
  return {
    root,
    packageManager: detectPackageManager(root),
    workspaces,
    orchestrators,
    portlessConfig: firstExisting(root, ["portless.json"]),
    stacks,
    skipped,
    e2e: e2eDirectories.flatMap((directory) => detectE2e(root, directory)),
  };
};
