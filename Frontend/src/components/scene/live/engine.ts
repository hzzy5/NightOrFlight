import type { SceneLayout } from './layout'

type Task =
  | { type: 'waves'; time: number; recycle: Float32Array<ArrayBuffer> }
  | { type: 'noise' }
  | { type: 'sky'; sunX: number; sunY: number; night: boolean }
  | { type: 'paint'; sunX: number; sunY: number; night: boolean; scene: SceneLayout; width: number; height: number }

export type Request = Task & { id: number }
export interface Reply {
  id: number
  data: Float32Array | Uint8Array | Uint8ClampedArray
}

let worker: Worker | null = null
let nextId = 0
const waiting = new Map<number, (data: Reply['data']) => void>()
const finished = new Map<string, Promise<Reply['data']>>()

/** Hands a calculation to the background thread. */
export function compute(task: Task): Promise<Reply['data']> {
  if (!worker) {
    worker = new Worker(new URL('./live.worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = ({ data }: MessageEvent<Reply>) => {
      waiting.get(data.id)?.(data.data)
      waiting.delete(data.id)
    }
  }
  const id = nextId++
  const reply = new Promise<Reply['data']>((resolve) => waiting.set(id, resolve))
  worker.postMessage({ ...task, id }, task.type === 'waves' ? [task.recycle.buffer] : [])
  return reply
}

/** Like `compute`, but the same question is only calculated once per visit. */
export function computeOnce(task: Exclude<Task, { type: 'waves' }>): Promise<Reply['data']> {
  const key = JSON.stringify(task)
  const known = finished.get(key)
  if (known) return known
  const reply = compute(task)
  finished.set(key, reply)
  return reply
}
