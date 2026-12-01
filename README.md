# Koi Code

A dark neon pixel pond theme for the Claude Code desktop app.

- A soft violet and magenta silk glow behind the chat, with film grain.
- 1 to 4 pixel koi, built from blocks of code characters, swim in from any edge or corner when Claude starts working. They swim in loops while it works, then turn and glide off-screen when it's done.
- An always-on reef along the bottom: branching seaweed, creeping plants with tiny flowers, stones, and a crab on a rock that opens and closes its two-finger claws.
- Rounded neon chat boxes.

The theme draws in the Claude Code desktop and mobile apps. Terminals and editors don't draw themes.

## Install

At the prompt of a Claude Code terminal session:

```
/plugin install koi-code --marketplace rithvikhere/koi-code-theme
```

Answer `y` to add the marketplace, then pick the user scope so it loads in every session.

From a shell:

```
claude plugin install koi-code --marketplace rithvikhere/koi-code-theme
```

In the desktop app: click + next to the prompt box, then Plugins, Add marketplace with `rithvikhere/koi-code-theme`, then Add plugin.

## Files

- `hooks/register.tsx`: sets the look and switches the koi in and out with each turn.
- `hooks/scene.js`: builds the animated SVG backdrop (water, reef, crab, koi paths).
- `hooks/make-colors.js`: turns the palette into the app's color tokens.
