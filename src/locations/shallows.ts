// Where the water gets too shallow to ride: metres shoreward of the start
// area at which the beach is 30 m away. One value every 50 m along the coast
// from x = -350, measured from the coast rasters. 400 is open water.
const rows: Record<string, number[]> = {
  seminyak: [138, 126, 124, 124, 124, 134, 144, 142, 140, 140, 138, 132, 126, 116, 112],
  uluwatu: [310, 304, 280, 258, 252, 254, 262, 236, 200, 186, 202, 218, 244, 266, 300],
  waikiki: [242, 282, 304, 282, 314, 330, 332, 330, 324, 310, 292, 266, 240, 220, 216],
  pipeline: [210, 200, 190, 178, 166, 154, 142, 128, 120, 112, 104, 96, 92, 92, 92],
  nazare: [400, 400, 246, 250, 240, 232, 224, 214, 206, 192, 176, 158, 138, 120, 100],
  guiuan: [156, 162, 164, 166, 168, 166, 166, 166, 168, 170, 170, 172, 174, 178, 180],
  sanjuan: [158, 156, 154, 150, 146, 144, 132, 120, 122, 130, 110, 148, 220, 224, 228],
  sabang: [56, 68, 80, 90, 100, 112, 122, 136, 150, 162, 174, 186, 200, 212, 224],
  elnido: [216, 220, 220, 222, 224, 226, 226, 226, 224, 220, 208, 200, 200, 200, 194],
  longbeach: [128, 156, 168, 174, 176, 178, 180, 180, 180, 180, 180, 180, 178, 172, 166],
  bondi: [28, 56, 74, 90, 104, 110, 110, 116, 122, 118, 112, 94, 84, 48, -40],
  unstad: [94, 112, 136, 136, 140, 150, 162, 170, 176, 188, 210, 210, 198, 168, 140],
  // Pulled in at the eastern end, where boulders stand off the beach.
  esperance: [134, 168, 176, 180, 180, 172, 182, 184, 182, 158, 145, 145, 142, -40, -40],
}
export function shallows(id: string, x: number) {
  const row = rows[id]
  if (!row) return Infinity
  const at = Math.min(row.length - 1, Math.max(0, x / 50 + 7))
  const i = Math.min(row.length - 2, Math.floor(at))
  const z = row[i] + (row[i + 1] - row[i]) * (at - i)
  return z >= 400 ? Infinity : z
}
