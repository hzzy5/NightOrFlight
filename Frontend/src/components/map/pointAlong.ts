export type LngLat = [number, number]

/** Position and compass bearing at `progress` (0–1) along a path of coordinates. */
export function pointAlong(path: LngLat[], progress: number): { position: LngLat; bearing: number } {
  // A degree of longitude is shorter than a degree of latitude, so scale it before measuring
  const lengths = path.slice(1).map(([lon, lat], i) => {
    const [prevLon, prevLat] = path[i]
    const scale = Math.cos((((lat + prevLat) / 2) * Math.PI) / 180)
    return { x: (lon - prevLon) * scale, y: lat - prevLat }
  })
  const total = lengths.reduce((sum, { x, y }) => sum + Math.hypot(x, y), 0)

  let remaining = progress * total
  for (let i = 0; i < lengths.length; i++) {
    const { x, y } = lengths[i]
    const length = Math.hypot(x, y)
    if (remaining <= length || i === lengths.length - 1) {
      const t = length ? Math.min(1, remaining / length) : 0
      const [fromLon, fromLat] = path[i]
      const [toLon, toLat] = path[i + 1]
      return {
        position: [fromLon + (toLon - fromLon) * t, fromLat + (toLat - fromLat) * t],
        bearing: (Math.atan2(x, y) * 180) / Math.PI,
      }
    }
    remaining -= length
  }
  return { position: path[0], bearing: 0 }
}
