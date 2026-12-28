import { computeSky, paintSky } from './atmosphere'
import type { Reply, Request } from './engine'
import { FftOcean } from './fftOcean'
import { createNoise } from './noise3d'

// The heavy mathematics runs here, so the page itself never stalls
const scope = self as unknown as {
  onmessage: (event: MessageEvent<Request>) => void
  postMessage: (reply: Reply, transfer: Transferable[]) => void
}

const ocean = new FftOcean(128, 512, 3.4, 5)

scope.onmessage = ({ data: request }) => {
  const { id } = request
  if (request.type === 'waves') {
    ocean.update(request.time)
    const target = request.recycle
    target.set(ocean.surface)
    scope.postMessage({ id, data: target }, [target.buffer])
  } else if (request.type === 'noise') {
    const { data } = createNoise()
    scope.postMessage({ id, data }, [data.buffer as ArrayBuffer])
  } else {
    const sky = computeSky(request.sunX, request.sunY, request.night)
    if (request.type === 'sky') {
      scope.postMessage({ id, data: sky.data }, [sky.data.buffer as ArrayBuffer])
    } else {
      const image = paintSky(sky.data, request.scene, request.width, request.height)
      scope.postMessage({ id, data: image }, [image.buffer as ArrayBuffer])
    }
  }
}
