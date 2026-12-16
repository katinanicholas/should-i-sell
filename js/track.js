/* Tracking: each step is counted once per visit in Google Analytics and the Meta Pixel.
   Names, emails, answers and results are never sent to either one. */
(function () {
  'use strict';
  var quiz = { quiz_name: 'should_i_sell' };
  var done = {};
  function send(once, gaName, gaParams, fbName, fbParams) {
    if (done[once]) return;
    done[once] = true;
    try { if (typeof gtag === 'function') gtag('event', gaName, gaParams); } catch (e) {}
    try { if (fbName && typeof fbq === 'function') fbq(fbName === 'Lead' ? 'track' : 'trackCustom', fbName, fbParams); } catch (e) {}
  }
  window.Track = {
    start: function () { send('start', 'quiz_start', quiz, 'QuizStart', quiz); },
    question: function (n) { send('q' + n, 'quiz_question_' + n, quiz); },
    complete: function () { send('complete', 'quiz_complete', quiz, 'QuizComplete', quiz); },
    lead: function () { send('lead', 'generate_lead', { form_name: 'should_i_sell_scorecard' }, 'Lead', { content_name: 'should_i_sell_scorecard' }); }
  };
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]');
    if (!a) return;
    if (/calendly\.com/.test(a.href)) send('call', 'book_strategy_call', quiz, 'StrategyCallClick', quiz);
    else if (/pulse\.mshomekeys\.com/.test(a.href)) send('pulse', 'market_pulse_click', quiz, 'MarketPulseClick', quiz);
  });
})();
