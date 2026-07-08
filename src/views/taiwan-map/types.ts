export interface MapConfig {
  viewBox: string
  width: number
  height: number
}

export interface Region {
  id: string
  name: string
  shortName: string
  path: string
  labelPos: { x: number; y: number }
  description: string
  color: string
}

export interface Attraction {
  id: string
  name: string
  x: number
  y: number
  icon: string
  category: string
  regionId: string
  description: string
}

export interface OffshoreIsland {
  id: string
  name: string
  paths: string[]
  labelPos: { x: number; y: number }
}
