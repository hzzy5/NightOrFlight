import cruise from '../../../assets/scene/boat-cruise-night.webp'
import mega from '../../../assets/scene/boat-mega-night.webp'
import sail from '../../../assets/scene/boat-sail-night.webp'
import speed from '../../../assets/scene/boat-speed-night.webp'
import spin from '../../../assets/scene/boat-spin-night.webp'
import yacht from '../../../assets/scene/boat-yacht-night.webp'

/**
 * width: metres shown by the picture; waterline: share of its height above the water;
 * length: metres of the hull; steady: how little the hull follows the swell (0 to 1)
 */
export const BOATS = {
  cruise: { picture: cruise, width: 122, waterline: 0.841, length: 112, steady: 0.95 },
  mega: { picture: mega, width: 94.9, waterline: 0.778, length: 84, steady: 0.8 },
  yacht: { picture: yacht, width: 40.5, waterline: 0.768, length: 34, steady: 0.4 },
  sail: { picture: sail, width: 25.4, waterline: 0.944, length: 16, steady: 0 },
  spin: { picture: spin, width: 25.4, waterline: 0.944, length: 16, steady: 0 },
  speed: { picture: speed, width: 12.5, waterline: 0.757, length: 9.6, steady: 0 },
}

export interface Boat {
  kind: keyof typeof BOATS
  /** Metres from the camera */
  distance: number
  /** Metres per second; negative sails to the left */
  speed: number
  /** Starting point as a share of the visible width */
  start: number
}

/** Every boat keeps to its own lane, so hulls never run through each other. */
export const FLEET: Boat[] = [
  // Lower than the camera (46 m), so that it fits below the deck of the bridge
  { kind: 'cruise', distance: 1210, speed: 3.4, start: 0.24 },
  { kind: 'sail', distance: 1040, speed: -2.1, start: 0.9 },
  { kind: 'spin', distance: 900, speed: 2.6, start: 0.31 },
  { kind: 'mega', distance: 780, speed: 3.1, start: 0.5 },
  { kind: 'yacht', distance: 690, speed: -4.6, start: 0.34 },
  { kind: 'sail', distance: 640, speed: 2.2, start: 0.66 },
  { kind: 'speed', distance: 585, speed: 11.5, start: 0.55 },
  { kind: 'spin', distance: 545, speed: -2.4, start: 0.14 },
  { kind: 'speed', distance: 510, speed: -10, start: 0.8 },
]
