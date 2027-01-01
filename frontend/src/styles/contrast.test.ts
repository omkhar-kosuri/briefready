// @vitest-environment node
import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'

// Vitest runs from the frontend folder.
const css = readFileSync('src/styles/tokens.css', 'utf8')

function colour(name: string): string {
  const match = css.match(new RegExp(`--${name}: #([0-9a-f]{6})`))
  if (!match?.[1]) throw new Error(`No colour called ${name}`)
  return match[1]
}

/** Brightness of a colour, using the formula in the WCAG standard. */
function luminance(hex: string): number {
  const part = (start: number) => {
    const value = parseInt(hex.slice(start, start + 2), 16) / 255
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * part(0) + 0.7152 * part(2) + 0.0722 * part(4)
}

function contrast(a: string, b: string): number {
  const [dark, light] = [luminance(colour(a)), luminance(colour(b))].sort((x, y) => x - y)
  return (light! + 0.05) / (dark! + 0.05)
}

test.each([
  ['text', 'white'],
  ['dark-green', 'white'],
  ['green', 'white'],
  ['green', 'light-green'],
  ['orange', 'light-orange'],
  ['text', 'light-orange'],
  ['text', 'grey'],
])('%s on %s is readable (WCAG AA, 4.5 to 1)', (front, back) => {
  expect(contrast(front, back)).toBeGreaterThanOrEqual(4.5)
})
