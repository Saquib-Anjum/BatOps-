// Trusted broker inputs only. Never accept check results from the repair agent.
export interface CandidateEvidence {
  repositoryId: string;
  revision: string;
  test: boolean;
  typecheck: boolean;
  build: boolean;
  sonar: {
    projectKey: string;
    revision: string;
    analysisId: string;
    status: string;
  } | null;
}

export function assessCandidate(
  expected: { repositoryId: string; head: string; projectKey: string },
  evidence: CandidateEvidence,
) {
  if (
    !expected.repositoryId.trim() ||
    expected.repositoryId !== evidence.repositoryId ||
    !/^[0-9a-f]{40}$/.test(expected.head) ||
    expected.head !== evidence.revision
  ) {
    return "candidate-mismatch";
  }
  if (
    evidence.test !== true ||
    evidence.typecheck !== true ||
    evidence.build !== true
  ) {
    return "checks-incomplete";
  }
  const { sonar } = evidence;
  if (
    !expected.projectKey.trim() ||
    !sonar?.analysisId.trim() ||
    sonar.projectKey !== expected.projectKey ||
    sonar.revision !== expected.head ||
    sonar.status !== "OK"
  ) {
    return "quality-unverified";
  }
  return "eligible-for-review";
}
