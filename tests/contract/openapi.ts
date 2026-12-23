/**
 * The backend's own OpenAPI document (bondpaddlesports-backend/docs/openapi.json, generated from its Zod schemas),
 * and a small validator for the JSON Schema subset it uses. Contract tests read every shape from here; nothing is
 * copied or invented in this repository.
 *
 * Where it comes from: BOND_OPENAPI (a file path or an http(s) URL of the running API's /docs/openapi.json),
 * otherwise the sibling backend checkout ../bondpaddlesports-backend/docs/openapi.json. If neither exists the tests
 * fail with that message: a missing contract is a missing dependency, not a pass.
 */
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'

type Schema = Record<string, unknown>
export type OpenApi = { paths: Record<string, Record<string, Operation>>; components: { schemas: Record<string, Schema> } }
export type Operation = {
  parameters?: { name: string; in: 'query' | 'path' | 'header'; required?: boolean; schema: Schema }[]
  requestBody?: { content: Record<string, { schema: Schema }> }
  responses: Record<string, { content?: Record<string, { schema: Schema }> }>
}

export const SIBLING_SPEC = path.resolve(process.cwd(), '../bondpaddlesports-backend/docs/openapi.json')

export async function loadOpenApi(): Promise<OpenApi> {
  const source = process.env.BOND_OPENAPI ?? SIBLING_SPEC
  if (/^https?:\/\//.test(source)) {
    const response = await fetch(source)
    if (!response.ok) throw new Error(`BOND_OPENAPI: ${source} answered ${response.status}`)
    return (await response.json()) as OpenApi
  }
  if (!existsSync(source)) {
    throw new Error(`Backend OpenAPI document not found at ${source}. Set BOND_OPENAPI to the backend's docs/openapi.json (file or URL); contract tests cannot run without it.`)
  }
  return JSON.parse(readFileSync(source, 'utf8')) as OpenApi
}

/** The documented operation for a concrete request path; literal segments win over {params} (/bookings/quote vs /bookings/{reference}). */
export function findOperation(spec: OpenApi, method: string, requestPath: string): { template: string; operation: Operation; params: Record<string, string> } | null {
  const candidates = Object.keys(spec.paths)
    .map((template) => {
      const names: string[] = []
      const pattern = new RegExp(`^${template.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\\?\{([^}]+)\\?\}/g, (_match, name: string) => (names.push(name), '([^/]+)'))}$`)
      const match = pattern.exec(requestPath)
      return match ? { template, names, values: match.slice(1), params: names.length } : null
    })
    .filter((candidate): candidate is NonNullable<typeof candidate> => !!candidate && !!spec.paths[candidate.template][method.toLowerCase()])
    .sort((a, b) => a.params - b.params)
  const best = candidates[0]
  if (!best) return null
  return {
    template: best.template,
    operation: spec.paths[best.template][method.toLowerCase()],
    params: Object.fromEntries(best.names.map((name, index) => [name, decodeURIComponent(best.values[index])])),
  }
}

/** zod-to-openapi exports a flagged regex as "…$/i"; read a trailing /flags as flags (reported as a backend spec defect). */
function regex(pattern: string) {
  const flagged = /^(\^.*\$)\/([gimsuy]+)$/.exec(pattern)
  return flagged ? new RegExp(flagged[1], flagged[2]) : new RegExp(pattern, 'u')
}

const FORMATS: Record<string, RegExp> = {
  uuid: /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
  email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
  'date-time': /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/,
  date: /^\d{4}-\d{2}-\d{2}$/,
}

function typeOf(value: unknown) {
  if (value === null) return 'null'
  if (Array.isArray(value)) return 'array'
  if (typeof value === 'number') return Number.isInteger(value) ? 'integer' : 'number'
  return typeof value
}

/** Every difference between `value` and `schema`, as "<path>: <problem>" lines (empty = valid). */
export function validate(spec: OpenApi, schema: Schema | undefined, value: unknown, at = '$'): string[] {
  if (!schema || Object.keys(schema).length === 0) return []
  if (typeof schema.$ref === 'string') {
    const name = schema.$ref.replace('#/components/schemas/', '')
    const target = spec.components.schemas[name]
    if (!target) return [`${at}: unresolved $ref ${schema.$ref}`]
    return validate(spec, target, value, at)
  }
  const problems: string[] = []
  if (Array.isArray(schema.allOf)) for (const part of schema.allOf as Schema[]) problems.push(...validate(spec, part, value, at))
  for (const key of ['anyOf', 'oneOf'] as const) {
    const options = schema[key] as Schema[] | undefined
    if (options && !options.some((option) => validate(spec, option, value, at).length === 0)) problems.push(`${at}: matches none of ${key} (${options.length} options)`)
  }
  if (value === null && schema.nullable === true) return problems
  if (schema.type !== undefined) {
    const allowed = (Array.isArray(schema.type) ? schema.type : [schema.type]) as string[]
    const actual = typeOf(value)
    if (!allowed.includes(actual) && !(actual === 'integer' && allowed.includes('number'))) return [...problems, `${at}: expected ${allowed.join('|')}, got ${actual}`]
  }
  if (Array.isArray(schema.enum) && !schema.enum.some((option) => option === value)) problems.push(`${at}: ${JSON.stringify(value)} is not one of ${JSON.stringify(schema.enum)}`)
  if ('const' in schema && schema.const !== value) problems.push(`${at}: expected ${JSON.stringify(schema.const)}`)
  if (typeof value === 'string') {
    if (typeof schema.minLength === 'number' && value.length < schema.minLength) problems.push(`${at}: shorter than ${schema.minLength}`)
    if (typeof schema.maxLength === 'number' && value.length > schema.maxLength) problems.push(`${at}: longer than ${schema.maxLength}`)
    if (typeof schema.pattern === 'string' && !regex(schema.pattern).test(value)) problems.push(`${at}: ${JSON.stringify(value)} does not match ${schema.pattern}`)
    const format = FORMATS[schema.format as string]
    if (format && !format.test(value)) problems.push(`${at}: not a valid ${schema.format}`)
  }
  if (typeof value === 'number') {
    if (typeof schema.minimum === 'number' && value < schema.minimum) problems.push(`${at}: below ${schema.minimum}`)
    if (typeof schema.maximum === 'number' && value > schema.maximum) problems.push(`${at}: above ${schema.maximum}`)
  }
  if (Array.isArray(value)) {
    if (typeof schema.minItems === 'number' && value.length < schema.minItems) problems.push(`${at}: fewer than ${schema.minItems} items`)
    if (typeof schema.maxItems === 'number' && value.length > schema.maxItems) problems.push(`${at}: more than ${schema.maxItems} items`)
    if (schema.items) value.forEach((item, index) => problems.push(...validate(spec, schema.items as Schema, item, `${at}[${index}]`)))
  }
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    const properties = (schema.properties ?? {}) as Record<string, Schema>
    for (const key of (schema.required ?? []) as string[]) if (!(key in value)) problems.push(`${at}.${key}: required`)
    for (const [key, item] of Object.entries(value)) {
      if (properties[key]) problems.push(...validate(spec, properties[key], item, `${at}.${key}`))
      else if (schema.additionalProperties === false) problems.push(`${at}.${key}: not allowed (additionalProperties: false)`)
      else if (schema.additionalProperties && typeof schema.additionalProperties === 'object') problems.push(...validate(spec, schema.additionalProperties as Schema, item, `${at}.${key}`))
    }
  }
  return problems
}

/** The JSON schema of a documented response, or undefined when the status is not documented. */
export function responseSchema(operation: Operation, status: number): Schema | undefined {
  return operation.responses[String(status)]?.content?.['application/json']?.schema
}
