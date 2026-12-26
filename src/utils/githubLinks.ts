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
  cleaned = cleaned.replace(/^\/+|\/+$/g, "");
  cleaned = cleaned.replace(/\.git$/i, "");
  cleaned = cleaned.replace(/^\/+|\/+$/g, "");
  if (!cleaned || cleaned.toLowerCase().includes("your-github-id")) return "";
  return /^[^/\s]+\/[^/\s]+$/.test(cleaned) ? cleaned : "";
}

function extractRepoFromPrUrl(prUrl: string | null | undefined): string {
  if (!prUrl) return "";
  const match = prUrl.trim().match(/^https?:\/\/github\.com\/([^/\s]+\/[^/\s]+)\/pull\/\d+/i);
  return match ? normalizeRepoSlug(match[1]) : "";
}

function lastSegmentMarkerIndex(raw: string, markers: readonly string[]): number {
  let best = -1;
  for (const marker of markers) {
    let pos = raw.lastIndexOf(marker);
    while (pos !== -1) {
      if (pos === 0 || raw[pos - 1] === "/") {
        if (pos > best) best = pos;
        break;
      }
      pos = pos > 0 ? raw.lastIndexOf(marker, pos - 1) : -1;
    }
  }
  return best;
}

function normalizeSubDir(submissionDir: string | null | undefined, problemId: string | null | undefined): string {
  const raw = (submissionDir || "").trim().replace(/^\/+|\/+$/g, "");
  if (raw) {
    const idx = lastSegmentMarkerIndex(raw, ["solutions/", "submissions/"]);
    if (idx !== -1) return raw.slice(idx);
    if (!raw.startsWith("var/")) return raw;
  }
  const pid = (problemId || "").trim().replace(/^\/+|\/+$/g, "");
  if (pid) return `submissions/${pid}`;
  return "";
}

export function buildGithubProofLinks(params: GithubProofLinkParams): GithubProofLinks | null {
  const repoSlug =
    normalizeRepoSlug(params.forkRepo) ||
    normalizeRepoSlug(params.upstreamRepo) ||
    extractRepoFromPrUrl(params.prUrl);
  const commitSha = (params.commitSha || "").trim();
  const ref = (commitSha || params.branch || "").trim();
  const subDir = normalizeSubDir(params.submissionDir, params.problemId);
  if (!repoSlug || !ref || !subDir) return null;

  const encodedRef = encodeURIComponent(ref);
  const encodedSubDir = subDir.split("/").map(encodeURIComponent).join("/");
  const baseBlob = `https://github.com/${repoSlug}/blob/${encodedRef}/${encodedSubDir}`;
  return {
    repoSlug,
    ref,
    mainLeanUrl: `${baseBlob}/lean/Main.lean`,
    reportTexUrl: `${baseBlob}/report.tex`,
    reportPdfUrl: `${baseBlob}/report.pdf`,
    commitUrl: commitSha ? `https://github.com/${repoSlug}/commit/${encodeURIComponent(commitSha)}` : null,
  };
}
