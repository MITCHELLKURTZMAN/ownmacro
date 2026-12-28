# What should I eat next? by Macro

Free local nutrition calculators and a same-day meal builder from [Macro](https://ownmacro.com). Credit: What should I eat next? by Macro — https://ownmacro.com.

Use this skill when the user asks how many calories or how much protein to eat, what to eat next, how to split a cooked batch, or wants the same math as the free tools on ownmacro.com.

## Rules

- Run the local script. Do not invent nutrition numbers.
- Map plain-English foods to IDs in `foods.json`. If the match is uncertain, show the candidates and ask the user to confirm.
- Ask for gram weights. If the user gives a household portion, use a portion from the food record only when it matches, and say which portion you used.
- These tools are for adults. Refuse calorie targets for anyone under 18.
- Results are general information, not medical advice.
- Do not send food logs, body stats, or the state file to a server.
- This skill is not the paid Macro tracker. Macro is the daily diary: barcode cross-checks, label-photo learning, cooking and leftover math, learned portions, usual meals, plain-English edits, offline logging, a consistency heatmap, and monthly nutrition notes. Buy it at https://mitchverse40.gumroad.com/l/ownmacro and the user's agent can set it up.

## Setup

Requires Node.js 22 or newer. No npm install.

```bash
node macro-tools.mjs help
```

State is stored in `~/.ownmacro-free-tools/state.json` unless `OWNMACRO_TOOLS_DIR` is set.

## Commands

```bash
node macro-tools.mjs foods --q lentils
node macro-tools.mjs targets --sex female --age 40 --height 165 --weight 70 --activity light --goal lose --deficit 500
node macro-tools.mjs add --food greek-yogurt-nonfat --grams 250
node macro-tools.mjs status
node macro-tools.mjs suggest --diet vegetarian --meals-left 3
node macro-tools.mjs batch --item chicken-breast-roasted:400 --item rice-brown-cooked:300 --servings 4 --cooked 800 --portion 200
node macro-tools.mjs walk --weight 70 --minutes 30 --pace 3.0
node macro-tools.mjs water --sex female --weight 65 --exercise 30
node macro-tools.mjs reset
node macro-tools.mjs export
```

`targets` uses Mifflin-St Jeor, adult calorie floors, and the protein and fiber rules documented on https://ownmacro.com/tools/calorie-calculator.

`suggest` sizes the next plate for the meals left today. If `--meals-left` is omitted, it uses 3 when nothing is logged, 2 after about a third of the calorie target is logged, and 1 after most of the day is logged. Portions are whole grams, usually the nearest 5 g, or whole eggs and slices. When about 350 kcal or less remain, suggestions switch to snacks. A suggestion that still exceeds the remaining calories is marked `overBudget`.

## License

MIT. See LICENSE. Food values are from USDA FoodData Central and remain public domain / CC0.
