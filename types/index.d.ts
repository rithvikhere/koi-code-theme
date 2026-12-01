export type KoiMode = 'idle' | 'swim' | 'leave'

declare module 'claude-code' {
  interface PluginState {
    'koi-code': { mode: KoiMode }
  }
}
