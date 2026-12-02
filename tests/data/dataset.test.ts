import { describe, expect, it } from 'vitest';
import animalsJson from '../../src/data/animals.json';
import promptsJson from '../../src/data/prompts.json';
import type { Animal, Prompt } from '../../src/data/types';
import { MIN_ANIMALS, MIN_PROMPTS, validateAnimals, validatePrompts } from '../../src/data/validate';
import { promptPool } from '../../src/game/pool';

const animals = animalsJson as Animal[];
const prompts = promptsJson as Prompt[];

describe('animal dataset', () => {
  it('passes validation with no errors', () => {
    expect(validateAnimals(animals).errors).toEqual([]);
  });
  it(`has ${MIN_ANIMALS}+ animals and every tier is populated`, () => {
    expect(animals.length).toBeGreaterThanOrEqual(MIN_ANIMALS);
    for (let t = 1; t <= 4; t++) expect(animals.filter((a) => a.tier === t).length).toBeGreaterThanOrEqual(20);
  });
  it('includes common and obscure animals', () => {
    const ids = new Set(animals.map((a) => a.id));
    for (const id of ['dog', 'cat', 'horse', 'aye-aye', 'pangolin', 'axolotl', 'tardigrade']) expect(ids).toContain(id);
  });
  it('covers mammals, birds, reptiles, amphibians, fish, insects, arachnids, molluscs and marine invertebrates', () => {
    const classes = new Set(animals.map((a) => a.class));
    for (const c of ['mammal', 'bird', 'reptile', 'amphibian', 'fish', 'insect', 'arachnid', 'mollusc', 'marine-invertebrate']) {
      expect(classes).toContain(c);
    }
  });
});

describe('prompt bank', () => {
  it('passes validation (every pool >= minPool)', () => {
    expect(validatePrompts(prompts, animals).errors).toEqual([]);
  });
  it(`has ${MIN_PROMPTS}+ prompts spanning tag groups`, () => {
    expect(prompts.length).toBeGreaterThanOrEqual(MIN_PROMPTS);
    const groups = new Set(prompts.flatMap((p) => p.tags.map((t) => t.replace('!', '').split(':')[0])));
    for (const g of ['class', 'habitat', 'region', 'diet', 'feature', 'behavior', 'trait', 'letter', 'name']) expect(groups).toContain(g);
  });
  it('mixes many kinds of concrete questions', () => {
    const families = new Set((prompts as { family: string }[]).map((p) => p.family));
    for (const f of ['place', 'ocean', 'continent', 'weight', 'letters', 'group']) expect(families).toContain(f);
    const texts = prompts.map((p) => p.text);
    expect(texts).toContain('Name an animal found in the Indian Ocean');
    expect(texts).toContain('Name a shark');
    // No vague relative sizes: only concrete weight classes.
    expect(prompts.some((p) => p.tags.some((t) => ['size:small', 'size:large', 'size:huge'].includes(t)))).toBe(false);
  });
  it('every prompt is a rarity pyramid: 3-10 Trailside, a growing Undergrowth and Canopy, most in Deep Jungle, 1-2 Legendary', async () => {
    const { realData } = await import('../helpers');
    const data = realData();
    for (const p of data.prompts) {
      const tiers = [...data.tiers(p.id).values()];
      const [t, u, c, d, l] = [1, 2, 3, 4, 5].map((k) => tiers.filter((x) => x === k).length);
      expect(t, p.text).toBeGreaterThanOrEqual(3);
      expect(t, p.text).toBeLessThanOrEqual(10);
      expect(u, p.text).toBeGreaterThanOrEqual(3);
      expect(c, p.text).toBeGreaterThan(u);
      expect(d, p.text).toBeGreaterThan(c);
      expect(l === 1 || l === 2, p.text).toBe(true);
    }
  });
  it('a specific animal always scores more than its generic name', () => {
    const byId = new Map(animals.map((a) => [a.id, a]));
    const children = animals.filter((a) => a.parentId);
    expect(children.length).toBeGreaterThan(200);
    for (const c of children) {
      const parent = byId.get(c.parentId!)!;
      expect(c.popularity, c.name).toBeLessThan(parent.popularity);
      expect(c.tier, c.name).toBeGreaterThanOrEqual(Math.min(4, parent.tier + 1));
    }
    expect(byId.get('tiger')!.tier).toBe(1);
    expect(byId.get('sumatran-tiger')!.tier).toBeGreaterThan(1);
  });
  it('within a prompt, a specific animal is in a rarer tier than its generic name', async () => {
    const { realData } = await import('../helpers');
    const data = realData();
    let checked = 0;
    for (const p of data.prompts) {
      const tiers = data.tiers(p.id);
      for (const [id, tier] of tiers) {
        const parent = data.byId.get(id)!.parentId;
        if (parent && tiers.has(parent)) {
          // Deep Jungle is the floor, so a child can only tie its parent there.
          if (tiers.get(parent)! < 4) expect(tier, `${id} in ${p.id}`).toBeGreaterThan(tiers.get(parent)!);
          checked++;
        }
      }
    }
    expect(checked).toBeGreaterThan(100);
  });
  it('heavy sea animals count for "heavier than an adult human" in their ocean', () => {
    const pool = promptPool({ tags: ['ocean:arctic', 'mass:over-70kg'] }, animals).map((a) => a.id);
    for (const id of ['narwhal', 'beluga', 'walrus']) expect(pool).toContain(id);
    const indian = promptPool({ tags: ['ocean:indian', 'mass:over-70kg'] }, animals).map((a) => a.id);
    for (const id of ['whale', 'saltwater-crocodile']) expect(indian).toContain(id);
  });
  it('"bird that can\'t fly" accepts penguin and rejects eagle', () => {
    const pool = promptPool({ tags: ['class:bird', 'trait:cannot-fly'] }, animals).map((a) => a.id);
    expect(pool).toContain('penguin');
    expect(pool).toContain('kiwi');
    expect(pool).not.toContain('eagle');
  });
  it('city prompts accept animals people really see in towns', () => {
    const pool = promptPool({ tags: ['habitat:urban'] }, animals).map((a) => a.id);
    for (const id of ['badger', 'european-badger', 'fox', 'pigeon', 'hedgehog', 'raccoon', 'sparrow']) expect(pool).toContain(id);
    expect(pool).not.toContain('narwhal');
    expect(pool).not.toContain('snow-leopard');
  });
  it('"name hides another animal" accepts animals hidden inside a word', () => {
    const names = (c: string) => new Set(promptPool({ tags: [`class:${c}`, 'name:contains-animal'] }, animals).map((a) => a.name));
    const birds = names('bird');
    for (const n of ['Kingfisher', 'Oystercatcher', 'Turkey Vulture', 'Pigeon']) expect(birds, n).toContain(n);
    const mammals = names('mammal');
    for (const n of ['Bobcat', 'Elephant']) expect(mammals, n).toContain(n);
    expect(names('fish')).toContain('Catfish');
    expect(mammals).not.toContain('Lion');
  });
  it('broad prompts have hundreds of answers, not a handful', () => {
    const size = (...tags: string[]) => promptPool({ tags }, animals).length;
    expect(size('class:mammal', 'region:north-america')).toBeGreaterThan(400);
    expect(size('class:bird', 'region:africa')).toBeGreaterThan(800);
    expect(size('class:mammal', 'feature:hooves')).toBeGreaterThan(300);
    expect(size('region:south-america')).toBeGreaterThan(2000);
  });
  it('"eats other animals" takes fish- and insect-eaters; breeds and nicknames are recognised', async () => {
    const pool = promptPool({ tags: ['class:bird', 'diet:carnivore'] }, animals).map((a) => a.id);
    for (const id of ['penguin', 'owl', 'heron']) expect(pool).toContain(id);
    const { gameData } = await import('../../src/game/data');
    const r = gameData().resolver;
    for (const [typed, id] of [['golden retriever', 'dog'], ['maine coon', 'cat'], ['black panther', 'leopard'], ['joey', 'kangaroo']]) {
      const res = r.resolve(typed);
      expect(res.kind === 'exact' || res.kind === 'corrected' ? res.animalId : res.kind, typed).toBe(id);
    }
    expect(r.resolve('flycatcher').kind).toBe('exact');
  });
  it('"native to" sentences place animals on their continent, without passing mentions', () => {
    const has = (name: string, region: string) => animals.find((a) => a.name === name)!.tags.includes(`region:${region}`);
    expect(has('Fox Squirrel', 'north-america')).toBe(true);
    expect(has('Grey Parrot', 'africa')).toBe(true);
    expect(has('Olive Baboon', 'africa')).toBe(true);
    expect(has("Cooper's Hawk", 'europe')).toBe(false);
  });
  it('behaviours from Wikipedia widen behaviour prompts; near-miss names no longer jump to the wrong animal', async () => {
    expect(promptPool({ tags: ['class:mammal', 'behavior:nocturnal'] }, animals).length).toBeGreaterThan(900);
    const migrates = promptPool({ tags: ['class:bird', 'behavior:migrates'] }, animals).map((a) => a.id);
    for (const id of ['barn-swallow', 'arctic-tern', 'osprey']) expect(migrates, id).toContain(id);
    for (const id of ['kiwi', 'peacock']) expect(migrates, id).not.toContain(id);
    const { gameData } = await import('../../src/game/data');
    const d = gameData();
    for (const [typed, name] of [['catbird', 'Catbird'], ['thrasher', 'Thrasher'], ['maggot', 'Fly'], ['zebu', 'Cattle'], ['killer bee', 'Honey Bee']]) {
      const res = d.resolver.resolve(typed);
      expect(res.kind === 'exact' || res.kind === 'corrected' ? d.byId.get(res.animalId)?.name : res.kind, typed).toBe(name);
    }
  });
  it('every prompt has answers most players know (no all-obscure prompts)', () => {
    for (const p of prompts) {
      const pool = promptPool(p, animals);
      const famous = pool.filter((a) => a.popularity >= 90).length;
      const known = pool.filter((a) => a.popularity >= 80).length;
      expect(famous, p.text).toBeGreaterThanOrEqual(3);
      expect(known, p.text).toBeGreaterThanOrEqual(15);
      expect(pool.length, p.text).toBeGreaterThanOrEqual(30);
      expect(p.tags, p.text).not.toContain('name:three-words');
      // Never two narrow filters stacked ("found only in India" + "ends in R").
      const narrow = p.tags.filter((t) => /^(endemic|status|letter|name):/.test(t) && !t.startsWith('name:kind-'));
      expect(narrow.length, p.text).toBeLessThanOrEqual(1);
    }
  });
});

describe('legendary answers', () => {
  it('every prompt has exactly one Legendary answer, very occasionally two', async () => {
    const { realData } = await import('../helpers');
    const data = realData();
    let two = 0;
    for (const p of data.prompts) {
      const n = data.legendary(p.id).size;
      expect(n === 1 || n === 2).toBe(true);
      if (n === 2) two++;
    }
    expect(two / data.prompts.length).toBeLessThan(0.1);
  });
});
