import type { DetectReport, E2eConfig, SkippedPackage, Stack } from "./detect/types.ts";
import { isPresent } from "./detect/files.ts";

const formatStack = (stack: Stack): string[] => {
  const ports = stack.ports.map((finding) => `${finding.port} (${finding.source})`).join(", ") || "none found";
  return [
    `  ${stack.name}  [${stack.role}${isPresent(stack.framework) ? `, ${stack.framework}` : ""}]  ${stack.directory}  (from ${stack.origin})`,
    `    dev:      ${stack.devCommand ? `${stack.devCommand.value}  (${stack.devCommand.source})` : "not found"}`,
    `    port:     ${stack.effectivePort ?? "unknown"}  <- ${ports}`,
    `    override: ${isPresent(stack.portEnv) ? `env:${stack.portEnv} (nfp up picks the port)` : stack.portOverride}`,
    ...stack.warnings.map((warning) => `    warning:  ${warning}`),
  ];
};

const formatSkipped = (entry: SkippedPackage): string => `  ${entry.directory}  (from ${entry.origin}): ${entry.reason}`;

const formatE2e = (config: E2eConfig): string[] => [
  `  ${config.runner}  ${config.configFile}`,
  `    baseURL:   ${config.baseUrl?.value ?? "not set"}`,
  `    webServer: ${config.webServer ? "yes" : "no"}`,
  `    env vars:  ${config.envVars.join(", ") || "none"}`,
  `    override:  ${config.override}`,
];

export const formatReport = (report: DetectReport): string =>
  [
    `root: ${report.root}`,
    `package manager: ${report.packageManager}`,
    `workspaces: ${report.workspaces.join(", ") || "none"}`,
    `orchestrators: ${report.orchestrators.join(", ") || "none"}`,
    `portless.json: ${report.portlessConfig ?? "absent"}`,
    "",
    `stacks (${report.stacks.length}):`,
    ...report.stacks.flatMap(formatStack),
    ...(report.skipped.length > 0 ? ["", `not launchable (${report.skipped.length}):`, ...report.skipped.map(formatSkipped)] : []),
    "",
    `e2e (${report.e2e.length}):`,
    ...report.e2e.flatMap(formatE2e),
  ].join("\n");
