// Catch common email typos ("gmail.con", "gmial.com") before a code is sent,
// so people don't accidentally create a second account.

const KNOWN_DOMAINS = ['gmail.com', 'yahoo.com', 'outlook.com', 'hotmail.com', 'icloud.com', 'live.com', 'ymail.com', 'aol.com', 'protonmail.com'];
const TLD_TYPOS: Record<string, string> = { con: 'com', cmo: 'com', comm: 'com', vom: 'com', xom: 'com', cpm: 'com', ocm: 'com', coom: 'com', clm: 'com' };

function distance(a: string, b: string): number {
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) dp[i][j] = Math.min(dp[i][j], dp[i - 2][j - 2] + 1);
    }
  }
  return dp[a.length][b.length];
}

/** A corrected address if `email` looks like a typo of a common one, else null. */
export function suggestEmailFix(email: string): string | null {
  const trimmed = email.trim().toLowerCase();
  const at = trimmed.lastIndexOf('@');
  if (at < 1) return null;
  const local = trimmed.slice(0, at);
  let domain = trimmed.slice(at + 1);
  if (!domain || KNOWN_DOMAINS.includes(domain)) return null;

  const dot = domain.lastIndexOf('.');
  if (dot > 0 && TLD_TYPOS[domain.slice(dot + 1)]) {
    domain = `${domain.slice(0, dot)}.${TLD_TYPOS[domain.slice(dot + 1)]}`;
  }
  if (!KNOWN_DOMAINS.includes(domain)) {
    // Closest well-known provider within two edits, if any.
    const best = KNOWN_DOMAINS
      .map(d => ({ d, n: distance(domain, d) }))
      .filter(x => x.n <= 2)
      .sort((a, b) => a.n - b.n)[0];
    if (best) domain = best.d;
  }

  const fixed = `${local}@${domain}`;
  return fixed !== trimmed ? fixed : null;
}
