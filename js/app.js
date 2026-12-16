/* Should I Sell? Decision Scorecard client app. Mirrors the Am I Ready to Buy? app. No frameworks, no storage, no secrets. */
(function () {
  'use strict';

  var cfg = window.APP_CONFIG || {};
  var A = window.Assessment;
  var Q = A.QUESTIONS;
  var TOTAL = Q.length;
  var REQUEST_TIMEOUT_MS = 30000;

  var state = {
    view: 'intro',
    index: 0,
    answers: {},
    startedAt: 0,
    submissionId: '',
    submitting: false,
    failures: 0,
    lastPayload: null,
    report: null,
    turnstileToken: ''
  };

  function $(id) { return document.getElementById(id); }

  var reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var views = ['intro', 'question', 'gate', 'sending', 'error', 'done', 'result'];

  // ---------------------------------------------------------------- setup
  var endpointConfigured = isHttpsUrl(cfg.ENDPOINT_URL);
  var schedulingConfigured = isHttpsUrl(cfg.SCHEDULING_URL);

  function isHttpsUrl(u) {
    return typeof u === 'string' && /^https:\/\/[^\s]+$/i.test(u.trim());
  }

  function applyConfigText() {
    var hub = document.getElementById('hub-link');
    if (hub && cfg.HUB_URL) { hub.href = cfg.HUB_URL; hub.hidden = false; }
    document.querySelectorAll('[data-config]').forEach(function (el) {
      var v = cfg[el.getAttribute('data-config')];
      if (v) el.textContent = v;
    });
    var parts = [];
    parts.push((cfg.AGENT_LICENSED_NAME || 'Katina') + ', licensed in ' + (cfg.LICENSE_STATE || 'Mississippi') +
      (cfg.LICENSE_NUMBER ? ', License ' + cfg.LICENSE_NUMBER : '') + '.');
    if (cfg.AGENT_PHONE || cfg.AGENT_EMAIL) {
      parts.push('Contact: ' + [cfg.AGENT_PHONE ? 'Cell ' + cfg.AGENT_PHONE : '', cfg.AGENT_EMAIL || ''].filter(Boolean).join(', ') + '.');
    }
    parts.push('Brokerage: ' + (cfg.BROKERAGE_NAME || 'Epique Realty') +
      (cfg.BROKERAGE_ADDRESS ? ', ' + cfg.BROKERAGE_ADDRESS : '') +
      (cfg.BROKERAGE_PHONE ? ', ' + cfg.BROKERAGE_PHONE : '') + '.');
    parts.push(A.DISCLAIMER);
    $('footer-disclosure').textContent = parts.join(' ');
    if (cfg.PRIVACY_URL) {
      $('privacy-link').href = cfg.PRIVACY_URL;
      $('footer-privacy').href = cfg.PRIVACY_URL;
    }
  }

  function showTestBanner() {
    var missing = [];
    if (!endpointConfigured) missing.push('ENDPOINT_URL');
    if (!schedulingConfigured) missing.push('SCHEDULING_URL');
    if (!missing.length) return;
    var b = $('test-banner');
    b.innerHTML = '';
    var s = document.createElement('strong');
    s.textContent = 'Test mode. ';
    b.appendChild(s);
    b.appendChild(document.createTextNode(
      'Not set in js/config.js: ' + missing.join(', ') + '. ' +
      (endpointConfigured ? '' : 'No emails will be sent and no leads will be recorded.')));
    b.hidden = false;
    if (window.console) console.warn('[Readiness] Test mode. Missing config:', missing.join(', '));
  }

  function newId() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    var b = new Uint8Array(16);
    (window.crypto || window.msCrypto).getRandomValues(b);
    return Array.prototype.map.call(b, function (x) { return ('0' + x.toString(16)).slice(-2); }).join('');
  }

  // ---------------------------------------------------------------- views
  function show(view, opts) {
    opts = opts || {};
    state.view = view;
    views.forEach(function (v) { $('view-' + v).hidden = v !== view; });
    if (!opts.fromHistory) {
      var st = { view: view, index: state.index };
      if (opts.replace) history.replaceState(st, '');
      else history.pushState(st, '');
    }
    if (!opts.smooth) window.scrollTo(0, 0);
  }

  function focusEl(el) { if (el) { el.focus({ preventScroll: true }); } }

  function announce(msg) {
    var s = $('sr-status');
    s.textContent = '';
    setTimeout(function () { s.textContent = msg; }, 50);
  }


  // ---------------------------------------------------------------- illustrations
  // Line drawings that draw themselves in. Brand teal and brass only.
  var SVG_OPEN = '<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">';
  function d(path, cls) { return '<path pathLength="1" class="' + (cls || 'ln') + '" d="' + path + '"/>'; }
  var ART = {
    q1: d('M9 31 32 12l23 19') + d('M15 27v25h34V27') + d('M32 45c-6-3.8-9-7-9-10.4a4.4 4.4 0 0 1 9-1.2 4.4 4.4 0 0 1 9 1.2C41 38 38 41.2 32 45z', 'ac'),
    q2: d('M12 16h40a3 3 0 0 1 3 3v31a3 3 0 0 1-3 3H12a3 3 0 0 1-3-3V19a3 3 0 0 1 3-3z') + d('M9 26h46') + d('M21 10v10M43 10v10') + d('M24 39l6 6 11-12', 'ac'),
    q3: d('M19 8h26a3 3 0 0 1 3 3v40a3 3 0 0 1-3 3H19a3 3 0 0 1-3-3V11a3 3 0 0 1 3-3z') + d('M23 19h18M23 27h18M23 35h10') + d('M38 46l4 4 8-9', 'ac'),
    q4: d('M10 20h40a5 5 0 0 1 5 5v22a5 5 0 0 1-5 5H10a5 5 0 0 1-5-5V25a5 5 0 0 1 5-5z') + d('M12 20l26-9 4 9') + d('M41 31h14v10H41a5 5 0 0 1 0-10z', 'ac'),
    q5: d('M14 22c0-3 8-5 18-5s18 2 18 5-8 5-18 5-18-2-18-5z') + d('M14 22v8c0 3 8 5 18 5s18-2 18-5v-8') + d('M14 30v8c0 3 8 5 18 5s18-2 18-5v-8') + d('M14 38v8c0 3 8 5 18 5s18-2 18-5v-8', 'ac'),
    q6: d('M10 46a22 22 0 0 1 44 0') + d('M16 46h-6M54 46h-6M32 24v-6M18 32l-4-4M46 32l4-4') + d('M32 46l9-13', 'ac'),
    q7: d('M32 56s-15-14-15-27a15 15 0 0 1 30 0c0 13-15 27-15 27z') + d('M32 34a5 5 0 1 0 0-10 5 5 0 0 0 0 10z', 'ac') + d('M18 56h28'),
    q8: d('M32 8l20 7v15c0 13-9 21-20 26-11-5-20-13-20-26V15z') + d('M27 26a5 5 0 1 1 7 4.6c-1.3.6-2 1.6-2 3V35', 'ac') + d('M32 41v.5', 'ac'),
    q9: d('M32 56a24 24 0 1 0 0-48 24 24 0 0 0 0 48z') + d('M41 23l-5 13-13 5 5-13z', 'ac') + d('M32 12v3M32 49v3M12 32h3M49 32h3'),
    badge: d('M32 56a24 24 0 1 0 0-48 24 24 0 0 0 0 48z') + d('M21 33l7 7 15-16', 'ac'),
    mail: d('M10 18h44a3 3 0 0 1 3 3v24a3 3 0 0 1-3 3H10a3 3 0 0 1-3-3V21a3 3 0 0 1 3-3z') + d('M8 20l24 17 24-17', 'ac')
  };
  // Seller questions reuse the buyer icons that match each topic.
  (function () { var b = ART; ART = { q1: b.q1, q2: b.q2, q3: b.q4, q4: b.q5, q5: b.q7, q6: b.q6, q7: b.q3, q8: b.q8, q9: b.q9, badge: b.badge, mail: b.mail }; })();
  // Intro: a simple house outline; a gold key slides into the door lock, turns once, and the doorway warms.
  var KEY_PATHS =
    '<path fill="url(#hkGold)" fill-rule="evenodd" d="M5.4 6.6h35v2.8h-35a1.4 1.4 0 0 1 0-2.8zM6 9.2h3.2v3.6H6zM11.2 9.2h2.6v2.6h-2.6zM40 5h3.4a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1H40zM51.4.6a7.4 7.4 0 1 1 0 14.8 7.4 7.4 0 0 1 0-14.8zm0 3.9a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z"/>' +
    '<path d="M7 7.3h32" stroke="#FFF6DC" stroke-opacity=".55" stroke-width=".6" stroke-linecap="round"/>';
  function buildUnlock(el) {
    if (!el) return;
    el.innerHTML =
      '<svg class="hk-art" viewBox="0 0 96 76" fill="none" aria-hidden="true">' +
        '<defs>' +
          '<linearGradient id="hkGold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F3DEA8"/><stop offset=".5" stop-color="#D4A962"/><stop offset="1" stop-color="#9C7434"/></linearGradient>' +
          '<radialGradient id="hkWarm" cx=".5" cy=".7" r=".8"><stop offset="0" stop-color="#FFE7B0"/><stop offset="1" stop-color="#D4A962" stop-opacity=".35"/></radialGradient>' +
          '<clipPath id="hkClip"><rect x="52.6" y="40" width="60" height="40"/></clipPath>' +
        '</defs>' +
        '<rect class="hk-glow" x="44" y="52" width="12" height="20" rx="1" fill="url(#hkWarm)"/>' +
        '<g stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">' +
          '<path class="hk-ln" pathLength="1" d="M6 36 37 10l31 26"/>' +
          '<path class="hk-ln" pathLength="1" d="M14 30v42h46V30"/>' +
          '<path class="hk-ln" pathLength="1" d="M44 72V52h12v20"/>' +
          '<path class="hk-ln" pathLength="1" d="M2 72h64"/>' +
        '</g>' +
        '<g clip-path="url(#hkClip)"><g transform="translate(52.6 55.8) scale(.78)">' +
          '<g class="hk-slide"><g class="hk-turn">' + KEY_PATHS + '</g></g>' +
        '</g></g>' +
      '</svg>';
    var art = el.firstChild;
    void art.getBoundingClientRect();
    art.classList.add('play');
  }

  // Photos from Katina's Canva set (1.jpg is the intro photo). Seller photos go in img/ with these names.
  var PHOTO_FILE = { q1: '2.jpg', q2: '3.jpg', q3: '4.jpg', q4: '5.jpg', q5: '6.jpg', q6: '7.jpg', q7: '8.jpg', q8: '9.jpg', q9: '10.jpg' };
  function photoSrc(id) { return 'img/' + PHOTO_FILE[id]; }
  var preloaded = {};
  function preloadPhoto(i) {
    var q = Q[i];
    if (!q || preloaded[q.id]) return;
    preloaded[q.id] = true;
    var im = new Image(); im.src = photoSrc(q.id);
  }
  // Where each photo's subject sits, so cropping keeps people in frame on phones and computers.
  // On wide screens the card sits on the side that keeps each photo's people in view.
  var PHOTO_CARD_RIGHT = ['q7', 'q9'];
  var PHOTO_FOCUS = { q1: '58% 35%', q2: '55% 55%', q3: '55% 30%', q4: '65% 22%', q5: '50% 60%', q6: '50% 55%', q7: '40% 35%', q8: '50% 55%', q9: '50% 40%' };

  function setArt(el, key) {
    if (!el || !ART[key]) return;
    el.innerHTML = SVG_OPEN + ART[key] + '</svg>';
    el.classList.remove('draw');
    void el.offsetWidth; // restart the draw-in animation
    el.classList.add('draw');
  }
  function replay(el, cls) {
    if (!el) return;
    el.classList.remove('enter-next', 'enter-back', 'enter-up', 'photo-in');
    void el.offsetWidth;
    el.classList.add(cls);
  }

  // Photos cross-fade: the next one fades in on top of the last, so the screen never goes blank.
  function setPhoto(id) {
    var box = $('q-photo');
    if (!box) return;
    var src = photoSrc(id);
    var current = box.querySelector('img.is-on');
    if (current && current.getAttribute('src') === src) return;
    var img = new Image();
    img.alt = '';
    img.decoding = 'async';
    img.style.objectPosition = PHOTO_FOCUS[id] || '50% 50%';
    var reveal = function () {
      box.appendChild(img);
      void img.offsetWidth;
      img.classList.add('is-on');
      box.querySelectorAll('img').forEach(function (old) {
        if (old !== img) { old.classList.remove('is-on'); setTimeout(function () { if (old.parentNode) old.parentNode.removeChild(old); }, 900); }
      });
    };
    img.onload = reveal;
    img.onerror = reveal;
    img.src = src;
  }

  // ---------------------------------------------------------------- questions
  function renderQuestion() {
    var q = Q[state.index];
    var n = state.index + 1;

    $('progress-text').textContent = 'Question ' + n + ' of ' + TOTAL;
    var bar = $('progress');
    bar.setAttribute('aria-valuenow', String(n));
    bar.setAttribute('aria-valuetext', 'Question ' + n + ' of ' + TOTAL);
    $('progress-fill').style.width = (n / TOTAL * 100).toFixed(2) + '%';

    setPhoto(q.id);
    preloadPhoto(state.index + 1); preloadPhoto(state.index + 2);
    $('view-question').classList.toggle('card-right', PHOTO_CARD_RIGHT.indexOf(q.id) !== -1);
    $('question-eyebrow').textContent = q.label;
    setArt($('question-art'), q.id);
    $('question-title').textContent = q.prompt;
    $('question-hint').textContent = q.multi ? 'Choose all that apply.' : '';
    clearQuestionError();

    var box = $('options');
    box.innerHTML = '';
    var saved = state.answers[q.id];
    q.options.forEach(function (opt, i) {
      var label = document.createElement('label');
      label.className = 'option' + (q.multi ? ' option-multi' : '');
      label.style.setProperty('--i', String(i));
      var input = document.createElement('input');
      input.type = q.multi ? 'checkbox' : 'radio';
      input.name = q.id;
      input.value = opt.id;
      if (q.multi ? (saved || []).indexOf(opt.id) !== -1 : saved === opt.id) input.checked = true;
      input.addEventListener('change', onOptionChange);
      var letter = document.createElement('span');
      letter.className = 'letter';
      letter.setAttribute('aria-hidden', 'true');
      letter.textContent = opt.id;
      var text = document.createElement('span');
      text.className = 'option-text';
      text.textContent = opt.text;
      label.appendChild(input);
      label.appendChild(letter);
      label.appendChild(text);
      box.appendChild(label);
    });

    $('next-btn').textContent = n === TOTAL ? 'See my report' : 'Next';
  }

  function onOptionChange() {
    var q = Q[state.index];
    var checked = Array.prototype.filter.call(
      $('options').querySelectorAll('input'), function (i) { return i.checked; }
    ).map(function (i) { return i.value; });
    if (q.multi) state.answers[q.id] = checked;
    else state.answers[q.id] = checked[0];
    clearQuestionError();
    if (!q.multi && checked.length) {
      // One question at a time: a single-choice answer moves on by itself after a short pause.
      var at = state.index;
      clearTimeout(advanceTimer);
      advanceTimer = setTimeout(function () {
        if (state.view === 'question' && state.index === at && currentAnswered()) advance();
      }, 480);
    }
  }
  var advanceTimer = null;

  function clearQuestionError() {
    $('question-error').textContent = '';
    $('question-fieldset').removeAttribute('aria-invalid');
  }

  function currentAnswered() {
    var q = Q[state.index];
    var v = state.answers[q.id];
    return q.multi ? Array.isArray(v) && v.length > 0 : typeof v === 'string';
  }

  var swapTimer = null;
  function goToQuestion(i, opts, dir) {
    clearTimeout(advanceTimer);
    clearTimeout(swapTimer);
    var card = $('q-card');
    var already = state.view === 'question' && !$('view-question').hidden;
    var finish = function () {
      state.index = i;
      show('question', Object.assign({ smooth: already }, opts || {}));
      renderQuestion();
      card.classList.remove('leave-next', 'leave-back');
      replay(card, dir === 'back' ? 'enter-back' : 'enter-next');
      focusEl($('question-title'));
      if (window.Track) window.Track.start();
      announce('Question ' + (i + 1) + ' of ' + TOTAL);
    };
    if (already && !reduceMotion) {
      card.classList.remove('enter-next', 'enter-back', 'enter-up');
      card.classList.add(dir === 'back' ? 'leave-back' : 'leave-next');
      setPhoto(Q[i].id);
      if (window.scrollY > 0) window.scrollTo({ top: 0, behavior: 'smooth' });
      swapTimer = setTimeout(finish, 220);
    } else {
      finish();
    }
  }

  function onNext(e) {
    e.preventDefault();
    if (!currentAnswered()) {
      var q = Q[state.index];
      $('question-error').textContent = q.multi ? 'Choose at least one answer to continue.' : 'Choose an answer to continue.';
      $('question-fieldset').setAttribute('aria-invalid', 'true');
      var first = $('options').querySelector('input');
      focusEl(first);
      return;
    }
    advance();
  }

  function advance() {
    clearTimeout(advanceTimer);
    if (window.Track) window.Track.question(state.index + 1);
    if (state.index < TOTAL - 1) goToQuestion(state.index + 1);
    else goToGate();
  }

  function onBack() {
    if (state.index === 0) { show('intro'); focusEl($('intro-title')); return; }
    goToQuestion(state.index - 1, null, 'back');
  }

  // ---------------------------------------------------------------- gate
  function goToGate(opts) {
    var v = A.validateAnswers(state.answers);
    if (!v.valid) { goToQuestion(firstUnanswered()); return; }
    state.report = A.buildReport(v.answers);
    if (!state.submissionId) state.submissionId = newId();
    show('gate', opts);
    if (window.Track) window.Track.complete();
    setArt($('gate-art'), 'badge');
    replay($('view-gate').querySelector('.q-card'), 'enter-up');
    focusEl($('gate-title'));
    maybeRenderTurnstile();
  }

  function firstUnanswered() {
    for (var i = 0; i < Q.length; i++) {
      var v = state.answers[Q[i].id];
      if (Q[i].multi ? !(Array.isArray(v) && v.length) : typeof v !== 'string') return i;
    }
    return 0;
  }

  var NAME_RE = /^[\p{L}\p{M}][\p{L}\p{M} '’.\-]{0,49}$/u;
  var EMAIL_RE = /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+\.[A-Za-z]{2,}$/;

  function validateLead() {
    var name = $('first-name').value.trim().replace(/\s+/g, ' ');
    var email = $('email').value.trim();
    var errs = [];
    setFieldError('first-name', '');
    setFieldError('email', '');
    if (!name) errs.push(['first-name', 'Enter your first name.']);
    else if (!NAME_RE.test(name)) errs.push(['first-name', 'Use letters only, up to 50 characters.']);
    if (!email) errs.push(['email', 'Enter your email address.']);
    else if (email.length > 254 || !EMAIL_RE.test(email)) errs.push(['email', 'Enter an email address like name@example.com.']);
    errs.forEach(function (e) { setFieldError(e[0], e[1]); });
    return { ok: errs.length === 0, errs: errs, name: name, email: email };
  }

  function setFieldError(id, msg) {
    var input = $(id);
    $(id + '-error').textContent = msg;
    if (msg) input.setAttribute('aria-invalid', 'true');
    else input.removeAttribute('aria-invalid');
  }

  function showFormSummary(errs) {
    var box = $('form-summary');
    if (!errs || !errs.length) { box.hidden = true; box.innerHTML = ''; return; }
    box.innerHTML = '';
    var p = document.createElement('p');
    p.style.margin = '0';
    p.textContent = errs.length === 1 ? 'Fix this to get your report:' : 'Fix these to get your report:';
    var ul = document.createElement('ul');
    errs.forEach(function (e) {
      var li = document.createElement('li');
      var a = document.createElement('a');
      a.href = '#' + e[0];
      a.textContent = e[1];
      a.addEventListener('click', function (ev) { ev.preventDefault(); focusEl($(e[0])); });
      li.appendChild(a);
      ul.appendChild(li);
    });
    box.appendChild(p);
    box.appendChild(ul);
    box.hidden = false;
  }

  function onSubmitLead(e) {
    e.preventDefault();
    if (state.submitting) return;
    var v = validateLead();
    if (!v.ok) { showFormSummary(v.errs); focusEl($(v.errs[0][0])); return; }
    showFormSummary(null);

    if (cfg.TURNSTILE_SITE_KEY && !state.turnstileToken) {
      showFormSummary([['turnstile', 'Complete the quick check above the button, then try again.']]);
      return;
    }

    state.lastPayload = {
      submissionId: state.submissionId,
      firstName: (state.lastName = v.name),
      email: v.email,
      answers: A.validateAnswers(state.answers).answers,
      marketingConsent: $('consent').checked === true,
      consentText: $('consent').nextElementSibling.textContent.trim(),
      company: $('company').value, // honeypot
      elapsedMs: Date.now() - state.startedAt,
      turnstileToken: state.turnstileToken,
      clientVersion: A.VERSION
    };

    if (!endpointConfigured) {
      showResult('test');
      return;
    }
    send();
  }

  function send() {
    state.submitting = true;
    $('submit-btn').disabled = true;
    $('retry-btn').disabled = true;
    show('sending', { replace: true });
    focusEl($('sending-title'));

    var ctrl = window.AbortController ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, REQUEST_TIMEOUT_MS);

    fetch(cfg.ENDPOINT_URL.trim(), {
      method: 'POST',
      // text/plain avoids a CORS preflight, which Apps Script cannot answer.
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(state.lastPayload),
      redirect: 'follow',
      signal: ctrl ? ctrl.signal : undefined
    })
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      })
      .then(function (data) {
        clearTimeout(timer);
        handleResponse(data || {});
      })
      .catch(function (err) {
        clearTimeout(timer);
        handleFailure(err && err.name === 'AbortError' ? 'timeout' : 'network');
      })
      .then(function () {
        state.submitting = false;
        $('submit-btn').disabled = false;
        $('retry-btn').disabled = false;
      });
  }

  function handleResponse(data) {
    if (data.ok === true) {
      showDone();
      return;
    }
    switch (data.code) {
      case 'invalid':
        show('gate', { replace: true });
        showFormSummary([['email', data.message || 'Check your name and email, then try again.']]);
        focusEl($('form-summary'));
        return;
      case 'not_configured':
        showResult('server-not-configured');
        return;
      case 'verification_failed':
        resetTurnstile();
        show('gate', { replace: true });
        showFormSummary([['turnstile', 'The quick check expired. Complete it again, then resend.']]);
        focusEl($('form-summary'));
        return;
      default:
        handleFailure(data.code || 'server');
    }
  }

  var FAILURE_TEXT = {
    timeout: 'The request took too long. Check your connection, then try again.',
    network: "The report could not reach the server. Check your connection, then try again.",
    rate_limited: 'A lot of reports went out in the last hour. Wait a few minutes, then try again.',
    quota: "Today's email limit was reached. Try again later today or tomorrow.",
    server: 'Something went wrong on the server. Try again in a minute.'
  };

  function handleFailure(code) {
    state.failures += 1;
    $('error-message').textContent = (FAILURE_TEXT[code] || FAILURE_TEXT.server) +
      ' Your answers are saved on this page, so you will not need to start over.';
    var limit = Number(cfg.RESULTS_ON_SCREEN_AFTER_FAILURES) || 2;
    var alt = $('schedule-instead');
    alt.hidden = !(state.failures >= limit && schedulingConfigured);
    if (schedulingConfigured) alt.href = cfg.SCHEDULING_URL.trim();
    show('error', { replace: true });
    focusEl($('error-title'));
  }

  // ---------------------------------------------------------------- results
  function para(text, cls) {
    var p = document.createElement('p');
    if (cls) p.className = cls;
    p.textContent = text;
    return p;
  }

  function renderCta(slot, supportEl) {
    supportEl.textContent = A.CTA.support;
    slot.innerHTML = '';
    if (schedulingConfigured) {
      var a = document.createElement('a');
      a.className = 'btn btn-cta';
      a.href = cfg.SCHEDULING_URL.trim();
      a.target = '_blank';
      a.rel = 'noopener';
      a.textContent = A.CTA.label;
      var srNew = document.createElement('span');
      srNew.className = 'sr-only';
      srNew.textContent = ' (opens in a new tab)';
      a.appendChild(srNew);
      slot.appendChild(a);
    } else {
      var box = document.createElement('div');
      box.className = 'cta-missing';
      var st = document.createElement('strong');
      st.textContent = A.CTA.label;
      box.appendChild(st);
      box.appendChild(document.createTextNode('Scheduling link not configured. Set SCHEDULING_URL in js/config.js.'));
      slot.appendChild(box);
    }
  }

  // Live submissions: confirmation and scheduling button only. Results arrive by email.
  function showDone() {
    var nm = $('done-name'); if (nm) nm.textContent = state.lastName ? ', ' + state.lastName : '';
    renderCta($('done-cta-slot'), $('done-cta-support'));
    show('done', { replace: true });
    if (window.Track) window.Track.lead();
    setArt($('done-art'), 'mail');
    focusEl($('done-title'));
  }

  // Test mode / server not configured only: results on screen for checking your work.
  function showResult(mode) {
    var r = state.report;
    var status = $('delivery-status');
    status.innerHTML = '';
    status.className = 'delivery';
    if (mode === 'sent') {
      status.appendChild(para('Your Should I Sell? report is on its way. Check your inbox for your results and recommended next steps.'));
      status.appendChild(para("If it does not arrive in a few minutes, check your spam or promotions folder.", 'fine'));
    } else if (mode === 'test') {
      status.classList.add('is-warning');
      status.appendChild(para('Test mode: email delivery is not connected yet. No email was sent and no lead was recorded. Your results are below.'));
    } else if (mode === 'server-not-configured') {
      status.classList.add('is-warning');
      status.appendChild(para('Email delivery is not set up on the server yet, so no email was sent. Your results are below.'));
    }

    $('result-name').textContent = r.pathwayName;
    $('result-explanation').textContent = r.explanation;

    var notes = $('result-notes');
    notes.innerHTML = '';
    r.notes.forEach(function (n) { notes.appendChild(para(n, 'note')); });

    var ol = $('result-steps');
    ol.innerHTML = '';
    r.steps.forEach(function (s) {
      var li = document.createElement('li');
      var h = document.createElement('h4');
      h.textContent = s.title;
      li.appendChild(h);
      li.appendChild(para(s.body));
      ol.appendChild(li);
    });

    $('concern-answer').textContent = r.concern.answer;
    $('concern-guidance').textContent = r.concern.guidance;
    $('help-answer').textContent = r.help.answer;
    $('help-guidance').textContent = r.help.guidance;

    $('cta-support').textContent = r.cta.support;
    var slot = $('cta-slot');
    slot.innerHTML = '';
    if (schedulingConfigured) {
      var a = document.createElement('a');
      a.className = 'btn btn-cta';
      a.href = cfg.SCHEDULING_URL.trim();
      a.target = '_blank';
      a.rel = 'noopener';
      a.textContent = r.cta.label;
      var srNew = document.createElement('span');
      srNew.className = 'sr-only';
      srNew.textContent = ' (opens in a new tab)';
      a.appendChild(srNew);
      slot.appendChild(a);
    } else {
      var box = document.createElement('div');
      box.className = 'cta-missing';
      var st = document.createElement('strong');
      st.textContent = r.cta.label;
      box.appendChild(st);
      box.appendChild(document.createTextNode('Scheduling link not configured. Set SCHEDULING_URL in js/config.js.'));
      slot.appendChild(box);
    }

    $('result-disclaimer').textContent = r.disclaimer;

    show('result', { replace: true });
    focusEl(status.childNodes.length ? status : $('result-name'));
  }

  // ---------------------------------------------------------------- turnstile (optional)
  var turnstileWidget = null;
  function maybeRenderTurnstile() {
    if (!cfg.TURNSTILE_SITE_KEY || turnstileWidget !== null) return;
    var box = $('turnstile');
    box.hidden = false;
    window.__onTurnstileLoad = function () {
      turnstileWidget = window.turnstile.render(box, {
        sitekey: cfg.TURNSTILE_SITE_KEY,
        callback: function (t) { state.turnstileToken = t; },
        'expired-callback': function () { state.turnstileToken = ''; },
        'error-callback': function () { state.turnstileToken = ''; }
      });
    };
    var s = document.createElement('script');
    s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?onload=__onTurnstileLoad&render=explicit';
    s.async = true;
    document.head.appendChild(s);
  }
  function resetTurnstile() {
    state.turnstileToken = '';
    if (window.turnstile && turnstileWidget !== null) window.turnstile.reset(turnstileWidget);
  }

  // ---------------------------------------------------------------- wiring
  function start() {
    state.answers = {};
    state.startedAt = Date.now();
    state.submissionId = '';
    state.failures = 0;
    state.report = null;
    $('lead-form').reset();
    showFormSummary(null);
    goToQuestion(0);
  }

  $('start-btn').addEventListener('click', start);
  $('question-form').addEventListener('submit', onNext);
  $('back-btn').addEventListener('click', onBack);
  $('lead-form').addEventListener('submit', onSubmitLead);
  $('edit-answers-btn').addEventListener('click', function () { goToQuestion(TOTAL - 1); });
  if ($('done-edit-btn')) $('done-edit-btn').addEventListener('click', function () { state.submissionId = ''; state.failures = 0; state.startedAt = Date.now(); goToQuestion(0); });
  $('retry-btn').addEventListener('click', function () { if (!state.submitting) send(); });
    $('restart-btn').addEventListener('click', function () { show('intro'); focusEl($('intro-title')); });

  // Keyboard: press A-E to pick an answer, as on Typeform.
  document.addEventListener('keydown', function (e) {
    if (state.view !== 'question' || e.ctrlKey || e.metaKey || e.altKey) return;
    var t = e.target;
    if (t && ((t.tagName === 'INPUT' && t.type === 'text') || t.tagName === 'TEXTAREA')) return;
    var k = (e.key || '').toUpperCase();
    if (!/^[A-E]$/.test(k)) return;
    var input = $('options').querySelector('input[value="' + k + '"]');
    if (!input) return;
    e.preventDefault();
    if (input.type === 'checkbox') input.checked = !input.checked;
    else input.checked = true;
    input.dispatchEvent(new Event('change', { bubbles: true }));
    focusEl(input);
  });

  // Browser back button moves through the quiz instead of leaving the page.
  window.addEventListener('popstate', function (e) {
    var st = e.state;
    if (state.view === 'sending' || state.view === 'result' || state.view === 'done') {
      history.pushState({ view: state.view, index: state.index }, '');
      return;
    }
    if (!st) return;
    if (st.view === 'question') { state.index = st.index; show('question', { fromHistory: true }); renderQuestion(); focusEl($('question-title')); }
    else if (st.view === 'gate' && A.validateAnswers(state.answers).valid) goToGate({ fromHistory: true });
    else if (st.view === 'intro') { show('intro', { fromHistory: true }); }
  });

  applyConfigText();
  showTestBanner();
  buildUnlock($('intro-art'));
  // Load the first photos in the background; the rest load a step ahead as the visitor goes.
  window.addEventListener('load', function () {
    preloadPhoto(0); preloadPhoto(1);
  });
  history.replaceState({ view: 'intro', index: 0 }, '');
})();
