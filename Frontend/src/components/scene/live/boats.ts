import cruiseDay from '../../../assets/scene/boat-cruise-day.webp'
import cruiseNight from '../../../assets/scene/boat-cruise-night.webp'
import megaDay from '../../../assets/scene/boat-mega-day.webp'
import megaNight from '../../../assets/scene/boat-mega-night.webp'
import sailDay from '../../../assets/scene/boat-sail-day.webp'
import sailNight from '../../../assets/scene/boat-sail-night.webp'
import speedDay from '../../../assets/scene/boat-speed-day.webp'
import speedNight from '../../../assets/scene/boat-speed-night.webp'
import spinDay from '../../../assets/scene/boat-spin-day.webp'
import spinNight from '../../../assets/scene/boat-spin-night.webp'
import yachtDay from '../../../assets/scene/boat-yacht-day.webp'
import yachtNight from '../../../assets/scene/boat-yacht-night.webp'

/**
 * width: metres shown by the picture; waterline: share of its height above the water;
 * length: metres of the hull; steady: how little the hull follows the swell (0 to 1)
 */
export const BOATS = {
  cruise: { day: cruiseDay, night: cruiseNight, width: 164, waterline: 0.841, length: 150, steady: 0.95 },
  mega: { day: megaDay, night: megaNight, width: 94.9, waterline: 0.778, length: 84, steady: 0.8 },
  yacht: { day: yachtDay, night: yachtNight, width: 40.5, waterline: 0.768, length: 34, steady: 0.4 },
  sail: { day: sailDay, night: sailNight, width: 25.4, waterline: 0.944, length: 16, steady: 0 },
  spin: { day: spinDay, night: spinNight, width: 25.4, waterline: 0.944, length: 16, steady: 0 },
  speed: { day: speedDay, night: speedNight, width: 12.5, waterline: 0.757, length: 9.6, steady: 0 },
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
  { kind: 'cruise', distance: 1210, speed: 3.4, start: 0.42 },
  { kind: 'sail', distance: 1040, speed: -2.1, start: 0.9 },
  { kind: 'spin', distance: 900, speed: 2.6, start: 0.31 },
  { kind: 'mega', distance: 780, speed: 3.1, start: 0.5 },
  { kind: 'yacht', distance: 690, speed: -4.6, start: 0.34 },
  { kind: 'sail', distance: 640, speed: 2.2, start: 0.66 },
  { kind: 'speed', distance: 585, speed: 11.5, start: 0.55 },
  { kind: 'spin', distance: 545, speed: -2.4, start: 0.14 },
  { kind: 'speed', distance: 510, speed: -10, start: 0.8 },
]
