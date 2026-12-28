/** Attempts to start again after the browser has taken a drawing context away */
const ATTEMPTS = 3

/**
 * Browsers take WebGL contexts away when memory runs short or too many are open. Then the prepared
 * picture shows again, and `restart` is called so that a fresh canvas can take over.
 * Returns a cleanup that also hands the context back once the canvas has left the page.
 */
export function guardContext(
  canvas: HTMLCanvasElement,
  gl: WebGL2RenderingContext,
  attempt: number,
  restart: () => void,
): () => void {
  let timer = 0
  const onLost = () => {
    delete canvas.dataset.ready
    if (attempt < ATTEMPTS) timer = window.setTimeout(restart, 800)
  }
  canvas.addEventListener('webglcontextlost', onLost)
  return () => {
    canvas.removeEventListener('webglcontextlost', onLost)
    window.clearTimeout(timer)
    window.setTimeout(() => {
      if (!canvas.isConnected) gl.getExtension('WEBGL_lose_context')?.loseContext()
    })
  }
}
