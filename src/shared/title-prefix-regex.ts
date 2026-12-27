import { RE2JS } from 're2js'

export const MAX_REGEX_LENGTH = 200

/** Matching takes at most (program size x title length) steps. Counted repeats can make a short pattern very large. */
const MAX_PROGRAM_SIZE = 1000

const UNSUPPORTED = /\\[1-9]|\(\?<?[=!]/

/**
 * Compiles a custom pattern with RE2. A pattern can come from a file of another person and runs on every card title.
 * RE2 has no backtracking, so no pattern can freeze the page. Throws when RE2 cannot read the pattern.
 */
export const compileRegex = (source: string): RE2JS => RE2JS.compile(source, RE2JS.CASE_INSENSITIVE)

/** Why a custom pattern cannot be used, or null when it can. */
export function regexError(source: string): string | null {
  if (source.trim() === '') {
    return 'Enter a regular expression.'
  }
  if (source.length > MAX_REGEX_LENGTH) {
    return `Keep the pattern under ${MAX_REGEX_LENGTH} characters.`
  }

  let regex: RE2JS

  try {
    regex = compileRegex(source)
  } catch {
    return UNSUPPORTED.test(source)
      ? 'Do not use backreferences, lookaheads or lookbehinds.'
      : 'The pattern is not valid.'
  }
  if (regex.programSize() > MAX_PROGRAM_SIZE) {
    return 'The pattern is too complex. Use smaller repeat counts.'
  }
  if (regex.groupCount() === 0) {
    return 'Add a capture group with parentheses around the prefix, such as ([A-Z]+).'
  }
  if (regex.matcher('').lookingAt()) {
    return 'The pattern must not match an empty string.'
  }

  return null
}
