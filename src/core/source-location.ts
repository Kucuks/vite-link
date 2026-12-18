export function offsetToLineCol(text: string, offset: number): { line: number; column: number } {
  let line = 1
  let lastNewline = -1
  const limit = Math.min(offset, text.length)
  for (let i = 0; i < limit; i += 1) {
    if (text.codePointAt(i) === 10) {
      line += 1
      lastNewline = i
    }
  }
  return { line, column: limit - lastNewline }
}
