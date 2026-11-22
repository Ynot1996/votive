import { useEffect, useState } from 'react';
import { cooking, finishDish, levelOf, XP_PER_LEVEL } from '../cooking.ts';
import { player, ui } from '../player.ts';
import { useStore } from '../store.ts';
import { cafeById } from '../town/cafes.ts';
import { RECIPES, type Recipe } from '../town/recipes.ts';

/** The café counter: pick a recipe, then make it one decision at a time. */
export function CookingDialog() {
  const cafe = cafeById(useStore(ui, (s) => s.cafeId));
  const near = useStore(player, (s) => s.nearSpotId);
  const [recipe, setRecipe] = useState<Recipe | null>(null);
  useEffect(() => setRecipe(null), [cafe?.id]);
  // Walking away from the counter closes it.
  useEffect(() => {
    if (cafe && near !== cafe.id) ui.set({ cafeId: null });
  }, [cafe, near]);
  if (!cafe) return null;
  const close = () => ui.set({ cafeId: null });

  return (
    <div className="dialog-backdrop" onClick={close}>
      <div className="dialog panel cooking" onClick={(e) => e.stopPropagation()}>
        {recipe ? (
          <Making recipe={recipe} onDone={() => setRecipe(null)} />
        ) : (
          <>
            <span className="eyebrow">{cafe.vibe}</span>
            <h2>{cafe.name}</h2>
            <SkillBar />
            <p className="muted">Pick something to make. Every step is how it's really done.</p>
            <div className="recipes">
              {cafe.recipes.map((id) => (
                <RecipeCard key={id} recipe={RECIPES[id]} onPick={setRecipe} />
              ))}
            </div>
            <div className="actions">
              <button type="button" className="ghost" onClick={close}>
                Close
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function SkillBar() {
  const xp = useStore(cooking, (s) => s.xp);
  const level = levelOf(xp);
  const into = xp % XP_PER_LEVEL;
  return (
    <div className="skill">
      <span>
        Cooking level <strong>{level}</strong>
      </span>
      <span className="skill-track">
        <span className="skill-fill" style={{ width: `${(into / XP_PER_LEVEL) * 100}%` }} />
      </span>
      <span className="muted">
        {into} / {XP_PER_LEVEL}
      </span>
    </div>
  );
}

function RecipeCard({ recipe, onPick }: { recipe: Recipe; onPick: (r: Recipe) => void }) {
  const made = useStore(cooking, (s) => s.made[recipe.id] ?? 0);
  return (
    <button type="button" className="recipe" onClick={() => onPick(recipe)}>
      <span className="recipe-icon">{recipe.kind === 'drink' ? '☕' : '🥐'}</span>
      <strong>{recipe.name}</strong>
      <span className="muted">
        {recipe.steps.length} steps · +{recipe.xp} XP{made > 0 && ` · made ${made}×`}
      </span>
    </button>
  );
}

function Making({ recipe, onDone }: { recipe: Recipe; onDone: () => void }) {
  const [step, setStep] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [wrong, setWrong] = useState<number[]>([]);
  const [right, setRight] = useState(false);
  const [earned, setEarned] = useState<number | null>(null);

  if (earned !== null) {
    return (
      <>
        <span className="eyebrow">Finished</span>
        <h2>{recipe.name}, ready to serve</h2>
        <p className="dish">{recipe.kind === 'drink' ? '☕' : '🥐'}</p>
        <p>
          +{earned} XP
          {mistakes === 0 ? ' · a perfect run' : ` · ${mistakes} ${mistakes === 1 ? 'slip' : 'slips'} along the way`}
        </p>
        <SkillBar />
        <div className="actions">
          <button type="button" className="primary" onClick={onDone}>
            Make something else
          </button>
        </div>
      </>
    );
  }

  const s = recipe.steps[step];
  const choose = (i: number) => {
    if (right) return;
    if (i === s.answer) setRight(true);
    else if (!wrong.includes(i)) {
      setWrong([...wrong, i]);
      setMistakes(mistakes + 1);
    }
  };
  const next = () => {
    if (step + 1 < recipe.steps.length) {
      setStep(step + 1);
      setWrong([]);
      setRight(false);
    } else setEarned(finishDish(recipe.id, mistakes));
  };

  return (
    <>
      <span className="eyebrow">
        {recipe.name} · step {step + 1} of {recipe.steps.length}
      </span>
      <h2>{s.prompt}</h2>
      <div className="choices">
        {s.options.map((o, i) => (
          <button
            key={o}
            type="button"
            className={right && i === s.answer ? 'choice correct' : wrong.includes(i) ? 'choice wrong' : 'choice'}
            onClick={() => choose(i)}
          >
            {o}
          </button>
        ))}
      </div>
      {(right || wrong.length > 0) && <p className={right ? 'tip' : 'warn'}>{right ? s.tip : 'Not quite. Try another.'}</p>}
      <div className="actions">
        <button type="button" className="ghost" onClick={onDone}>
          Stop
        </button>
        <button type="button" className="primary" disabled={!right} onClick={next}>
          {step + 1 < recipe.steps.length ? 'Next step' : 'Finish'}
        </button>
      </div>
    </>
  );
}
