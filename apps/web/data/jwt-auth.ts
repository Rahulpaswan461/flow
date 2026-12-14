import type { CodePayload, Diagram } from "@flow-diagram/schema";

/** Builds a code payload whose `lineNumbers` match the snippet's length. */
function code(
  language: string,
  file: string,
  startLine: number,
  snippet: string,
  highlightLines: number[] = [],
): CodePayload {
  const body = snippet.replace(/^\n/, "").replace(/\s+$/, "");
  const lines = body.split("\n").length;
  return {
    kind: "code",
    language,
    file,
    snippet: body,
    lineNumbers: { start: startLine, end: startLine + lines - 1 },
    ...(highlightLines.length ? { highlightLines } : {}),
  };
}

export const jwtAuthDiagram: Diagram = {
  schemaVersion: "1.0",
  meta: {
    title: "How JWT Authentication & Refresh Tokens Work",
    summary:
      "A short-lived access token proves who you are on every request, while a long-lived, rotating refresh token quietly gets you a new one. Step through login, an API call, expiry, refresh and theft detection.",
    domainTag: "web-security",
    diagramType: "architecture",
  },
  nodes: [
    {
      id: "client",
      label: "Browser SPA",
      nodeType: "actor",
      description: "Keeps the access token in memory and lets the browser hold the refresh token in an HttpOnly cookie.",
      payload: {
        kind: "markdown",
        notes: `**Where do the tokens live?**

| Token | Storage | Why |
| --- | --- | --- |
| Access token | JS memory (a variable) | Never touches \`localStorage\`, so an XSS payload can't read it after a reload. |
| Refresh token | \`HttpOnly; Secure; SameSite=Strict\` cookie scoped to \`/auth/refresh\` | JavaScript can't read it at all, and it is only sent to one endpoint. |

On page reload the app has no access token, so it immediately calls \`/auth/refresh\` to get one.`,
      },
    },
    {
      id: "login",
      label: "POST /auth/login",
      nodeType: "service",
      description: "Checks the password hash, then asks the token service for a fresh token pair.",
      payload: code(
        "typescript",
        "src/routes/auth.ts",
        12,
        `
router.post("/auth/login", async (req, res) => {
  const { email, password } = LoginBody.parse(req.body);
  const user = await db.user.findUnique({ where: { email } });

  // Same error and timing whether the user exists or not.
  const ok = user && (await argon2.verify(user.passwordHash, password));
  if (!ok) return res.status(401).json({ error: "invalid_credentials" });

  const { accessToken, refreshToken } = await issueTokenPair(user.id);
  setRefreshCookie(res, refreshToken);
  res.json({ accessToken, expiresIn: 900 });
});`,
        [17, 20, 21],
      ),
    },
    {
      id: "token-service",
      label: "Token Service",
      nodeType: "service",
      description: "Mints a signed 15-minute JWT and a random 30-day refresh token in one family.",
      payload: code(
        "typescript",
        "src/auth/tokens.ts",
        8,
        `
const ACCESS_TTL = "15m";
const REFRESH_TTL_DAYS = 30;

export async function issueTokenPair(userId: string, familyId = randomUUID()) {
  const accessToken = await new SignJWT({ scope: "read:profile" })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime(ACCESS_TTL)
    .sign(SECRET);

  const refreshToken = randomBytes(32).toString("base64url");
  await refreshTokens.insert({
    tokenHash: sha256(refreshToken),
    userId,
    familyId,
    expiresAt: addDays(new Date(), REFRESH_TTL_DAYS),
  });
  return { accessToken, refreshToken };
}`,
        [12, 13, 19, 21],
      ),
      subDiagram: {
        meta: {
          title: "Signing a JWT",
          summary: "A JWT is two base64url-encoded JSON objects plus a signature over both. Anyone can read it; only the key holder can produce it.",
          domainTag: "web-security",
          diagramType: "flowchart",
        },
        nodes: [
          {
            id: "header",
            label: "Header",
            nodeType: "data",
            description: "Which algorithm signed the token.",
            payload: code("json", "header.json", 1, `{ "alg": "HS256", "typ": "JWT" }`),
          },
          {
            id: "claims",
            label: "Claims (payload)",
            nodeType: "data",
            description: "Who the token is about and when it expires. Readable by anyone.",
            payload: code(
              "json",
              "payload.json",
              1,
              `
{
  "sub": "usr_8f3a21",
  "scope": "read:profile",
  "iat": 1765436400,
  "exp": 1765437300
}`,
              [5],
            ),
          },
          {
            id: "encode",
            label: "base64url encode",
            nodeType: "process",
            description: "Each JSON part becomes URL-safe text. This is encoding, not encryption.",
            payload: {
              kind: "markdown",
              notes:
                "`base64url` swaps `+` → `-` and `/` → `_` and drops `=` padding, so the token is safe in headers and URLs.\n\n> Never put secrets in the claims. Paste any JWT into a decoder and the payload is right there.",
            },
          },
          {
            id: "sign",
            label: "HMAC-SHA256 sign",
            nodeType: "process",
            description: "Signs `header.payload` with the server secret.",
            payload: {
              kind: "markdown",
              notes: "The signature covers both encoded parts joined by a dot. Change one character of the payload and the signature no longer matches.",
              formulas: [
                {
                  tex: "\\text{sig} = \\operatorname{HMAC}_{\\text{SHA256}}\\big(K,\\ \\text{b64u}(h) \\,\\|\\, \\text{.} \\,\\|\\, \\text{b64u}(p)\\big)",
                  label: "HS256 signature",
                },
              ],
            },
            subDiagram: {
              meta: {
                title: "Inside HMAC-SHA256",
                summary: "HMAC hashes the message twice with two different key-derived pads, which blocks length-extension attacks on plain SHA-256.",
                domainTag: "cryptography",
                diagramType: "concept",
              },
              nodes: [
                { id: "key", label: "Secret key K", nodeType: "data", description: "At least 256 random bits, padded to the 64-byte block size." },
                { id: "inner", label: "Inner hash", nodeType: "process", payload: { kind: "markdown", notes: "Hash the message with the key XOR'd against `ipad` (0x36 repeated).", formulas: [{ tex: "i = H\\big((K \\oplus \\text{ipad}) \\,\\|\\, m\\big)" }] } },
                { id: "outer", label: "Outer hash", nodeType: "process", payload: { kind: "markdown", notes: "Hash the inner result again with the key XOR'd against `opad` (0x5c repeated).", formulas: [{ tex: "\\operatorname{HMAC}(K, m) = H\\big((K \\oplus \\text{opad}) \\,\\|\\, i\\big)" }] } },
                { id: "mac", label: "32-byte tag", nodeType: "end", description: "base64url-encoded, this becomes the third part of the JWT." },
              ],
              edges: [
                { id: "key-inner", source: "key", target: "inner", dataFlowType: "data", label: "K ⊕ ipad" },
                { id: "key-outer", source: "key", target: "outer", dataFlowType: "data", label: "K ⊕ opad" },
                { id: "inner-outer", source: "inner", target: "outer", dataFlowType: "data", label: "inner digest" },
                { id: "outer-mac", source: "outer", target: "mac", dataFlowType: "data" },
              ],
              steps: [
                { stepNumber: 1, activeNodeIds: ["key", "inner"], activeEdgeIds: ["key-inner"], narration: "The key is mixed with the inner pad and prepended to the message, then hashed." },
                { stepNumber: 2, activeNodeIds: ["key", "inner", "outer"], activeEdgeIds: ["key-outer", "inner-outer"], narration: "The inner digest is hashed again behind the key mixed with the outer pad." },
                { stepNumber: 3, activeNodeIds: ["outer", "mac"], activeEdgeIds: ["outer-mac"], narration: "The result is a fixed 32-byte tag. Without K, nobody can compute it for a modified payload." },
              ],
            },
          },
          {
            id: "jwt",
            label: "header.payload.signature",
            nodeType: "end",
            description: "Three dot-separated parts, about 200 bytes.",
            payload: code(
              "text",
              "access-token.txt",
              1,
              `
eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9
.eyJzdWIiOiJ1c3JfOGYzYTIxIiwic2NvcGUiOiJyZWFkOnByb2ZpbGUiLCJpYXQiOjE3NjU0MzY0MDAsImV4cCI6MTc2NTQzNzMwMH0
.4Hb1lJ5sXqvC0mWQ0tq7h7m1m8Yd3bJm7cK1kQ0J2xA`,
              [3],
            ),
          },
        ],
        edges: [
          { id: "header-encode", source: "header", target: "encode", dataFlowType: "data" },
          { id: "claims-encode", source: "claims", target: "encode", dataFlowType: "data" },
          { id: "encode-sign", source: "encode", target: "sign", dataFlowType: "data", label: "h.p" },
          { id: "sign-jwt", source: "sign", target: "jwt", dataFlowType: "data", label: "signature" },
          { id: "encode-jwt", source: "encode", target: "jwt", dataFlowType: "data", label: "h.p" },
        ],
        steps: [
          { stepNumber: 1, activeNodeIds: ["header", "claims"], activeEdgeIds: [], narration: "Start with two small JSON objects: the header names the algorithm, the claims say who and until when.", stateSnapshot: { alg: "HS256", sub: "usr_8f3a21", exp: "iat + 900s" } },
          { stepNumber: 2, activeNodeIds: ["header", "claims", "encode"], activeEdgeIds: ["header-encode", "claims-encode"], narration: "Both are base64url-encoded and joined with a dot. Anyone can reverse this step." },
          { stepNumber: 3, activeNodeIds: ["encode", "sign"], activeEdgeIds: ["encode-sign"], narration: "The server signs that string with its secret. Drill into this node to see how HMAC works." },
          { stepNumber: 4, activeNodeIds: ["sign", "jwt", "encode"], activeEdgeIds: ["sign-jwt", "encode-jwt"], narration: "Append the signature as the third part. That string is the access token.", stateSnapshot: { parts: 3, bytes: 197 } },
        ],
      },
    },
    {
      id: "store",
      label: "Refresh Token Store",
      nodeType: "storage",
      description: "Postgres table of hashed refresh tokens, grouped by family for reuse detection.",
      payload: code(
        "sql",
        "migrations/004_refresh_tokens.sql",
        1,
        `
CREATE TABLE refresh_tokens (
  token_hash  bytea PRIMARY KEY,        -- sha256(token), never the raw value
  user_id     text NOT NULL REFERENCES users(id),
  family_id   uuid NOT NULL,            -- all rotations of one login
  used_at     timestamptz,              -- set when rotated
  revoked_at  timestamptz,
  expires_at  timestamptz NOT NULL
);
CREATE INDEX ON refresh_tokens (family_id);`,
        [2, 4, 5],
      ),
    },
    {
      id: "access-token",
      label: "Access Token (JWT)",
      nodeType: "concept",
      description: "Stateless proof of identity. Valid for 15 minutes, checked without a database call.",
      payload: {
        kind: "markdown",
        notes: `A JWT is **self-contained**: the API trusts it because the signature checks out, not because it looked anything up.

That makes every request cheap, but it also means a stolen access token works until it expires. So keep the lifetime short:

- Short TTL (5–15 min) limits the damage window.
- Revocation is handled at the *refresh* step instead.

The risk window is roughly:`,
        formulas: [{ tex: "\\text{exposure} \\le \\text{TTL}_{\\text{access}} = 900\\,\\text{s}", label: "worst case for a stolen access token" }],
      },
    },
    {
      id: "api",
      label: "Resource API",
      nodeType: "service",
      description: "Every route runs the auth middleware: verify signature, check expiry, attach the user.",
      payload: code(
        "typescript",
        "src/middleware/requireAuth.ts",
        5,
        `
export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  const token = req.headers.authorization?.replace(/^Bearer /, "");
  if (!token) return res.status(401).json({ error: "missing_token" });

  try {
    const { payload } = await jwtVerify(token, SECRET, {
      algorithms: ["HS256"], // never accept "none" or an attacker-chosen alg
    });
    req.user = { id: payload.sub!, scope: payload.scope as string };
    next();
  } catch (err) {
    const code = err instanceof errors.JWTExpired ? "token_expired" : "invalid_token";
    res.status(401).json({ error: code });
  }
}`,
        [10, 11, 13, 16],
      ),
      subDiagram: {
        meta: {
          title: "Verifying an access token",
          summary: "The middleware's decision path. Every branch either attaches a user or returns 401.",
          domainTag: "web-security",
          diagramType: "flowchart",
        },
        nodes: [
          { id: "extract", label: "Read Authorization", nodeType: "start", description: "Strip the `Bearer ` prefix." },
          { id: "alg", label: "alg allowed?", nodeType: "decision", description: "Only HS256. Rejects `none` and algorithm-confusion attacks." },
          {
            id: "sig",
            label: "Signature valid?",
            nodeType: "decision",
            description: "Recompute HMAC over header.payload and compare in constant time.",
            payload: code(
              "typescript",
              "node_modules/jose/verify.ts",
              41,
              `
const expected = hmacSha256(key, \`\${parts[0]}.\${parts[1]}\`);
if (!timingSafeEqual(expected, base64url.decode(parts[2]))) {
  throw new JWSSignatureVerificationFailed();
}`,
              [42],
            ),
          },
          { id: "exp", label: "exp > now?", nodeType: "decision", description: "Allow a few seconds of clock skew, nothing more." },
          { id: "attach", label: "req.user = claims", nodeType: "end", description: "The route handler runs with a trusted identity." },
          { id: "reject", label: "401 Unauthorized", nodeType: "end", description: "Body says `token_expired` or `invalid_token` so the client knows whether to refresh." },
        ],
        edges: [
          { id: "extract-alg", source: "extract", target: "alg", dataFlowType: "control" },
          { id: "alg-sig", source: "alg", target: "sig", dataFlowType: "control", label: "yes" },
          { id: "alg-reject", source: "alg", target: "reject", dataFlowType: "control", label: "no" },
          { id: "sig-exp", source: "sig", target: "exp", dataFlowType: "control", label: "yes" },
          { id: "sig-reject", source: "sig", target: "reject", dataFlowType: "control", label: "no" },
          { id: "exp-attach", source: "exp", target: "attach", dataFlowType: "control", label: "yes" },
          { id: "exp-reject", source: "exp", target: "reject", dataFlowType: "control", label: "expired" },
        ],
        steps: [
          { stepNumber: 1, activeNodeIds: ["extract", "alg"], activeEdgeIds: ["extract-alg"], narration: "Pull the token out of the header and check the algorithm before trusting anything inside it." },
          { stepNumber: 2, activeNodeIds: ["alg", "sig"], activeEdgeIds: ["alg-sig"], narration: "Recompute the signature with the server's key. A tampered payload fails here.", stateSnapshot: { expected: "4Hb1lJ5s…", received: "4Hb1lJ5s…", match: true } },
          { stepNumber: 3, activeNodeIds: ["sig", "exp", "attach"], activeEdgeIds: ["sig-exp", "exp-attach"], narration: "Not expired, so the claims become req.user. No database was touched.", stateSnapshot: { now: 1765436700, exp: 1765437300, remaining: "600s" } },
          { stepNumber: 4, activeNodeIds: ["exp", "reject"], activeEdgeIds: ["exp-reject"], narration: "Fifteen minutes later the same token fails the expiry check and the client gets 401 token_expired.", stateSnapshot: { now: 1765437305, exp: 1765437300, error: "token_expired" } },
        ],
      },
    },
    {
      id: "refresh",
      label: "POST /auth/refresh",
      nodeType: "service",
      description: "Swaps a valid refresh token for a new pair, and kills the whole family if an old one is replayed.",
      payload: code(
        "typescript",
        "src/routes/auth.ts",
        30,
        `
router.post("/auth/refresh", async (req, res) => {
  const presented = req.cookies["rt"];
  const row = await refreshTokens.findByHash(sha256(presented));
  if (!row || row.revokedAt || row.expiresAt < new Date()) return res.sendStatus(401);

  if (row.usedAt) {
    // Already rotated: someone is replaying a stolen token.
    await refreshTokens.revokeFamily(row.familyId);
    return res.status(401).json({ error: "token_reused" });
  }

  await refreshTokens.markUsed(row.tokenHash);
  const pair = await issueTokenPair(row.userId, row.familyId);
  setRefreshCookie(res, pair.refreshToken);
  res.json({ accessToken: pair.accessToken, expiresIn: 900 });
});`,
        [35, 37, 41, 42],
      ),
      subDiagram: {
        meta: {
          title: "Rotation & reuse detection",
          summary: "Each refresh token works exactly once. Seeing a used one again means it was copied, so every token from that login is revoked.",
          domainTag: "web-security",
          diagramType: "flowchart",
        },
        nodes: [
          { id: "lookup", label: "Look up sha256(token)", nodeType: "start" },
          { id: "valid", label: "Exists, not expired?", nodeType: "decision" },
          { id: "used", label: "Already used?", nodeType: "decision", description: "The key question for theft detection." },
          { id: "rotate", label: "Mark used, issue new", nodeType: "process", description: "New token keeps the same family_id." },
          { id: "revoke", label: "Revoke whole family", nodeType: "end", description: "Both the thief and the real user are logged out." },
          { id: "deny", label: "401", nodeType: "end" },
        ],
        edges: [
          { id: "lookup-valid", source: "lookup", target: "valid", dataFlowType: "control" },
          { id: "valid-used", source: "valid", target: "used", dataFlowType: "control", label: "yes" },
          { id: "valid-deny", source: "valid", target: "deny", dataFlowType: "control", label: "no" },
          { id: "used-rotate", source: "used", target: "rotate", dataFlowType: "control", label: "no" },
          { id: "used-revoke", source: "used", target: "revoke", dataFlowType: "control", label: "yes" },
        ],
        steps: [
          { stepNumber: 1, activeNodeIds: ["lookup", "valid"], activeEdgeIds: ["lookup-valid"], narration: "Hash the cookie value and find its row. The raw token is never stored." },
          { stepNumber: 2, activeNodeIds: ["valid", "used", "rotate"], activeEdgeIds: ["valid-used", "used-rotate"], narration: "First use: mark it used and issue a fresh pair in the same family.", stateSnapshot: { family: "fam_71c2", rt1: "used", rt2: "active" } },
          { stepNumber: 3, activeNodeIds: ["used", "revoke"], activeEdgeIds: ["used-revoke"], narration: "If rt1 shows up again, someone else has it. Revoke the family so rt2 dies too.", stateSnapshot: { family: "fam_71c2", rt1: "revoked", rt2: "revoked" } },
        ],
      },
    },
  ],
  edges: [
    { id: "client-login", source: "client", target: "login", dataFlowType: "request", label: "email + password" },
    { id: "login-issue", source: "login", target: "token-service", dataFlowType: "control", label: "issueTokenPair()" },
    { id: "issue-mint", source: "token-service", target: "access-token", dataFlowType: "data", label: "signs" },
    { id: "issue-store", source: "token-service", target: "store", dataFlowType: "data", label: "save hash" },
    { id: "issue-client", source: "token-service", target: "client", dataFlowType: "response", label: "access + refresh" },
    { id: "client-api", source: "client", target: "api", dataFlowType: "request", label: "Bearer token" },
    { id: "api-verify", source: "api", target: "access-token", dataFlowType: "dependency", label: "verify" },
    { id: "api-401", source: "api", target: "client", dataFlowType: "response", label: "401 expired" },
    { id: "client-refresh", source: "client", target: "refresh", dataFlowType: "request", label: "rt cookie" },
    { id: "refresh-store", source: "refresh", target: "store", dataFlowType: "data", label: "rotate" },
    { id: "refresh-issue", source: "refresh", target: "token-service", dataFlowType: "control", label: "new pair" },
  ],
  steps: [
    {
      stepNumber: 1,
      title: "Log in",
      activeNodeIds: ["client", "login"],
      activeEdgeIds: ["client-login"],
      narration: "The user submits their email and password over HTTPS. This is the only time the password leaves the browser.",
      stateSnapshot: { email: "ada@example.com", accessToken: null, refreshCookie: null },
    },
    {
      stepNumber: 2,
      title: "Check password",
      activeNodeIds: ["login", "token-service"],
      activeEdgeIds: ["login-issue"],
      narration: "The server verifies the password against its argon2 hash. On success it asks the token service for a new token pair.",
      stateSnapshot: { userId: "usr_8f3a21", passwordOk: true },
    },
    {
      stepNumber: 3,
      title: "Mint access token",
      activeNodeIds: ["token-service", "access-token"],
      activeEdgeIds: ["issue-mint"],
      narration: "A JWT is signed with sub, scope and a 15-minute exp. Drill into the Token Service to see exactly how signing works.",
      stateSnapshot: { alg: "HS256", sub: "usr_8f3a21", iat: 1765436400, exp: 1765437300 },
    },
    {
      stepNumber: 4,
      title: "Store refresh token",
      activeNodeIds: ["token-service", "store"],
      activeEdgeIds: ["issue-store"],
      narration: "A random refresh token is generated. Only its SHA-256 hash is saved, tagged with a new family id.",
      stateSnapshot: { familyId: "fam_71c2", tokenHash: "sha256:9f2c…e41a", expiresAt: "2027-01-10" },
    },
    {
      stepNumber: 5,
      title: "Return tokens",
      activeNodeIds: ["token-service", "client"],
      activeEdgeIds: ["issue-client"],
      narration: "The access token comes back in the JSON body and is kept in memory. The refresh token arrives as an HttpOnly cookie JavaScript can't read.",
      stateSnapshot: { accessToken: "eyJhbGciOiJIUzI1NiJ9.eyJzdWIi…", refreshCookie: "rt=•••• (HttpOnly)", expiresIn: 900 },
    },
    {
      stepNumber: 6,
      title: "Call the API",
      activeNodeIds: ["client", "api", "access-token"],
      activeEdgeIds: ["client-api", "api-verify"],
      narration: "Each API call sends the token as a Bearer header. The API checks the signature and expiry locally, with no database round-trip.",
      stateSnapshot: { authorization: "Bearer eyJhbGci…", verified: true, user: { id: "usr_8f3a21", scope: "read:profile" } },
    },
    {
      stepNumber: 7,
      title: "Token expires",
      activeNodeIds: ["api", "client"],
      activeEdgeIds: ["api-401"],
      narration: "Fifteen minutes later the same token fails the exp check. The API answers 401 with error token_expired.",
      stateSnapshot: { now: 1765437305, exp: 1765437300, status: 401, error: "token_expired" },
    },
    {
      stepNumber: 8,
      title: "Refresh",
      activeNodeIds: ["client", "refresh", "store"],
      activeEdgeIds: ["client-refresh", "refresh-store"],
      narration: "The client calls /auth/refresh; the browser attaches the cookie automatically. The old refresh token is marked used.",
      stateSnapshot: { familyId: "fam_71c2", rt1: "used", rt2: "pending" },
    },
    {
      stepNumber: 9,
      title: "New pair",
      activeNodeIds: ["refresh", "token-service", "client"],
      activeEdgeIds: ["refresh-issue", "issue-client"],
      narration: "A brand-new access and refresh token are issued in the same family, and the client retries its original request. The user never noticed.",
      stateSnapshot: { accessToken: "eyJhbGciOiJIUzI1NiJ9.eyJpYXQi…", rt1: "used", rt2: "active", retried: "GET /me" },
    },
    {
      stepNumber: 10,
      title: "Detect theft",
      activeNodeIds: ["refresh", "store"],
      activeEdgeIds: ["refresh-store"],
      narration: "If anyone presents rt1 again, it was copied. The server revokes the entire family, logging out both the attacker and the user. Drill into the refresh endpoint for the full decision path.",
      stateSnapshot: { presented: "rt1", usedAt: "2026-12-11T07:15:05Z", action: "revoke family fam_71c2" },
    },
  ],
};
