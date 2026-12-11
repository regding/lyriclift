/*
 * Browser smoke tests — requires jsdom (kept out of the project on purpose).
 *
 *   npm install jsdom            # in a scratch folder
 *   NODE_PATH=/path/to/node_modules node tests/dom.js
 *
 * Without jsdom the file exits 0 with a notice, so `npm test` stays green.
 */
'use strict';

var fs = require('node:fs');
var path = require('node:path');
var assert = require('node:assert');

var JSDOM;
try {
  JSDOM = require('jsdom').JSDOM;
} catch (error) {
  console.log('jsdom is not installed — skipping DOM smoke tests.');
  process.exit(0);
}

var ROOT = path.join(__dirname, '..');

var passed = 0;
var failed = 0;

function test(name, fn) {
  try {
    fn();
    passed += 1;
    console.log('  \u2713 ' + name);
  } catch (error) {
    failed += 1;
    console.error('  \u2717 ' + name);
    console.error('    ' + (error && error.stack ? error.stack.split('\n').slice(0, 4).join('\n    ') : error));
  }
}

function group(name) {
  console.log('\n' + name);
}

function boot(options) {
  options = options || {};
  var html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  var dom = new JSDOM(html, {
    runScripts: 'outside-only',
    url: 'https://lyriclift.test/',
    pretendToBeVisual: true
  });
  var window = dom.window;
  window.scrollTo = function () {};
  window.HTMLElement.prototype.scrollIntoView = function () {};
  window.confirm = function () { return true; };

  if (options.storage) {
    Object.keys(options.storage).forEach(function (key) {
      window.localStorage.setItem(key, options.storage[key]);
    });
  }

  ['js/content.js', 'js/core.js', 'js/app.js'].forEach(function (file) {
    window.eval(fs.readFileSync(path.join(ROOT, file), 'utf8'));
  });

  return {
    dom: dom,
    window: window,
    document: window.document,
    api: window.LyricLift,
    click: function (selector) {
      var node = window.document.querySelector(selector);
      assert.ok(node, 'missing element: ' + selector);
      node.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true }));
      return node;
    },
    key: function (key) {
      window.document.dispatchEvent(new window.KeyboardEvent('keydown', { key: key, bubbles: true, cancelable: true }));
    }
  };
}

function solveCurrent(env) {
  var api = env.api;
  var view = api.getView();
  var q = view.session.questions[view.index];
  if (q.type === 'order') {
    var used = {};
    q.answer.forEach(function (word) {
      var index = q.tokens.findIndex(function (token, i) {
        return token === word && !used[i];
      });
      assert.ok(index >= 0, 'could not find token for ' + word);
      used[index] = true;
      env.click('[data-token="' + index + '"]');
    });
  } else {
    var answerIndex = q.choices.indexOf(q.answer);
    assert.ok(answerIndex >= 0, 'answer missing from choices');
    env.click('[data-choice="' + answerIndex + '"]');
  }
  assert.strictEqual(env.api.getView().phase, 'feedback', 'feedback should appear after answering');
}

function finishSession(env) {
  var guard = 0;
  while (env.api.getView().screen === 'game' && guard < 40) {
    solveCurrent(env);
    env.click('[data-action="next"]');
    guard += 1;
  }
  assert.ok(guard < 40, 'session did not end');
}

/* ---------------------------------------------------------------------- */

group('home');

test('renders the pitch, all songs and the licensing notice', function () {
  var env = boot();
  var text = env.document.body.textContent;
  assert.ok(text.indexOf('LyricLift') >= 0);
  assert.ok(text.indexOf('把歌词') >= 0);
  assert.strictEqual(env.document.querySelectorAll('[data-action="play"]').length, 9);
  assert.ok(env.document.querySelector('[data-action="mix"]'));
  assert.ok(text.indexOf('公有领域') >= 0);
  assert.strictEqual(env.document.querySelectorAll('.how-card').length, 4);
});

test('a song card opens a ten-question round', function () {
  var env = boot();
  env.click('[data-song="amazing-grace"]');
  var view = env.api.getView();
  assert.strictEqual(view.screen, 'game');
  assert.strictEqual(view.session.mode, 'song');
  assert.strictEqual(view.session.questions.length, 10);
  assert.strictEqual(env.document.querySelectorAll('.heart.on').length, 3);
  assert.ok(env.document.querySelector('.progress'));
  assert.ok(env.document.querySelector('.type-chip'));
  assert.strictEqual(env.document.querySelector('.round-count').textContent.trim(), '1 / 10');
});

test('corrupt saved state does not break the home screen', function () {
  var env = boot({ storage: { 'lyriclift.state.v1': 'not json at all' } });
  assert.ok(env.document.querySelector('.hero h1'));
  assert.strictEqual(env.api.state.missed.length, 0);
});

/* ---------------------------------------------------------------------- */

group('playing');

test('a perfect round scores, stars and persists', function () {
  var env = boot();
  env.click('[data-song="neon-rain"]');
  finishSession(env);

  var view = env.api.getView();
  assert.strictEqual(view.screen, 'results');
  assert.strictEqual(view.result.correct, 10);
  assert.strictEqual(view.result.stars, 3);
  assert.ok(view.result.score >= 160, 'expected a big score, got ' + view.result.score);
  assert.strictEqual(env.api.state.songs['neon-rain'].stars, 3);
  assert.strictEqual(env.api.state.songs['neon-rain'].best, view.result.score);
  assert.strictEqual(env.document.querySelectorAll('.stars-big .star.lit').length, 3);

  var saved = JSON.parse(env.window.localStorage.getItem('lyriclift.state.v1'));
  assert.strictEqual(saved.songs['neon-rain'].stars, 3);
});

test('a wrong answer costs a heart and records the word', function () {
  var env = boot();
  env.click('[data-song="scarborough-fair"]');
  var view = env.api.getView();
  var q = view.session.questions[0];
  var wrong = (q.choices.indexOf(q.answer) + 1) % q.choices.length;

  env.click('[data-choice="' + wrong + '"]');
  assert.strictEqual(env.api.getView().hearts, 2);
  assert.strictEqual(env.document.querySelectorAll('.heart.on').length, 2);
  assert.ok(env.document.querySelector('.feedback.bad'));
  assert.ok(env.document.querySelector('.choice.correct'), 'the right answer should be highlighted');
  assert.ok(env.api.state.missed.some(function (entry) { return entry.word === q.word; }), 'word should be in the notebook');

  env.click('[data-action="next"]');
  assert.strictEqual(env.api.getView().index, 1);
});

test('keyboard shortcuts answer and advance', function () {
  var env = boot();
  env.click('[data-song="the-water-is-wide"]');
  var q = env.api.getView().session.questions[0];
  env.key(String(q.choices.indexOf(q.answer) + 1));
  assert.strictEqual(env.api.getView().phase, 'feedback');
  env.key('Enter');
  assert.strictEqual(env.api.getView().index, 1);
});

test('losing all three hearts ends the round early', function () {
  var env = boot();
  env.click('[data-song="paper-boat"]');
  var guard = 0;
  while (env.api.getView().hearts > 0 && guard < 10) {
    var view = env.api.getView();
    var q = view.session.questions[view.index];
    if (q.type === 'order') {
      solveCurrent(env);
    } else {
      var wrong = (q.choices.indexOf(q.answer) + 1) % q.choices.length;
      env.click('[data-choice="' + wrong + '"]');
    }
    env.click('[data-action="next"]');
    guard += 1;
  }
  var finalView = env.api.getView();
  assert.strictEqual(finalView.screen, 'results');
  assert.strictEqual(finalView.result.failed, true);
  assert.ok(finalView.result.stars <= 2);
});

/* ---------------------------------------------------------------------- */

group('modes');

test('review mode retires a word once it is answered correctly', function () {
  var env = boot();
  env.click('[data-song="small-town-morning"]');
  var q = env.api.getView().session.questions[0];
  var wrong = (q.choices.indexOf(q.answer) + 1) % q.choices.length;
  env.click('[data-choice="' + wrong + '"]');
  env.click('[data-action="next"]');
  env.api.home();

  assert.ok(env.api.state.missed.length >= 1);
  env.click('[data-action="review"]');
  var review = env.api.getView();
  assert.strictEqual(review.session.mode, 'review');
  assert.ok(review.session.questions.length >= 2);

  var word = review.session.questions[0].word;
  solveCurrent(env);
  assert.ok(!env.api.state.missed.some(function (entry) { return entry.word === word; }), word + ' should be retired');
});

test('mix mode pulls questions from many songs', function () {
  var env = boot();
  env.click('[data-action="mix"]');
  var view = env.api.getView();
  assert.strictEqual(view.session.mode, 'mix');
  assert.strictEqual(view.session.questions.length, 12);
  var songs = new Set(view.session.questions.map(function (q) { return q.songId; }));
  assert.ok(songs.size >= 5);
});

test('hint reveals the Chinese translation on demand', function () {
  var env = boot();
  env.click('[data-song="amazing-grace"]');
  var q = env.api.getView().session.questions[0];
  assert.strictEqual(q.type, 'gap');
  assert.ok(!env.document.querySelector('.translation'), 'translation should start hidden');
  env.click('[data-action="hint"]');
  var translation = env.document.querySelector('.translation');
  assert.ok(translation);
  assert.strictEqual(translation.textContent.trim(), q.zh);
});

test('order mode lets you take a word back before checking', function () {
  var env = boot();
  env.click('[data-song="auld-lang-syne"]');
  var guard = 0;
  while (guard < 10) {
    var q = env.api.getView().session.questions[env.api.getView().index];
    if (q.type === 'order') break;
    solveCurrent(env);
    env.click('[data-action="next"]');
    guard += 1;
  }
  assert.strictEqual(env.api.getView().session.questions[env.api.getView().index].type, 'order');
  env.click('[data-token="0"]');
  assert.strictEqual(env.document.querySelectorAll('.slot.filled').length, 1);
  assert.strictEqual(env.document.querySelectorAll('.token.used').length, 1);
  env.click('[data-action="undo"]');
  assert.strictEqual(env.document.querySelectorAll('.slot.filled').length, 0);
  assert.strictEqual(env.document.querySelectorAll('.token.used').length, 0);
});

test('returning home cancels the round cleanly', function () {
  var env = boot();
  env.click('[data-song="oh-susanna"]');
  env.click('[data-action="quit"]');
  assert.strictEqual(env.api.getView().screen, 'home');
  assert.ok(env.document.querySelector('.hero h1'));
});

/* ---------------------------------------------------------------------- */

console.log('\n' + passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
