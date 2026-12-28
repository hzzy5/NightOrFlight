import { useEffect, useRef, useState } from 'react'
import cloudsDay from '../../../assets/scene/clouds-day.webp'
import cloudsNight from '../../../assets/scene/clouds-night.webp'
import skyDay from '../../../assets/scene/sky-day.webp'
import skyNight from '../../../assets/scene/sky-night.webp'
import { useTheme } from '../../../theme/useTheme'
import { SKY_HEIGHT, SKY_WIDTH, toDirection } from './atmosphere'
import { Flock } from './birds'
import { CLOUD_FRAGMENT, SKY_LIGHT_FRAGMENT } from './cloudShader'
import { guardContext } from './context'
import { computeOnce } from './engine'
import { createPass, createTexture } from './gl'
import { watchScene, type SceneLayout } from './layout'
import { NOISE_SIZE } from './noise3d'
import { animateWhileVisible } from './view'

/** The atmosphere, painted once per theme and size. */
export function Atmosphere() {
  const ref = useRef<HTMLCanvasElement | null>(null)
  const { theme } = useTheme()

  useEffect(() => {
    const canvas = ref.current
    const context = canvas?.getContext('2d')
    if (!canvas || !context) return

    let latest = 0
    const stop = watchScene(canvas, (scene) => {
      const width = 400
      const height = Math.round((width * scene.height) / scene.width)
      const turn = ++latest
      void computeOnce({
        type: 'paint',
        sunX: scene.sun.x,
        sunY: scene.sun.y,
        night: theme === 'dark',
        scene,
        width,
        height,
      }).then((pixels) => {
        if (turn !== latest) return
        canvas.width = width
        canvas.height = height
        const image = context.createImageData(width, height)
        image.data.set(pixels)
        context.putImageData(image, 0, 0)
        canvas.dataset.ready = 'true'
      })
    })
    return () => {
      latest = -1
      stop()
    }
  }, [theme])

  return (
    <>
      <img src={theme === 'dark' ? skyNight : skyDay} alt="" className="scene-poster" fetchPriority="high" />
      <canvas ref={ref} className="live-canvas" />
    </>
  )
}

/** Seconds from one finished picture of the clouds to the next */
const INTERVAL = 4
/** The picture on screen drifts so slowly that 30 redraws per second look the same as 60 */
const REDRAW = 1 / 30

interface CloudPicture {
  texture: WebGLTexture
  /** Rows finished so far, from the bottom up */
  rows: number
  time: number
}

/**
 * Ray-marched clouds with light shafts. Transparent, so stars and moon stay behind them.
 * A sharp picture would take too long for one frame. So the next one is computed in thin strips
 * while the screen blends between the two before it. Until then a prepared picture is shown.
 */
export function Clouds() {
  const ref = useRef<HTMLCanvasElement | null>(null)
  const { theme } = useTheme()
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const canvas = ref.current
    const gl = canvas?.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false })
    if (!canvas || !gl || gl.isContextLost()) return
    const release = guardContext(canvas, gl, attempt, () => setAttempt((current) => current + 1))

    const night = theme === 'dark'
    const clouds = createPass(gl, CLOUD_FRAGMENT)
    const skyLight = createPass(gl, SKY_LIGHT_FRAGMENT)
    const noiseTexture = gl.createTexture()
    const skyTexture = createTexture(gl, gl.CLAMP_TO_EDGE)
    let pictures: CloudPicture[] = [0, 1, 2].map(() => ({
      texture: createTexture(gl, gl.CLAMP_TO_EDGE, gl.LINEAR_MIPMAP_LINEAR),
      rows: 0,
      time: 0,
    }))
    const framebuffer = gl.createFramebuffer()
    let scene: SceneLayout | null = null
    let active = true
    let noiseReady = false
    let skyReady = false
    let key = ''
    // Own clock: it rests while the sky is out of view, so nothing jumps on return
    let clock = 0
    let last = -1

    void computeOnce({ type: 'noise' }).then((noise) => {
      if (!active) return
      gl.bindTexture(gl.TEXTURE_3D, noiseTexture)
      gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA8, NOISE_SIZE, NOISE_SIZE, NOISE_SIZE, 0, gl.RGBA, gl.UNSIGNED_BYTE, noise)
      gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
      gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
      noiseReady = true
    })
    const stopWatching = watchScene(canvas, (layout) => {
      scene = layout
      void computeOnce({ type: 'sky', sunX: layout.sun.x, sunY: layout.sun.y, night }).then((sky) => {
        if (!active || scene !== layout) return
        gl.bindTexture(gl.TEXTURE_2D, skyTexture)
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, SKY_WIDTH, SKY_HEIGHT, 0, gl.RGBA, gl.FLOAT, sky)
        skyReady = true
      })
    })

    const stop = animateWhileVisible(canvas, (now) => {
      if (!scene || !noiseReady || !skyReady || !clouds.ready() || !skyLight.ready() || gl.isContextLost()) return false
      if (now - last < REDRAW - 0.004) return canvas.dataset.ready === 'true'
      const passed = Math.min(0.1, now - last)
      last = now

      const scale = Math.min(1, 1800 / scene.width)
      const width = Math.round(scene.width * scale)
      const height = Math.round(scene.height * scale)
      if (key !== `${width}x${height}`) {
        key = `${width}x${height}`
        canvas.width = width
        canvas.height = height
        clock = 0
        pictures.forEach((picture, i) => {
          picture.rows = 0
          picture.time = i * INTERVAL
          gl.bindTexture(gl.TEXTURE_2D, picture.texture)
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
        })
      }
      const frame = {
        uX: [-scene.width / 2 / scene.unit, scene.width / scene.unit],
        uY: [(scene.horizon - scene.height) / scene.unit, scene.height / scene.unit],
        uNight: night ? 1 : 0,
      }
      const { x, y } = scene.sun

      /** Continues a picture up to the given row. */
      const advance = (picture: CloudPicture, until: number) => {
        const target = Math.min(height, Math.ceil(until))
        if (target <= picture.rows) return
        gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer)
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, picture.texture, 0)
        gl.viewport(0, 0, width, height)
        gl.enable(gl.SCISSOR_TEST)
        gl.scissor(0, picture.rows, width, target - picture.rows)
        clouds.draw(
          { ...frame, uResolution: [width, height], uTime: picture.time + 240, uSun: toDirection(x, y) },
          { uNoise: noiseTexture, uSky: skyTexture },
        )
        gl.disable(gl.SCISSOR_TEST)
        gl.bindFramebuffer(gl.FRAMEBUFFER, null)
        picture.rows = target
        if (target === height) {
          gl.bindTexture(gl.TEXTURE_2D, picture.texture)
          gl.generateMipmap(gl.TEXTURE_2D)
        }
      }

      const [first, second, next] = pictures
      if (second.rows < height) {
        // Start: the first two pictures come quickly, but still not in one go
        const current = first.rows < height ? first : second
        advance(current, current.rows + height / 14)
        return false
      }
      clock += passed
      advance(next, height * Math.min(1, ((clock - first.time) / INTERVAL) * 1.06))
      if (clock >= second.time) {
        advance(next, height)
        first.rows = 0
        first.time = next.time + INTERVAL
        pictures = [second, next, first]
      }

      const [from, to] = pictures
      gl.viewport(0, 0, width, height)
      skyLight.draw(
        {
          ...frame,
          uResolution: [width, height],
          uTexel: [1 / width, 1 / height],
          uSunPoint: [x, y],
          uMix: Math.min(1, Math.max(0, (clock - from.time) / INTERVAL)),
          uInterval: INTERVAL,
        },
        { uFirst: from.texture, uSecond: to.texture },
      )
      canvas.dataset.ready = 'true'
      return true
    })
    return () => {
      active = false
      stop()
      stopWatching()
      release()
      for (const texture of [noiseTexture, skyTexture, ...pictures.map((picture) => picture.texture)]) gl.deleteTexture(texture)
      gl.deleteFramebuffer(framebuffer)
    }
  }, [theme, attempt])

  return (
    <>
      <canvas key={`${theme}-${attempt}`} ref={ref} className="live-canvas" />
      <img
        key={theme}
        src={theme === 'dark' ? cloudsNight : cloudsDay}
        alt=""
        className="scene-poster scene-poster--clouds"
        fetchPriority="high"
      />
    </>
  )
}

export function Birds() {
  const ref = useRef<HTMLCanvasElement | null>(null)
  const { theme } = useTheme()

  useEffect(() => {
    const canvas = ref.current
    const context = canvas?.getContext('2d')
    if (!canvas || !context) return
    const flock = new Flock(canvas.clientWidth, canvas.clientHeight)
    const ratio = Math.min(1.5, window.devicePixelRatio)
    let width = 0
    let height = 0
    const observer = new ResizeObserver(() => {
      width = canvas.clientWidth
      height = canvas.clientHeight
      canvas.width = Math.round(width * ratio)
      canvas.height = Math.round(height * ratio)
      flock.resize(width, height)
    })
    observer.observe(canvas)
    const stop = animateWhileVisible(canvas, (time) => {
      if (!width) return false
      context.setTransform(ratio, 0, 0, ratio, 0, 0)
      context.clearRect(0, 0, width, height)
      flock.draw(context, time, theme === 'dark')
      canvas.dataset.ready = 'true'
      return true
    })
    return () => {
      stop()
      observer.disconnect()
    }
  }, [theme])

  return <canvas ref={ref} className="live-canvas live-canvas--birds" />
}
