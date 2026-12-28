// Small settings remembered on this device. Storage can be blocked (private mode, strict
// privacy settings); then nothing is remembered and nothing else breaks.
export function read(key) {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

export function write(key, value) {
  try {
    localStorage.setItem(key, value)
  } catch {
    // not remembered this time
  }
}
