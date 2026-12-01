import { atom, read, update } from 'claude-code'
import type { Register, ThemeSetArgs, Timer } from 'claude-code'

import type { KoiMode } from '../types'
import { makeColors } from './make-colors.js'
import { idleScene, leaveScene, planTurn, swimScene } from './scene.js'
import type { KoiPlan } from './scene.js'

// Violet-black water with neon accents (no blue), matching the Koi Code preview page.
const { theme, problems } = makeColors({
  label: 'Koi Code',
  only: 'dark',
  roles: { accent: '#ff2bd6', danger: '#ff4d5e', success: '#39ff88', warning: '#ffb020', pro: '#b26bff' },
  dark: {
    gray: {
      anchors: {
        'surface-0': '#0c0810',
        'surface-1': '#130d18',
        'surface-2': '#19111f',
        'surface-3': '#1f1626',
        'text-primary': '#f3e9f7',
        'text-secondary': '#cdbdd6',
        'text-muted': '#a593b0',
      },
    },
  },
})

// The idle scene never changes; swim and leave are rebuilt each turn with a fresh random set of koi.
const SCENES: Record<KoiMode, string> = {
  idle: idleScene(),
  swim: idleScene(),
  leave: idleScene(),
}

const ALT: Record<KoiMode, string> = {
  idle: 'A glowing violet pond floor with swaying seaweed, rocks and a crab pinching its claws',
  swim: 'Neon pixel koi made of code blocks swim over a violet pond floor with seaweed and a crab',
  leave: 'The pixel koi swim away off the edges, leaving the seaweed, rocks and crab',
}

const BASE: ThemeSetArgs = {
  colors: theme,
  overrideColorScheme: 'dark',
  backdrop: { scene: 'koi', glass: { blur: 6, tint: '#0b0710', opacity: 0.45 } },
}

const LOOK: ThemeSetArgs = {
  ...BASE,
  style: {
    Heading: { fontFamily: ['mono'], color: '#ff7ae6' },
    UserMessage: { color: '#f3e9f7', backgroundColor: '#1b1322', borderColor: '#ff2bd6', borderWidth: 1, radius: 12, padding: 12 },
    AssistantMessage: { color: '#f3e9f7', backgroundColor: '#0e0913', borderColor: '#2e1d3a', borderWidth: 1, radius: 12, padding: 12 },
    ToolUse: { color: '#d9c6e4', backgroundColor: '#140e1a', borderColor: '#2e1d3a', borderWidth: 1, radius: 8, paddingX: 8 },
  },
}

const mode = atom({ plugin: 'koi-code', key: 'mode' } as const, 'idle' as KoiMode)

export const register: Register = on => {
  let leaveTimer: Timer | undefined
  let plan: KoiPlan = []
  let swimStartedAt = 0

  on('session.start', async ($, e, next) => {
    const unpainted = problems.find(line => line.startsWith("Desktop won't paint"))
    if (unpainted !== undefined) $.ui.toast(unpainted)

    let set
    try {
      set = await $.theme.set(LOOK)
    } catch (error) {
      $.ui.log(String(error))
      set = await $.theme.set(BASE)
    }
    if (!set.isDrawn) $.ui.status(set.reason)
    await update($, mode, () => 'idle')

    return next(e)
  })

  // The koi swim in when a turn starts and swim away when it ends; the reef always stays.
  on('turn.start', async ($, e, next) => {
    if (e.agentId === undefined) {
      leaveTimer?.cancel()
      leaveTimer = undefined
      if ((await read($, mode)) !== 'swim') {
        // a new random set of 1 to 4 koi, each entering from its own edge or corner
        plan = planTurn()
        SCENES.swim = swimScene(plan)
        swimStartedAt = await $.clock.now()
        await update($, mode, () => 'swim')
      }
    }
    return next(e)
  })

  on('turn.complete', async ($, e, next) => {
    if (e.agentId === undefined && (await read($, mode)) === 'swim') {
      // start each koi from where it is right now, so they glide out instead of jumping
      const elapsed = ((await $.clock.now()) - swimStartedAt) / 1000 + 0.3
      const out = leaveScene(plan, elapsed)
      SCENES.leave = out.svg
      await update($, mode, () => 'leave')
      leaveTimer?.cancel()
      leaveTimer = $.clock.after(Math.ceil(out.seconds * 1000) + 1500, () => {
        leaveTimer = undefined
        void update($, mode, () => 'idle')
      })
    }
    return next(e)
  })

  on('ui.render', { component: 'Backdrop' }, async ($, e, next) => {
    if (e.surface !== 'desktop' && e.surface !== 'mobile') return next(e)
    if (e.props.scene !== 'koi') return next(e)

    const m = await read($, mode)
    const { Svg } = $.ui.resolve(e)

    return <Svg source={SCENES[m]} alt={ALT[m]} isInteractive />
  })
}
