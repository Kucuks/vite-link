const ALWAYS_SECRET_PATTERN =
  /(secret|token|password|passwd|private|credential|database_url|redis_url|mongo_uri|mongodb_uri|postgres_uri|postgresql_uri|amqp_url|connection_string|bearer|cookie|session_id|signing_key|encryption_key|api_key|access_key|auth_key|client_secret|(?:^|[_-])(?:pwd|dsn|jwt|cert|pem)(?:$|[_-]))/i

const KEY_SUFFIX_PATTERN = /(?:^|[_-])key(?:$|[_-])/i
const SAFE_KEY_EXCEPTION_PATTERN =
  /(public[_-]?key|key[_-]?prefix|sort[_-]?key|primary[_-]?key|partition[_-]?key|cache[_-]?key[_-]?prefix|i18n[_-]?key)/i

export interface SecretPolicyOptions {
  allowInline?: readonly string[]
  secretPatterns?: ReadonlyArray<string | RegExp>
}

export function looksLikeSecretName(name: string, options?: SecretPolicyOptions): boolean {
  if (options?.allowInline?.includes(name)) return false

  if (options?.secretPatterns) {
    for (const pattern of options.secretPatterns) {
      if (typeof pattern === 'string') {
        if (name.toLowerCase().includes(pattern.toLowerCase())) return true
      } else {
        pattern.lastIndex = 0
        const matched = pattern.test(name)
        pattern.lastIndex = 0
        if (matched) return true
      }
    }
  }

  if (ALWAYS_SECRET_PATTERN.test(name)) return true
  if (KEY_SUFFIX_PATTERN.test(name) && !SAFE_KEY_EXCEPTION_PATTERN.test(name)) return true
  return false
}
