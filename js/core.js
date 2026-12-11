/*
 * LyricLift core — pure game logic, no DOM, no dependencies.
 * Runs in the browser (window.LyricLiftCore) and in Node (module.exports)
 * so the same rules can be unit-tested.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.LyricLiftCore = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  /* ---------- randomness ---------- */

  function makeRng(seed) {
    var state = (seed >>> 0) || 0x9e3779b9;
    return function () {
      state = (state + 0x6d2b79f5) >>> 0;
      var t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function shuffle(list, rand) {
    var out = list.slice();
    var i, j, tmp;
    for (i = out.length - 1; i > 0; i--) {
      j = Math.floor(rand() * (i + 1));
      tmp = out[i];
      out[i] = out[j];
      out[j] = tmp;
    }
    return out;
  }

  function pickOne(list, rand) {
    return list[Math.floor(rand() * list.length)];
  }

  function sameOrder(a, b) {
    if (a.length !== b.length) return false;
    for (var i = 0; i < a.length; i++) {
      if (a[i] !== b[i]) return false;
    }
    return true;
  }

  function tokensFor(text) {
    return text.split(/\s+/).filter(function (part) { return part.length > 0; });
  }

  function escapeRegExp(text) {
    return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  /** Split a line around a whole-word match so the UI can style the blank. */
  function splitAtWord(text, word) {
    var re = new RegExp('\\b' + escapeRegExp(word) + '\\b', 'i');
    var match = re.exec(text);
    if (!match) return null;
    return {
      before: text.slice(0, match.index),
      match: match[0],
      after: text.slice(match.index + match[0].length)
    };
  }

  /* ---------- question generation ---------- */

  function uniqueWords(song) {
    var seen = {};
    var out = [];
    song.lines.forEach(function (line) {
      if (line.word && !seen[line.word]) {
        seen[line.word] = true;
        out.push(line.word);
      }
    });
    return out;
  }

  function gapChoices(word, vocab, rand) {
    var entry = vocab[word];
    var pool = Object.keys(vocab).filter(function (key) {
      return key !== word && vocab[key].pos === entry.pos;
    });
    if (pool.length < 3) {
      pool = Object.keys(vocab).filter(function (key) { return key !== word; });
    }
    return shuffle([word].concat(shuffle(pool, rand).slice(0, 3)), rand);
  }

  function meaningChoices(word, vocab, rand) {
    var answer = vocab[word].zh;
    var pool = Object.keys(vocab).filter(function (key) {
      return key !== word && vocab[key].zh !== answer;
    });
    var samePos = pool.filter(function (key) { return vocab[key].pos === vocab[word].pos; });
    var source = samePos.length >= 3 ? samePos : pool;
    var picked = shuffle(source, rand).slice(0, 3).map(function (key) { return vocab[key].zh; });
    return shuffle([answer].concat(picked), rand);
  }

  function makeGapQuestion(song, lineIndex, vocab, rand, seq) {
    var line = song.lines[lineIndex];
    var parts = splitAtWord(line.text, line.word);
    if (!parts) return null;
    return {
      type: 'gap',
      id: song.id + ':gap:' + lineIndex + ':' + seq,
      songId: song.id,
      lineIndex: lineIndex,
      word: line.word,
      text: line.text,
      zh: line.zh,
      before: parts.before,
      match: parts.match,
      after: parts.after,
      answer: line.word,
      choices: gapChoices(line.word, vocab, rand)
    };
  }

  function makeMeaningQuestion(song, lineIndex, vocab, rand, seq) {
    var line = song.lines[lineIndex];
    var entry = vocab[line.word];
    return {
      type: 'meaning',
      id: song.id + ':meaning:' + lineIndex + ':' + seq,
      songId: song.id,
      lineIndex: lineIndex,
      word: line.word,
      line: line.text,
      zh: line.zh,
      note: entry.note || '',
      pos: entry.pos,
      answer: entry.zh,
      choices: meaningChoices(line.word, vocab, rand)
    };
  }

  function makeOrderQuestion(song, lineIndex, rand, seq) {
    var line = song.lines[lineIndex];
    var answer = tokensFor(line.text);
    if (answer.length < 3) return null;
    var shuffled = shuffle(answer, rand);
    var guard = 0;
    while (sameOrder(shuffled, answer) && guard < 8) {
      shuffled = shuffle(answer, rand);
      guard++;
    }
    return {
      type: 'order',
      id: song.id + ':order:' + lineIndex + ':' + seq,
      songId: song.id,
      lineIndex: lineIndex,
      word: line.word || null,
      text: line.text,
      zh: line.zh,
      answer: answer,
      tokens: shuffled
    };
  }

  function makeListenQuestion(song, songPool, lineIndex, rand, seq) {
    var line = song.lines[lineIndex];
    var others = [];
    songPool.forEach(function (other) {
      other.lines.forEach(function (otherLine) {
        if (otherLine.text !== line.text) others.push(otherLine.text);
      });
    });
    var choices = shuffle([line.text].concat(shuffle(others, rand).slice(0, 2)), rand);
    return {
      type: 'listen',
      id: song.id + ':listen:' + lineIndex + ':' + seq,
      songId: song.id,
      lineIndex: lineIndex,
      word: line.word || null,
      text: line.text,
      zh: line.zh,
      answer: line.text,
      choices: choices
    };
  }

  var TYPE_PLAN = ['gap', 'meaning', 'gap', 'order', 'gap', 'meaning', 'listen', 'gap', 'order', 'meaning'];

  function poolKey(question) {
    return question.type + ':' + question.songId + ':' + question.lineIndex + ':' + (question.word || '');
  }

  /**
   * Build a session from pre-made pools. Every question is consumed once, so a
   * round never asks the same line twice.
   */
  function fillSession(pools, plan, size, rand) {
    var used = {};
    var out = [];
    var order = ['gap', 'meaning', 'order', 'listen'];
    for (var i = 0; i < plan.length && out.length < size; i++) {
      var wanted = plan[i];
      var candidates = [wanted].concat(order).filter(function (type, index, arr) {
        return arr.indexOf(type) === index;
      });
      for (var c = 0; c < candidates.length && out.length < size; c++) {
        var type = candidates[c];
        var pool = pools[type] || [];
        if (!pool.length) continue;
        var index = Math.floor(rand() * pool.length);
        var question = pool.splice(index, 1)[0];
        var key = poolKey(question);
        if (used[key]) continue;
        used[key] = true;
        out.push(question);
        break;
      }
    }
    return out;
  }

  function questionPools(songs, vocab, rand, seq) {
    var pools = { gap: [], meaning: [], order: [], listen: [] };
    songs.forEach(function (song) {
      var listenPool = songs.length > 1 ? songs : [song];
      song.lines.forEach(function (line, lineIndex) {
        if (line.word) {
          var gap = makeGapQuestion(song, lineIndex, vocab, rand, seq);
          if (gap) pools.gap.push(gap);
        }
        var order = makeOrderQuestion(song, lineIndex, rand, seq);
        if (order) pools.order.push(order);
        pools.listen.push(makeListenQuestion(song, listenPool, lineIndex, rand, seq));
      });
      uniqueWords(song).forEach(function (word) {
        var lineIndex = song.lines.findIndex(function (line) { return line.word === word; });
        if (lineIndex >= 0) pools.meaning.push(makeMeaningQuestion(song, lineIndex, vocab, rand, seq));
      });
    });
    return pools;
  }

  function buildSongSession(song, vocab, options) {
    options = options || {};
    var rand = options.rand || Math.random;
    var size = options.size || 10;
    var pools = questionPools([song], vocab, rand, options.seq || 0);
    var questions = fillSession(pools, TYPE_PLAN, size, rand);
    return {
      mode: 'song',
      songId: song.id,
      title: song.title,
      questions: questions
    };
  }

  function buildMixSession(songs, vocab, options) {
    options = options || {};
    var rand = options.rand || Math.random;
    var size = options.size || 12;
    var pools = questionPools(songs, vocab, rand, options.seq || 0);
    var plan = TYPE_PLAN.concat(['gap', 'meaning', 'order']);
    var questions = fillSession(pools, plan, size, rand);
    return { mode: 'mix', songId: null, title: '混合挑战', questions: questions };
  }

  /** Review missed words: both recognition (meaning) and production (gap). */
  function buildReviewSession(entries, songIndex, vocab, options) {
    options = options || {};
    var rand = options.rand || Math.random;
    var size = options.size || 10;
    var pools = { gap: [], meaning: [], order: [], listen: [] };
    entries.forEach(function (entry) {
      var song = songIndex[entry.songId];
      if (!song) return;
      var lineIndex = -1;
      for (var i = 0; i < song.lines.length; i++) {
        if (song.lines[i].word === entry.word) { lineIndex = i; break; }
      }
      if (lineIndex < 0) return;
      var gap = makeGapQuestion(song, lineIndex, vocab, rand, 0);
      if (gap) pools.gap.push(gap);
      pools.meaning.push(makeMeaningQuestion(song, lineIndex, vocab, rand, 0));
    });
    var plan = ['meaning', 'gap', 'meaning', 'gap', 'meaning', 'gap', 'meaning', 'gap', 'meaning', 'gap'];
    var questions = fillSession(pools, plan, size, rand);
    return { mode: 'review', songId: null, title: '错词复习', questions: questions };
  }

  /* ---------- scoring ---------- */

  function scoreFor(streak) {
    return 10 + Math.min(streak, 5) * 2;
  }

  function starsFor(correct, total, heartsLeft) {
    if (!total) return 0;
    var accuracy = correct / total;
    if (accuracy >= 0.9 && heartsLeft > 0) return 3;
    if (accuracy >= 0.7) return 2;
    if (accuracy >= 0.4) return 1;
    return 0;
  }

  /* ---------- persistence ---------- */

  function emptyState() {
    return {
      version: 1,
      songs: {},
      missed: [],
      settings: { tts: true },
      stats: { played: 0, answered: 0, correct: 0 }
    };
  }

  function isObject(value) {
    return value !== null && typeof value === 'object' && !Array.isArray(value);
  }

  function normalizeState(raw) {
    var state = emptyState();
    if (!isObject(raw)) return state;

    if (isObject(raw.songs)) {
      Object.keys(raw.songs).forEach(function (id) {
        var entry = raw.songs[id];
        if (!isObject(entry)) return;
        state.songs[id] = {
          plays: Number(entry.plays) > 0 ? Math.floor(Number(entry.plays)) : 0,
          best: Number(entry.best) > 0 ? Math.floor(Number(entry.best)) : 0,
          stars: Math.max(0, Math.min(3, Math.floor(Number(entry.stars)) || 0))
        };
      });
    }

    if (Array.isArray(raw.missed)) {
      var seen = {};
      raw.missed.forEach(function (entry) {
        if (!isObject(entry) || typeof entry.word !== 'string') return;
        if (!entry.word || seen[entry.word]) return;
        seen[entry.word] = true;
        state.missed.push({
          word: entry.word,
          songId: typeof entry.songId === 'string' ? entry.songId : '',
          times: Math.max(1, Math.floor(Number(entry.times)) || 1)
        });
      });
    }

    if (isObject(raw.settings) && typeof raw.settings.tts === 'boolean') {
      state.settings.tts = raw.settings.tts;
    }

    if (isObject(raw.stats)) {
      ['played', 'answered', 'correct'].forEach(function (key) {
        var value = Number(raw.stats[key]);
        state.stats[key] = value > 0 ? Math.floor(value) : 0;
      });
    }

    return state;
  }

  function loadState(storage) {
    try {
      var text = storage && storage.getItem('lyriclift.state.v1');
      if (!text) return emptyState();
      return normalizeState(JSON.parse(text));
    } catch (error) {
      return emptyState();
    }
  }

  function saveState(storage, state) {
    try {
      storage.setItem('lyriclift.state.v1', JSON.stringify(state));
      return true;
    } catch (error) {
      return false;
    }
  }

  function recordResult(state, songId, result) {
    var previous = state.songs[songId] || { plays: 0, best: 0, stars: 0 };
    state.songs[songId] = {
      plays: previous.plays + 1,
      best: Math.max(previous.best, result.score || 0),
      stars: Math.max(previous.stars, result.stars || 0)
    };
    state.stats.played += 1;
    state.stats.answered += result.answered || 0;
    state.stats.correct += result.correct || 0;
    return state;
  }

  function addMissed(state, word, songId) {
    if (!word) return state;
    for (var i = 0; i < state.missed.length; i++) {
      if (state.missed[i].word === word) {
        state.missed[i].times += 1;
        return state;
      }
    }
    state.missed.push({ word: word, songId: songId || '', times: 1 });
    while (state.missed.length > 60) state.missed.shift();
    return state;
  }

  function removeMissed(state, word) {
    state.missed = state.missed.filter(function (entry) { return entry.word !== word; });
    return state;
  }

  function clearMissed(state) {
    state.missed = [];
    return state;
  }

  /* ---------- content integrity ---------- */

  /** Returns an array of human-readable problems; empty means the pack is valid. */
  function validateContent(data) {
    var problems = [];
    if (!isObject(data)) return ['content is not an object'];
    if (!Array.isArray(data.songs) || !data.songs.length) problems.push('no songs found');
    if (!isObject(data.vocab)) problems.push('no vocab map found');

    var songIds = {};
    (data.songs || []).forEach(function (song) {
      if (!song || typeof song.id !== 'string') { problems.push('song without id'); return; }
      if (songIds[song.id]) problems.push('duplicate song id: ' + song.id);
      songIds[song.id] = true;
      if (!Array.isArray(song.lines) || song.lines.length < 3) {
        problems.push(song.id + ': needs at least 3 lines');
        return;
      }
      if (song.source !== 'public-domain' && song.source !== 'original') {
        problems.push(song.id + ': source must be public-domain or original');
      }
      song.lines.forEach(function (line, index) {
        var where = song.id + ' line ' + (index + 1);
        if (!line || typeof line.text !== 'string' || !line.text.trim()) {
          problems.push(where + ': missing text');
          return;
        }
        if (typeof line.zh !== 'string' || !line.zh.trim()) {
          problems.push(where + ': missing Chinese translation');
        }
        if (!line.word) return;
        if (!data.vocab[line.word]) {
          problems.push(where + ': word "' + line.word + '" is not in vocab');
          return;
        }
        if (!splitAtWord(line.text, line.word)) {
          problems.push(where + ': word "' + line.word + '" does not appear in the line');
        }
        var entry = data.vocab[line.word];
        if (!entry.zh || !entry.pos) problems.push(where + ': vocab entry needs zh and pos');
        if (tokensFor(line.text).length < 2) problems.push(where + ': line is too short');
      });
    });

    var used = {};
    (data.songs || []).forEach(function (song) {
      (song.lines || []).forEach(function (line, index) {
        if (!line || !line.word) return;
        if (used[line.word]) {
          problems.push('target word reused: "' + line.word + '" in ' + song.id + ' line ' + (index + 1) + ' and ' + used[line.word]);
        } else {
          used[line.word] = song.id + ' line ' + (index + 1);
        }
      });
    });
    Object.keys(data.vocab || {}).forEach(function (word) {
      if (!used[word]) problems.push('vocab entry never used: ' + word);
      if (!data.vocab[word].zh) problems.push('vocab entry missing zh: ' + word);
    });

    return problems;
  }

  function buildSongIndex(songs) {
    var index = {};
    songs.forEach(function (song) { index[song.id] = song; });
    return index;
  }

  return {
    makeRng: makeRng,
    shuffle: shuffle,
    pickOne: pickOne,
    tokensFor: tokensFor,
    splitAtWord: splitAtWord,
    sameOrder: sameOrder,
    buildSongSession: buildSongSession,
    buildMixSession: buildMixSession,
    buildReviewSession: buildReviewSession,
    scoreFor: scoreFor,
    starsFor: starsFor,
    emptyState: emptyState,
    normalizeState: normalizeState,
    loadState: loadState,
    saveState: saveState,
    recordResult: recordResult,
    addMissed: addMissed,
    removeMissed: removeMissed,
    clearMissed: clearMissed,
    validateContent: validateContent,
    buildSongIndex: buildSongIndex
  };
});
