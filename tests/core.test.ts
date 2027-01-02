import { describe, expect, it } from 'vitest';
import backHands from './back-hands.json';
import photoHands from './photo-hands.json';
import type { ExerciseId } from '../src/core/types';
import { classify, classifyShape, classifyTouch } from '../src/core/classify';
import { RepCounter, HOLD_MS, WRONG_HOLD_MS } from '../src/core/counter';
import { errorRange, medalFor, medalOf, newMedal, recommended } from '../src/core/medals';
import { EXERCISES, getExercise, posesOf, stepAt } from '../src/core/exercises';
import { wideFactor } from '../src/core/framing';
import { best, isTraining, isWorthSaving, lastDays, offerProAfter, reachedGoal, streak } from '../src/core/stats';
import type { Session } from '../src/core/types';
import { resolveLanguage, systemLanguage } from '../src/i18n/resolve';
import { reminderPlan } from '../src/services/reminder';
import { proUnlockedForTests } from '../src/services/testing';
import { assignSides } from '../src/tracking/sides';
import config from '../site/config.json';
import { renderPage } from '../site/render.mjs';
import { dictValue, LANGS } from '../src/i18n';
import { hand } from './fixtures';

const ALL = ['FIST', 'BUNNY', 'ONE', 'THUMB', 'SPREAD', 'CLOSED'] as const;

describe('exercises', () => {
  it('has six exercises and three routines, three of them free', () => {
    expect(EXERCISES.filter((e) => !e.routine)).toHaveLength(6);
    expect(EXERCISES.filter((e) => e.routine)).toHaveLength(3);
    expect(EXERCISES.filter((e) => e.access === 'free').map((e) => e.id)).toEqual(['rings', 'fist-edge-palm', 'fist-fan']);
  });
  it('tracks of both hands have equal length in every mode', () => {
    for (const e of EXERCISES) for (const s of Object.values(e.seq)) expect(s.L.length).toBe(s.R.length);
  });
  it('"one" mode leaves the left hand idle', () => {
    for (const e of EXERCISES) if (!e.routine) expect(e.seq.one.L.every((p) => p === null)).toBe(true);
  });
  it('cycles steps', () => {
    const e = getExercise('fist-edge-palm');
    expect(stepAt(e, 'cross', 0)).toEqual({ L: 'PALM', R: 'FIST' });
    expect(stepAt(e, 'cross', 4)).toEqual({ L: 'FIST', R: 'EDGE' });
  });
});

describe('classifier', () => {
  it('recognises real hands: landmarks MediaPipe found in the photos of the exercises', () => {
    const pts = (a: number[][]) => a.map(([x, y, z]) => ({ x, y, z }));
    for (const p of photoHands) {
      const seen = classifyShape({ image: pts(p.image), world: pts(p.world) }, posesOf(getExercise(p.exercise as ExerciseId)));
      expect(`${p.exercise}: ${seen}`).toBe(`${p.exercise}: ${p.pose}`);
    }
  });
  it('tells a raised thumb from a fist seen from the back: landmarks MediaPipe found in renders of the 3D hands', () => {
    const pts = (a: number[][]) => a.map(([x, y, z]) => ({ x, y, z }));
    for (const id of ['thumb-switch', 'two-rhythms'] as const) {
      expect(backHands.map((p) => classifyShape({ image: pts(p.image), world: pts(p.world) }, posesOf(getExercise(id)))))
        .toEqual(backHands.map((p) => p.pose));
    }
  });
  it('recognises shapes', () => {
    expect(classifyShape(hand({ ext: { I: false, M: false, R: false, P: false } }), ALL)).toBe('FIST');
    expect(classifyShape(hand({ ext: { I: false, M: false, R: false, P: false }, thumbOut: true }), ALL)).toBe('THUMB');
    expect(classifyShape(hand({ ext: { R: false, P: false } }), ALL)).toBe('BUNNY');
    expect(classifyShape(hand({ ext: { M: false, R: false, P: false } }), ALL)).toBe('ONE');
    expect(classifyShape(hand({ spread: 0.4 }), ALL)).toBe('SPREAD');
    expect(classifyShape(hand({ spread: -0.08 }), ALL)).toBe('CLOSED');
  });
  it('tells palm from edge', () => {
    const c = ['FIST', 'EDGE', 'PALM'] as const;
    expect(classifyShape(hand(), c)).toBe('PALM');
    // phone in front of the table: the knuckle line stands up when the hand is on its edge
    expect(classifyShape(hand({ rotate: Math.PI / 2 }), c)).toBe('EDGE');
    expect(classifyShape(hand({ rotate: -Math.PI / 2, width: 0.5 }), c)).toBe('EDGE');
    // fingers of an edge-on hand hide each other: one finger looking bent must not block it
    expect(classifyShape(hand({ rotate: Math.PI / 2, ext: { P: false } }), c)).toBe('EDGE');
    // a palm that is merely tilted is still a palm
    expect(classifyShape(hand({ rotate: Math.PI / 5 }), c)).toBe('PALM');
  });
  it('only answers with candidate poses', () => {
    const fistThumbOut = hand({ ext: { I: false, M: false, R: false, P: false }, thumbOut: true });
    expect(classifyShape(fistThumbOut, ['FIST', 'BUNNY'])).toBe('FIST');
    expect(classifyShape(hand({ ext: { M: false, R: false, P: false } }), ['FIST', 'BUNNY'])).toBeNull();
  });
  it('sees both rings and open palms in a mixed exercise', () => {
    const c = posesOf(getExercise('ring-relay'));
    expect(classify(hand({ touch: 'M' }), 'mixed', c, null)).toBe('M');
    expect(classify(hand(), 'mixed', c, 'M')).toBe('PALM');
    expect(classify(hand({ touch: 'M' }), 'pose', c, null)).not.toBe('M');
  });
  it('detects touches with hysteresis', () => {
    expect(classifyTouch(hand({ touch: 'R' }), null)).toBe('R');
    expect(classifyTouch(hand(), null)).toBeNull();
  });
});

describe('rep counter', () => {
  it('counts a step when the pose is held', () => {
    const c = new RepCounter(getExercise('rock-bunny'), 'one');
    const fist = hand({ ext: { I: false, M: false, R: false, P: false } });
    const bunny = hand({ ext: { R: false, P: false } });
    c.update({ R: fist }, 0);
    expect(c.state.correct).toBe(0);
    c.update({ R: fist }, HOLD_MS);
    expect(c.state.correct).toBe(1);
    expect(c.wanted().R).toBe('BUNNY');
    c.update({ R: fist }, HOLD_MS * 3); // still holding the old pose: no error
    expect(c.state.errors).toBe(0);
    c.update({ R: bunny }, 1000);
    c.update({ R: bunny }, 1000 + HOLD_MS);
    expect(c.state.correct).toBe(2);
    expect(c.pace()).toBeCloseTo((1000 - HOLD_MS) / 1000);
  });
  it('tells which hand of a step is done', () => {
    const c = new RepCounter(getExercise('rock-bunny'), 'sync');
    const fist = hand({ ext: { I: false, M: false, R: false, P: false } });
    c.update({ L: fist }, 0);
    c.update({ L: fist }, HOLD_MS);
    expect([c.isDone('L'), c.isDone('R')]).toEqual([true, false]);
    c.update({ L: fist, R: fist }, 1000);
    c.update({ L: fist, R: fist }, 1000 + HOLD_MS); // both done: the next step starts clean
    expect([c.state.correct, c.isDone('L')]).toEqual([1, false]);
  });
  it('counts a wrong steady pose as one error, but only after the first correct step', () => {
    const c = new RepCounter(getExercise('one-two'), 'one'); // ONE, BUNNY
    const fist = hand({ ext: { I: false, M: false, R: false, P: false } });
    const oneFinger = hand({ ext: { M: false, R: false, P: false } });
    const bunny = hand({ ext: { R: false, P: false } });
    const show = (h: typeof fist, from: number, to: number) => { for (let t = from; t <= to; t += 50) c.update({ R: h }, t); };
    show(bunny, 0, 1000); // getting into position
    expect(c.state.errors).toBe(0);
    show(oneFinger, 1050, 1200);
    show(bunny, 1250, 1400);
    expect(c.state.correct).toBe(2);
    // the next step wants ONE; still holding BUNNY is fine, a new wrong shape is not
    c.update({}, 1450);
    const three = hand({ ext: { P: false } });
    show(three, 1500, 2500); // not a shape of this exercise
    expect(c.state.errors).toBe(0);
  });
  it('fines a wrong pose once per step', () => {
    const c = new RepCounter(getExercise('fist-edge-palm'), 'one'); // FIST, EDGE, PALM
    const fist = hand({ ext: { I: false, M: false, R: false, P: false } });
    const show = (h: typeof fist, from: number, to: number) => { for (let t = from; t <= to; t += 50) c.update({ R: h }, t); };
    show(fist, 0, 100);
    expect(c.state.correct).toBe(1);
    show(hand(), 150, 150 + WRONG_HOLD_MS - 50); // passing through the palm is not a mistake
    expect(c.state.errors).toBe(0);
    show(hand(), 150 + WRONG_HOLD_MS, 900);
    expect(c.state.errors).toBe(1);
    c.update({}, 950); // the hand flickers out and back: still one error for this step
    show(hand(), 1000, 2000);
    expect(c.state.errors).toBe(1);
  });
  it('accepts the right pose from a single frame when frames are far apart', () => {
    const c = new RepCounter(getExercise('rock-bunny'), 'one');
    c.update({}, 0);
    c.update({ R: hand({ ext: { I: false, M: false, R: false, P: false } }) }, 120);
    expect(c.state.correct).toBe(1);
  });
  it('does not fine a hand that still holds the pose of the previous step', () => {
    const c = new RepCounter(getExercise('rock-bunny'), 'one');
    const fist = hand({ ext: { I: false, M: false, R: false, P: false } });
    c.update({ R: fist }, 0);
    c.update({ R: fist }, 60);
    c.update({}, 100); // tracking lost for a moment
    for (let t = 150; t <= 1000; t += 50) c.update({ R: fist }, t);
    expect([c.state.correct, c.state.errors]).toEqual([1, 0]);
  });
  it('never asks a hand for the same pose twice in a row', () => {
    for (const e of EXERCISES) for (const m of ['one', 'sync', 'cross'] as const) for (const side of ['L', 'R'] as const) {
      const seq = e.seq[m][side];
      seq.forEach((p, i) => { if (p) expect(`${e.id}/${m}/${p}`).not.toBe(`${e.id}/${m}/${seq[(i + 1) % seq.length]}`); });
    }
  });
  it('needs both hands in cross mode', () => {
    const c = new RepCounter(getExercise('rings'), 'cross');
    c.update({ L: hand({ touch: 'I' }) }, 0);
    c.update({ L: hand({ touch: 'I' }) }, HOLD_MS);
    expect(c.state.correct).toBe(0);
    c.update({ L: hand({ touch: 'I' }), R: hand({ touch: 'P' }) }, HOLD_MS);
    c.update({ L: hand({ touch: 'I' }), R: hand({ touch: 'P' }) }, HOLD_MS * 2);
    expect(c.state.correct).toBe(1);
  });
  describe('rings with fingers bunched around the thumb', () => {
    // thumb tip to each fingertip, in hand lengths (wrist to middle knuckle = 0.2 here)
    const bunch = (I: number, M: number, R: number, P: number) => {
      const h = hand({ touch: 'I' });
      const thumb = h.image[4];
      [[8, I], [12, M], [16, R], [20, P]].forEach(([tip, d]) => { h.image[tip] = { x: thumb.x + d * 0.2, y: thumb.y, z: 0 }; });
      return h;
    };
    const run = (c: RepCounter, h: ReturnType<typeof hand>, from: number, to: number) => { for (let t = from; t <= to; t += 50) c.update({ R: h }, t); };
    const started = () => {
      const c = new RepCounter(getExercise('rings'), 'one'); // I, M, R, P...
      run(c, bunch(0.05, 0.25, 0.28, 0.35), 0, 200);
      expect(c.state.correct).toBe(1);
      return c;
    };
    it('counts the wanted finger when its neighbour is slightly nearer, once', () => {
      const c = started();
      run(c, bunch(0.2, 0.12, 0.06, 0.2), 250, 1000);
      expect([c.state.correct, c.state.errors]).toEqual([2, 0]);
      run(c, bunch(0.28, 0.2, 0.05, 0.12), 1050, 1200); // small shift within the bunch is not a new ring
      expect(c.state.correct).toBe(2);
      run(c, bunch(0.4, 0.3, 0.2, 0.25), 1250, 1300); // the thumb lets go...
      run(c, bunch(0.28, 0.13, 0.05, 0.12), 1350, 1500); // ...and comes to the ring finger
      expect([c.state.correct, c.state.errors]).toEqual([3, 0]);
    });
    it('does not count a bunch that stays still', () => {
      const c = new RepCounter(getExercise('rings'), 'one');
      run(c, bunch(0.05, 0.12, 0.14, 0.16), 0, 3000);
      expect([c.state.correct, c.state.errors]).toEqual([1, 0]);
    });
    it('still fines a clearly wrong finger', () => {
      const c = started();
      run(c, bunch(0.6, 0.3, 0.05, 0.3), 250, 1000);
      expect([c.state.correct, c.state.errors]).toEqual([1, 1]);
    });
    it('lets a finished hand go ahead to its next finger while the other hand catches up', () => {
      const c = new RepCounter(getExercise('rings'), 'sync');
      const go = (L: ReturnType<typeof hand>, R: ReturnType<typeof hand>, from: number) => { for (let t = from; t < from + 300; t += 50) c.update({ L, R }, t); };
      const i = bunch(0.05, 0.25, 0.28, 0.35), m = bunch(0.12, 0.05, 0.12, 0.25);
      go(i, hand(), 0);
      go(m, hand(), 300);
      go(m, i, 600);
      expect(c.state.correct).toBe(1);
      go(m, m, 900);
      expect([c.state.correct, c.state.errors]).toEqual([2, 0]);
    });
  });
  it('lists candidate poses of an exercise', () => {
    expect(posesOf(getExercise('thumb-switch')).sort()).toEqual(['FIST', 'THUMB']);
  });
});

describe('stats', () => {
  const day = 86400000;
  const now = new Date(2026, 11, 20, 12).getTime();
  const s = (daysAgo: number, correct = 10, withCamera = true): Session => ({
    id: String(Math.random()), exerciseId: 'rings', mode: 'one', tempo: 40, startedAt: now - daysAgo * day,
    durationSec: 60, withCamera, correct, errors: 1, avgStepSec: 1.5,
  });
  it('streak counts consecutive days ending today or yesterday', () => {
    expect(streak([s(0), s(1), s(2), s(4)], now)).toBe(3);
    expect(streak([s(1), s(2)], now)).toBe(2);
    expect(streak([s(2)], now)).toBe(0);
  });
  it('best takes camera sessions only', () => {
    expect(best([s(0, 12), s(1, 30, false)], 'rings')).toBe(12);
  });
  it('lastDays has n entries ending today', () => {
    const d = lastDays([s(0, 5), s(0, 7)], 7, now);
    expect(d).toHaveLength(7);
    expect(d[6].correct).toBe(12);
  });
});

describe('language', () => {
  it('picks the first supported system language by base code', () => {
    expect(systemLanguage(['pl-PL', 'de-AT', 'en-US'])).toBe('de');
    expect(systemLanguage(['es-MX'])).toBe('es');
    expect(systemLanguage(['uk_UA'])).toBe('uk');
    expect(systemLanguage(['ja-JP'])).toBe('en');
    expect(systemLanguage([])).toBe('en');
  });
  it('a choice in Settings wins over the system', () => {
    expect(resolveLanguage('fr', ['ru-RU'])).toBe('fr');
    expect(resolveLanguage('system', ['ru-RU'])).toBe('ru');
  });
});

describe('hand sides', () => {
  const at = (x: number) => { const h = hand(); h.image = h.image.map((p) => ({ ...p, x: p.x - 0.5 + x })); return h; };
  it('the hand on the left of the (unmirrored) frame is the right hand', () => {
    const a = at(0.25), b = at(0.75);
    const s = assignSides([b, a]);
    expect(s.R).toBe(a);
    expect(s.L).toBe(b);
    expect(assignSides([b, a], true).R).toBe(b);
  });
  it('a single hand goes by its half of the frame', () => {
    expect(Object.keys(assignSides([at(0.3)]))).toEqual(['R']);
    expect(Object.keys(assignSides([at(0.7)]))).toEqual(['L']);
  });
  it('in one-hand mode any single hand is the working hand', () => {
    const c = new RepCounter(getExercise('rings'), 'one');
    c.update({ L: hand({ touch: 'I' }) }, 0);
    c.update({ L: hand({ touch: 'I' }) }, HOLD_MS);
    expect(c.state.correct).toBe(1);
  });
});


describe('medals', () => {
  const cam = (mode: Session['mode'], tempo: number, correct: number, errors: number, id: Session['exerciseId'] = 'rings'): Session => ({
    id: Math.random().toString(), exerciseId: id, mode, tempo, startedAt: 0, durationSec: 60, withCamera: true, correct, errors, avgStepSec: 1.5,
  });
  it('grades a camera check', () => {
    // only the number of mistakes matters, whatever the mode and the tempo
    for (const [mode, tempo] of [['sync', 20], ['sync', 40], ['cross', 90]] as const) {
      expect([0, 1, 2, 3, 5, 6].map((errors) => medalOf(cam(mode, tempo, 20, errors)))).toEqual(['gold', 'silver', 'silver', 'bronze', 'bronze', null]);
    }
    expect(medalOf(cam('one', 40, 20, 0))).toBeNull(); // one hand is warm-up
    expect(medalOf(cam('sync', 40, 19, 0))).toBeNull(); // short of the goal
    expect(medalOf({ ...cam('cross', 60, 20, 0), withCamera: false })).toBeNull();
  });
  it('tells the user the same numbers it grades by', () => {
    expect((['bronze', 'silver', 'gold'] as const).map(errorRange)).toEqual([{ from: 3, to: 5 }, { from: 1, to: 2 }, { from: 0, to: 0 }]);
  });
  it('keeps the best medal per exercise and spots a new one', () => {
    const ss = [cam('sync', 40, 20, 4), cam('cross', 40, 20, 1)];
    expect(medalFor(ss, 'rings')).toBe('silver');
    expect(medalFor(ss, 'one-two')).toBeNull();
    expect(newMedal('silver', cam('sync', 40, 20, 2))).toBeNull();
    expect(newMedal('silver', cam('cross', 70, 20, 0))).toBe('gold');
  });
  it('recommends the first open exercise without silver', () => {
    const order = [{ id: 'rings' as const, open: true }, { id: 'fist-edge-palm' as const, open: true }, { id: 'rock-bunny' as const, open: false }];
    expect(recommended(order, [])).toBe('rings');
    expect(recommended(order, [cam('cross', 40, 20, 0)])).toBe('fist-edge-palm');
    expect(recommended(order, [cam('cross', 40, 20, 0), cam('cross', 40, 20, 0, 'fist-edge-palm')])).toBeNull();
  });
});

describe('reminder', () => {
  const r = { reminder: true, reminderTime: '07:05', reminderDays: [1, 2, 3, 4, 5, 6, 7] };
  it('uses one daily notification for all seven days', () => {
    expect(reminderPlan(r)).toEqual([{ id: 1001, on: { hour: 7, minute: 5 } }]);
  });
  it('uses one notification per chosen weekday, and none when off', () => {
    expect(reminderPlan({ ...r, reminderDays: [2, 6] }).map((p) => [p.id, p.on.weekday])).toEqual([[1012, 2], [1016, 6]]);
    expect(reminderPlan({ ...r, reminder: false })).toEqual([]);
  });
});

describe('what counts as a training', () => {
  const cam = (correct: number, durationSec: number) => ({ withCamera: true, correct, durationSec });
  it('keeps a completed camera check however fast it was', () => {
    expect(isWorthSaving(cam(20, 18))).toBe(true);
    expect(reachedGoal(cam(20, 18))).toBe(true);
  });
  it('drops short unfinished checks and checks without a correct step', () => {
    expect(isWorthSaving(cam(5, 18))).toBe(false);
    expect(isWorthSaving(cam(5, 40))).toBe(true);
    expect(isWorthSaving(cam(0, 90))).toBe(false);
    expect(isTraining(cam(0, 90))).toBe(false);
  });
  it('keeps practice without the camera', () => {
    expect(isWorthSaving({ withCamera: false, correct: 0, durationSec: 120 })).toBe(true);
  });
});

describe('Pro in test builds', () => {
  it('is open in test builds only, never in a store build', () => {
    expect(proUnlockedForTests({ switchOn: true, devServer: false, debuggable: true })).toBe(true);
    expect(proUnlockedForTests({ switchOn: true, devServer: true, debuggable: false })).toBe(true);
    expect(proUnlockedForTests({ switchOn: true, devServer: false, debuggable: false })).toBe(false);
    expect(proUnlockedForTests({ switchOn: false, devServer: true, debuggable: true })).toBe(false);
  });
});

describe('Pro offer on the result screen', () => {
  const base = { isPro: false, saved: true, sessions: 3, lastShown: null, today: '2026-12-24' };
  it('starts with the third saved session', () => {
    expect(offerProAfter({ ...base, sessions: 2 })).toBe(false);
    expect(offerProAfter(base)).toBe(true);
    expect(offerProAfter({ ...base, saved: false })).toBe(false);
  });
  it('shows at most once a day and never to Pro users', () => {
    expect(offerProAfter({ ...base, lastShown: '2026-12-24' })).toBe(false);
    expect(offerProAfter({ ...base, lastShown: '2026-12-23' })).toBe(true);
    expect(offerProAfter({ ...base, isPro: true })).toBe(false);
  });
});

describe('camera zoom', () => {
  it('tells how much smaller the whole frame is shown', () => {
    expect(wideFactor(20 / 9, 4 / 3)).toBeCloseTo(0.6); // phone on its side
    expect(wideFactor(9 / 20, 3 / 4)).toBeCloseTo(0.6); // the same upright
  });
  it('offers nothing when the frame already fits', () => {
    expect(wideFactor(4 / 3, 4 / 3)).toBeNull();
    expect(wideFactor(NaN, 4 / 3)).toBeNull();
  });
});

describe('privacy policy and support', () => {
  const texts = import.meta.glob<{ default: unknown }>('../site/content/*.mjs', { eager: true });
  it('renders in every language, with the contact and no leftover placeholders', () => {
    for (const lang of LANGS) for (const page of ['privacy', 'support'] as const) {
      const ui = { settings: dictValue(lang, 'settings'), camera: dictValue(lang, 'camera') };
      const html = renderPage(page, lang, texts[`../site/content/${lang}.mjs`].default, ui, { ...config, developer: 'A & B', email: 'help@example.com' }, '#privacy');
      expect(html, `${lang} ${page}`).toContain('mailto:help@example.com');
      expect(html, `${lang} ${page}`).not.toMatch(/\{\w+\}|undefined|<mark>/);
    }
  });
});
