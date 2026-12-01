export type KoiPlan = ReadonlyArray<{ idx: number; track: unknown }>
export declare function planTurn(): KoiPlan
export declare function idleScene(): string
export declare function swimScene(plan: KoiPlan): string
export declare function leaveScene(plan: KoiPlan, elapsedSeconds: number): { svg: string; seconds: number }
