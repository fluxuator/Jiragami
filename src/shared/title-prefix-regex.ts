export const MAX_REGEX_LENGTH = 200

function hasCaptureGroup(source: string): boolean {
  let inClass = false

  for (let index = 0; index < source.length; index += 1) {
    const char = source[index]

    if (char === '\\') {
      index += 1
    } else if (inClass) {
      inClass = char !== ']'
    } else if (char === '[') {
      inClass = true
    } else if (char === '(') {
      const next = source[index + 1] ?? ''
      const named = next === '?' && source[index + 2] === '<' && !'=!'.includes(source[index + 3] ?? '')

      if (next !== '?' || named) {
        return true
      }
    }
  }

  return false
}

const UNSAFE_PATTERN =
  /(\((?:[^()\\]|\\.)*[+*][^()]*\)|\[[^\]]*\][+*]|\.[+*])\s*[+*{]}|(\([^()]*\([^()]*[+*][^()]*\)[^()]*\))\s*[+*{]/

/** Why a custom pattern cannot be used, or null when it can. */
export function regexError(source: string): string | null {
  if (source.trim() === '') {
    return 'Enter a regular expression.'
  }
  if (source.length > MAX_REGEX_LENGTH) {
    return `Keep the pattern under ${MAX_REGEX_LENGTH} characters.`
  }
  if (UNSAFE_PATTERN.test(source)) {
    return 'Do not use nested quantifiers or repeated wildcards. They can make the pattern slow.'
  }
  if (/\\[1-9]/.test(source) || /\(\?<[=!]/.test(source)) {
    return 'Do not use backreferences or lookbehinds.'
  }

  let regex: RegExp

  try {
    regex = new RegExp(source, 'u')
  } catch {
    return 'The pattern is not valid.'
  }
  if (!hasCaptureGroup(source)) {
    return 'Add a capture group with parentheses around the prefix, such as ([A-Z]+).'
  }
  if (regex.exec('')?.[0] === '') {
    return 'The pattern must not match an empty string.'
  }

  return null
}
