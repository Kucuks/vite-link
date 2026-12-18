export function matchesPattern(value: string, patterns: Array<string | RegExp>): boolean {
  return patterns.some((pattern) => {
    if (typeof pattern === 'string') return value === pattern || value.startsWith(`${pattern}/`)
    pattern.lastIndex = 0
    const matched = pattern.test(value)
    pattern.lastIndex = 0
    return matched
  })
}

export function createPatternMatcher(patterns: Array<string | RegExp>): (value: string) => boolean {
  const exact = new Set<string>()
  const regexes: RegExp[] = []

  for (const pattern of patterns) {
    if (typeof pattern === 'string') exact.add(pattern)
    else regexes.push(pattern)
  }

  return (value: string): boolean => {
    if (exact.size > 0) {
      if (exact.has(value)) return true
      let slash = value.indexOf('/')
      while (slash !== -1) {
        if (exact.has(value.slice(0, slash))) return true
        slash = value.indexOf('/', slash + 1)
      }
    }

    for (const regex of regexes) {
      regex.lastIndex = 0
      const matched = regex.test(value)
      regex.lastIndex = 0
      if (matched) return true
    }

    return false
  }
}
