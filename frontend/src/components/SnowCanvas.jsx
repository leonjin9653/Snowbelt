import { useEffect, useRef } from 'react'
import { SnowField } from '../lib/snowEngine.js'
import { useReducedMotion } from '../lib/useReducedMotion.js'
import { useTheme } from '../lib/useTheme.js'

// The flakes' soft edge, from the theme (tokens.css --flake-edge), so white flakes
// still show on the pale day map
const token = (name, fallback) =>
  getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback
const edgeColour = () => token('--flake-edge', 'rgba(80,96,160,0.55)')
const hazeColour = () => token('--snow-haze', 'rgba(230,228,248,0.5)')
const rimColour = () => token('--snow-haze-rim', 'rgba(230,228,248,0.6)')

// Falling snow that fills its parent. count: flakes in the whole area. getPatches
// (optional): extra snow in soft patches, read every frame (see snowEngine.js).
// With less motion it draws nothing; the page's words say whether it's snowing.
export function SnowCanvas({ count, getPatches, className = 'snow-canvas-fill' }) {
  const canvasRef = useRef(null)
  const fieldRef = useRef(null)
  const patchesRef = useRef(getPatches)
  const reduced = useReducedMotion()
  const theme = useTheme()

  useEffect(() => {
    patchesRef.current = getPatches
  }, [getPatches])

  useEffect(() => {
    if (reduced) return
    const canvas = canvasRef.current
    const field = new SnowField(canvas, {
      shade: edgeColour(),
      haze: hazeColour(),
      rim: rimColour(),
      getPatches: () => patchesRef.current?.() ?? [],
    })
    fieldRef.current = field
    const parent = canvas.parentElement
    const fit = () => {
      field.resize(parent.clientWidth, parent.clientHeight)
      field.setCount(field.count)
    }
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(parent)
    field.start()
    return () => {
      observer.disconnect()
      field.stop()
      fieldRef.current = null
    }
  }, [reduced])

  useEffect(() => {
    fieldRef.current?.setCount(count)
  }, [count, reduced])

  useEffect(() => {
    fieldRef.current?.setColours(edgeColour(), hazeColour(), rimColour())
  }, [theme, reduced])

  if (reduced) return null
  return <canvas ref={canvasRef} className={className} aria-hidden="true" />
}
