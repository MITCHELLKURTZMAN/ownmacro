/* Macro free-tool calculation engine.
 * Shared by the browser tools and the MIT agent giveaway.
 * Formulas are estimates for adults. Not medical advice.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.MacroEngine = factory();
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var ACTIVITY = {
    sedentary: { factor: 1.2, label: "Sedentary: desk day, little walking" },
    light: { factor: 1.375, label: "Lightly active: walks or easy exercise 1–3 days a week" },
    moderate: { factor: 1.55, label: "Moderately active: exercise 3–5 days a week" },
    active: { factor: 1.725, label: "Very active: hard exercise 6–7 days a week" },
    extra: { factor: 1.9, label: "Extra active: physical job or twice-daily training" }
  };

  var GOALS = {
    lose: { label: "Weight loss", defaultDeficit: 500 },
    maintain: { label: "Maintenance", defaultDeficit: 0 },
    gain: { label: "Muscle gain", defaultSurplus: 300 },
    recomp: { label: "Recomposition", defaultDeficit: 250 }
  };

  var WALK_METS = {
    "2.0": { met: 2.8, label: "Slow walk, 2.0 mph" },
    "2.5": { met: 3.0, label: "Easy walk, 2.5 mph" },
    "3.0": { met: 3.5, label: "Moderate walk, 3.0 mph" },
    "3.5": { met: 4.3, label: "Brisk walk, 3.5 mph" },
    "4.0": { met: 5.0, label: "Very brisk walk, 4.0 mph" }
  };

  function num(value, fallback) {
    var n = Number(value);
    return Number.isFinite(n) ? n : fallback;
  }

  function round(value, digits) {
    var p = Math.pow(10, digits == null ? 0 : digits);
    return Math.round((value + Number.EPSILON) * p) / p;
  }

  function lbToKg(lb) { return lb * 0.45359237; }
  function kgToLb(kg) { return kg / 0.45359237; }
  function inToCm(inches) { return inches * 2.54; }
  function cmToIn(cm) { return cm / 2.54; }

  function bmi(weightKg, heightCm) {
    var m = heightCm / 100;
    return weightKg / (m * m);
  }

  /* Mifflin-St Jeor, American Journal of Clinical Nutrition, 1990. */
  function bmrMifflin(sex, weightKg, heightCm, age) {
    var base = 10 * weightKg + 6.25 * heightCm - 5 * age;
    return sex === "female" ? base - 161 : base + 5;
  }

  function calorieFloor(sex) {
    return sex === "female" ? 1200 : 1500;
  }

  function proteinReferenceKg(weightKg, heightCm) {
    var value = bmi(weightKg, heightCm);
    if (value < 30) return { kg: weightKg, adjusted: false, bmi: value };
    var meters = heightCm / 100;
    return { kg: 27 * meters * meters, adjusted: true, bmi: value };
  }

  function proteinPerKg(goal) {
    if (goal === "lose") return 1.6;
    if (goal === "gain") return 1.8;
    if (goal === "recomp") return 1.8;
    return 1.2;
  }

  function fiberTarget(sex, age, kcal) {
    var ai;
    if (sex === "female") ai = age >= 51 ? 21 : 25;
    else ai = age >= 51 ? 30 : 38;
    var perEnergy = 14 * (kcal / 1000);
    return Math.max(ai, perEnergy);
  }

  function waterAiLiters(sex) {
    return sex === "female" ? 2.7 : 3.7;
  }

  function validateAdult(input) {
    var errors = [];
    var age = num(input.age);
    var weightKg = num(input.weightKg);
    var heightCm = num(input.heightCm);
    if (!(age >= 18 && age <= 90)) errors.push("Enter an age from 18 to 90. These tools are for adults.");
    if (!(weightKg >= 35 && weightKg <= 250)) errors.push("Enter a weight between 35 and 250 kg.");
    if (!(heightCm >= 120 && heightCm <= 230)) errors.push("Enter a height between 120 and 230 cm.");
    if (input.sex !== "female" && input.sex !== "male") errors.push("Choose female or male. The Mifflin-St Jeor equation uses that choice.");
    if (!ACTIVITY[input.activity]) errors.push("Choose an activity level.");
    return errors;
  }

  function targets(input) {
    var errors = validateAdult(input);
    if (errors.length) return { ok: false, errors: errors };

    var sex = input.sex;
    var age = num(input.age);
    var weightKg = num(input.weightKg);
    var heightCm = num(input.heightCm);
    var activity = input.activity;
    var goal = GOALS[input.goal] ? input.goal : "maintain";
    var pattern = input.pattern === "lower-carb" ? "lower-carb" : "balanced";

    var bmr = bmrMifflin(sex, weightKg, heightCm, age);
    var tdee = bmr * ACTIVITY[activity].factor;
    var floor = calorieFloor(sex);
    var requested = tdee;
    var deficit = 0;
    var surplus = 0;

    if (goal === "lose") {
      deficit = num(input.deficit, 500);
      if (deficit < 250) deficit = 250;
      if (deficit > 750) deficit = 750;
      requested = tdee - deficit;
    } else if (goal === "recomp") {
      deficit = num(input.deficit, 250);
      if (deficit < 0) deficit = 0;
      if (deficit > 400) deficit = 400;
      requested = tdee - deficit;
    } else if (goal === "gain") {
      surplus = num(input.surplus, 300);
      if (surplus < 150) surplus = 150;
      if (surplus > 500) surplus = 500;
      requested = tdee + surplus;
    }

    var notes = [];
    var kcal = requested;
    var floored = false;
    if (kcal < floor) {
      kcal = floor;
      floored = true;
      notes.push("The calorie target was raised to the adult floor of " + floor + " kcal. A larger deficit would go below that floor.");
    }
    if (kcal < bmr) {
      notes.push("This target is below the estimated resting burn (BMR). That can be appropriate for some adults, but it is a reason to keep the deficit moderate and to check with a clinician if you have a health condition.");
    }

    var ref = proteinReferenceKg(weightKg, heightCm);
    var gPerKg = num(input.proteinPerKg, proteinPerKg(goal));
    if (gPerKg < 0.8) gPerKg = 0.8;
    if (gPerKg > 2.2) gPerKg = 2.2;
    var protein = ref.kg * gPerKg;
    var rdaProtein = weightKg * 0.8;

    var fatShare = pattern === "lower-carb" ? 0.35 : 0.3;
    var fat = Math.max(ref.kg * 0.6, (kcal * fatShare) / 9);
    var proteinKcal = protein * 4;
    var fatKcal = fat * 9;
    var carbKcal = kcal - proteinKcal - fatKcal;
    if (carbKcal < 0) {
      fat = Math.max(ref.kg * 0.5, (kcal - proteinKcal) / 9 * 0.7);
      fatKcal = fat * 9;
      carbKcal = Math.max(0, kcal - proteinKcal - fatKcal);
      notes.push("Protein and the fat minimum used most of the calorie target, so carbohydrate was reduced.");
    }
    var carbs = carbKcal / 4;
    if (pattern === "lower-carb" && carbs > 130) {
      carbs = 130;
      var used = proteinKcal + carbs * 4;
      fat = Math.max(fat, (kcal - used) / 9);
      notes.push("Lower-carb pattern: carbohydrate is capped at 130 g and fat fills the remaining calories.");
    }

    var fiber = fiberTarget(sex, age, kcal);
    var weeklyKg = goal === "lose" || goal === "recomp" ? ((tdee - kcal) * 7) / 7700 : 0;

    if (ref.adjusted) {
      notes.push("BMI is 30 or higher, so the protein target uses a reference weight at BMI 27 rather than current weight.");
    }

    return {
      ok: true,
      sex: sex,
      age: age,
      weightKg: round(weightKg, 2),
      heightCm: round(heightCm, 1),
      activity: activity,
      activityFactor: ACTIVITY[activity].factor,
      goal: goal,
      pattern: pattern,
      bmi: round(ref.bmi, 1),
      bmr: round(bmr, 0),
      tdee: round(tdee, 0),
      kcal: round(kcal, 0),
      deficit: round(Math.max(0, tdee - kcal), 0),
      surplus: round(Math.max(0, kcal - tdee), 0),
      floor: floor,
      floored: floored,
      protein: round(protein, 0),
      proteinPerKg: gPerKg,
      proteinReferenceKg: round(ref.kg, 1),
      rdaProtein: round(rdaProtein, 0),
      carbs: round(carbs, 0),
      fat: round(fat, 0),
      fiber: round(fiber, 0),
      waterLiters: waterAiLiters(sex),
      weeklyChangeKg: round(goal === "gain" ? (surplus * 7) / 7700 : -weeklyKg, 2),
      formulas: {
        bmr: sex === "female"
          ? "BMR = 10 × weight(kg) + 6.25 × height(cm) − 5 × age − 161"
          : "BMR = 10 × weight(kg) + 6.25 × height(cm) − 5 × age + 5",
        tdee: "TDEE = BMR × " + ACTIVITY[activity].factor,
        protein: "Protein = " + gPerKg + " g × " + round(ref.kg, 1) + " kg",
        fiber: "Fiber = the higher of the sex-and-age Adequate Intake and 14 g per 1,000 kcal",
        weekly: "Rough weekly change ≈ daily calorie gap × 7 / 7,700. This is an estimate, not a promise."
      },
      notes: notes
    };
  }

  function scaleFood(food, grams) {
    var factor = grams / 100;
    var n = food.per100g;
    function scale(value) {
      return value == null ? null : value * factor;
    }
    return {
      id: food.id,
      name: food.name,
      grams: round(grams, 1),
      kcal: scale(n.kcal),
      protein: scale(n.protein),
      carbs: scale(n.carbs),
      fat: scale(n.fat),
      fiber: scale(n.fiber),
      fdcId: food.fdcId
    };
  }

  function sumNutrients(rows) {
    var total = { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, missingFiber: false };
    rows.forEach(function (row) {
      total.kcal += row.kcal || 0;
      total.protein += row.protein || 0;
      total.carbs += row.carbs || 0;
      total.fat += row.fat || 0;
      if (row.fiber == null) total.missingFiber = true;
      else total.fiber += row.fiber;
    });
    return {
      kcal: round(total.kcal, 0),
      protein: round(total.protein, 1),
      carbs: round(total.carbs, 1),
      fat: round(total.fat, 1),
      fiber: total.missingFiber && total.fiber === 0 ? null : round(total.fiber, 1)
    };
  }

  function foodById(foods, id) {
    for (var i = 0; i < foods.length; i++) if (foods[i].id === id) return foods[i];
    return null;
  }

  function matchesDiet(food, diet) {
    if (diet === "vegetarian") return !!food.vegetarian;
    if (diet === "vegan") return !!food.vegan;
    if (diet === "dairy-free") return !!food.dairyFree;
    return true;
  }

  var COUNT_PORTIONS = {
    "egg-hard-boiled": { grams: 50, singular: "large egg", plural: "large eggs" },
    "bread-whole-wheat": { grams: 32, singular: "slice", plural: "slices" },
    "bread-white": { grams: 29, singular: "slice", plural: "slices" },
    "tortilla-flour": { grams: 48, singular: "tortilla", plural: "tortillas" },
    "cottage-cheese-2": { grams: 113, singular: "serving", plural: "servings" }
  };

  var PROTEIN_FAMILY = {
    "chicken-breast-roasted": "poultry",
    "chicken-breast-grilled": "poultry",
    "chicken-thigh-roasted": "poultry",
    "turkey-breast-roasted": "poultry",
    "beef-90-broiled": "beef",
    "pork-tenderloin-roasted": "beef",
    "salmon-atlantic-cooked": "fish",
    "cod-cooked": "fish",
    "tilapia-cooked": "fish",
    "shrimp-cooked": "fish",
    "tuna-canned-water": "fish",
    "egg-hard-boiled": "eggs",
    "egg-white-raw": "eggs",
    "greek-yogurt-nonfat": "dairy",
    "greek-yogurt-whole": "dairy",
    "yogurt-plain-whole": "dairy",
    "cottage-cheese-2": "dairy",
    "tofu-firm": "plant",
    "tempeh": "plant",
    "edamame": "plant",
    "lentils-cooked": "plant",
    "chickpeas-cooked": "plant",
    "black-beans-cooked": "plant",
    "kidney-beans-cooked": "plant",
    "hummus": "plant"
  };

  var TEMPLATES = [
    { id: "yogurt-bowl", name: "Greek yogurt bowl", kind: "meal", items: [
      { id: "greek-yogurt-nonfat", grams: 200 }, { id: "blueberries", grams: 80 }, { id: "oats-dry", grams: 40 }, { id: "chia", grams: 10 }
    ]},
    { id: "eggs-toast", name: "Eggs, toast, and fruit", kind: "meal", items: [
      { id: "egg-hard-boiled", grams: 100 }, { id: "bread-whole-wheat", grams: 64 }, { id: "spinach-raw", grams: 40 }, { id: "apple", grams: 140 }
    ]},
    { id: "chicken-rice", name: "Chicken rice bowl", kind: "meal", items: [
      { id: "chicken-breast-roasted", grams: 150 }, { id: "rice-brown-cooked", grams: 180 }, { id: "broccoli-cooked", grams: 120 }, { id: "olive-oil", grams: 10 }
    ]},
    { id: "turkey-potato", name: "Turkey, potato, and greens", kind: "meal", items: [
      { id: "turkey-breast-roasted", grams: 150 }, { id: "potato-baked", grams: 250 }, { id: "green-beans-cooked", grams: 120 }
    ]},
    { id: "salmon-potato", name: "Salmon, sweet potato, and asparagus", kind: "meal", items: [
      { id: "salmon-atlantic-cooked", grams: 140 }, { id: "sweet-potato-baked", grams: 200 }, { id: "asparagus-cooked", grams: 120 }
    ]},
    { id: "tuna-wrap", name: "Tuna wrap and vegetables", kind: "meal", items: [
      { id: "tuna-canned-water", grams: 120 }, { id: "tortilla-flour", grams: 48 }, { id: "romaine", grams: 50 }, { id: "tomato", grams: 80 }, { id: "cucumber", grams: 60 }
    ]},
    { id: "lentil-bowl", name: "Lentil and rice bowl", kind: "meal", items: [
      { id: "lentils-cooked", grams: 250 }, { id: "rice-brown-cooked", grams: 150 }, { id: "spinach-raw", grams: 50 }, { id: "tomato", grams: 80 }
    ]},
    { id: "chickpea-salad", name: "Chickpea salad plate", kind: "meal", items: [
      { id: "chickpeas-cooked", grams: 200 }, { id: "cucumber", grams: 80 }, { id: "tomato", grams: 80 }, { id: "olive-oil", grams: 10 }, { id: "bread-whole-wheat", grams: 64 }
    ]},
    { id: "tofu-stirfry", name: "Tofu, rice, and broccoli", kind: "meal", items: [
      { id: "tofu-firm", grams: 200 }, { id: "rice-white-cooked", grams: 180 }, { id: "broccoli-cooked", grams: 140 }, { id: "soy-sauce", grams: 10 }
    ]},
    { id: "cottage-fruit", name: "Cottage cheese, oats, and fruit", kind: "meal", items: [
      { id: "cottage-cheese-2", grams: 226 }, { id: "strawberries", grams: 120 }, { id: "oats-dry", grams: 30 }
    ]},
    { id: "beef-potato", name: "Lean beef and potato", kind: "meal", items: [
      { id: "beef-90-broiled", grams: 140 }, { id: "potato-baked", grams: 250 }, { id: "carrot", grams: 80 }
    ]},
    { id: "shrimp-quinoa", name: "Shrimp and quinoa", kind: "meal", items: [
      { id: "shrimp-cooked", grams: 150 }, { id: "quinoa-cooked", grams: 180 }, { id: "bell-pepper-red", grams: 80 }, { id: "spinach-raw", grams: 40 }
    ]},
    { id: "edamame-rice", name: "Edamame rice bowl", kind: "meal", items: [
      { id: "edamame", grams: 180 }, { id: "rice-brown-cooked", grams: 160 }, { id: "cabbage", grams: 80 }, { id: "carrot", grams: 60 }
    ]},
    { id: "black-bean-bowl", name: "Black bean bowl", kind: "meal", items: [
      { id: "black-beans-cooked", grams: 220 }, { id: "rice-white-cooked", grams: 150 }, { id: "salsa", grams: 60 }, { id: "avocado", grams: 50 }
    ]},
    { id: "oat-milk-banana", name: "Oats, milk, and banana", kind: "meal", items: [
      { id: "oats-dry", grams: 50 }, { id: "milk-2", grams: 245 }, { id: "banana", grams: 120 }, { id: "peanut-butter", grams: 15 }
    ]},
    { id: "hummus-plate", name: "Hummus, bread, eggs, and vegetables", kind: "meal", items: [
      { id: "hummus", grams: 70 }, { id: "bread-whole-wheat", grams: 64 }, { id: "cucumber", grams: 80 }, { id: "carrot", grams: 80 }, { id: "egg-hard-boiled", grams: 100 }
    ]}
  ];

  var SNACKS = [
    { id: "snack-yogurt", name: "Greek yogurt", kind: "snack", items: [
      { id: "greek-yogurt-nonfat", grams: 170 }
    ]},
    { id: "snack-yogurt-berries", name: "Greek yogurt and berries", kind: "snack", items: [
      { id: "greek-yogurt-nonfat", grams: 150 }, { id: "blueberries", grams: 70 }
    ]},
    { id: "snack-cottage", name: "Cottage cheese", kind: "snack", items: [
      { id: "cottage-cheese-2", grams: 113 }
    ]},
    { id: "snack-eggs", name: "Hard-boiled eggs", kind: "snack", items: [
      { id: "egg-hard-boiled", grams: 100 }
    ]},
    { id: "snack-edamame", name: "Edamame", kind: "snack", items: [
      { id: "edamame", grams: 120 }
    ]},
    { id: "snack-apple", name: "Apple", kind: "snack", items: [
      { id: "apple", grams: 150 }
    ]},
    { id: "snack-banana", name: "Banana", kind: "snack", items: [
      { id: "banana", grams: 120 }
    ]},
    { id: "snack-hummus", name: "Hummus and carrot", kind: "snack", items: [
      { id: "hummus", grams: 40 }, { id: "carrot", grams: 80 }
    ]}
  ];

  function templateAllowed(template, foods, pantry, diet) {
    for (var i = 0; i < template.items.length; i++) {
      var food = foodById(foods, template.items[i].id);
      if (!food) return false;
      if (!matchesDiet(food, diet)) return false;
      if (pantry && pantry.length && pantry.indexOf(food.id) === -1) return false;
    }
    return true;
  }

  function ouncesLabel(grams) {
    var oz = grams / 28.349523125;
    var rounded = Math.round(oz * 2) / 2;
    if (Math.abs(rounded - Math.round(rounded)) < 0.05) rounded = Math.round(rounded);
    return rounded + " oz";
  }

  function householdMatch(food, grams) {
    if (!food || !food.portions || !food.portions.length) return null;
    if (food.category === "protein" && !food.vegetarian) return null;
    var best = null;
    var bestDiff = Infinity;
    food.portions.forEach(function (portion) {
      var label = String(portion.label || "");
      if (!/cup/i.test(label)) return;
      if (!(portion.grams > 40) || portion.grams > 280) return;
      var count = grams / portion.grams;
      var nearest = Math.round(count * 2) / 2;
      if (nearest < 0.5 || nearest > 3) return;
      var approx = nearest * portion.grams;
      var diff = Math.abs(approx - grams) / Math.max(grams, 1);
      if (diff <= 0.16 && diff < bestDiff) {
        bestDiff = diff;
        best = { count: nearest, label: label, grams: portion.grams };
      }
    });
    return best;
  }

  function simplifyHousehold(food, match, grams) {
    var qty = match.count === 1 ? "1" : String(match.count);
    var cooked = /cooked|baked|prepared/.test(String(food.name || "").toLowerCase());
    var unit = match.count === 1 ? " cup" : " cups";
    return qty + unit + (cooked ? " cooked" : "") + " (" + grams + " g)";
  }

  function formatPortion(food, grams) {
    var amount = Math.round(num(grams, 0));
    if (!food) return amount + " g (" + ouncesLabel(amount) + ")";
    var count = COUNT_PORTIONS[food.id];
    if (count) {
      var n = Math.max(1, Math.round(amount / count.grams));
      var counted = n * count.grams;
      return n + " " + (n === 1 ? count.singular : count.plural) + " (" + counted + " g)";
    }
    var house = householdMatch(food, amount);
    if (house) return simplifyHousehold(food, house, amount);
    return amount + " g (" + ouncesLabel(amount) + ")";
  }

  function roundMealPortion(food, grams) {
    var count = COUNT_PORTIONS[food.id];
    if (count) {
      var n = Math.max(1, Math.round(grams / count.grams));
      var counted = n * count.grams;
      return {
        grams: counted,
        portion: formatPortion(food, counted)
      };
    }
    var rounded = Math.max(5, Math.round(grams / 5) * 5);
    return { grams: rounded, portion: formatPortion(food, rounded) };
  }

  function mealIsVegetarian(meal, foods) {
    return meal.items.every(function (item) {
      var food = foodById(foods, item.id);
      return food && food.vegetarian;
    });
  }

  function mealProteinFamily(meal) {
    var found = [];
    meal.items.forEach(function (item) {
      var family = PROTEIN_FAMILY[item.id];
      if (family && found.indexOf(family) === -1) found.push(family);
    });
    if (found.indexOf("poultry") !== -1) return "poultry";
    if (found.indexOf("fish") !== -1) return "fish";
    if (found.indexOf("beef") !== -1) return "beef";
    if (found.indexOf("eggs") !== -1) return "eggs";
    if (found.indexOf("dairy") !== -1) return "dairy";
    if (found.indexOf("plant") !== -1) return "plant";
    return "other";
  }

  function diversifyAnyDiet(meals, foods, diet) {
    if (diet !== "any" || meals.length < 2) return meals.slice(0, 3);
    var animal = [];
    var vegetarian = [];
    meals.forEach(function (meal) {
      if (mealIsVegetarian(meal, foods)) vegetarian.push(meal);
      else animal.push(meal);
    });
    if (animal.length < 2) return meals.slice(0, 3);
    var picked = [];
    var used = {};
    function take(list, uniqueFamily, limit) {
      list.forEach(function (meal) {
        if (picked.length >= limit) return;
        if (picked.indexOf(meal) !== -1) return;
        var family = mealProteinFamily(meal);
        if (uniqueFamily && used[family]) return;
        used[family] = true;
        picked.push(meal);
      });
    }
    take(animal, true, 3);
    take(animal, false, 3);
    if (picked.length < 3 && vegetarian.length) picked.push(vegetarian[0]);
    meals.forEach(function (meal) {
      if (picked.length >= 3) return;
      if (picked.indexOf(meal) !== -1) return;
      if (mealIsVegetarian(meal, foods) && picked.filter(function (item) { return mealIsVegetarian(item, foods); }).length >= 1) return;
      picked.push(meal);
    });
    return picked.slice(0, 3);
  }

  function mealItem(food, grams) {
    var rounded = roundMealPortion(food, grams);
    var row = scaleFood(food, rounded.grams);
    row.grams = rounded.grams;
    row.portion = rounded.portion;
    return row;
  }

  function defaultMealsLeft(eatenKcal, targetKcal) {
    var eaten = num(eatenKcal, 0);
    var target = num(targetKcal, 0);
    if (!(target > 0) || !(eaten > 0)) return 3;
    var share = eaten / target;
    if (share >= 0.66) return 1;
    if (share >= 0.33) return 2;
    return 3;
  }

  function mealCalorieTarget(remainingKcal, mealsLeft, snack) {
    var left = Math.max(1, num(mealsLeft, 1));
    var share = remainingKcal / left;
    if (snack) return Math.max(0, Math.min(remainingKcal, 220));
    if (left >= 2 && remainingKcal >= 900) return Math.min(650, Math.max(450, share));
    if (left >= 2) return Math.min(650, Math.max(280, share));
    return Math.min(remainingKcal, Math.max(share, Math.min(remainingKcal, 700)));
  }

  function shrinkMeal(items, foods, budget) {
    var guard = 0;
    while (guard < 40) {
      var totals = sumNutrients(items);
      if (totals.kcal <= budget) return items;
      var index = -1;
      var best = -1;
      for (var i = 0; i < items.length; i++) {
        if ((items[i].kcal || 0) > best && items[i].grams > 5) {
          best = items[i].kcal || 0;
          index = i;
        }
      }
      if (index < 0) return items;
      var food = foodById(foods, items[index].id);
      var count = COUNT_PORTIONS[food.id];
      var next = count ? items[index].grams - count.grams : items[index].grams - 5;
      if (next < (count ? count.grams : 5)) {
        if (items.length === 1) return items;
        items.splice(index, 1);
      } else {
        items[index] = mealItem(food, next);
      }
      guard++;
    }
    return items;
  }

  function buildMeal(template, foods, remaining, mealsLeft) {
    var snack = template.kind === "snack";
    var target = mealCalorieTarget(remaining.kcal, mealsLeft, snack);
    var baseRows = template.items.map(function (item) {
      return scaleFood(foodById(foods, item.id), item.grams);
    });
    var base = sumNutrients(baseRows);
    var scale = 1;
    if (base.kcal > 0 && target > 0) scale = target / base.kcal;
    if (!Number.isFinite(scale) || scale <= 0) scale = 1;
    if (snack) scale = Math.min(1.15, Math.max(0.7, scale));
    else scale = Math.min(1.25, Math.max(0.75, scale));

    var scaled = template.items.map(function (item) {
      return mealItem(foodById(foods, item.id), item.grams * scale);
    });
    var budget = remaining.kcal > 0 ? remaining.kcal : target;
    if (!snack && mealsLeft >= 2 && remaining.kcal >= 900) budget = Math.min(budget, 650);
    scaled = shrinkMeal(scaled, foods, budget);
    var totals = sumNutrients(scaled);
    var overBudget = remaining.kcal > 0 && totals.kcal > remaining.kcal;
    var proteinShare = mealsLeft > 0 ? remaining.protein / Math.max(1, mealsLeft) : remaining.protein;
    var proteinScore = Math.abs((proteinShare || 0) - totals.protein);
    var kcalScore = Math.abs(target - totals.kcal);
    var score = proteinScore * 2 + kcalScore * 0.35 + (overBudget ? 400 : 0) - (totals.fiber || 0);
    return {
      id: template.id,
      name: template.name,
      kind: template.kind || "meal",
      items: scaled,
      totals: totals,
      overBudget: overBudget,
      note: overBudget ? "This suggestion is over the calories still open today." : "",
      score: score
    };
  }

  function rankTemplates(list, foods, remaining, mealsLeft, diet, pantry, skip) {
    return list.filter(function (template) {
      return skip.indexOf(template.id) === -1 && templateAllowed(template, foods, pantry, diet);
    }).map(function (template) {
      return buildMeal(template, foods, remaining, mealsLeft);
    }).sort(function (a, b) {
      if (a.overBudget !== b.overBudget) return a.overBudget ? 1 : -1;
      return a.score - b.score;
    });
  }

  function templateUsesPantry(template, pantry) {
    if (!pantry || !pantry.length) return true;
    for (var i = 0; i < template.items.length; i++) {
      if (pantry.indexOf(template.items[i].id) !== -1) return true;
    }
    return false;
  }

  function noteOutsidePantry(meal) {
    meal.note = meal.note ? meal.note + " Uses foods outside the current pantry list." : "Uses foods outside the current pantry list.";
    return meal;
  }

  function appendUniqueMeals(meals, incoming, outsidePantry) {
    incoming.forEach(function (meal) {
      if (meals.some(function (existing) { return existing.id === meal.id; })) return;
      meals.push(outsidePantry ? noteOutsidePantry(meal) : meal);
    });
  }

  function rankPartialPantry(list, foods, remaining, mealsLeft, diet, pantry, skip) {
    return list.filter(function (template) {
      return skip.indexOf(template.id) === -1 && templateAllowed(template, foods, [], diet) && templateUsesPantry(template, pantry);
    }).map(function (template) {
      return buildMeal(template, foods, remaining, mealsLeft);
    }).sort(function (a, b) {
      if (a.overBudget !== b.overBudget) return a.overBudget ? 1 : -1;
      return a.score - b.score;
    });
  }

  function suggestMeals(foods, options) {
    var remaining = {
      kcal: Math.max(0, num(options.remainingKcal, 0)),
      protein: Math.max(0, num(options.remainingProtein, 0))
    };
    var mealsLeft = num(options.mealsLeft, 0);
    if (!(mealsLeft >= 1 && mealsLeft <= 3)) {
      mealsLeft = defaultMealsLeft(options.eatenKcal, options.targetKcal || (remaining.kcal + num(options.eatenKcal, 0)));
    }
    var snackMode = remaining.kcal > 0 && remaining.kcal <= 350;
    var diet = options.diet || "any";
    var pantry = options.pantry || [];
    var skip = options.skip || [];
    var source = snackMode ? SNACKS : TEMPLATES;
    var meals = rankTemplates(source, foods, remaining, mealsLeft, diet, pantry, skip);

    if (meals.length < 3 && pantry.length) {
      appendUniqueMeals(meals, rankPartialPantry(source, foods, remaining, mealsLeft, diet, pantry, skip), true);
      appendUniqueMeals(meals, rankTemplates(source, foods, remaining, mealsLeft, diet, [], skip), true);
    }
    if (snackMode && meals.length < 3) {
      appendUniqueMeals(meals, rankTemplates(TEMPLATES, foods, remaining, 1, diet, pantry, skip), false);
      if (meals.length < 3 && pantry.length) {
        appendUniqueMeals(meals, rankPartialPantry(TEMPLATES, foods, remaining, 1, diet, pantry, skip), true);
        appendUniqueMeals(meals, rankTemplates(TEMPLATES, foods, remaining, 1, diet, [], skip), true);
      }
    }
    var fitting = meals.filter(function (meal) { return !meal.overBudget; });
    if (fitting.length >= 3) meals = fitting;
    else if (fitting.length) meals = fitting.concat(meals.filter(function (meal) { return meal.overBudget; }));
    return diversifyAnyDiet(meals, foods, diet);
  }

  function batchNutrition(foods, ingredients, options) {
    var rows = [];
    var missing = [];
    ingredients.forEach(function (item) {
      var food = foodById(foods, item.id);
      if (!food) {
        missing.push(item.id);
        return;
      }
      var row = scaleFood(food, num(item.grams, 0));
      row.portion = formatPortion(food, row.grams);
      rows.push(row);
    });
    var totals = sumNutrients(rows);
    var servings = num(options && options.servings, 0);
    var cookedGrams = num(options && options.cookedGrams, 0);
    var portionGrams = num(options && options.portionGrams, 0);
    var result = { ok: missing.length === 0, missing: missing, ingredients: rows, totals: totals };
    if (servings > 0) {
      result.perServing = {
        kcal: round(totals.kcal / servings, 0),
        protein: round(totals.protein / servings, 1),
        carbs: round(totals.carbs / servings, 1),
        fat: round(totals.fat / servings, 1),
        fiber: totals.fiber == null ? null : round(totals.fiber / servings, 1)
      };
      result.servings = servings;
    }
    if (cookedGrams > 0 && portionGrams > 0) {
      var share = portionGrams / cookedGrams;
      result.portion = {
        grams: portionGrams,
        share: round(share, 4),
        kcal: round(totals.kcal * share, 0),
        protein: round(totals.protein * share, 1),
        carbs: round(totals.carbs * share, 1),
        fat: round(totals.fat * share, 1),
        fiber: totals.fiber == null ? null : round(totals.fiber * share, 1)
      };
      result.leftoverGrams = round(Math.max(0, cookedGrams - portionGrams), 1);
      result.leftover = {
        kcal: round(totals.kcal * (1 - share), 0),
        protein: round(totals.protein * (1 - share), 1),
        carbs: round(totals.carbs * (1 - share), 1),
        fat: round(totals.fat * (1 - share), 1),
        fiber: totals.fiber == null ? null : round(totals.fiber * (1 - share), 1)
      };
    }
    return result;
  }

  function walkingBurn(input) {
    var weightKg = num(input.weightKg);
    var minutes = num(input.minutes, 0);
    var steps = num(input.steps, 0);
    var pace = String(input.pace || "3.0");
    var metInfo = WALK_METS[pace] || WALK_METS["3.0"];
    if (!(weightKg >= 35 && weightKg <= 250)) return { ok: false, errors: ["Enter a weight between 35 and 250 kg."] };
    if (steps > 0 && minutes <= 0) {
      var stepsPerMinute = pace === "2.0" ? 80 : pace === "2.5" ? 90 : pace === "3.5" ? 120 : pace === "4.0" ? 130 : 100;
      minutes = steps / stepsPerMinute;
    }
    if (!(minutes > 0)) return { ok: false, errors: ["Enter minutes walked or a step count."] };
    var kcal = metInfo.met * 3.5 * weightKg / 200 * minutes;
    var resting = 1 * 3.5 * weightKg / 200 * minutes;
    return {
      ok: true,
      met: metInfo.met,
      paceLabel: metInfo.label,
      minutes: round(minutes, 1),
      steps: steps || null,
      kcalGross: round(kcal, 0),
      kcalAboveRest: round(Math.max(0, kcal - resting), 0),
      formula: "kcal = MET × 3.5 × weight(kg) / 200 × minutes",
      note: "Gross calories include the energy you would have spent at rest. If your calorie target already includes daily activity, do not add the full gross number on top of it."
    };
  }

  function waterPlan(input) {
    var sex = input.sex;
    var weightKg = num(input.weightKg);
    var exerciseMin = num(input.exerciseMin, 0);
    if (sex !== "female" && sex !== "male") return { ok: false, errors: ["Choose female or male."] };
    if (!(weightKg >= 35 && weightKg <= 250)) return { ok: false, errors: ["Enter a weight between 35 and 250 kg."] };
    var ai = waterAiLiters(sex);
    var ruleOfThumb = weightKg * 0.033;
    var exerciseLiters = exerciseMin > 0 ? (exerciseMin / 30) * 0.35 : 0;
    return {
      ok: true,
      aiLiters: ai,
      aiNote: "National Academies Adequate Intake for total water, including water in food, is " + ai + " L/day for adults.",
      drinkEstimateLiters: round(ruleOfThumb + exerciseLiters, 2),
      exerciseLiters: round(exerciseLiters, 2),
      formula: "A simple drink estimate used here is 33 ml per kg of body weight, plus about 0.35 L per 30 minutes of exercise. Food usually supplies roughly 20% of total water.",
      note: "Thirst, urine color, climate, pregnancy, and medical conditions change fluid needs. This is a general estimate."
    };
  }

  function beginnerWorkout(input) {
    var days = num(input.days, 3);
    if (days < 2) days = 2;
    if (days > 5) days = 5;
    var weeks = [];
    for (var w = 1; w <= 4; w++) {
      var sessions = [];
      for (var d = 1; d <= days; d++) {
        sessions.push({
          day: d,
          title: "Full-body session " + d,
          moves: [
            { name: "Sit-to-stand or squat", sets: w < 3 ? 2 : 3, reps: w === 1 ? "6–8" : "8–10" },
            { name: "Incline or knee push-up", sets: w < 3 ? 2 : 3, reps: w === 1 ? "5–8" : "6–10" },
            { name: "Hip hinge or glute bridge", sets: 2, reps: "8–12" },
            { name: "Supported row or towel row", sets: 2, reps: "8–12" },
            { name: "Easy walk", sets: 1, reps: (10 + w * 5) + " minutes" }
          ]
        });
      }
      weeks.push({ week: w, sessions: sessions, note: "Leave at least one rest day between harder sessions. Stop if you feel sharp pain, chest pain, or dizziness." });
    }
    return {
      ok: true,
      days: days,
      weeks: weeks,
      guidance: "CDC guidance for adults is at least 150 minutes of moderate aerobic activity a week plus muscle-strengthening work on 2 or more days. This plan starts below that and builds."
    };
  }

  function beginnerRunPlan() {
    var weeks = [
      { week: 1, sessions: ["Walk 5 min, then repeat 8 times: jog 1 min, walk 1.5 min", "Same as session 1", "Same as session 1"] },
      { week: 2, sessions: ["Walk 5 min, then repeat 6 times: jog 1.5 min, walk 2 min", "Same as session 1", "Same as session 1"] },
      { week: 3, sessions: ["Walk 5 min, then repeat 4 times: jog 1.5 min, walk 1.5 min, jog 3 min, walk 3 min", "Same", "Same"] },
      { week: 4, sessions: ["Walk 5 min, jog 3 min, walk 1.5 min, jog 5 min, walk 2.5 min, jog 3 min, walk 1.5 min, jog 5 min", "Same", "Same"] },
      { week: 5, sessions: ["Walk 5 min, jog 5 min, walk 3 min, jog 5 min, walk 3 min, jog 5 min", "Walk 5 min, jog 8 min, walk 5 min, jog 8 min", "Walk 5 min, jog 20 min"] },
      { week: 6, sessions: ["Walk 5 min, jog 5 min, walk 3 min, jog 8 min, walk 3 min, jog 5 min", "Walk 5 min, jog 10 min, walk 3 min, jog 10 min", "Walk 5 min, jog 25 min"] },
      { week: 7, sessions: ["Walk 5 min, jog 25 min", "Walk 5 min, jog 25 min", "Walk 5 min, jog 25 min"] },
      { week: 8, sessions: ["Walk 5 min, jog 28 min", "Walk 5 min, jog 28 min", "Walk 5 min, jog 28 min"] },
      { week: 9, sessions: ["Walk 5 min, jog 30 min", "Walk 5 min, jog 30 min", "Walk 5 min, then jog about 5 km or 30 minutes, whichever comes first"] }
    ];
    return {
      ok: true,
      weeks: weeks,
      note: "This is a general walk/run progression in the style of beginner 5 km plans. It is not an official program from any race or clinic. Keep the jog conversational. Repeat a week if a session feels too hard."
    };
  }

  function defaultPortion(food) {
    if (food.portions && food.portions.length) return food.portions[0].grams;
    if (food.category === "fat" && food.per100g.kcal > 400) return 15;
    if (food.category === "vegetable" || food.category === "fruit") return 100;
    return 100;
  }

  return {
    ACTIVITY: ACTIVITY,
    GOALS: GOALS,
    WALK_METS: WALK_METS,
    TEMPLATES: TEMPLATES,
    SNACKS: SNACKS,
    defaultMealsLeft: defaultMealsLeft,
    lbToKg: lbToKg,
    kgToLb: kgToLb,
    inToCm: inToCm,
    cmToIn: cmToIn,
    bmi: bmi,
    bmrMifflin: bmrMifflin,
    calorieFloor: calorieFloor,
    targets: targets,
    scaleFood: scaleFood,
    sumNutrients: sumNutrients,
    foodById: foodById,
    matchesDiet: matchesDiet,
    suggestMeals: suggestMeals,
    batchNutrition: batchNutrition,
    walkingBurn: walkingBurn,
    waterPlan: waterPlan,
    beginnerWorkout: beginnerWorkout,
    beginnerRunPlan: beginnerRunPlan,
    defaultPortion: defaultPortion,
    formatPortion: formatPortion,
    round: round
  };
});
