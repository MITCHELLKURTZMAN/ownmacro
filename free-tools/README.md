# What should I eat next? by Macro

Free, MIT-licensed calculators and a same-day meal builder from [ownmacro.com](https://ownmacro.com).

The script runs on Node.js 22 with no dependencies and no network. It uses the same formulas and USDA food list as the free tools on the site.

```bash
node macro-tools.mjs targets --sex male --age 30 --height 180 --weight 80 --activity sedentary --goal maintain
node macro-tools.mjs add --food chicken-breast-roasted --grams 150
node macro-tools.mjs suggest
```

Give `SKILL.md` to Hermes, OpenClaw, Claude Code, Cursor, Codex, Grok Bot, or any agent that can run a local command.

This package is not the paid Macro tracker. Macro is sold as source code. Give it to your agent and it will set it up: https://ownmacro.com
