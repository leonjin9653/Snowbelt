// How deep the snow lies on the letters, from the snow that fell in 24 h
export function snowLevel(cm) {
  if (cm == null || cm <= 0) return null
  if (cm < 3) return 'light'
  if (cm < 7) return 'medium'
  return 'deep'
}
