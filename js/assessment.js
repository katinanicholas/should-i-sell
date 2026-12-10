/*
 * Should I Sell? Decision Scorecard. Shared definitions and logic.
 *
 * CANONICAL FILE. Edit this one only.
 * backend/apps-script/Assessment.gs is a generated copy (run `npm run sync`).
 * The browser, the Apps Script backend, and the Node tests all load this exact code,
 * so the emailed report and the tests cannot drift apart.
 *
 * Mirrors the Am I Ready to Buy? assessment (ready-to-buy repo) in structure.
 * Plain ES5-compatible script: no import/export, works in browsers, Apps Script (V8), and Node vm.
 */
var Assessment = (function () {
  'use strict';

  var VERSION = '2.0.0';

  // ---------------------------------------------------------------------------
  // 1. Approved questions. Questions 1 to 7 are the live, approved scorecard questions,
  //    word for word. Questions 8 and 9 were approved December 9, 2026. Do not edit.
  //    Questions 1 to 7 are scored: A = 3, B = 2, C = 1. Questions 8 and 9 are not scored.
  // ---------------------------------------------------------------------------
  var QUESTIONS = [
    {
      id: 'q1', label: 'Reason for moving', scored: true,
      prompt: 'What is making you think about selling right now?',
      options: [
        { id: 'A', text: 'I have a clear reason, such as a new job, a family change or a financial change.' },
        { id: 'B', text: 'Something has shifted, but I am not sure why yet.' },
        { id: 'C', text: 'I am just curious, and I do not have a real reason yet.' }
      ]
    },
    {
      id: 'q2', label: 'Timing', scored: true,
      prompt: 'If you decided to sell, how soon would you want to move?',
      options: [
        { id: 'A', text: 'Within the next three months' },
        { id: 'B', text: 'Sometime in the next six to twelve months' },
        { id: 'C', text: 'I do not have a timeline, and I am just exploring.' }
      ]
    },
    {
      id: 'q3', label: 'Financial readiness', scored: true,
      prompt: 'How prepared do you feel for the money you will need when you move?',
      options: [
        { id: 'A', text: 'I am fully prepared, and I know my numbers.' },
        { id: 'B', text: 'I am mostly prepared, with a few gaps.' },
        { id: 'C', text: 'I am not prepared yet.' }
      ]
    },
    {
      id: 'q4', label: 'Estimated net proceeds', scored: true,
      prompt: 'Do you know how much you would walk away with after the sale, not just what your home is worth?',
      options: [
        { id: 'A', text: 'Yes, I have a solid estimate.' },
        { id: 'B', text: 'I have a rough idea.' },
        { id: 'C', text: 'No, I do not know yet.' }
      ]
    },
    {
      id: 'q5', label: 'Next home plan', scored: true,
      prompt: 'Do you know where you would live next?',
      options: [
        { id: 'A', text: 'Yes, I have it mapped out.' },
        { id: 'B', text: 'I have some ideas, but nothing is final.' },
        { id: 'C', text: 'No, I do not know yet.' }
      ]
    },
    {
      id: 'q6', label: 'Market considerations', scored: true,
      prompt: 'How well do you know how homes are selling in your neighborhood right now?',
      options: [
        { id: 'A', text: 'I am well informed.' },
        { id: 'B', text: 'I have a general idea.' },
        { id: 'C', text: 'I do not really know.' }
      ]
    },
    {
      id: 'q7', label: 'Unresolved concerns', scored: true,
      prompt: 'Do you have questions that are still holding you back?',
      options: [
        { id: 'A', text: 'No, my major questions are answered.' },
        { id: 'B', text: 'I have a couple of questions I would like answered.' },
        { id: 'C', text: 'I have quite a few questions that are still unanswered.' }
      ]
    },
    {
      id: 'q8', label: 'Biggest concern',
      prompt: 'What is your biggest concern about selling your home right now?',
      options: [
        { id: 'A', text: 'Pricing my home correctly and knowing what I would walk away with.' },
        { id: 'B', text: 'Knowing which repairs or updates are worth making before I sell.' },
        { id: 'C', text: 'Timing my sale with buying or moving into my next home.' },
        { id: 'D', text: 'How long it could take to sell.' },
        { id: 'E', text: 'Understanding the selling process and making the right decisions.' }
      ]
    },
    {
      id: 'q9', label: 'Requested help',
      prompt: 'What would help you feel more confident about selling your home?',
      options: [
        { id: 'A', text: 'Knowing what my home could sell for in today’s market.' },
        { id: 'B', text: 'Seeing an estimate of what I would keep after selling costs.' },
        { id: 'C', text: 'Having a plan for timing my sale and my next move.' },
        { id: 'D', text: 'Knowing how my home would be marketed to buyers.' },
        { id: 'E', text: 'Having someone explain the selling process.' }
      ]
    }
  ];

  // ---------------------------------------------------------------------------
  // 2. Approved results and closing copy (live scorecard wording).
  // ---------------------------------------------------------------------------
  var PATHWAYS = {
    ready: {
      id: 'ready',
      name: 'Ready to Explore Selling',
      summary: 'Clear reason, numbers close to complete.',
      explanation: 'Your reason is clear, and your numbers are close to complete. The questions that remain are about your specific home, and a strategy call is the right place to answer them.'
    },
    more: {
      id: 'more',
      name: 'Need More Information',
      summary: 'Selling may fit; some numbers are still estimates.',
      explanation: 'Selling may be the right direction, but a few of your numbers are still estimates, such as your proceeds, the cost of your next home or your timing. It makes sense to firm those up before you decide anything.'
    },
    stay: {
      id: 'stay',
      name: 'Staying Put May Make Sense Right Now',
      summary: 'Today may not be the right time.',
      explanation: 'Nothing here says you should never sell. It says today may not be the right time, or that another option deserves a closer look first.'
    }
  };

  var CTA = {
    label: 'Schedule My Strategy Session',
    support: 'Every home and every situation is different. A strategy call gives us time to look at your answers together and build a plan that fits you, so you have clarity before you commit to anything.'
  };

  var DISCLAIMER = 'This scorecard is for educational purposes only. It is not an appraisal or a comparative market analysis, and it does not determine what your home will sell for.';

  // Score thresholds (unchanged from the live scorecard): 7 scored questions, 7 to 21 points.
  var RULES = { readyAt: 17, moreAt: 12 };
  var POINTS = { A: 3, B: 2, C: 1 };

  // ---------------------------------------------------------------------------
  // 3. Helpers and validation
  // ---------------------------------------------------------------------------
  function getQuestion(id) {
    for (var i = 0; i < QUESTIONS.length; i++) if (QUESTIONS[i].id === id) return QUESTIONS[i];
    return null;
  }

  function optionText(qid, optId) {
    var q = getQuestion(qid);
    if (!q) return '';
    for (var i = 0; i < q.options.length; i++) if (q.options[i].id === optId) return q.options[i].text;
    return '';
  }

  function isValidOption(q, id) {
    if (typeof id !== 'string') return false;
    for (var i = 0; i < q.options.length; i++) if (q.options[i].id === id) return true;
    return false;
  }

  /** Validates raw answers. Shape: { q1: 'A', ... q9: 'E' }. Unknown keys are dropped. */
  function validateAnswers(raw) {
    var errors = [];
    var out = {};
    if (!raw || typeof raw !== 'object') return { valid: false, errors: ['Answers are missing.'], answers: {} };
    QUESTIONS.forEach(function (q) {
      var v = raw[q.id];
      if (!isValidOption(q, v)) { errors.push(q.id + ': choose one answer.'); return; }
      out[q.id] = v;
    });
    return { valid: errors.length === 0, errors: errors, answers: out };
  }

  function score(answers) {
    var total = 0;
    QUESTIONS.forEach(function (q) { if (q.scored) total += POINTS[answers[q.id]] || 0; });
    return total;
  }

  // ---------------------------------------------------------------------------
  // 4. Result decision: the live scorecard's thresholds, unchanged.
  // ---------------------------------------------------------------------------
  function determinePathway(answers) {
    var v = validateAnswers(answers);
    if (!v.valid) throw new Error('Invalid answers: ' + v.errors.join(' '));
    var total = score(v.answers);
    if (total >= RULES.readyAt) return { id: 'ready', rule: 'score', score: total, reasons: ['Score ' + total + ' of 21 (17 or more).'] };
    if (total >= RULES.moreAt) return { id: 'more', rule: 'score', score: total, reasons: ['Score ' + total + ' of 21 (12 to 16).'] };
    return { id: 'stay', rule: 'score', score: total, reasons: ['Score ' + total + ' of 21 (below 12).'] };
  }

  // ---------------------------------------------------------------------------
  // 5. Personalized report content. Mirrors the buyer report line by line.
  //    Professional, friendly tone. No contractions. Approved December 9, 2026.
  // ---------------------------------------------------------------------------
  var CMA = 'comparative market analysis ("CMA")';

  var VALUE_LINE = { // Q4
    A: 'You have a solid estimate. Compare it with today’s sales, and note any homes near you that have sold since you prepared it.',
    B: 'You have a general estimate. A ' + CMA + ' turns it into a firm price range and shows buyers that your home is priced with care. Katina can help you decide when that step is right for you.',
    C: 'When the timing is right, a ' + CMA + ' shows what your home could sell for. Katina can prepare one for you.'
  };

  var NEXT_HOME_LINE = { // Q5
    A: 'You know where you are moving next. The next step is to compare that plan with your sale timeline and your numbers.',
    B: 'You have some ideas. Narrowing them to a short list makes it easier to plan the timing of your sale.',
    C: 'Begin with how you want to live in your next home: the location, the space and the type of neighborhood you prefer.'
  };

  var TIMELINE_LINE = { // Q2
    A: 'Plan your preparation, pricing and listing steps now, so you are ready to move forward when the time comes.',
    B: 'Your timeline gives you time to prepare, learn the market and confirm your numbers at a comfortable pace.',
    C: 'A strategy call can help you set a timeline that fits your goals.'
  };

  var COSTS_LINE = { // Q3
    A: 'You know your numbers. The next step is to compare them with a current price range for your home.',
    B: 'Gather a clear picture of the main costs: your mortgage payoff, your selling costs and the cost of your move.',
    C: 'Many sellers have questions about moving costs. Begin with the essentials: your mortgage payoff, your selling costs and the upfront costs of your next home.'
  };

  var COSTS_ESTIMATE_LINE = { // Q4
    A: 'Your estimate is a strong starting point for these numbers.',
    B: 'A ' + CMA + ' provides a price range for each of these.',
    C: 'A ' + CMA + ' provides a price range for each of these.'
  };

  var MARKET_LINE = { // Q6
    A: 'Continue to follow recent sales near you, since prices and timing change with the seasons.',
    B: 'Compare your general idea with what homes near you sold for and how quickly they sold.',
    C: 'Begin with the homes that sold near you in the last six months. The Market Pulse shows those sales and what is changing in your area.'
  };

  var PRIORITY_LINE = { // Q8
    A: 'Your priority: pricing and proceeds. Learn what your home could sell for and what you would keep after the sale.',
    B: 'Your priority: repairs. Learn which updates are worth making before you invest in any of them.',
    C: 'Your priority: timing. Coordinate your sale with your next move before you choose a listing date.',
    D: 'Your priority: time on the market. Learn how long homes similar to yours have taken to sell.',
    E: 'Your priority: understanding the process. Learn how each step works, so every decision feels clear.'
  };

  var PLAN_LINE = { // Q2
    A: 'Choose the one or two steps that matter most, and begin this month.',
    B: 'Your timeline gives you room to prepare. Divide your preparation into small monthly steps.',
    C: 'Choose a target date, then plan small monthly steps leading up to it.'
  };

  var CONCERN_GUIDANCE = { // Q8
    A: 'Your price comes from the recent sales most like your home, adjusted for size, age, condition and updates. What you walk away with is that price minus your mortgage payoff and selling costs. A ' + CMA + ' and a proceeds estimate answer both.',
    B: 'Not every upgrade returns its cost when the home sells. The worksheet in the Seller Preparation Guide compares each project’s cost with the price difference in nearby sales, so you decide with numbers.',
    C: 'Selling and buying on the same timeline takes a plan for both closings, including where you live in between. A strategy call addresses that plan first.',
    D: 'How long a home takes to sell depends on its price, its condition and the season. A ' + CMA + ' shows how long the homes most like yours took to go under contract.',
    E: 'Selling follows clear stages: preparation, pricing, listing, offers, inspection and closing. Knowing each one ahead of time keeps every decision in your hands.'
  };

  var HELP_GUIDANCE = { // Q9: points to the matching part of the MS Home Keys Seller Door
    A: 'On the MS Home Keys Seller Door, request a comparative market analysis based on recent nearby sales.',
    B: 'On the MS Home Keys Seller Door, enter your own numbers in the proceeds calculator and see your estimated proceeds after your payoff and selling costs.',
    C: 'The Timing page on the MS Home Keys Seller Door walks through lining up your sale with your next move. A strategy call then puts both on one timeline.',
    D: 'A strategy call walks through how your home would be presented and marketed to buyers, step by step.',
    E: 'Your seller plan by stage on the MS Home Keys Seller Door lays out each step in order. A strategy call then answers the questions specific to your home.'
  };

  function buildSteps(pathwayId, a) {
    if (pathwayId === 'ready') {
      return [
        { title: 'Clarify your home’s value and proceeds', body: VALUE_LINE[a.q4] },
        { title: 'Set your next home and money priorities', body: NEXT_HOME_LINE[a.q5] },
        { title: 'Plan your sale with Katina', body: TIMELINE_LINE[a.q2] }
      ];
    }
    if (pathwayId === 'more') {
      return [
        { title: 'Explore your numbers and costs', body: COSTS_LINE[a.q3] + ' ' + COSTS_ESTIMATE_LINE[a.q4] },
        { title: 'Know your market', body: MARKET_LINE[a.q6] },
        { title: 'Make a selling plan with Katina', body: TIMELINE_LINE[a.q2] }
      ];
    }
    return [
      { title: 'Identify your preparation priority', body: PRIORITY_LINE[a.q8] },
      { title: 'Create a manageable plan', body: PLAN_LINE[a.q2] },
      { title: 'Explore your options when the time is right', body: 'A strategy call can review your situation and explain your options. Katina is available whenever you are ready to talk.' }
    ];
  }

  /** Builds the full personalized report used by the report email and the lead notification. */
  function buildReport(answers) {
    var v = validateAnswers(answers);
    if (!v.valid) throw new Error('Invalid answers: ' + v.errors.join(' '));
    var a = v.answers;
    var decision = determinePathway(a);
    var p = PATHWAYS[decision.id];
    return {
      version: VERSION,
      pathwayId: p.id,
      pathwayName: p.name,
      pathwaySummary: p.summary,
      explanation: p.explanation,
      steps: buildSteps(p.id, a),
      concern: { answer: optionText('q8', a.q8), guidance: CONCERN_GUIDANCE[a.q8] },
      help: { answer: optionText('q9', a.q9), guidance: HELP_GUIDANCE[a.q9] },
      drivers: [optionText('q1', a.q1)],
      notes: [],
      cta: { label: CTA.label, support: CTA.support },
      disclaimer: DISCLAIMER,
      decision: { rule: decision.rule, reasons: decision.reasons, score: decision.score },
      summary: {
        timeline: optionText('q2', a.q2),
        lender: optionText('q4', a.q4),
        financial: optionText('q3', a.q3),
        concern: optionText('q8', a.q8),
        help: optionText('q9', a.q9)
      },
      answers: a
    };
  }

  /** Question and answer pairs for the lead notification. */
  function answersForDisplay(answers) {
    var a = validateAnswers(answers).answers;
    return QUESTIONS.map(function (q) {
      return { id: q.id, question: q.prompt, answer: a[q.id] + '. ' + optionText(q.id, a[q.id]) };
    });
  }

  /** Compact encoding for storage, such as "q1=A;q2=B;..." */
  function encodeAnswers(answers) {
    var a = validateAnswers(answers).answers;
    return QUESTIONS.map(function (q) { return q.id + '=' + a[q.id]; }).join(';');
  }

  function informationGaps() { return []; }

  return {
    VERSION: VERSION,
    QUESTIONS: QUESTIONS,
    PATHWAYS: PATHWAYS,
    CTA: CTA,
    DISCLAIMER: DISCLAIMER,
    RULES: RULES,
    getQuestion: getQuestion,
    optionText: optionText,
    validateAnswers: validateAnswers,
    informationGaps: informationGaps,
    score: score,
    determinePathway: determinePathway,
    buildReport: buildReport,
    answersForDisplay: answersForDisplay,
    encodeAnswers: encodeAnswers
  };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = Assessment;
