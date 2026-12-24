import type { Issue } from "./broker.js";

export function sonarTask(project: string, key: string, issues: Issue[]) {
  const issue = issues.find((row) => row.key === key);
  if (
    !issue ||
    !/^[\w-]{1,128}$/.test(key) ||
    !issue.component.startsWith(`${project}:`) ||
    issue.rule !== "typescript:S1128" ||
    !["MINOR", "INFO"].includes(issue.severity) ||
    !issue.line ||
    issue.line > 16000
  )
    throw Error("Unsupported Sonar finding");
  const file = issue.component.slice(project.length + 1);
  if (!applicationFile(file)) throw Error("Unsupported Sonar location");
  return {
    key,
    rule: issue.rule,
    file,
    line: issue.line,
    severity: issue.severity,
    diagnostic:
      /^(?:Remove this unused import of|Remove the unused import of) '[\w$]{1,80}'\.$/.test(
        issue.message,
      )
        ? issue.message
        : "Unused import (diagnostic withheld)",
    risk: "low",
    impact: "maintainability",
    confidence: "exact analysis and source line",
  };
}
export type SonarTask = ReturnType<typeof sonarTask>;
export function applicationFile(file: string) {
  return (
    /^src\/(?:[\w-]+\/)*[\w.-]+\.ts$/.test(file) &&
    !file.includes("..") &&
    !/(?:^|[./_-])(?:__tests__|tests?|spec|fixtures?|__mocks__|mocks?|d)(?:[./_-]|$)/i.test(
      file,
    )
  );
}
export function expectedRemoval(task: SonarTask, files: Map<string, string>) {
  const lines = files.get(task.file)?.split("\n");
  const line = lines?.[task.line - 1];
  if (
    !lines ||
    !line ||
    !/^import type \{ *[\w$]+ *\} from (?:'[\w@./-]+'|"[\w@./-]+");?\r?$/.test(
      line,
    )
  )
    throw Error("Only a standalone type import is eligible");
  lines.splice(task.line - 1, 1);
  return lines.join("\n");
}
export function verifyRemoval(
  task: SonarTask,
  files: Map<string, string>,
  changes: Map<string, string>,
) {
  if (
    changes.size !== 1 ||
    changes.get(task.file) !== expectedRemoval(task, files)
  )
    throw Error("Out-of-scope Sonar patch");
}
