const VERTEX = `#version 300 es
in vec2 position;
void main() { gl_Position = vec4(position, 0.0, 1.0); }`

/** Float32Array: a list of vec4 */
export type Uniform = number | number[] | Float32Array

export interface Pass {
  /** False while the driver is still compiling; `draw` must wait for it. */
  ready: () => boolean
  draw: (uniforms: Record<string, Uniform>, textures: Record<string, WebGLTexture>) => void
}

const passes = new WeakMap<WebGL2RenderingContext, Map<string, Pass>>()

/** A shader that fills the whole canvas or the bound framebuffer. Compiles in the background. */
export function createPass(gl: WebGL2RenderingContext, fragment: string): Pass {
  const known = passes.get(gl) ?? new Map<string, Pass>()
  passes.set(gl, known)
  const existing = known.get(fragment)
  if (existing) return existing

  const parallel = gl.getExtension('KHR_parallel_shader_compile')
  const program = gl.createProgram()
  const shaders = (
    [
      [gl.VERTEX_SHADER, VERTEX],
      [gl.FRAGMENT_SHADER, `#version 300 es\nprecision highp float;\nprecision highp sampler3D;\n${fragment}`],
    ] as const
  ).map(([type, source]) => {
    const shader = gl.createShader(type)
    if (!shader) throw new Error('WebGL context lost')
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
    return shader
  })
  gl.bindAttribLocation(program, 0, 'position')
  gl.linkProgram(program)

  const buffer = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)

  const locations = new Map<string, WebGLUniformLocation | null>()
  const locate = (name: string) => {
    let location = locations.get(name)
    if (location === undefined) {
      location = gl.getUniformLocation(program, name)
      locations.set(name, location)
    }
    return location
  }

  let linked = false
  const pass: Pass = {
    ready() {
      if (linked) return true
      // Asking for the link status blocks, so first ask whether there already is one
      if (parallel && !gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR)) return false
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        const log = shaders.map((shader) => gl.getShaderInfoLog(shader)).join('\n')
        throw new Error(log.trim() || (gl.getProgramInfoLog(program) ?? 'Link error'))
      }
      linked = true
      return true
    },
    draw(uniforms, textures) {
      gl.useProgram(program)
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
      gl.enableVertexAttribArray(0)
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
      for (const [name, value] of Object.entries(uniforms)) {
        const location = locate(name)
        if (typeof value === 'number') gl.uniform1f(location, value)
        else if (value instanceof Float32Array) gl.uniform4fv(location, value)
        else if (value.length === 2) gl.uniform2fv(location, value)
        else gl.uniform3fv(location, value)
      }
      Object.entries(textures).forEach(([name, texture], unit) => {
        gl.activeTexture(gl.TEXTURE0 + unit)
        gl.bindTexture(name === 'uNoise' ? gl.TEXTURE_3D : gl.TEXTURE_2D, texture)
        gl.uniform1i(locate(name), unit)
      })
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    },
  }
  known.set(fragment, pass)
  return pass
}

export function createTexture(gl: WebGL2RenderingContext, wrap: number, filter: number = gl.LINEAR): WebGLTexture {
  const texture = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, texture)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
  return texture
}

/** Lowers the resolution step by step when frames take too long, but not while the page loads. */
export function createQuality(start: number, minimum: number) {
  let scale = start
  let last = 0
  let frames = 0
  let slow = 0
  return {
    get scale() {
      return scale
    },
    measure(seconds: number) {
      const delta = seconds - last
      last = seconds
      frames++
      if (delta > 0.5 || frames < 90) return
      slow = delta > 0.026 ? slow + 1 : Math.max(0, slow - 0.5)
      if (slow > 14 && scale > minimum) {
        scale = Math.max(minimum, scale * 0.78)
        slow = 0
      }
    },
  }
}
