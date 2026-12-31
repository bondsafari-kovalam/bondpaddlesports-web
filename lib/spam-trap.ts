/**
 * The forms' hidden spam-trap input. The API calls this field `website` and silently stores nothing when it has a
 * value, so a browser that autofills it would lose a real message. The input therefore has a name autofill does not
 * recognise, and `trapValue` turns it into the API's field.
 */
export const SPAM_TRAP_FIELD = 'bps_check'

/** The API's `website` value: undefined unless something filled the hidden input. */
export const trapValue = (value: unknown) => String(value ?? '').trim() || undefined
