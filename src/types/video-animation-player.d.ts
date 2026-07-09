declare module 'video-animation-player' {
  interface VapConfig {
    container: HTMLElement
    src: string
    width?: number
    height?: number
    fps?: number
    mute?: boolean
    loop?: boolean
    type?: number
    beginPoint?: number
    fontStyle?: string
    accurate?: boolean
    precache?: boolean
    onDestroy?: () => void
    onLoadError?: (err: any) => void
    [key: string]: any
  }

  interface VapInstance {
    play(config?: Partial<VapConfig>): void
    pause(): void
    destroy(): void
    setTime(s: number): void
    on(event: string, callback: (...args: any[]) => void): void
  }

  export default function createVap(options?: VapConfig): VapInstance
}
