import { strict as assert } from 'node:assert'
import { describe, it } from 'node:test'
import { DEV_SITE_URL, resolveSiteUrl } from '@/lib/site-url.mjs'
import { S3_REGION_WILDCARD, apiOrigin, buildContentSecurityPolicy, parseOrigins, securityHeaders } from '@/lib/security-headers.mjs'

describe('W-001 NEXT_PUBLIC_SITE_URL', () => {
  it('development falls back to localhost when unset', () => {
    assert.equal(resolveSiteUrl({ value: undefined, nodeEnv: 'development' }), DEV_SITE_URL)
    assert.equal(resolveSiteUrl({ value: '  ', nodeEnv: 'test' }), DEV_SITE_URL)
  })

  it('a production build without it fails with a clear message (no localhost fallback)', () => {
    assert.throws(() => resolveSiteUrl({ value: undefined, nodeEnv: 'production' }), /NEXT_PUBLIC_SITE_URL is not set/)
    assert.throws(() => resolveSiteUrl({ value: '', nodeEnv: 'production' }), /NEXT_PUBLIC_SITE_URL is not set/)
  })

  it('accepts an https origin and normalises the trailing slash', () => {
    assert.equal(resolveSiteUrl({ value: 'https://www.example.com/', nodeEnv: 'production', vercelEnv: 'production' }), 'https://www.example.com')
  })

  it('refuses relative, non-origin, credentialed and non-https values', () => {
    for (const value of ['www.example.com', '/path', 'https://www.example.com/en', 'https://www.example.com/?a=1', 'https://user:pw@www.example.com', 'http://www.example.com', 'ftp://www.example.com']) {
      assert.throws(() => resolveSiteUrl({ value, nodeEnv: 'production' }), /NEXT_PUBLIC_SITE_URL/, value)
    }
  })

  it('allows plain http only for loopback hosts, and never on a Vercel production deployment', () => {
    assert.equal(resolveSiteUrl({ value: 'http://localhost:3002', nodeEnv: 'production' }), 'http://localhost:3002')
    assert.throws(() => resolveSiteUrl({ value: 'http://localhost:3000', nodeEnv: 'production', vercelEnv: 'production' }), /public domain/)
    assert.throws(() => resolveSiteUrl({ value: 'https://localhost', nodeEnv: 'production', vercelEnv: 'production' }), /public domain/)
  })
})

describe('W-002 security headers', () => {
  const production = securityHeaders({ isDev: false, apiUrl: 'https://api.example.com/api/v1', mediaOriginsValue: 'https://bond-media.s3.ap-south-1.amazonaws.com' })
  const header = (name: string) => production.headers.find((entry) => entry.key === name)?.value ?? ''
  const directive = (csp: string, name: string) => csp.split('; ').find((part) => part.startsWith(`${name} `)) ?? ''
  const csp = header('Content-Security-Policy')

  it('sets every required header', () => {
    for (const name of ['Content-Security-Policy', 'Strict-Transport-Security', 'X-Content-Type-Options', 'Referrer-Policy', 'Permissions-Policy', 'X-Frame-Options']) assert.ok(header(name), name)
    assert.equal(header('X-Content-Type-Options'), 'nosniff')
    assert.equal(header('X-Frame-Options'), 'DENY')
    assert.match(header('Strict-Transport-Security'), /^max-age=31536000$/)
    assert.deepEqual(production.warnings, [])
  })

  it('blocks framing, plugins, foreign forms and base-URI changes', () => {
    for (const part of ["frame-ancestors 'none'", "object-src 'none'", "form-action 'self'", "base-uri 'self'", "default-src 'self'"]) assert.ok(csp.includes(part), part)
  })

  it('lets the booking flow reach the API and Razorpay, and nothing else for scripts', () => {
    assert.equal(directive(csp, 'script-src'), "script-src 'self' 'unsafe-inline' https://checkout.razorpay.com")
    assert.ok(!directive(csp, 'script-src').includes("'unsafe-eval'"))
    const connect = directive(csp, 'connect-src')
    for (const source of ['https://api.example.com', 'https://api.razorpay.com', 'https://lumberjack.razorpay.com', 'https://bond-media.s3.ap-south-1.amazonaws.com']) assert.ok(connect.includes(source), source)
    for (const source of ['https://api.razorpay.com', 'https://checkout.razorpay.com', 'https://www.google.com', 'https://www.youtube-nocookie.com']) assert.ok(directive(csp, 'frame-src').includes(source), source)
  })

  it('has no bare wildcard source anywhere', () => {
    for (const part of csp.split('; ')) assert.ok(!/(^|\s)(\*|https:|http:)(\s|$)/.test(part), part)
  })

  it('the exact media origin replaces the regional S3 wildcard', () => {
    assert.ok(!csp.includes(S3_REGION_WILDCARD))
    const fallback = securityHeaders({ isDev: false, apiUrl: 'https://api.example.com/api/v1' })
    assert.ok(fallback.headers[0].value.includes(S3_REGION_WILDCARD))
    assert.match(fallback.warnings.join(' '), /MEDIA_ORIGINS is not set/)
  })

  it('development allows hot reload and the local API/MinIO, and sends no HSTS', () => {
    const dev = securityHeaders({ isDev: true, apiUrl: 'http://localhost:3000/api/v1' })
    const devCsp = dev.headers[0].value
    assert.ok(directive(devCsp, 'script-src').includes("'unsafe-eval'"))
    assert.ok(directive(devCsp, 'connect-src').includes('http://localhost:3000'))
    assert.ok(!dev.headers.some((entry) => entry.key === 'Strict-Transport-Security'))
    assert.ok(!devCsp.includes('upgrade-insecure-requests'))
  })

  it('accepts only exact secure origins for MEDIA_ORIGINS', () => {
    assert.deepEqual(parseOrigins('https://a.example.com, http://localhost:29000 https://*.example.com http://b.example.com https://c.example.com/path'), {
      origins: ['https://a.example.com', 'http://localhost:29000'],
      rejected: ['https://*.example.com', 'http://b.example.com', 'https://c.example.com/path'],
    })
  })

  it('a relative API URL (same-origin proxy) adds no extra origin', () => {
    assert.equal(apiOrigin('/api/v1'), '')
    assert.equal(apiOrigin(undefined), '')
    assert.equal(apiOrigin('https://api.example.com/api/v1'), 'https://api.example.com')
    assert.ok(!buildContentSecurityPolicy({ isDev: false, apiOrigin: '', mediaOrigins: [] }).includes('undefined'))
  })
})
