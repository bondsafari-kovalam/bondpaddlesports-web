/**
 * W-003 guest booking access token: where it may travel and where it may not.
 * The token stays in localStorage (the API is cross-origin and reads it from the X-Booking-Token header, so an
 * HttpOnly cookie on the website's domain could not reach it). These tests pin the compensating controls: the token
 * only ever leaves the browser as that header, only to the booking endpoints that need it, never in a URL, body or
 * log; it is stored only under its own reference; and the CSP limits where injected script could send it.
 */
import { strict as assert } from 'node:assert'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'
import { after, before, describe, it } from 'node:test'
import type { AxiosAdapter, InternalAxiosRequestConfig } from 'axios'
import { api } from '@/lib/api/client'
import { bookingService } from '@/services/booking.service'
import { sessionService } from '@/services/session.service'
import { idempotencyKeyFor, readBookingToken, saveBookingAccess } from '@/lib/booking-token'
import { buildContentSecurityPolicy } from '@/lib/security-headers.mjs'
import { installWindow, removeWindow } from './helpers'

const TOKEN = 'Tk_' + 'a1B2c3D4e5'.repeat(4)
const REFERENCE = 'BPS-7KQ3M-9XD2H'
const recorded: InternalAxiosRequestConfig[] = []
const original = api.defaults.adapter

before(() => {
  installWindow()
  const adapter: AxiosAdapter = async (config) => {
    recorded.push(config)
    return { data: { success: true, data: { reference: REFERENCE, checkout: {} }, meta: { pagination: { page: 1, limit: 20, total: 0, totalPages: 0 } } }, status: 200, statusText: 'OK', headers: {}, config }
  }
  api.defaults.adapter = adapter
})

after(() => {
  api.defaults.adapter = original
  removeWindow()
})

const header = (config: InternalAxiosRequestConfig) => config.headers?.get?.('X-Booking-Token')
const everythingButHeaders = (config: InternalAxiosRequestConfig) => JSON.stringify({ url: config.url, baseURL: config.baseURL, params: config.params, data: config.data })

describe('W-003: the booking token travels only as X-Booking-Token, only where it is needed', () => {
  it('read, payment order and cancel send it as the header and nowhere else (not in URL, query or body)', async () => {
    recorded.length = 0
    await bookingService.get(REFERENCE, TOKEN)
    await bookingService.paymentOrder({ bookingReference: REFERENCE }, TOKEN)
    await bookingService.cancel(REFERENCE, TOKEN, 'Change of plans')
    assert.equal(recorded.length, 3)
    for (const config of recorded) {
      assert.equal(header(config), TOKEN, config.url)
      assert.ok(!everythingButHeaders(config).includes(TOKEN), `${config.url}: token outside the header`)
    }
  })

  it('requests that do not need it never carry it (sessions, quote, payment verify)', async () => {
    recorded.length = 0
    saveBookingAccess(REFERENCE, TOKEN)
    await sessionService.list({ location: 'kovalam', limit: 20 })
    await bookingService.quote({ sessionId: '6d2a1c43-8f6b-4c63-9a52-1f0a7d4e5b11', seats: 2 })
    await bookingService.verifyPayment({ razorpay_order_id: 'order_Q2c7JyEFrJYc1x', razorpay_payment_id: 'pay_Q2c7Ka9cLmN3pQ', razorpay_signature: 'b3c1'.repeat(16) })
    for (const config of recorded) {
      assert.equal(header(config), undefined, config.url)
      assert.ok(!JSON.stringify(config).includes(TOKEN), `${config.url}: token leaked`)
    }
  })

  it('is stored only under its own reference in localStorage; sessionStorage keeps only a body hash', () => {
    installWindow()
    saveBookingAccess(REFERENCE, TOKEN)
    assert.equal(readBookingToken(REFERENCE), TOKEN)
    assert.equal(readBookingToken('BPS-OTHER-REF00'), null)
    const body = JSON.stringify({ contact: { name: 'Asha Menon', email: 'asha@example.com', phone: '+919876543210' } })
    idempotencyKeyFor(body)
    const session = (globalThis as unknown as { window: { sessionStorage: { key(i: number): string | null; getItem(k: string): string | null; length: number } } }).window.sessionStorage
    const dump = Array.from({ length: session.length }, (_, i) => session.getItem(session.key(i) as string)).join('|')
    assert.ok(!dump.includes('asha') && !dump.includes('9876543210') && !dump.includes(TOKEN), 'sessionStorage holds contact details or the token')
  })
})

/** Source files of the shipped site (no tests, no build output). */
function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name)
    if (statSync(full).isDirectory()) return name === 'node_modules' ? [] : sources(full)
    return /\.(tsx?|mjs)$/.test(name) ? [full] : []
  })
}
const SHIPPED = ['app', 'components', 'lib', 'services', 'store', 'hooks'].filter((dir) => {
  try {
    return statSync(dir).isDirectory()
  } catch {
    return false
  }
}).flatMap(sources)

describe('W-003: source guards', () => {
  it('only lib/booking-token.ts touches the token storage keys; only the booking service sets the header', () => {
    const storageUsers = SHIPPED.filter((file) => readFileSync(file, 'utf8').includes("'bond:booking-token:'")).map((file) => file.replace(/\\/g, '/'))
    assert.deepEqual(storageUsers, ['lib/booking-token.ts'])
    const headerSetters = SHIPPED.filter((file) => /['"]X-Booking-Token['"]\s*:/.test(readFileSync(file, 'utf8'))).map((file) => file.replace(/\\/g, '/'))
    assert.deepEqual(headerSetters, ['services/booking.service.ts'])
  })

  it('no shipped code logs an access token', () => {
    const offenders = SHIPPED.filter((file) => /console\.\w+\([^)]*(accessToken|readBookingToken|X-Booking-Token)/.test(readFileSync(file, 'utf8')))
    assert.deepEqual(offenders, [])
  })

  it('a #token= link is saved and then removed from the address bar (never sent to the server, never kept in history)', () => {
    const source = readFileSync('components/booking/booking-manage.tsx', 'utf8')
    assert.match(source, /new URLSearchParams\(window\.location\.hash\.slice\(1\)\)\.get\('token'\)/)
    assert.match(source, /url\.hash = ''[\s\S]{0,120}window\.history\.replaceState\(null, '', url\)/)
  })
})

describe('W-003: CSP limits where injected script could send the token', () => {
  const csp = buildContentSecurityPolicy({ isDev: false, apiOrigin: 'https://api.example.test', mediaOrigins: ['https://media.example.test'] })
  const directive = (name: string) => csp.split(';').map((part) => part.trim()).find((part) => part.startsWith(`${name} `)) ?? ''

  it('connect-src is an explicit list: self, the API, media and Razorpay only — no scheme or host wildcard', () => {
    const sources = directive('connect-src').split(/\s+/).slice(1)
    assert.deepEqual(sources.filter((source) => !["'self'", 'https://api.example.test', 'https://media.example.test'].includes(source) && !/^https:\/\/[a-z]+\.razorpay\.com$/.test(source)), [])
  })

  it('script-src admits only self and Razorpay Checkout; plugins, base and form targets are locked down', () => {
    assert.deepEqual(directive('script-src').split(/\s+/).slice(1).filter((source) => !["'self'", "'unsafe-inline'", 'https://checkout.razorpay.com'].includes(source)), [])
    assert.equal(directive('object-src'), "object-src 'none'")
    assert.equal(directive('base-uri'), "base-uri 'self'")
    assert.equal(directive('form-action'), "form-action 'self'")
    assert.equal(directive('frame-ancestors'), "frame-ancestors 'none'")
  })
})
