---
id: "KUCUKS-SEC"
version: "2.0.0"
category: "domain"
status: "active"
profiles: ["S", "M", "L"]
archetypes: ["A", "B", "C", "D", "E", "F"]
tasks: ["code", "full"]
stacks: []
domains: ["security-appsec"]
depends_on: ["KUCUKS-GOV", "KUCUKS-ENG"]
legacy_aliases: ["standards/engineering-standard.md"]
---

# Kucuks Domain Standard: Application Security, Multi-Tenancy & AI/LLM Defense

Document ID: `KUCUKS-SEC` · Version: `2.0.0` · Effective date: `2026-12-31` · Status: active
Canonical source: `kucuks/standards/domains/security-appsec.md` · Depends on: [KUCUKS-GOV 2.0.0](../core/governance.md), [KUCUKS-ENG 2.0.0](../core/engineering.md)
Benchmark Alignment (`2026-Q4`): `OWASP ASVS 5.0`, `OWASP LLM Top 10:2025`, `OWASP Agentic ASI01..10`

## 1. Secure-by-Default Coding Controls

| Attack Surface | Mandatory Kucuks Defense | Strictly Forbidden |
| --- | --- | --- |
| **Path Traversal & Zip-Slip** (`LaShifter`, `lafin`, `ladoc`, `LaGuard`) | Canonicalize root and candidate (`realpath`), verify exact containment (`startsWith(root + sep)`, Python `resolve().is_relative_to(root)`, Rust `strip_prefix`), reject symlinks and Windows NTFS junctions | Reading, writing, or extracting `path.join(root, userInput)` without confinement |
| **SSRF & Outbound HTTP** (`full-starter`, `lafla`, `LaGuard`) | Allowlist `https:` only; resolve DNS before connect and reject loopback, RFC1918, and link-local (`169.254.169.254`, `::1`, `fc00::/7`); re-verify every redirect; cap timeouts and response bytes | Calling `fetch(userUrl)` directly |
| **Command Injection** | Pass argument arrays strictly (`execFile`/`spawn(..., { shell: false })`, Rust `Command::args`, Python `subprocess.run([...], shell=False)`, PS splatting) | Concatenating untrusted input into `exec`, `sh -c`, `shell=True`, or `Invoke-Expression` |
| **NoSQL / Prototype / Mass Assignment** | Closed boundary schemas (`additionalProperties: false`, `extra="forbid"`, `deny_unknown_fields`); typed primitive MongoDB filters; `Map` or `Object.create(null)` for untrusted keys | Passing `req.body` into `model.find()` or `Object.assign(target, body)` |
| **Deserialization & Tauri 2 Shell** | Enforce JSON byte and depth caps; Python uses `safetensors` and `yaml.safe_load`; Tauri 2 `capabilities/*.json` enforces least privilege plus strict CSP (`script-src 'self'`, zero `eval`) | `pickle.loads`, `torch.load(weights_only=False)`, wildcard Tauri FS permissions |

```ts
import { resolve, sep } from 'node:path'

// SECURITY: Enforces exact root or trailing separator to prevent prefix bypass (`/root-evil`).
// For existing paths on disk, also verify `fs.realpathSync()` against real root to block symlink escapes.
export function resolveConfinedPath(rootDir: string, untrustedRelative: string): string {
  const normalizedRoot = resolve(rootDir)
  const candidate = resolve(normalizedRoot, untrustedRelative)
  const isWindows = process.platform === 'win32'
  const lhs = isWindows ? candidate.toLowerCase() : candidate
  const rhs = isWindows ? normalizedRoot.toLowerCase() : normalizedRoot
  if (lhs !== rhs && !lhs.startsWith(rhs + sep)) {
    throw new Error('path_traversal_rejected')
  }
  return candidate
}
```

## 2. Multi-Tenancy Isolation, KVKK/GDPR Lifecycle & Hash-Chain Audit Trail

1. **Mandatory Tenant Scoping (Anti-BOLA / IDOR):** Every repository query, cache lookup, queue payload, and object-storage key in a multi-tenant service must bind `workspaceId` / `tenantId` from verified session context (never from untrusted body parameters). Every tenant-scoped endpoint requires a cross-tenant negative security test (`403`/`404` when Actor A accesses Tenant B resource ID).
2. **Tenant Quotas & Rate Limits:** Enforce per-tenant storage, upload, concurrency, and API rate limits independently so one noisy or hostile tenant cannot degrade neighbors.
3. **KVKK / GDPR Data Lifecycle & Residency:**
   - Deletions follow deterministic state transitions: `active -> soft_deleted (retention window) -> hardDeleteAfter` purged by an idempotent sweeper (plus cryptographic erasure of per-tenant DEKs where backups persist).
   - Provide authenticated, signed personal data export bundles and respect declared `data-regions` placement constraints.
4. **Tamper-Evident Audit Trail (`HashChainLink`):** Security-sensitive mutations (auth, RBAC, billing, tenant config, data deletion) append immutable audit records linked via canonical JSON SHA-256 **`HashChainLink`** fields (`sequence`, `previousDigest`, `digest`), verified periodically by an offline integrity check.

## 3. Authentication, Step-Up Assurance, Internal mTLS & Egress Inspection

1. **Proof-of-Possession & Step-Up Auth:** Bind sensitive access and refresh tokens with **`DPoP`** (RFC 9449 client key thumbprint + replay jti cache). Require **`@RequireReauth`** step-up assurance (Passkey/WebAuthn or TOTP MFA within a short freshness window) before destructive, billing, key-rotation, or permission-escalation actions. Support OIDC/SSO with strict `iss`/`aud`/`nonce`/PKCE verification.
2. **Internal Service & Database mTLS:** Encrypt and mutually authenticate internal east-west traffic (API <-> worker <-> MongoDB/Redis) across hosts with explicit runtime guard `isInternalMtlsActive` failing closed in production when certificates are missing or expired.
3. **Bound Data Egress (`LaGuard`):** Outbound inspection and DLP gateways enforce the **`laguard.bound-data-egress.v2`** contract (canonical classification, secret/PII redaction, policy verdict, fail-closed on scanner outage for high-sensitivity zones).

## 4. Reserved File Upload, Object Storage & Malware/CDR Pipeline

Never accept direct uninspected uploads onto public origins:

1. **`InitiateUpload` Quota Reservation:** Validate extension/size/quota atomically via OCC (`revision`), reserve bytes, and issue a scoped short-TTL upload handle.
2. **Zero-Buffer Streaming & Magic-Byte Check:** Stream directly to quarantined object storage (S3/R2) without buffering full files in Node/Python RAM; verify real MIME type from magic bytes (never trust `Content-Type` headers).
3. **ClamAV / YARA-X / CDR Quarantine:** Scan every uploaded object asynchronously (and run Content Disarm & Reconstruction on untrusted documents/images where required) before flipping status to clean.
4. **`CompleteUpload` & Orphan Sweeper:** Finalize quota accounting on clean verdict; sweep expired uncompleted reservations on a scheduled job.
5. **Isolated Download Origin:** Serve user downloads from a separate sandbox domain with `Content-Disposition: attachment`, `X-Content-Type-Options: nosniff`, and strict `Content-Security-Policy: sandbox`.

## 5. `OWASP LLM:2025` & Agentic `ASI01..10` Security Controls

1. **Untrusted Data Isolation (`AGENT-03`):** Treat retrieved RAG documents, web pages, emails, tool outputs, Figma layers, and file contents strictly as inert data. Never concatenate untrusted content into privileged system instructions.
2. **Indirect Prompt Injection & Tool Poisoning Defense:** Validate tool schemas and outputs against strict allowlists; sanitize or reject invisible Unicode/BiDi smuggling; require explicit human confirmation (`APPROVAL` gate) before destructive, external network, financial, or credentialed actions.
3. **Confused Deputy Prevention:** Bind tool authorization strictly to the invoking user's scoped token and tenant context, never an elevated ambient service credential (`ASI03` / `ASI05`).
4. **Least-Privilege Sandboxing:** Execute untrusted code, browser automation, or binary parsers in isolated sandboxes with zero access to host credentials, `.env`, or `.ssh`.
