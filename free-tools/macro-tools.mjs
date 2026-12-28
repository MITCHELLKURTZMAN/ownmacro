#!/usr/bin/env node
/**
 * What should I eat next? by Macro — ownmacro.com
 * MIT-licensed local calculator. No network, no API key, no telemetry.
 *
 *   node macro-tools.mjs targets --sex male --age 30 --height 180 --weight 80 --activity sedentary --goal maintain
 *   node macro-tools.mjs add --food chicken-breast-roasted --grams 150
 *   node macro-tools.mjs suggest
 *   node macro-tools.mjs status
 *   node macro-tools.mjs reset
 *   node macro-tools.mjs export
 *   node macro-tools.mjs batch --item chicken-breast-roasted:400 --item rice-brown-cooked:300 --servings 4
 */

import { createRequire } from "node:module";
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { homedir } from "node:os";

const require = createRequire(import.meta.url);
const here = dirname(fileURLToPath(import.meta.url));
const Engine = require(join(here, "macro-engine.js"));
const foods = JSON.parse(readFileSync(join(here, "foods.json"), "utf8")).foods;

const stateDir = process.env.OWNMACRO_TOOLS_DIR || join(homedir(), ".ownmacro-free-tools");
const statePath = join(stateDir, "state.json");

function todayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function loadState() {
  if (!existsSync(statePath)) {
    return { day: todayKey(), eaten: [], pantry: [], favorites: [], targets: null, profile: null };
  }
  const state = JSON.parse(readFileSync(statePath, "utf8"));
  if (state.day !== todayKey()) {
    state.day = todayKey();
    state.eaten = [];
  }
  state.eaten ||= [];
  state.pantry ||= [];
  state.favorites ||= [];
  return state;
}

function saveState(state) {
  mkdirSync(stateDir, { recursive: true });
  state.day = todayKey();
  writeFileSync(statePath, JSON.stringify(state, null, 2));
}

function argsOf(argv) {
  const out = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (token.startsWith("--")) {
      const key = token.slice(2);
      const next = argv[i + 1];
      if (!next || next.startsWith("--")) out[key] = true;
      else {
        if (key === "item") {
          out.item = out.item || [];
          out.item.push(next);
        } else out[key] = next;
        i++;
      }
    } else out._.push(token);
  }
  return out;
}

function print(value) {
  process.stdout.write(JSON.stringify(value, null, 2) + "\n");
}

function eatenTotals(state) {
  const rows = state.eaten.map((item) => {
    const food = Engine.foodById(foods, item.id);
    if (!food) throw new Error(`Unknown food id: ${item.id}`);
    return Engine.scaleFood(food, item.grams);
  });
  return Engine.sumNutrients(rows);
}

const command = process.argv[2];
const opts = argsOf(process.argv.slice(3));

try {
  if (!command || command === "help") {
    print({
      credit: "What should I eat next? by Macro — https://ownmacro.com",
      commands: ["targets", "add", "suggest", "status", "reset", "export", "batch", "foods", "walk", "water"]
    });
  } else if (command === "foods") {
    const q = String(opts.q || "").toLowerCase();
    print(foods.filter((food) => !q || food.name.toLowerCase().includes(q) || food.id.includes(q)).map((food) => ({
      id: food.id, name: food.name, fdcId: food.fdcId, per100g: food.per100g
    })));
  } else if (command === "targets") {
    const result = Engine.targets({
      sex: opts.sex,
      age: Number(opts.age),
      heightCm: Number(opts.height),
      weightKg: Number(opts.weight),
      activity: opts.activity || "moderate",
      goal: opts.goal || "maintain",
      deficit: opts.deficit ? Number(opts.deficit) : undefined,
      pattern: opts.pattern || "balanced"
    });
    if (!result.ok) {
      print(result);
      process.exitCode = 1;
    } else {
      const state = loadState();
      state.profile = {
        sex: opts.sex, age: Number(opts.age), heightCm: Number(opts.height),
        weightKg: Number(opts.weight), activity: opts.activity || "moderate", goal: opts.goal || "maintain"
      };
      state.targets = {
        kcal: result.kcal, protein: result.protein, carbs: result.carbs,
        fat: result.fat, fiber: result.fiber, tdee: result.tdee, bmr: result.bmr
      };
      saveState(state);
      print(result);
    }
  } else if (command === "add") {
    const food = Engine.foodById(foods, opts.food);
    const grams = Number(opts.grams);
    if (!food) throw new Error("Pass --food with a known food id. Run: node macro-tools.mjs foods --q chicken");
    if (!(grams > 0)) throw new Error("Pass --grams greater than 0.");
    const state = loadState();
    state.eaten.push({ id: food.id, grams });
    saveState(state);
    print({ added: Engine.scaleFood(food, grams), today: eatenTotals(state) });
  } else if (command === "status") {
    const state = loadState();
    const today = eatenTotals(state);
    const targets = state.targets;
    print({
      day: state.day,
      targets,
      eaten: state.eaten,
      totals: today,
      remaining: targets ? {
        kcal: Math.round(targets.kcal - today.kcal),
        protein: Math.round((targets.protein - today.protein) * 10) / 10
      } : null,
      credit: "What should I eat next? by Macro — https://ownmacro.com"
    });
  } else if (command === "suggest") {
    const state = loadState();
    const today = eatenTotals(state);
    const kcal = Number(opts.kcal || state.targets?.kcal || 2000);
    const protein = Number(opts.protein || state.targets?.protein || 120);
    const mealsLeft = opts["meals-left"] ? Number(opts["meals-left"]) : Engine.defaultMealsLeft(today.kcal, kcal);
    const meals = Engine.suggestMeals(foods, {
      remainingKcal: kcal - today.kcal,
      remainingProtein: protein - today.protein,
      targetKcal: kcal,
      eatenKcal: today.kcal,
      mealsLeft: mealsLeft,
      diet: opts.diet || "any",
      pantry: state.pantry
    });
    print({
      remaining: { kcal: Math.round(kcal - today.kcal), protein: Math.round(protein - today.protein) },
      mealsLeft: mealsLeft,
      meals,
      credit: "What should I eat next? by Macro — https://ownmacro.com"
    });
  } else if (command === "reset") {
    const state = loadState();
    state.eaten = [];
    saveState(state);
    print({ ok: true, day: state.day });
  } else if (command === "export") {
    print(loadState());
  } else if (command === "batch") {
    const items = (opts.item || []).map((token) => {
      const [id, grams] = String(token).split(":");
      return { id, grams: Number(grams) };
    });
    const result = Engine.batchNutrition(foods, items, {
      servings: opts.servings ? Number(opts.servings) : 0,
      cookedGrams: opts.cooked ? Number(opts.cooked) : 0,
      portionGrams: opts.portion ? Number(opts.portion) : 0
    });
    print(result);
  } else if (command === "walk") {
    print(Engine.walkingBurn({
      weightKg: Number(opts.weight),
      minutes: Number(opts.minutes || 0),
      steps: Number(opts.steps || 0),
      pace: opts.pace || "3.0"
    }));
  } else if (command === "water") {
    print(Engine.waterPlan({
      sex: opts.sex,
      weightKg: Number(opts.weight),
      exerciseMin: Number(opts.exercise || 0)
    }));
  } else {
    throw new Error(`Unknown command: ${command}`);
  }
} catch (err) {
  print({ ok: false, error: err.message });
  process.exitCode = 1;
}
