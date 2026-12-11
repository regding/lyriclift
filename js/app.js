/*
 * LyricLift UI — vanilla JS, no build step, no dependencies.
 */
(function () {
  'use strict';

  var DATA = window.LYRICLIFT_DATA;
  var Core = window.LyricLiftCore;
  var SONGS = DATA.songs;
  var VOCAB = DATA.vocab;
  var SONG_INDEX = Core.buildSongIndex(SONGS);

  var app = document.getElementById('app');
  var live = document.getElementById('live');

  var storage = (function () {
    try {
      var probe = '__lyriclift_probe__';
      window.localStorage.setItem(probe, '1');
      window.localStorage.removeItem(probe);
      return window.localStorage;
    } catch (error) {
      return null;
    }
  })();

  var state = Core.loadState(storage);

  var view = {
    screen: 'home',
    session: null,
    index: 0,
    score: 0,
    hearts: 3,
    streak: 0,
    bestStreak: 0,
    answered: 0,
    correct: 0,
    wrong: [],
    phase: 'answer',
    orderPicked: [],
    hint: false,
    lastGain: 0,
    result: null
  };

  var TYPE_LABEL = {
    gap: '填词',
    meaning: '辨义',
    order: '排句',
    listen: '听写'
  };

  /* ------------------------------------------------------------------ */
  /* helpers                                                             */
  /* ------------------------------------------------------------------ */

  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function starText(count) {
    return '★★★★★'.slice(0, count) + '☆☆☆'.slice(0, 3 - count);
  }

  function songStars(songId) {
    var entry = state.songs[songId];
    return entry ? entry.stars : 0;
  }

  function totalStars() {
    return Object.keys(state.songs).reduce(function (sum, id) {
      return sum + (state.songs[id].stars || 0);
    }, 0);
  }

  function wordEntry(word) {
    return VOCAB[word] || { pos: '', zh: '', note: '' };
  }

  function announce(text) {
    if (live) live.textContent = text;
  }

  function toast(message) {
    var node = document.createElement('div');
    node.className = 'toast';
    node.textContent = message;
    document.body.appendChild(node);
    window.setTimeout(function () {
      node.classList.add('out');
      window.setTimeout(function () { node.remove(); }, 320);
    }, 2200);
  }

  function save() {
    Core.saveState(storage, state);
  }

  /* ------------------------------------------------------------------ */
  /* speech                                                              */
  /* ------------------------------------------------------------------ */

  var voice = null;
  function loadVoice() {
    if (!('speechSynthesis' in window)) return;
    var voices = window.speechSynthesis.getVoices() || [];
    var preferred = voices.filter(function (item) {
      return /^en[-_]/i.test(item.lang);
    });
    voice = preferred.filter(function (item) {
      return /Google US English|Samantha|Jenny|Aria|Zira/i.test(item.name);
    })[0] || preferred[0] || null;
  }
  if ('speechSynthesis' in window) {
    try {
      loadVoice();
      window.speechSynthesis.addEventListener('voiceschanged', loadVoice);
    } catch (error) { /* older Safari exposes a partial API */ }
  }

  function speak(text) {
    if (!state.settings.tts) return;
    if (!('speechSynthesis' in window) || typeof window.SpeechSynthesisUtterance !== 'function') return;
    try {
      window.speechSynthesis.cancel();
      var utter = new window.SpeechSynthesisUtterance(text);
      utter.lang = 'en-US';
      utter.rate = 0.82;
      utter.pitch = 1;
      if (voice) utter.voice = voice;
      window.speechSynthesis.speak(utter);
    } catch (error) { /* speech is a bonus, never fatal */ }
  }

  var ttsAvailable = 'speechSynthesis' in window && typeof window.SpeechSynthesisUtterance === 'function';

  /* ------------------------------------------------------------------ */
  /* home                                                                */
  /* ------------------------------------------------------------------ */

  function songCard(song, index) {
    var stars = songStars(song.id);
    var best = state.songs[song.id] ? state.songs[song.id].best : 0;
    var sourceLabel = song.source === 'public-domain' ? '公有领域' : '原创';
    return '' +
      '<button class="song-card" data-action="play" data-song="' + esc(song.id) + '" style="--hue:' + song.hue + '">' +
        '<span class="card-top">' +
          '<span class="song-no">' + String(index + 1).padStart(2, '0') + '</span>' +
          '<span class="badge">' + sourceLabel + '</span>' +
        '</span>' +
        '<span class="song-title">' + esc(song.title) + '</span>' +
        '<span class="song-credit">' + esc(song.credit) + '</span>' +
        '<span class="song-blurb">' + esc(song.blurb) + '</span>' +
        '<span class="card-foot">' +
          '<span class="mini-stars' + (stars ? ' lit' : '') + '">' + starText(stars) + '</span>' +
          '<span class="best">' + (best ? '最佳 ' + best : '还没玩过') + '</span>' +
        '</span>' +
      '</button>';
  }

  function renderHome() {
    var missed = state.missed.length;
    var stats = state.stats;
    var accuracy = stats.answered ? Math.round((stats.correct / stats.answered) * 100) : 0;

    var how = [
      { icon: '✎', name: '填词', desc: '歌词缺了一个词，从四个选项里补全它。' },
      { icon: '译', name: '辨义', desc: '看句中的高亮词，选出它在这里的意思。' },
      { icon: '⇄', name: '排句', desc: '把打乱的单词按正确顺序拼回原句。' },
      { icon: '♪', name: '听写', desc: '听浏览器朗读一句歌词，选出你听到的那句。' }
    ];

    app.innerHTML = '' +
      '<header class="topbar">' +
        '<button class="brand" data-action="home" aria-label="LyricLift 首页">' +
          '<span class="brand-mark" aria-hidden="true">' +
            '<span class="ring"></span><span class="dot"></span>' +
          '</span>' +
          '<span class="brand-text">LyricLift<small>歌词英语</small></span>' +
        '</button>' +
        '<div class="top-actions">' +
          (ttsAvailable
            ? '<button class="chip-btn" data-action="toggle-tts" aria-pressed="' + state.settings.tts + '">' +
                (state.settings.tts ? '🔊 发音开' : '🔇 发音关') +
              '</button>'
            : '') +
          '<button class="chip-btn' + (missed ? ' has-dot' : '') + '" data-action="review">' +
            '错词本' + (missed ? '<b>' + missed + '</b>' : '') +
          '</button>' +
        '</div>' +
      '</header>' +

      '<section class="hero">' +
        '<p class="kicker">Learn English one line at a time</p>' +
        '<h1>把歌词<br><span class="grad">唱成你的英语</span></h1>' +
        '<p class="lede">九首歌，五十多句歌词。填词、辨义、排句、听写——把旋律里的句子，变成你自己的表达。所有歌词均来自公有领域经典或本项目原创。</p>' +
        '<div class="hero-actions">' +
          '<button class="btn primary" data-action="mix">开始混合挑战 <span class="arrow">→</span></button>' +
          '<button class="btn ghost" data-action="scroll-songs">选一首歌</button>' +
        '</div>' +
        '<dl class="facts">' +
          '<div><dt>' + SONGS.length + '</dt><dd>首歌</dd></div>' +
          '<div><dt>' + SONGS.reduce(function (n, s) { return n + s.lines.length; }, 0) + '</dt><dd>句歌词</dd></div>' +
          '<div><dt>4</dt><dd>种玩法</dd></div>' +
          '<div><dt>' + totalStars() + '/' + SONGS.length * 3 + '</dt><dd>已得星星</dd></div>' +
        '</dl>' +
        (stats.answered
          ? '<p class="hero-note">你已经答过 ' + stats.answered + ' 题，正确率 ' + accuracy + '%。</p>'
          : '') +
      '</section>' +

      '<section class="shelf" id="songs">' +
        '<div class="section-head">' +
          '<h2>选一首歌</h2>' +
          '<p>每首歌约 10 题 · 3 分钟</p>' +
        '</div>' +
        '<div class="song-grid">' +
          '<button class="song-card mix-card" data-action="mix">' +
            '<span class="card-top"><span class="song-no">✦</span><span class="badge">全部歌曲</span></span>' +
            '<span class="song-title">混合挑战</span>' +
            '<span class="song-credit">Mix Mode</span>' +
            '<span class="song-blurb">九首歌随机出题，检验你真正的语感。</span>' +
            '<span class="card-foot"><span class="mini-stars lit">★★★</span><span class="best">12 题</span></span>' +
          '</button>' +
          SONGS.map(songCard).join('') +
          (missed
            ? '<button class="song-card review-card" data-action="review">' +
                '<span class="card-top"><span class="song-no">↺</span><span class="badge">复习</span></span>' +
                '<span class="song-title">错词本</span>' +
                '<span class="song-credit">' + missed + ' 个待复习单词</span>' +
                '<span class="song-blurb">趁热打铁，把刚才错的词再练一遍。答对就会从本子里消失。</span>' +
                '<span class="card-foot"><span class="mini-stars lit">↺↺↺</span><span class="best">约 ' + Math.min(missed * 2, 10) + ' 题</span></span>' +
              '</button>'
            : '') +
        '</div>' +
      '</section>' +

      '<section class="how">' +
        '<div class="section-head"><h2>四种玩法</h2><p>一道题，练一个能力</p></div>' +
        '<div class="how-grid">' +
          how.map(function (item) {
            return '<div class="how-card"><span class="how-icon">' + item.icon + '</span>' +
              '<h3>' + item.name + '</h3><p>' + item.desc + '</p></div>';
          }).join('') +
        '</div>' +
      '</section>' +

      '<section class="notice">' +
        '<h2>为什么可以放心唱？</h2>' +
        '<p>本项目的歌词只有两个来源：<strong>公有领域</strong>的传统歌曲（如 <em>Amazing Grace</em>、<em>Auld Lang Syne</em>），以及<strong>为本项目原创</strong>的歌词。没有收录任何受版权保护的现代歌曲歌词，也不附带任何录音。</p>' +
      '</section>';
  }

  /* ------------------------------------------------------------------ */
  /* game                                                               */
  /* ------------------------------------------------------------------ */

  function startSession(session) {
    if (!session || !session.questions.length) {
      toast('还没有可练习的题目');
      return;
    }
    view = {
      screen: 'game',
      session: session,
      index: 0,
      score: 0,
      hearts: 3,
      streak: 0,
      bestStreak: 0,
      answered: 0,
      correct: 0,
      wrong: [],
      phase: 'answer',
      orderPicked: [],
      hint: false,
      lastGain: 0,
      result: null
    };
    if (session.mode === 'song' && session.songId) {
      speak(session.title);
    }
    render();
  }

  function currentQuestion() {
    return view.session.questions[view.index];
  }

  function heartsMarkup() {
    var hearts = '';
    for (var i = 0; i < 3; i++) {
      hearts += '<span class="heart' + (i < view.hearts ? ' on' : '') + '">♥</span>';
    }
    return hearts;
  }

  function promptMarkup(q) {
    if (q.type === 'gap') {
      var blank = '<span class="blank" style="--chars:' + Math.max(5, q.answer.length) + '"></span>';
      return '' +
        '<p class="lyric-line">' + esc(q.before) + blank + esc(q.after) + '</p>' +
        '<div class="prompt-tools">' +
          '<button class="text-btn" data-action="hint">' + (view.hint ? '收起中文' : '看中文提示') + '</button>' +
        '</div>' +
        (view.hint ? '<p class="translation">' + esc(q.zh) + '</p>' : '') +
        '<p class="ask">选出缺失的词</p>';
    }
    if (q.type === 'meaning') {
      var parts = Core.splitAtWord(q.line, q.word);
      var line = parts
        ? esc(parts.before) + '<mark>' + esc(parts.match) + '</mark>' + esc(parts.after)
        : esc(q.line);
      return '' +
        '<p class="ask">句中的 <b>' + esc(q.word) + '</b> 是什么意思？</p>' +
        '<div class="word-focus"><span class="word">' + esc(q.word) + '</span><span class="pos">' + esc(q.pos) + '</span></div>' +
        '<p class="lyric-line small">' + line + '</p>';
    }
    if (q.type === 'order') {
      var bank = q.tokens.map(function (token, index) {
        var used = view.orderPicked.indexOf(index) >= 0;
        return '<button class="token' + (used ? ' used' : '') + '" data-action="token" data-token="' + index + '"' +
          (used ? ' disabled' : '') + '>' + esc(token) + '</button>';
      }).join('');
      var slots = '';
      for (var i = 0; i < q.answer.length; i++) {
        if (i < view.orderPicked.length) {
          var tokenIndex = view.orderPicked[i];
          slots += '<button class="slot filled" data-action="slot" data-slot="' + i + '">' +
            esc(q.tokens[tokenIndex]) + '</button>';
        } else {
          slots += '<span class="slot"></span>';
        }
      }
      return '' +
        '<p class="ask">按正确顺序点单词，拼回这句歌词</p>' +
        '<div class="slots" aria-label="已选择的单词">' + slots + '</div>' +
        '<div class="token-bank">' + bank + '</div>' +
        '<div class="prompt-tools">' +
          '<button class="text-btn" data-action="undo"' + (view.orderPicked.length ? '' : ' disabled') + '>撤销</button>' +
          '<button class="text-btn" data-action="hint">' + (view.hint ? '收起中文' : '看中文提示') + '</button>' +
        '</div>' +
        (view.hint ? '<p class="translation">' + esc(q.zh) + '</p>' : '');
    }
    // listen
    return '' +
      '<p class="ask">听发音，选出你听到的那句歌词</p>' +
      '<button class="speaker" data-action="speak">' +
        '<span class="speaker-icon" aria-hidden="true">♪</span>' +
        '<span class="speaker-text">' + (ttsAvailable ? '播放发音' : '此浏览器不支持朗读') + '</span>' +
        '<span class="speaker-wave" aria-hidden="true"><i></i><i></i><i></i><i></i></span>' +
      '</button>' +
      (ttsAvailable ? '<p class="speaker-hint">可以反复听，注意每个词。</p>' : '') +
      (view.hint ? '<p class="translation">' + esc(q.zh) + '</p>' : '');
  }

  function choicesMarkup(q) {
    return '<div class="choices' + (q.type === 'listen' ? ' choices-listen' : '') + '">' +
      q.choices.map(function (choice, index) {
        var classes = 'choice';
        if (view.phase === 'feedback') {
          if (choice === q.answer) classes += ' correct';
          else if (choice === view.picked) classes += ' wrong';
        }
        return '<button class="' + classes + '" data-action="choice" data-choice="' + index + '"' +
          (view.phase === 'feedback' ? ' disabled' : '') + '>' +
          '<span class="choice-key">' + (index + 1) + '</span>' +
          '<span class="choice-text">' + esc(choice) + '</span>' +
          '</button>';
      }).join('') +
    '</div>';
  }

  function feedbackMarkup(q) {
    if (view.phase !== 'feedback') return '';
    var isRight = view.lastCorrect;
    var head = isRight
      ? '<strong>答对了</strong><p>+' + view.lastGain + ' 分' + (view.streak > 1 ? ' · 连击 ×' + view.streak : '') + '</p>'
      : '<strong>再听一遍这句</strong><p>正确答案：' + esc(answerLabel(q)) + '</p>';
    var extra = '';
    if (q.word) {
      var entry = wordEntry(q.word);
      extra = '<p class="fb-word"><b>' + esc(q.word) + '</b> ' + esc(entry.pos) + ' ' + esc(entry.zh) +
        (entry.note ? '<span class="fb-note">' + esc(entry.note) + '</span>' : '') + '</p>';
    } else if (q.type === 'order' || q.type === 'listen') {
      extra = '<p class="fb-word">' + esc(q.zh) + '</p>';
    }
    return '<div class="feedback ' + (isRight ? 'good' : 'bad') + '" role="status">' +
      '<div class="fb-copy"><span class="fb-icon">' + (isRight ? '✓' : '×') + '</span><div>' + head + extra + '</div></div>' +
      '<button class="btn primary" data-action="next">' +
        (view.hearts <= 0 ? '查看结果' : '继续') + ' <kbd>Enter</kbd>' +
      '</button>' +
    '</div>';
  }

  function answerLabel(q) {
    if (q.type === 'meaning') return q.word + ' — ' + q.answer;
    if (q.type === 'gap') return q.answer + ' — ' + wordEntry(q.answer).zh;
    return q.answer;
  }

  function renderGame() {
    var total = view.session.questions.length;
    var q = currentQuestion();
    var progress = Math.round((view.answered / total) * 100);

    app.innerHTML = '' +
      '<header class="game-bar">' +
        '<button class="icon-btn" data-action="quit" aria-label="退出练习">←</button>' +
        '<div class="game-title"><span class="eyebrow">' + (view.session.mode === 'mix' ? '混合挑战' : view.session.mode === 'review' ? '错词复习' : '正在练习') + '</span>' +
          '<strong>' + esc(view.session.title) + '</strong></div>' +
        '<div class="game-stats">' +
          '<div class="stat"><span>得分</span><b id="score">' + view.score + '</b></div>' +
          '<div class="hearts" aria-label="剩余 ' + view.hearts + ' 颗心">' + heartsMarkup() + '</div>' +
        '</div>' +
      '</header>' +
      '<div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="' + total + '" aria-valuenow="' + view.answered + '">' +
        '<span style="width:' + progress + '%"></span>' +
      '</div>' +
      '<section class="play">' +
        '<div class="round-head">' +
          '<span class="type-chip type-' + q.type + '">' + TYPE_LABEL[q.type] + '</span>' +
          '<span class="round-count">' + (view.index + 1) + ' / ' + total + '</span>' +
          '<span class="streak-badge' + (view.streak > 1 ? ' on' : '') + '">连击 ×' + Math.max(1, view.streak) + '</span>' +
        '</div>' +
        '<div class="lyric-card ' + (q.type === 'order' ? 'wide' : '') + '">' +
          promptMarkup(q) +
          (q.type === 'order' ? '' : choicesMarkup(q)) +
        '</div>' +
        feedbackMarkup(q) +
      '</section>' +
      '<p class="kbd-hint">' +
        (q.type === 'order' ? '点击单词拼句 · 点已选的词可以放回' : '按 1–4 选择 · Enter 继续') +
        ' · Esc 返回首页</p>';

    if (view.session.mode === 'song' && view.session.songId === null) { /* noop */ }
    announce((TYPE_LABEL[q.type] || '') + '题，第 ' + (view.index + 1) + ' 题，共 ' + total + ' 题');
  }

  function maybeAutoSpeak() {
    var q = currentQuestion();
    if (q && q.type === 'listen') speak(q.text);
  }

  function render() {
    if (view.screen === 'home') renderHome();
    else if (view.screen === 'game') renderGame();
    else if (view.screen === 'results') renderResults();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (view.screen === 'game' && view.phase === 'answer' && currentQuestion().type === 'listen') {
      maybeAutoSpeak();
    }
  }

  /* ------------------------------------------------------------------ */
  /* answering                                                          */
  /* ------------------------------------------------------------------ */

  function recordAnswer(isCorrect, picked) {
    if (view.phase !== 'answer') return;
    var q = currentQuestion();
    view.answered += 1;
    view.lastCorrect = isCorrect;
    view.picked = picked;

    if (isCorrect) {
      view.correct += 1;
      view.lastGain = Core.scoreFor(view.streak);
      view.score += view.lastGain;
      view.streak += 1;
      view.bestStreak = Math.max(view.bestStreak, view.streak);
      if (view.session.mode === 'review' && q.word) {
        Core.removeMissed(state, q.word);
      }
    } else {
      view.lastGain = 0;
      view.streak = 0;
      view.hearts = Math.max(0, view.hearts - 1);
      view.wrong.push({
        word: q.word || '',
        text: q.text,
        zh: q.zh,
        songId: q.songId,
        answer: q.type === 'meaning' ? (q.word + ' — ' + q.answer) : q.answer
      });
      if (q.word) Core.addMissed(state, q.word, q.songId);
    }
    save();
    view.phase = 'feedback';

    if (isCorrect) announce('答对了，加 ' + view.lastGain + ' 分');
    else announce('答错了。正确答案是 ' + answerLabel(q));

    render();
    var scoreNode = document.getElementById('score');
    if (scoreNode && isCorrect) {
      scoreNode.classList.add('pop');
    }
  }

  function choose(choiceIndex) {
    var q = currentQuestion();
    if (view.phase !== 'answer' || q.type === 'order') return;
    var value = q.choices[choiceIndex];
    if (value === undefined) return;
    recordAnswer(value === q.answer, value);
  }

  function pickToken(tokenIndex) {
    var q = currentQuestion();
    if (view.phase !== 'answer' || q.type !== 'order') return;
    if (view.orderPicked.indexOf(tokenIndex) >= 0) return;
    view.orderPicked.push(tokenIndex);
    var text = view.orderPicked.map(function (i) { return q.tokens[i]; });
    if (text.length === q.answer.length) {
      recordAnswer(Core.sameOrder(text, q.answer), text.join(' '));
      return;
    }
    render();
  }

  function unpickSlot(slotIndex) {
    if (view.phase !== 'answer') return;
    view.orderPicked.splice(slotIndex, 1);
    render();
  }

  /* ------------------------------------------------------------------ */
  /* results                                                            */
  /* ------------------------------------------------------------------ */

  function finishSession() {
    var total = view.session.questions.length;
    var stars = Core.starsFor(view.correct, view.answered, view.hearts);
    var result = {
      mode: view.session.mode,
      songId: view.session.songId,
      title: view.session.title,
      score: view.score,
      correct: view.correct,
      answered: view.answered,
      total: total,
      stars: stars,
      bestStreak: view.bestStreak,
      failed: view.hearts <= 0,
      wrong: view.wrong
    };

    if (view.session.mode === 'song' && view.session.songId) {
      Core.recordResult(state, view.session.songId, result);
    } else {
      state.stats.played += 1;
      state.stats.answered += result.answered;
      state.stats.correct += result.correct;
    }
    save();
    view.result = result;
    view.screen = 'results';
    render();
  }

  function nextQuestion() {
    if (view.hearts <= 0) {
      finishSession();
      return;
    }
    view.index += 1;
    if (view.index >= view.session.questions.length) {
      finishSession();
      return;
    }
    view.phase = 'answer';
    view.picked = null;
    view.orderPicked = [];
    view.hint = false;
    view.lastCorrect = null;
    render();
  }

  function renderResults() {
    var result = view.result;
    var accuracy = result.answered ? Math.round((result.correct / result.answered) * 100) : 0;
    var uniqueWrong = {};
    var wrongWords = result.wrong.filter(function (item) {
      var key = item.word || item.answer;
      if (uniqueWrong[key]) return false;
      uniqueWrong[key] = true;
      return true;
    });

    var heading = result.failed ? '心用完了，先歇一拍' : '这一遍，唱得不错';
    var sub = result.answered < result.total
      ? '你完成了 ' + result.answered + ' / ' + result.total + ' 题，下次可以走得更远。'
      : '全部 ' + result.total + ' 题都答完了。';

    app.innerHTML = '' +
      '<section class="results">' +
        '<p class="eyebrow">' + esc(result.title) + '</p>' +
        '<h1>' + heading + '</h1>' +
        '<p class="lede">' + sub + '</p>' +
        (result.mode === 'song'
          ? '<div class="stars-big" aria-label="获得 ' + result.stars + ' 颗星">' +
              [0, 1, 2].map(function (i) {
                return '<span class="star' + (i < result.stars ? ' lit' : '') + '" style="--i:' + i + '">★</span>';
              }).join('') +
            '</div>'
          : '') +

        '<div class="result-grid">' +
          '<div><span>得分</span><b>' + result.score + '</b></div>' +
          '<div><span>正确率</span><b>' + accuracy + '%</b></div>' +
          '<div><span>最长连击</span><b>×' + result.bestStreak + '</b></div>' +
          '<div><span>答对</span><b>' + result.correct + '/' + result.answered + '</b></div>' +
        '</div>' +

        (wrongWords.length
          ? '<div class="wrong-box">' +
              '<h2>这遍没拿下的词</h2>' +
              '<ul>' + wrongWords.map(function (item) {
                var word = item.word;
                var entry = word ? wordEntry(word) : null;
                return '<li>' +
                  '<div class="wrong-word"><b>' + esc(word || item.answer) + '</b>' +
                  (entry ? '<span class="pos">' + esc(entry.pos) + '</span>' : '') + '</div>' +
                  '<div class="wrong-meaning">' + esc(entry ? entry.zh : item.zh) + '</div>' +
                  '<div class="wrong-line">“' + esc(item.text) + '”</div>' +
                '</li>';
              }).join('') + '</ul>' +
              '<p class="wrong-tip">这些词已经放进错词本，随时可以回来复习。</p>' +
            '</div>'
          : '<p class="perfect">没有一个错词。要不要换首歌，或者挑战混合模式？</p>') +

        '<div class="result-actions">' +
          (result.mode === 'song'
            ? '<button class="btn primary" data-action="restart">再练一次</button>' +
              '<button class="btn ghost" data-action="next-song">换一首歌</button>'
            : '<button class="btn primary" data-action="home">回到首页</button>' +
              (state.missed.length ? '<button class="btn ghost" data-action="review">再复习错词</button>' : '')) +
          '<button class="btn text" data-action="home">首页</button>' +
        '</div>' +
      '</section>';
    announce('练习结束，得分 ' + result.score + ' 分');
  }

  /* ------------------------------------------------------------------ */
  /* navigation                                                         */
  /* ------------------------------------------------------------------ */

  function goHome() {
    if ('speechSynthesis' in window) {
      try { window.speechSynthesis.cancel(); } catch (error) { /* noop */ }
    }
    view.screen = 'home';
    renderHome();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function playSong(songId) {
    var song = SONG_INDEX[songId];
    if (!song) return;
    startSession(Core.buildSongSession(song, VOCAB, { size: 10 }));
  }

  function startMix() {
    startSession(Core.buildMixSession(SONGS, VOCAB, { size: 12 }));
  }

  function startReview() {
    if (!state.missed.length) {
      toast('错词本是空的。先玩一局，把没拿下的词存进来。');
      return;
    }
    startSession(Core.buildReviewSession(state.missed, SONG_INDEX, VOCAB, { size: 10 }));
  }

  function nextSongOf(songId) {
    var index = SONGS.findIndex(function (song) { return song.id === songId; });
    return SONGS[(index + 1) % SONGS.length];
  }

  /* ------------------------------------------------------------------ */
  /* events                                                             */
  /* ------------------------------------------------------------------ */

  document.addEventListener('click', function (event) {
    var target = event.target.closest('[data-action]');
    if (!target) return;
    var action = target.getAttribute('data-action');

    switch (action) {
      case 'home':
        event.preventDefault();
        goHome();
        break;
      case 'scroll-songs':
        document.getElementById('songs').scrollIntoView({ behavior: 'smooth', block: 'start' });
        break;
      case 'mix':
        startMix();
        break;
      case 'review':
        startReview();
        break;
      case 'play':
        playSong(target.getAttribute('data-song'));
        break;
      case 'toggle-tts':
        state.settings.tts = !state.settings.tts;
        save();
        if (view.screen === 'home') renderHome(); else renderGame();
        toast(state.settings.tts ? '发音已开启' : '发音已关闭');
        break;
      case 'quit':
        if (view.screen === 'game' && view.answered > 0 && view.index + 1 < view.session.questions.length) {
          if (!window.confirm('退出这一局？本局进度不会保存。')) return;
        }
        goHome();
        break;
      case 'hint':
        view.hint = !view.hint;
        renderGame();
        break;
      case 'choice':
        choose(Number(target.getAttribute('data-choice')));
        break;
      case 'token':
        pickToken(Number(target.getAttribute('data-token')));
        break;
      case 'slot':
        unpickSlot(Number(target.getAttribute('data-slot')));
        break;
      case 'undo':
        if (view.orderPicked.length) {
          view.orderPicked.pop();
          renderGame();
        }
        break;
      case 'next':
        nextQuestion();
        break;
      case 'speak':
        if (ttsAvailable) speak(currentQuestion().text);
        break;
      case 'restart':
        playSong(view.result.songId);
        break;
      case 'next-song':
        playSong(nextSongOf(view.result.songId).id);
        break;
    }
  });

  document.addEventListener('keydown', function (event) {
    if (view.screen !== 'game') return;
    if (event.key === 'Escape') {
      goHome();
      return;
    }
    if (view.phase === 'feedback') {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        nextQuestion();
      }
      return;
    }
    var q = currentQuestion();
    if (!q) return;
    if (q.type === 'order' && event.key === 'Backspace') {
      event.preventDefault();
      if (view.orderPicked.length) {
        view.orderPicked.pop();
        renderGame();
      }
      return;
    }
    if (/^[1-4]$/.test(event.key) && q.type !== 'order') {
      choose(Number(event.key) - 1);
    }
  });

  /* ------------------------------------------------------------------ */
  /* boot                                                               */
  /* ------------------------------------------------------------------ */

  /* Small public surface for debugging, automation and future embeds. */
  window.LyricLift = {
    version: '1.0.0',
    songs: SONGS,
    core: Core,
    state: state,
    startSong: playSong,
    startMix: startMix,
    startReview: startReview,
    home: goHome,
    getView: function () { return view; }
  };

  var problems = Core.validateContent(DATA);
  if (problems.length) {
    console.warn('LyricLift content problems:', problems);
  }

  renderHome();
})();
