const KEY = 'devbox:smart-input'

export function consumeSmartInput(): string | null {
  try {
    const val = sessionStorage.getItem(KEY)
    if (val !== null) {
      sessionStorage.removeItem(KEY)
      return val
    }
  } catch {
    // ignore storage errors
  }
  return null
}
