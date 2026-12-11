/*
 * Core tests — plain Node, no dependencies.
 *   node tests/run.js
 */
'use strict';

var assert = require('node:assert');
var path = require('node:path');

var data = require(path.join(__dirname, '..', 'js', 'content.js'));
var Core = require(path.join(__dirname, '..', 'js', 'core.js'));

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
    console.error('    ' + (error && error.message ? error.message : error));
  }
}

function group(name) {
  console.log('\n' + name);
}

var songs = data.songs;
var vocab = data.vocab;

/* ---------------------------------------------------------------------- */

group('content pack');

test('content passes integrity checks', function () {
  assert.deepStrictEqual(Core.validateContent(data), []);
});

test('nine songs and at least fifty lyric lines', function () {
  assert.ok(songs.length >= 9, 'expected at least 9 songs, got ' + songs.length);
  var lines = songs.reduce(function (n, song) { return n + song.lines.length; }, 0);
  assert.ok(lines >= 50, 'expected at least 50 lines, got ' + lines);
});

test('song ids are unique', function () {
  var ids = songs.map(function (song) { return song.id; });
  assert.strictEqual(new Set(ids).size, ids.length);
});

test('every song declares a legal source', function () {
  songs.forEach(function (song) {
    assert.ok(
      song.source === 'public-domain' || song.source === 'original',
      song.id + ' has source ' + song.source
    );
  });
});

test('every target word is defined and appears in its line', function () {
  songs.forEach(function (song) {
    song.lines.forEach(function (line) {
      if (!line.word) return;
      assert.ok(vocab[line.word], song.id + ': missing vocab for ' + line.word);
      assert.ok(Core.splitAtWord(line.text, line.word), song.id + ': ' + line.word + ' not in line');
    });
  });
});

test('every line has a Chinese translation', function () {
  songs.forEach(function (song) {
    song.lines.forEach(function (line) {
      assert.ok(line.zh && line.zh.length > 1, song.id + ': missing translation');
    });
  });
});

test('target words are unique across the whole pack', function () {
  var owners = {};
  songs.forEach(function (song) {
    song.lines.forEach(function (line) {
      if (!line.word) return;
      assert.ok(!owners[line.word], line.word + ' appears twice');
      owners[line.word] = song.id;
    });
  });
  assert.strictEqual(Object.keys(owners).length, Object.keys(vocab).length);
});

/* ---------------------------------------------------------------------- */

group('question generation');

function sessionFor(song, seed) {
  return Core.buildSongSession(song, vocab, { size: 10, rand: Core.makeRng(seed) });
}

test('a song session contains ten unique questions', function () {
  songs.forEach(function (song) {
    var session = sessionFor(song, 7);
    assert.strictEqual(session.questions.length, 10, song.id + ' produced ' + session.questions.length);
    var ids = session.questions.map(function (q) { return q.id; });
    assert.strictEqual(new Set(ids).size, ids.length, song.id + ' repeated a question');
  });
});

test('the same seed produces the same session', function () {
  var a = sessionFor(songs[0], 1234);
  var b = sessionFor(songs[0], 1234);
  assert.deepStrictEqual(
    a.questions.map(function (q) { return q.id; }),
    b.questions.map(function (q) { return q.id; })
  );
});

test('gap questions hide exactly one word and offer four choices', function () {
  songs.forEach(function (song) {
    sessionFor(song, 11).questions.forEach(function (q) {
      if (q.type !== 'gap') return;
      assert.strictEqual(q.before + q.match + q.after, q.text, 'gap split must rebuild the line');
      assert.strictEqual(q.match.toLowerCase(), q.answer.toLowerCase());
      assert.strictEqual(q.choices.length, 4);
      assert.strictEqual(new Set(q.choices).size, 4);
      assert.ok(q.choices.indexOf(q.answer) >= 0);
      assert.ok(q.answer.length > 0);
    });
  });
});

test('meaning questions offer four unique Chinese definitions', function () {
  songs.forEach(function (song) {
    sessionFor(song, 12).questions.forEach(function (q) {
      if (q.type !== 'meaning') return;
      assert.strictEqual(q.choices.length, 4);
      assert.strictEqual(new Set(q.choices).size, 4);
      assert.ok(q.choices.indexOf(q.answer) >= 0);
      assert.strictEqual(q.answer, vocab[q.word].zh);
    });
  });
});

test('order questions scramble the exact line', function () {
  songs.forEach(function (song) {
    sessionFor(song, 13).questions.forEach(function (q) {
      if (q.type !== 'order') return;
      assert.deepStrictEqual(q.answer, Core.tokensFor(q.text));
      assert.deepStrictEqual(q.tokens.slice().sort(), q.answer.slice().sort());
      assert.ok(q.tokens.length >= 3);
      assert.ok(!Core.sameOrder(q.tokens, q.answer), 'tokens should start scrambled');
    });
  });
});

test('listen questions always include the spoken line', function () {
  songs.forEach(function (song) {
    sessionFor(song, 14).questions.forEach(function (q) {
      if (q.type !== 'listen') return;
      assert.strictEqual(q.choices.length, 3);
      assert.strictEqual(new Set(q.choices).size, 3);
      assert.ok(q.choices.indexOf(q.answer) >= 0);
      assert.strictEqual(q.answer, q.text);
    });
  });
});

test('every session mixes the four activity types', function () {
  songs.forEach(function (song) {
    var types = new Set(sessionFor(song, 21).questions.map(function (q) { return q.type; }));
    ['gap', 'meaning', 'order', 'listen'].forEach(function (type) {
      assert.ok(types.has(type), song.id + ' never asked a ' + type + ' question');
    });
  });
});

test('mix session draws from many songs', function () {
  var session = Core.buildMixSession(songs, vocab, { size: 12, rand: Core.makeRng(99) });
  assert.strictEqual(session.questions.length, 12);
  var songIds = new Set(session.questions.map(function (q) { return q.songId; }));
  assert.ok(songIds.size >= 5, 'only ' + songIds.size + ' songs appeared');
});

test('review session only covers missed words', function () {
  var missed = [
    { word: 'grace', songId: 'amazing-grace', times: 1 },
    { word: 'banjo', songId: 'oh-susanna', times: 2 }
  ];
  var session = Core.buildReviewSession(missed, Core.buildSongIndex(songs), vocab, { size: 10, rand: Core.makeRng(3) });
  assert.ok(session.questions.length >= 4);
  session.questions.forEach(function (q) {
    assert.ok(['grace', 'banjo'].indexOf(q.word) >= 0, q.word + ' is not in the review list');
    assert.ok(q.type === 'gap' || q.type === 'meaning');
  });
});

test('review session ignores stale words', function () {
  var session = Core.buildReviewSession(
    [{ word: 'not-a-word', songId: 'missing-song' }],
    Core.buildSongIndex(songs),
    vocab,
    { size: 10, rand: Core.makeRng(4) }
  );
  assert.strictEqual(session.questions.length, 0);
});

/* ---------------------------------------------------------------------- */

group('scoring');

test('points grow with the streak, capped at 20', function () {
  assert.strictEqual(Core.scoreFor(0), 10);
  assert.strictEqual(Core.scoreFor(1), 12);
  assert.strictEqual(Core.scoreFor(5), 20);
  assert.strictEqual(Core.scoreFor(99), 20);
});

test('star boundaries match the rules', function () {
  assert.strictEqual(Core.starsFor(9, 10, 2), 3);
  assert.strictEqual(Core.starsFor(9, 10, 0), 2, 'losing all hearts caps at two stars');
  assert.strictEqual(Core.starsFor(7, 10, 3), 2);
  assert.strictEqual(Core.starsFor(4, 10, 3), 1);
  assert.strictEqual(Core.starsFor(3, 10, 3), 0);
  assert.strictEqual(Core.starsFor(0, 0, 3), 0);
});

/* ---------------------------------------------------------------------- */

group('persistence');

function memoryStorage() {
  var store = {};
  return {
    getItem: function (key) { return Object.prototype.hasOwnProperty.call(store, key) ? store[key] : null; },
    setItem: function (key, value) { store[key] = String(value); },
    removeItem: function (key) { delete store[key]; },
    dump: function () { return store; }
  };
}

test('state round-trips through storage', function () {
  var storage = memoryStorage();
  var state = Core.emptyState();
  state.songs['neon-rain'] = { plays: 2, best: 140, stars: 3 };
  Core.addMissed(state, 'smear', 'neon-rain');
  assert.strictEqual(Core.saveState(storage, state), true);
  var loaded = Core.loadState(storage);
  assert.deepStrictEqual(loaded, state);
});

test('corrupt storage falls back to a clean state', function () {
  var storage = memoryStorage();
  storage.setItem('lyriclift.state.v1', '{oops');
  assert.deepStrictEqual(Core.loadState(storage), Core.emptyState());
});

test('normalize rejects junk and clamps values', function () {
  var normalized = Core.normalizeState({
    songs: {
      a: { plays: -4, best: '90', stars: 9 },
      b: 'nope'
    },
    missed: [{ word: 'grace', songId: 'a' }, { word: 'grace' }, { word: '' }, 'junk'],
    settings: { tts: 'yes' },
    stats: { played: 2, answered: 'x', correct: 1 }
  });
  assert.deepStrictEqual(normalized.songs.a, { plays: 0, best: 90, stars: 3 });
  assert.strictEqual(normalized.songs.b, undefined);
  assert.strictEqual(normalized.missed.length, 1);
  assert.strictEqual(normalized.settings.tts, true);
  assert.strictEqual(normalized.stats.played, 2);
  assert.strictEqual(normalized.stats.correct, 1);
  assert.strictEqual(normalized.stats.answered, 0);
});

test('recording a result keeps the best score and stars', function () {
  var state = Core.emptyState();
  Core.recordResult(state, 'neon-rain', { score: 80, stars: 1, answered: 10, correct: 5 });
  Core.recordResult(state, 'neon-rain', { score: 60, stars: 2, answered: 10, correct: 8 });
  assert.deepStrictEqual(state.songs['neon-rain'], { plays: 2, best: 80, stars: 2 });
  assert.strictEqual(state.stats.played, 2);
  assert.strictEqual(state.stats.answered, 20);
  assert.strictEqual(state.stats.correct, 13);
});

test('missed words are deduped, counted and removable', function () {
  var state = Core.emptyState();
  Core.addMissed(state, 'grace', 'amazing-grace');
  Core.addMissed(state, 'grace', 'amazing-grace');
  Core.addMissed(state, 'banjo', 'oh-susanna');
  assert.strictEqual(state.missed.length, 2);
  assert.strictEqual(state.missed[0].times, 2);
  Core.removeMissed(state, 'grace');
  assert.deepStrictEqual(state.missed.map(function (e) { return e.word; }), ['banjo']);
  Core.clearMissed(state);
  assert.strictEqual(state.missed.length, 0);
});

test('missed list is capped so storage cannot grow forever', function () {
  var state = Core.emptyState();
  for (var i = 0; i < 80; i++) Core.addMissed(state, 'word' + i, 'x');
  assert.strictEqual(state.missed.length, 60);
  assert.strictEqual(state.missed[0].word, 'word20');
});

/* ---------------------------------------------------------------------- */

console.log('\n' + passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
