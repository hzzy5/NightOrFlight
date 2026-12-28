import bizPicture from '../../assets/scene/plane-biz-night.webp'
import jetPicture from '../../assets/scene/plane-jet-night.webp'
import jumboPicture from '../../assets/scene/plane-jumbo-night.webp'
import propPicture from '../../assets/scene/plane-prop-night.webp'

type Point = [x: number, y: number]

interface PlaneModel {
  picture: string
  /** Lamps and engines as shares of the width and height of the picture */
  beacon: Point
  strobe: Point
  /** Where the contrails begin; propeller planes leave none */
  trails: Point[]
}

/** Four rendered models, all with the nose to the right. */
export const PLANES: PlaneModel[] = [
  { picture: jetPicture, beacon: [0.534, 0.656], strobe: [0.161, 0.275], trails: [[0.26, 0.605], [0.26, 0.675]] },
  { picture: jumboPicture, beacon: [0.531, 0.633], strobe: [0.126, 0.275], trails: [[0.24, 0.535], [0.24, 0.62]] },
  { picture: propPicture, beacon: [0.503, 0.685], strobe: [0.273, 0.176], trails: [] },
  { picture: bizPicture, beacon: [0.579, 0.669], strobe: [0.142, 0.352], trails: [[0.32, 0.505], [0.32, 0.56]] },
]

/** Height of the pictures compared with their width */
export const PLANE_ASPECT = 731 / 1650

/** The large plane as last drawn, in pixels of the scene; the sea puts its shadow below it. */
export const nearPlane = { x: 0, width: 0 }

type Sprite = HTMLCanvasElement

function createSprite(width: number, height: number): [Sprite, CanvasRenderingContext2D | null] {
  const sprite = document.createElement('canvas')
  sprite.width = width
  sprite.height = height
  return [sprite, sprite.getContext('2d')]
}

/**
 * Each model in several sizes, every one half as large as the one before. Small planes are drawn
 * from a small picture: that is quick, and their edges do not flicker.
 */
const sizes = new Map<PlaneModel, Sprite[]>()
const requested = new Set<PlaneModel>()

function load(model: PlaneModel) {
  if (requested.has(model)) return
  requested.add(model)
  const image = new Image()
  image.src = model.picture
  image.decode().then(
    () => {
      const chain: Sprite[] = []
      let source: CanvasImageSource = image
      for (let width = 1024; width >= 64; width /= 2) {
        const [sprite, context] = createSprite(width, Math.round(width * PLANE_ASPECT))
        if (!context) return
        context.imageSmoothingQuality = 'high'
        context.drawImage(source, 0, 0, sprite.width, sprite.height)
        chain.push(sprite)
        source = sprite
      }
      sizes.set(model, chain)
    },
    // A failed download may be tried again on the next pass
    () => requested.delete(model),
  )
}

/** The picture of a model for the given width in device pixels, or null while it is loading. */
export function planeSprite(model: PlaneModel, pixels: number): Sprite | null {
  load(model)
  const chain = sizes.get(model)
  if (!chain) return null
  let best = chain[0]
  for (const sprite of chain) if (sprite.width >= pixels) best = sprite
  return best
}

/** A soft contrail: narrow and dense at the engine on the right, wide and faint on the left. */
export function createTrail(): Sprite {
  const [width, height] = [512, 48]
  const [sprite, context] = createSprite(width, height)
  if (!context) return sprite
  const image = context.createImageData(width, height)
  for (let x = 0; x < width; x++) {
    const along = x / (width - 1)
    const spread = 0.1 + 0.26 * (1 - along) ** 0.8
    // Slight billows, stronger with distance from the plane
    const billow = 1 + 0.22 * (1 - along) * Math.sin(along * 46 + 2 * Math.sin(along * 17))
    const strength = Math.min(1, along / 0.75) ** 1.4 * Math.min(1, (1 - along) / 0.12) * billow
    for (let y = 0; y < height; y++) {
      const across = (y + 0.5) / height - 0.5
      const i = (y * width + x) * 4
      image.data.set([204, 219, 255, 105 * strength * Math.exp(-((across / spread) ** 2) * 2.2)], i)
    }
  }
  context.putImageData(image, 0, 0)
  return sprite
}

/** A lamp with its glow. */
export function createLamp(core: string, glow: string): Sprite {
  const [sprite, context] = createSprite(96, 96)
  if (!context) return sprite
  const light = context.createRadialGradient(48, 48, 0, 48, 48, 48)
  light.addColorStop(0, `rgba(${core}, 1)`)
  light.addColorStop(0.13, `rgba(${core}, 1)`)
  light.addColorStop(0.2, `rgba(${glow}, 0.62)`)
  light.addColorStop(0.45, `rgba(${glow}, 0.2)`)
  light.addColorStop(1, `rgba(${glow}, 0)`)
  context.fillStyle = light
  context.fillRect(0, 0, 96, 96)
  return sprite
}
