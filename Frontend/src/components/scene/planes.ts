/** Four rendered models; the pictures and the positions of their lights are in scene.css. */
export const PLANES = ['jet', 'jumbo', 'prop', 'biz'] as const

export type PlaneModel = (typeof PLANES)[number]
