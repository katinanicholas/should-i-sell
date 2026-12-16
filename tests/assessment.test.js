const test = require('node:test');
const assert = require('node:assert/strict');
const { loadAssessment } = require('../scripts/load');
const A = loadAssessment();

const base = { q1: 'A', q2: 'A', q3: 'A', q4: 'A', q5: 'A', q6: 'A', q7: 'A', q8: 'E', q9: 'D' };
const w = (o) => Object.assign({}, base, o);
const path = (o) => A.determinePathway(w(o)).id;
const CONTRACTION = /\b[A-Za-z]+(n['’]t|['’](re|ve|ll|d|m))\b|\b(it|that|there|what|let|here|who)['’]s\b/i;

test('nine questions, all single choice; 1 to 7 scored', () => {
  assert.equal(A.QUESTIONS.length, 9);
  A.QUESTIONS.forEach((q, i) => {
    assert.ok(!q.multi);
    assert.equal(!!q.scored, i < 7, q.id);
    assert.equal(q.options.length, i < 7 ? 3 : 5, q.id);
  });
});

test('approved question wording is preserved', () => {
  assert.equal(A.getQuestion('q1').prompt, 'What is making you think about selling right now?');
  assert.equal(A.getQuestion('q7').options[2].text, 'I have quite a few questions that are still unanswered.');
  assert.equal(A.getQuestion('q8').prompt, 'What is your biggest concern about selling your home right now?');
  assert.equal(A.getQuestion('q8').options[0].text, 'Pricing my home correctly and knowing what I would walk away with.');
  assert.equal(A.getQuestion('q9').prompt, 'What would help you feel more confident about selling your home?');
  assert.equal(A.getQuestion('q9').options[4].text, 'Having someone explain the selling process.');
});

test('approved results and closing copy', () => {
  assert.equal(A.PATHWAYS.ready.name, 'Ready to Explore Selling');
  assert.equal(A.PATHWAYS.more.name, 'Need More Information');
  assert.equal(A.PATHWAYS.stay.name, 'Staying Put May Make Sense Right Now');
  assert.equal(A.CTA.label, 'Schedule My Strategy Session');
  assert.match(A.CTA.support, /^Every home and every situation is different\./);
});

test('validation rejects missing and invalid answers', () => {
  assert.ok(A.validateAnswers(base).valid);
  assert.ok(!A.validateAnswers(w({ q3: 'D' })).valid);
  assert.ok(!A.validateAnswers(w({ q9: undefined })).valid);
  assert.ok(!A.validateAnswers(null).valid);
  assert.throws(() => A.determinePathway(w({ q1: 'Z' })));
});

test('live thresholds: 17 or more ready, 12 to 16 more information, below 12 staying put', () => {
  assert.equal(path({}), 'ready');                                    // 21
  assert.equal(path({ q1: 'B', q2: 'B', q3: 'B', q4: 'B' }), 'ready'); // 17
  assert.equal(path({ q1: 'B', q2: 'B', q3: 'B', q4: 'B', q5: 'B' }), 'more'); // 16
  assert.equal(path({ q1: 'C', q2: 'C', q3: 'C', q4: 'B', q5: 'B', q6: 'B', q7: 'B' }), 'stay'); // 1+1+1+2+2+2+2 = 11
});

test('the score boundary at 12 is exact', () => {
  assert.equal(path({ q1: 'C', q2: 'C', q3: 'C', q4: 'C', q5: 'C', q6: 'A', q7: 'B' }), 'stay'); // 10
  assert.equal(path({ q1: 'C', q2: 'C', q3: 'C', q4: 'B', q5: 'B', q6: 'B', q7: 'A' }), 'more'); // 12
});

test('questions 8 and 9 never change the result', () => {
  ['A', 'B', 'C', 'D', 'E'].forEach((x) => {
    assert.equal(path({ q8: x, q9: x }), 'ready');
  });
});

test('every combination gives three steps that follow the right answers', () => {
  const L = ['A', 'B', 'C'];
  let n = 0;
  L.forEach((q1) => L.forEach((q2) => L.forEach((q3) => L.forEach((q4) => L.forEach((q5) => L.forEach((q6) => L.forEach((q7) => {
    const ans = { q1, q2, q3, q4, q5, q6, q7, q8: 'B', q9: 'C' };
    const r = A.buildReport(ans);
    assert.equal(r.steps.length, 3);
    r.steps.forEach((s) => { assert.ok(s.title && s.body, 'empty step'); assert.ok(!CONTRACTION.test(s.body), s.body); });
    n++;
  })))))));
  assert.equal(n, 2187);
});

test('report steps mirror the buyer report pattern for each result', () => {
  assert.deepEqual(JSON.parse(JSON.stringify(A.buildReport(base).steps.map((s) => s.title))),
    ['Clarify your home’s value and proceeds', 'Set your next home and money priorities', 'Plan your sale with Katina']);
  const more = w({ q1: 'B', q2: 'B', q3: 'B', q4: 'B', q5: 'B' });
  assert.deepEqual(JSON.parse(JSON.stringify(A.buildReport(more).steps.map((s) => s.title))),
    ['Explore your numbers and costs', 'Know your market', 'Make a selling plan with Katina']);
  const stay = w({ q1: 'C', q2: 'C', q3: 'C', q4: 'C', q5: 'C', q6: 'C', q7: 'C', q8: 'B' });
  const r = A.buildReport(stay);
  assert.deepEqual(JSON.parse(JSON.stringify(r.steps.map((s) => s.title))),
    ['Identify your preparation priority', 'Create a manageable plan', 'Explore your options when the time is right']);
  assert.match(r.steps[0].body, /^Your priority: repairs\./);
});

test('top concern and help guidance follow questions 8 and 9', () => {
  const r = A.buildReport(w({ q8: 'C', q9: 'B' }));
  assert.match(r.concern.guidance, /plan for both closings/);
  assert.match(r.help.guidance, /subtract your mortgage payoff/);
});

test('report copy follows the writing rules: no contractions, no dashes, no "free", acronyms spelled out', () => {
  const L = ['A', 'B', 'C']; const L5 = ['A', 'B', 'C', 'D', 'E'];
  const texts = new Set([A.CTA.support, A.DISCLAIMER]);
  Object.values(A.PATHWAYS).forEach((p) => texts.add(p.explanation));
  A.QUESTIONS.forEach((q) => { texts.add(q.prompt); q.options.forEach((o) => texts.add(o.text)); });
  L.forEach((x) => L5.forEach((y) => {
    const r = A.buildReport({ q1: x, q2: x, q3: x, q4: x, q5: x, q6: x, q7: x, q8: y, q9: y });
    r.steps.forEach((s) => { texts.add(s.title); texts.add(s.body); });
    texts.add(r.concern.guidance); texts.add(r.help.guidance);
  }));
  texts.forEach((t) => {
    assert.ok(!CONTRACTION.test(t), 'contraction: ' + t);
    assert.ok(!/[–—]/.test(t), 'dash: ' + t);
    assert.ok(!/\bfree\b/i.test(t), 'free: ' + t);
    if (/\bCMA\b/.test(t)) assert.match(t, /comparative market analysis \("CMA"\)/, 'CMA not spelled out: ' + t);
  });
});

test('answersForDisplay and encodeAnswers cover all nine questions', () => {
  assert.equal(A.answersForDisplay(base).length, 9);
  assert.equal(A.encodeAnswers(base), 'q1=A;q2=A;q3=A;q4=A;q5=A;q6=A;q7=A;q8=E;q9=D');
});
