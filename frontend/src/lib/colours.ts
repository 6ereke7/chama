/** CSS colour for a variant colour name, e.g. "Dark brown". */
export function swatchColour(name: string): string {
  return `var(--color-swatch-${name.trim().toLowerCase().replace(/\s+/g, '-')}, var(--color-border))`
}
