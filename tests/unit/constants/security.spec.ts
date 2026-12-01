import { describe, expect, it } from 'vitest'
import { contentSecurityPolicy, GOOGLE_TAG_SCRIPT_SOURCE } from '@constants/security'
import { API_CONTENT_SECURITY_POLICY } from '../../../server/src/lib/content-security'

const directives = (policy: string): Map<string, string[]> =>
  new Map(
    policy.split(';').map((part) => {
      const [name, ...sources] = part.trim().split(/\s+/)
      return [name, sources]
    })
  )

describe('contentSecurityPolicy', () => {
  // The bank's security review asks for script-src and frame-src to be stated.
  it('states where scripts and frames may come from', () => {
    const policy = directives(contentSecurityPolicy(false))
    expect(policy.get('script-src')).toEqual(["'self'", "'unsafe-inline'", GOOGLE_TAG_SCRIPT_SOURCE])
    expect(policy.get('frame-src')).toEqual(["'self'"])
  })

  it('keeps the directives that were there before', () => {
    const policy = directives(contentSecurityPolicy(false))
    expect(policy.get('frame-ancestors')).toEqual(["'self'"])
    expect(policy.get('base-uri')).toEqual(["'self'"])
    expect(policy.get('object-src')).toEqual(["'none'"])
    expect(policy.get('form-action')).toEqual(["'self'"])
  })

  it('allows eval only in development', () => {
    expect(directives(contentSecurityPolicy(false)).get('script-src')).not.toContain("'unsafe-eval'")
    expect(directives(contentSecurityPolicy(true)).get('script-src')).toContain("'unsafe-eval'")
  })

  it('lets the API load and be framed by nothing', () => {
    const policy = directives(API_CONTENT_SECURITY_POLICY)
    expect(policy.get('default-src')).toEqual(["'none'"])
    expect(policy.get('frame-ancestors')).toEqual(["'none'"])
  })
})
