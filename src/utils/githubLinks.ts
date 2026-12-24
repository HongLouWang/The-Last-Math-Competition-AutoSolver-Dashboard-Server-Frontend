export interface GithubProofLinkParams {
  forkRepo?: string | null;
  upstreamRepo?: string | null;
  prUrl?: string | null;
  branch?: string | null;
  commitSha?: string | null;
  submissionDir?: string | null;
  problemId?: string | null;
}

export interface GithubProofLinks {
  repoSlug: string;
  ref: string;
  mainLeanUrl: string;
  reportTexUrl: string;
  reportPdfUrl: string;
  commitUrl: string | null;
}

function normalizeRepoSlug(raw: string | null | undefined): string {
  if (!raw) return "";
  let cleaned = raw.trim();
  cleaned = cleaned.replace(/^https?:\/\/github\.com\//i, "");
  cleaned = cleaned.replace(/\.git$/i, "");
  cleaned = cleaned.replace(/^\/+|\/+$/g, "");
  if (!cleaned || cleaned.toLowerCase().includes("your-github-id")) return "";
  return /^[^/\s]+\/[^/\s]+$/.test(cleaned) ? cleaned : "";
}

function normalizeSubDir(submissionDir: string | null | undefined, problemId: string | null | undefined): string {
  const raw = (submissionDir || "").trim().replace(/^\/+|\/+$/g, "");
  if (raw) {
    const idx = raw.lastIndexOf("submissions/");
    if (idx !== -1) return raw.slice(idx);
    if (!raw.startsWith("var/")) return raw;
  }
  if (problemId) return `submissions/${problemId}`;
  return "";
}

export function buildGithubProofLinks(params: GithubProofLinkParams): GithubProofLinks | null {
  const repoSlug = normalizeRepoSlug(params.forkRepo) || normalizeRepoSlug(params.upstreamRepo);
  const ref = (params.commitSha || params.branch || "").trim();
  const subDir = normalizeSubDir(params.submissionDir, params.problemId);
  if (!repoSlug || !ref || !subDir) return null;

  const encodedRef = encodeURIComponent(ref);
  const baseBlob = `https://github.com/${repoSlug}/blob/${encodedRef}/${subDir}`;
  return {
    repoSlug,
    ref,
    mainLeanUrl: `${baseBlob}/lean/Main.lean`,
    reportTexUrl: `${baseBlob}/report.tex`,
    reportPdfUrl: `${baseBlob}/report.pdf`,
    commitUrl: params.commitSha ? `https://github.com/${repoSlug}/commit/${encodeURIComponent(params.commitSha)}` : null,
  };
}
