/** Turns user input ("https://Foo.atlassian.net/browse/X") into a bare lowercase host, or null when it is not one. */
export function normalizeDomain(input: string): string | null {
  const trimmed = input.trim().toLowerCase()

  if (trimmed === '') {
    return null
  }

  const host = trimmed.replace(/^[a-z]+:\/\//, '').split(/[/?#]/)[0] ?? ''

  return /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/.test(host) ? host : null
}

export function toMatchPattern(domain: string): string {
  return `https://${domain}/*`
}
