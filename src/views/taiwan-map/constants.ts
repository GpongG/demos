/** SVG 地图配置 */
export const MAP_VIEWBOX = '0 0 500 600'
export const MAP_WIDTH = 500
export const MAP_HEIGHT = 600

/** 景点分类 */
export const CATEGORIES = [
  { id: 'all', label: '全部', icon: '🗺️' },
  { id: 'nature', label: '自然风光', icon: '🏔️' },
  { id: 'history', label: '人文历史', icon: '🏛️' },
  { id: 'food', label: '美食夜市', icon: '🍜' },
  { id: 'landmark', label: '地标建筑', icon: '🏙️' },
  { id: 'theme', label: '主题乐园', icon: '🎡' },
] as const

/** 分类图标映射 */
export const CATEGORY_ICONS: Record<string, string> = {
  nature: '🏔️',
  history: '🏛️',
  food: '🍜',
  landmark: '🏙️',
  theme: '🎡',
}

/** 区域配色 */
export const REGION_COLORS: Record<string, string> = {
  taipei: '#4A90D9',
  newtaipei: '#5BA3E6',
  taoyuan: '#67B5F0',
  hsinchu: '#7DC4F5',
  miaoli: '#93D0F0',
  taichung: '#48C9B0',
  changhua: '#52D1C0',
  nantou: '#6BDBC8',
  yunlin: '#85E3D0',
  chiayi: '#A0EBD8',
  tainan: '#F4A460',
  kaohsiung: '#E8796B',
  pingtung: '#F0928B',
  yilan: '#B093D6',
  hualien: '#D4A0D4',
  taitung: '#E8B8E0',
  penghu: '#7EB8E0',
  kinmen: '#8EC8A0',
  matsu: '#B8C8D8',
}

/** 主题色 */
export const THEME = {
  primary: '#00B4D8',
  primaryLight: '#48CAE4',
  primaryDark: '#0096C7',
  accent: '#F4A460',
  accentLight: '#F8C888',
  bg: '#0a1628',
  surface: '#0f1f35',
  surfaceLight: '#162d4a',
  text: '#e0e8f0',
  textMuted: '#8899aa',
  glow: 'rgba(0, 180, 216, 0.15)',
} as const
