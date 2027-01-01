// Small settings remembered on this device: in localStorage, or with 'sessionStorage' only
// until the tab closes. Storage can be blocked (private mode, strict privacy settings);
// then nothing is remembered and nothing else breaks.
export function read(key, where = 'localStorage') {
  try {
    return globalThis[where].getItem(key)
  } catch {
    return null
  }
}

export function write(key, value, where = 'localStorage') {
  try {
    globalThis[where].setItem(key, value)
  } catch {
    // not remembered this time
  }
}

export function forget(key, where = 'localStorage') {
  try {
    globalThis[where].removeItem(key)
  } catch {
    // there was nothing to forget
  }
}
