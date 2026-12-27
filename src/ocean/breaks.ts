// Dimensionless gameplay parameters, estimated visually from the clips in REFERENCES.md.
// Span measures the distance along the crest in units of peel speed × fall time.
// Reach and thickness are extra fractions of face height. Variation offsets
// the local release phase along the reef or sandbar.
export type BreakShape = {
  span: number
  reach: number
  thickness: number
  variation: number
  // Extra peel distance on the inside, in multiples of the pitching span.
  closeout?: number
}
export const breaks: Record<string, BreakShape> = {
  pipeline: { closeout: 0.285, span: 1.34, reach: 0.045, thickness: 0.032, variation: 0.083 },
  teahupoo: { closeout: 0.32, span: 1.16, reach: 0.26, thickness: 0.18, variation: 0.065 },
  cloud9: { closeout: 0.26, span: 1.56, reach: 0.01, thickness: 0.024, variation: 0.092 },
  uluwatu: { closeout: 0.235, span: 1.98, reach: 0.06, thickness: 0.036, variation: 0.19 },
  guiuan: { closeout: 0.257, span: 1.34, reach: 0.025, thickness: 0.041, variation: 0.11 },
  esperance: { closeout: 0.27, span: 1.5, reach: 0.055, thickness: 0.065, variation: 0.17 },
  unstad: { span: 1.62, reach: 0.02, thickness: 0.03, variation: 0.14 },
  bondi: { span: 1.14, reach: 0, thickness: 0.02, variation: 0.21 },
  seminyak: { span: 1.72, reach: 0, thickness: 0, variation: 0.15 },
  sanjuan: { span: 1.35, reach: 0, thickness: 0.012, variation: 0.17 },
  elnido: { span: 1.45, reach: 0.015, thickness: 0.024, variation: 0.2 },
  waikiki: { span: 2.75, reach: 0, thickness: 0, variation: 0.058 },
  sabang: { span: 2.08, reach: 0, thickness: 0, variation: 0.12 },
  longbeach: { span: 2.48, reach: 0, thickness: 0, variation: 0.095 },
}
