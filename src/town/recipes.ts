// Real recipes, cut down to the decisions that matter. Each step offers three
// choices; the tip explains the right one, so playing teaches real cooking.

export interface Step {
  prompt: string;
  options: [string, string, string];
  answer: 0 | 1 | 2;
  tip: string;
}

export interface Recipe {
  id: string;
  name: string;
  kind: 'drink' | 'pastry';
  xp: number;
  steps: Step[];
}

export const RECIPES: Record<string, Recipe> = {
  latte: {
    id: 'latte',
    name: 'Café latte',
    kind: 'drink',
    xp: 30,
    steps: [
      {
        prompt: 'How fine should you grind the beans for espresso?',
        options: ['Coarse, like sea salt', 'Fine, a little finer than table salt', 'Powder-fine, like flour'],
        answer: 1,
        tip: 'Espresso brews in under half a minute, so it needs a fine grind. Flour-fine chokes the machine; coarse runs through watery.',
      },
      {
        prompt: 'How much ground coffee goes in for a double shot?',
        options: ['About 7 g', 'About 18 g', 'About 40 g'],
        answer: 1,
        tip: 'Most cafés dose 16–20 g for a double shot.',
      },
      {
        prompt: 'How long should the shot run?',
        options: ['5–10 seconds', '25–30 seconds', '60–70 seconds'],
        answer: 1,
        tip: 'Around 25–30 seconds. Faster tastes sour, slower tastes bitter.',
      },
      {
        prompt: 'How hot should you steam the milk?',
        options: ['About 40 °C', 'About 60–65 °C', 'About 90 °C'],
        answer: 1,
        tip: 'Around 60–65 °C is sweet and silky. Past about 70 °C the milk starts to taste scorched.',
      },
      {
        prompt: 'How do you put it together?',
        options: ['Milk first, then the espresso', 'Espresso first, then pour in the milk', 'Shake both together'],
        answer: 1,
        tip: 'Espresso goes in the cup first; pouring the milk into it is how baristas draw latte art.',
      },
    ],
  },
  'pour-over': {
    id: 'pour-over',
    name: 'Pour-over coffee',
    kind: 'drink',
    xp: 30,
    steps: [
      {
        prompt: 'What ratio of coffee to water?',
        options: ['1 : 5', '1 : 16', '1 : 40'],
        answer: 1,
        tip: 'About 1 : 16, for example 15 g of coffee to 250 g of water.',
      },
      {
        prompt: 'How hot should the water be?',
        options: ['About 70 °C', '92–96 °C, just off the boil', 'A rolling 100 °C boil'],
        answer: 1,
        tip: 'Just off the boil, 92–96 °C. Too cool tastes thin and sour.',
      },
      {
        prompt: 'What grind?',
        options: ['Fine as flour', 'Medium, like coarse sand', 'Big chunks'],
        answer: 1,
        tip: 'Medium, like coarse sand, so water flows through in a few minutes.',
      },
      {
        prompt: 'What do you do first?',
        options: ['Pour all the water at once', 'Bloom: wet the grounds and wait 30–45 seconds', 'Stir the dry grounds'],
        answer: 1,
        tip: 'The bloom (about twice the coffee’s weight in water) lets trapped gas escape so the rest brews evenly.',
      },
      {
        prompt: 'How long should the whole brew take?',
        options: ['About 30 seconds', 'About 3 minutes', 'About 10 minutes'],
        answer: 1,
        tip: 'Roughly 2½–3½ minutes from the first pour.',
      },
    ],
  },
  'matcha-latte': {
    id: 'matcha-latte',
    name: 'Matcha latte',
    kind: 'drink',
    xp: 30,
    steps: [
      {
        prompt: 'How much matcha for one cup?',
        options: ['About 2 g (a teaspoon)', 'About 15 g', 'A pinch, 0.1 g'],
        answer: 0,
        tip: 'About 2 g, or one level teaspoon.',
      },
      {
        prompt: 'What do you do with the powder first?',
        options: ['Tip it straight in', 'Sift it into the bowl', 'Boil it in a pan'],
        answer: 1,
        tip: 'Sifting breaks up clumps so it whisks smooth.',
      },
      {
        prompt: 'How hot should the water be?',
        options: ['Boiling', 'About 80 °C', 'Cold from the tap'],
        answer: 1,
        tip: 'Around 80 °C. Boiling water makes matcha bitter.',
      },
      {
        prompt: 'How do you whisk it?',
        options: ['Slow circles', 'Fast zigzags (a W or M shape)', 'Stir with a spoon'],
        answer: 1,
        tip: 'Quick zigzags with a bamboo whisk build a fine froth.',
      },
      {
        prompt: 'What finishes it?',
        options: ['About 150 ml of warm milk', 'A litre of milk', 'A splash of vinegar'],
        answer: 0,
        tip: 'Around 150 ml of warm, frothed milk.',
      },
    ],
  },
  croissant: {
    id: 'croissant',
    name: 'Butter croissant',
    kind: 'pastry',
    xp: 50,
    steps: [
      {
        prompt: 'What state should the butter be in for folding into the dough?',
        options: ['Melted', 'Cold but bendable', 'Frozen solid'],
        answer: 1,
        tip: 'Cold but pliable, so it spreads in sheets without melting into the dough or cracking.',
      },
      {
        prompt: 'How many folds?',
        options: ['None', 'Three letter folds', 'Twenty folds'],
        answer: 1,
        tip: 'Three letter folds give 27 butter layers, which become the flaky honeycomb.',
      },
      {
        prompt: 'What happens between folds?',
        options: ['Chill the dough about 30 minutes', 'Rest it on a warm stove', 'Bake it straight away'],
        answer: 0,
        tip: 'Chilling keeps the butter firm and relaxes the dough.',
      },
      {
        prompt: 'How do you proof the shaped croissants?',
        options: ['Somewhere warm, about 25–27 °C, until wobbly', 'In a 60 °C oven for 10 minutes', 'In the fridge for 10 minutes'],
        answer: 0,
        tip: 'Warm but not hot, about 25–27 °C, for 1½–2 hours. Hotter and the butter melts out.',
      },
      {
        prompt: 'How do you bake them?',
        options: ['120 °C for an hour', 'About 190–200 °C for 15–20 minutes', '260 °C for 3 minutes'],
        answer: 1,
        tip: 'Around 190–200 °C until deep golden, about 15–20 minutes.',
      },
    ],
  },
  madeleine: {
    id: 'madeleine',
    name: 'Madeleines',
    kind: 'pastry',
    xp: 40,
    steps: [
      {
        prompt: 'How does the butter go in?',
        options: ['Melted, often browned for a nutty taste', 'Cold, in cubes', 'Swapped for oil'],
        answer: 0,
        tip: 'Melted butter, and browning it first (beurre noisette) adds a toasty flavour.',
      },
      {
        prompt: 'How do you mix the eggs and sugar?',
        options: ['Just stir them', 'Whisk until pale and thick', 'Leave them separate'],
        answer: 1,
        tip: 'Whisking until pale and thick traps air for a light sponge.',
      },
      {
        prompt: 'What do you do with the batter?',
        options: ['Bake it right away', 'Rest it in the fridge at least an hour', 'Freeze it for a week'],
        answer: 1,
        tip: 'Cold batter hitting a hot oven is what pushes up the famous bump.',
      },
      {
        prompt: 'How full do you fill the moulds?',
        options: ['About three-quarters', 'Overflowing', 'Just a drop'],
        answer: 0,
        tip: 'About three-quarters full leaves room to rise.',
      },
      {
        prompt: 'How do you bake them?',
        options: ['About 200 °C for 9–11 minutes', '150 °C for 40 minutes', '250 °C for 2 minutes'],
        answer: 0,
        tip: 'A hot oven, around 200 °C, for about 10 minutes.',
      },
    ],
  },
  kanelbulle: {
    id: 'kanelbulle',
    name: 'Swedish cinnamon bun',
    kind: 'pastry',
    xp: 40,
    steps: [
      {
        prompt: 'Which spice goes into the dough itself?',
        options: ['Cardamom', 'Cumin', 'Chilli'],
        answer: 0,
        tip: 'Ground cardamom is the classic Swedish touch.',
      },
      {
        prompt: 'What is the filling?',
        options: ['Soft butter, sugar and cinnamon', 'Melted cheese', 'Only jam'],
        answer: 0,
        tip: 'Soft butter creamed with sugar and cinnamon.',
      },
      {
        prompt: 'How long do the shaped buns rise?',
        options: ['Not at all', 'Until nearly doubled, about 45–60 minutes', 'Overnight in the sun'],
        answer: 1,
        tip: 'Until puffy and nearly doubled, about 45–60 minutes somewhere warm.',
      },
      {
        prompt: 'What goes on top before baking?',
        options: ['Egg wash and pearl sugar', 'Cocoa powder', 'Sea salt only'],
        answer: 0,
        tip: 'Brush with beaten egg and scatter pearl sugar.',
      },
      {
        prompt: 'How do you bake them?',
        options: ['About 220 °C for 8–10 minutes', '150 °C for an hour', '300 °C for a minute'],
        answer: 0,
        tip: 'Small buns bake hot and fast, about 220 °C for 8–10 minutes.',
      },
    ],
  },
};
