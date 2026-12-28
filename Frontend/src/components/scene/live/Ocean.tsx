import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { useTheme } from '../../../theme/useTheme'
import coastDay from '../../../assets/scene/land-day.webp'
import coastNight from '../../../assets/scene/land-night.webp'
import seaDay from '../../../assets/scene/sea-day.webp'
import seaNight from '../../../assets/scene/sea-night.webp'
import { SKY_HEIGHT, SKY_WIDTH, toDirection } from './atmosphere'
import { BOATS, FLEET } from './boats'
import { guardContext } from './context'
import { compute, computeOnce } from './engine'
import { createPass, createQuality, createTexture } from './gl'
import { measureScene, watchScene, type SceneLayout } from './layout'
import { OCEAN_FRAGMENT } from './oceanShader'
import { animateWhileVisible, CAMERA_HEIGHT, HALF_FOV_TAN } from './view'

// Must match the ocean in live.worker.ts
const GRID = 128
const PATCH = 512

/** CSS pixels a boat is laid out with, close to its size on screen so that it stays sharp */
const layerWidth = (metres: number) => Math.round(Math.max(48, metres * 1.9))
/** Metres shown by the picture of the near plane */
const PLANE_WIDTH = 43

/** Where every boat is right now: across, distance, signed hull length, speed. */
function placeBoats(hulls: Float32Array, time: number) {
  FLEET.forEach((boat, i) => {
    const range = boat.distance * HALF_FOV_TAN * 1.25 + BOATS[boat.kind].width / 2
    const travelled = boat.start * 2 * range + boat.speed * time
    hulls[i * 4] = (((travelled % (2 * range)) + 2 * range) % (2 * range)) - range
    hulls[i * 4 + 1] = boat.distance
    hulls[i * 4 + 2] = BOATS[boat.kind].length * Math.sign(boat.speed)
    hulls[i * 4 + 3] = Math.abs(boat.speed)
  })
}

/** Puts the picture of a boat on the water; lift in metres and slope come from the swell. */
function moveBoat(element: HTMLElement, i: number, x: number, scene: SceneLayout, lift: number, slope: number) {
  const { kind, distance, speed } = FLEET[i]
  const { width: metres, steady } = BOATS[kind]
  const swell = 1 - steady
  const perMetre = scene.unit / (HALF_FOV_TAN * distance)
  const left = scene.unit + x * perMetre
  const top = (CAMERA_HEIGHT - lift * 0.8 * swell) * perMetre
  const tilt = Math.max(-0.12, Math.min(0.12, -slope * 0.55 * swell))
  const shrink = (metres * perMetre) / layerWidth(metres)
  element.style.transform = `translate3d(${left.toFixed(2)}px, ${top.toFixed(2)}px, 0) rotate(${tilt.toFixed(4)}rad) scale(${(speed < 0 ? -shrink : shrink).toFixed(4)}, ${shrink.toFixed(4)})`
}

/**
 * The bay in front of the city: rolling FFT swell with mirrored skyline, reef and boats.
 * A prepared picture of the same sea shows from the start, until the live one takes over.
 * `children` is the coast: it covers the sea, while boats sail in front of it.
 */
export function Ocean({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement | null>(null)
  const fleetRef = useRef<HTMLDivElement | null>(null)
  const { theme } = useTheme()
  const [attempt, setAttempt] = useState(0)

  // Before the first paint, so no boat is ever seen anywhere but on the water
  useLayoutEffect(() => {
    const fleet = fleetRef.current
    const scene = fleet && measureScene(fleet)
    if (!scene) return
    const hulls = new Float32Array(FLEET.length * 4)
    placeBoats(hulls, performance.now() / 1000)
    fleet.querySelectorAll<HTMLElement>('.boat').forEach((boat, i) => moveBoat(boat, i, hulls[i * 4], scene, 0, 0))
  }, [theme])

  useEffect(() => {
    const root = ref.current
    const canvas = root?.querySelector('canvas')
    const gl = canvas?.getContext('webgl2', { alpha: false, antialias: false })
    const fleet = fleetRef.current
    if (!root || !fleet || !canvas || !gl || gl.isContextLost()) return
    const release = guardContext(canvas, gl, attempt, () => setAttempt((current) => current + 1))

    const night = theme === 'dark'
    const pass = createPass(gl, OCEAN_FRAGMENT)
    // With float render support the driver can build mipmaps, which calms distant waves
    const mipmaps = gl.getExtension('EXT_color_buffer_float') !== null
    const waves = createTexture(gl, gl.REPEAT, mipmaps ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR)
    const skyTexture = createTexture(gl, gl.CLAMP_TO_EDGE)
    const coast = createTexture(gl, gl.CLAMP_TO_EDGE, gl.LINEAR_MIPMAP_LINEAR)
    const boats = [...fleet.querySelectorAll<HTMLElement>('.boat')]
    const hulls = new Float32Array(FLEET.length * 4)
    const shadow = new Float32Array(4)
    const plane = root.closest('.scene')?.querySelector<HTMLElement>('.plane--near .plane-body')
    const quality = createQuality(Math.min(1.5, window.devicePixelRatio), 0.6)

    let active = true
    let scene: SceneLayout | null = null
    let [width, height] = [0, 0]
    let key = ''
    let skyReady = false
    let coastReady = false
    let calculating = false
    let surface: Float32Array | null = null
    let fresh = false
    let spare = new Float32Array(GRID * GRID * 4)

    // Decoding and shrinking the picture happens off the main thread
    void fetch(night ? coastNight : coastDay)
      .then((response) => response.blob())
      .then((blob) => createImageBitmap(blob, { premultiplyAlpha: 'premultiply', resizeWidth: 1440, resizeHeight: 310 }))
      .then((bitmap) => {
        if (active) {
          gl.bindTexture(gl.TEXTURE_2D, coast)
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bitmap)
          gl.generateMipmap(gl.TEXTURE_2D)
          coastReady = true
        }
        bitmap.close()
      })

    const stopWatching = watchScene(root, (layout) => {
      scene = layout
      width = root.clientWidth
      height = root.clientHeight
      void computeOnce({ type: 'sky', sunX: layout.sun.x, sunY: layout.sun.y, night }).then((sky) => {
        if (!active || scene !== layout) return
        gl.bindTexture(gl.TEXTURE_2D, skyTexture)
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, SKY_WIDTH, SKY_HEIGHT, 0, gl.RGBA, gl.FLOAT, sky)
        skyReady = true
      })
    })

    /** Orders the next state of the sea; the two buffers travel back and forth. */
    const requestWaves = (time: number) => {
      if (calculating) return
      calculating = true
      void compute({ type: 'waves', time: time + 60, recycle: spare }).then((data) => {
        spare = (surface as Float32Array<ArrayBuffer> | null) ?? new Float32Array(GRID * GRID * 4)
        surface = data as Float32Array
        fresh = true
        calculating = false
      })
    }

    /** Height and slope of the swell at a point in metres. */
    const sample = (x: number, y: number) => {
      const wrap = (v: number) => ((Math.round((v / PATCH) * GRID) % GRID) + GRID) % GRID
      const i = 4 * (wrap(y) * GRID + wrap(x))
      return surface ? { lift: surface[i], slope: surface[i + 1] } : { lift: 0, slope: 0 }
    }
    const motion = FLEET.map(() => ({ lift: 0, slope: 0 }))

    /** Finds the sea below the plane: where its shadow falls, how large it is and how dark. */
    const trackPlane = (unit: number) => {
      const body = plane?.getBoundingClientRect()
      if (!body?.width) {
        shadow[3] = 0
        return
      }
      const sea = root.getBoundingClientRect()
      const x = (body.left + body.width / 2 - sea.left - width / 2) / unit
      // Farther out than the plane itself, so that the shadow stays in view above the railway
      const range = (unit * PLANE_WIDTH) / (HALF_FOV_TAN * body.width)
      const distance = 330 + range * 0.95
      shadow[0] = x * HALF_FOV_TAN * distance
      shadow[1] = distance
      shadow[2] = (body.width / unit) * HALF_FOV_TAN * distance * 0.95
      shadow[3] = 1
    }
    const stop = animateWhileVisible(root, (time) => {
      quality.measure(time)
      requestWaves(time)
      if (!scene) return false
      placeBoats(hulls, time)
      for (const [i, boat] of FLEET.entries()) {
        const x = hulls[i * 4]
        const target = sample(x, boat.distance)
        // A hull is heavier than water: it follows the swell with a slight delay
        const state = motion[i]
        state.lift += (target.lift - state.lift) * 0.06
        state.slope += (target.slope - state.slope) * 0.05
        moveBoat(boats[i], i, x, scene, state.lift, state.slope)
      }
      if (!surface || !skyReady || !coastReady || !pass.ready() || gl.isContextLost()) return false
      const { unit, sun } = scene
      const size = [Math.round(width * quality.scale), Math.round(height * quality.scale)]
      if (key !== size.join()) {
        key = size.join()
        canvas.width = size[0]
        canvas.height = size[1]
      }

      if (fresh) {
        fresh = false
        gl.bindTexture(gl.TEXTURE_2D, waves)
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, GRID, GRID, 0, gl.RGBA, gl.FLOAT, surface)
        if (mipmaps) gl.generateMipmap(gl.TEXTURE_2D)
      }
      trackPlane(unit)
      gl.viewport(0, 0, size[0], size[1])
      pass.draw(
        {
          uResolution: size,
          uDepth: height / unit,
          uTime: time,
          uNight: night ? 1 : 0,
          uSun: toDirection(sun.x, sun.y),
          uShadow: shadow,
          uBoats: hulls,
        },
        { uWaves: waves, uCoast: coast, uSky: skyTexture },
      )

      canvas.dataset.ready = 'true'
      return true
    })
    return () => {
      active = false
      stop()
      stopWatching()
      release()
      for (const texture of [waves, skyTexture, coast]) gl.deleteTexture(texture)
    }
  }, [theme, attempt])

  return (
    <>
      <div ref={ref} key={`sea-${theme}-${attempt}`} className="scene-ocean">
        <img src={theme === 'dark' ? seaNight : seaDay} alt="" className="scene-sea" fetchPriority="high" />
        <canvas className="live-canvas" />
      </div>
      {children}
      <div ref={fleetRef} key={`fleet-${theme}`} className="scene-fleet">
        {FLEET.map((boat, i) => {
          const { day, night, waterline, width } = BOATS[boat.kind]
          const picture = theme === 'dark' ? night : day
          return (
            <div key={i} className="boat" style={{ zIndex: Math.round(3000 - boat.distance), width: layerWidth(width) }}>
              <img src={picture} alt="" style={{ transform: `translate(-50%, -${waterline * 100}%)` }} />
              <img
                src={picture}
                alt=""
                className="boat-mirror"
                style={{ transform: `translate(-50%, -${(1 - waterline) * 100}%) scaleY(-1)` }}
              />
            </div>
          )
        })}
      </div>
    </>
  )
}
