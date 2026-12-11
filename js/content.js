/*
 * LyricLift content pack
 * ------------------------------------------------------------------
 * Every lyric line in this file is either:
 *   - public domain (traditional songs / authors who died before 1900), or
 *   - an original text written for this project and released under CC0-1.0.
 * No copyrighted song lyrics are included. See LYRICS.md for details.
 */
(function (root) {
  'use strict';

  var vocab = {
    grace:     { pos: 'n.',   zh: '恩典；优雅', note: 'grace 也可以形容动作或姿态的优雅。' },
    wretch:    { pos: 'n.',   zh: '可怜的人；不幸的人', note: '这里带有自嘲意味，并不是在骂人。' },
    lost:      { pos: 'adj.', zh: '迷路的；迷失的', note: 'lose 的过去分词，也可以直接作形容词。' },
    blind:     { pos: 'adj.', zh: '失明的；视而不见的', note: 'blind 作动词是“使失明”，作名词是“百叶窗”。' },
    snares:    { pos: 'n.',   zh: '陷阱；罗网（snare 的复数）', note: '原指捕鸟用的套索，常用来比喻危险。' },
    safe:      { pos: 'adj.', zh: '安全的；平安的', note: 'safe 作名词时指“保险箱”。' },

    acquaintance: { pos: 'n.', zh: '熟人；相识', note: 'acquaintance 比 friend 疏远，指认识但不熟的人。' },
    mind:      { pos: 'n.',   zh: '心思；记忆', note: 'bring to mind 是固定搭配，意思是“想起”。' },
    dear:      { pos: 'adj.', zh: '亲爱的；珍贵的', note: '信的开头常用 Dear ...，表示“亲爱的”。' },
    kindness:  { pos: 'n.',   zh: '善意；善举', note: '形容词是 kind，副词是 kindly。' },
    trusty:    { pos: 'adj.', zh: '可信赖的', note: '比 trustworthy 更古老、更有文学色彩。' },
    thine:     { pos: 'pron.', zh: '你的（古英语）', note: '相当于 yours，今天只在诗歌和方言中见到。' },

    fair:      { pos: 'n.',   zh: '集市；庙会', note: '作形容词时意思是“公平的”或“金发的”。' },
    thyme:     { pos: 'n.',   zh: '百里香', note: '一种香草，发音和 time 相同。' },
    remember:  { pos: 'v.',   zh: '记得；代…问好', note: 'remember me to sb. 意为“代我向某人问好”。' },
    true:      { pos: 'adj.', zh: '忠实的；真实的', note: 'true love 指“真爱、心上人”。' },
    shirt:     { pos: 'n.',   zh: '衬衫', note: 'T-shirt 就是 T 恤衫。' },
    seams:     { pos: 'n.',   zh: '接缝（seam 的复数）', note: 'cambric shirt 指“细麻布衬衫”。' },

    banjo:     { pos: 'n.',   zh: '班卓琴', note: '一种圆形琴身的拨弦乐器，常与乡村音乐联系在一起。' },
    rained:    { pos: 'v.',   zh: '下雨（rain 的过去式）', note: 'rain 既可以作名词，也可以作动词。' },
    weather:   { pos: 'n.',   zh: '天气', note: 'weather 是不可数名词，不说 a weather。' },
    froze:     { pos: 'v.',   zh: '冻僵；结冰（freeze 的过去式）', note: '原句是夸张的说法，形容天气极热却说自己冻死。' },

    chariot:   { pos: 'n.',   zh: '战车；马车', note: '古代用于战争或竞赛的双轮车。' },
    carry:     { pos: 'v.',   zh: '携带；运送', note: 'carry me home 就是“带我回家”。' },
    band:      { pos: 'n.',   zh: '一群；乐队', note: 'a band of angels 指“一群天使”。' },
    before:    { pos: 'conj.', zh: '在…之前', note: 'before I do 意思是“在我做到之前”。' },

    wide:      { pos: 'adj.', zh: '宽阔的；广阔的', note: 'wide 强调宽度，broad 强调幅度大。' },
    wings:     { pos: 'n.',   zh: '翅膀（wing 的复数）', note: 'wing 也可以指建筑物的侧翼。' },
    boat:      { pos: 'n.',   zh: '小船', note: 'boat 通常比 ship 小。' },
    row:       { pos: 'v.',   zh: '划船', note: 'row 作名词时还可以指“一排”。' },
    sails:     { pos: 'v.',   zh: '航行（sail 的第三人称单数）', note: 'sail 作名词时是“帆”。' },
    loaded:    { pos: 'adj.', zh: '满载的；装载着…的', note: 'load 是动词“装载”，loaded 是它的过去分词。' },

    smear:     { pos: 'v.',   zh: '涂抹；晕开', note: '这里形容灯光在雨玻璃上糊成一片。' },
    count:     { pos: 'v.',   zh: '数；计算', note: 'count on sb. 是“依靠某人”。' },
    hums:      { pos: 'v.',   zh: '哼唱；发出低鸣', note: 'hum 的第三人称单数，形容持续的低音。' },
    climbing:  { pos: 'v.',   zh: '攀爬；上升（climb 的现在分词）', note: 'climb 也可以指数字或气温“上升”。' },
    shadow:    { pos: 'n.',   zh: '影子；阴影', note: 'cast a shadow 是“投下影子”。' },
    incomplete: { pos: 'adj.', zh: '不完整的；未完成的', note: '反义词是 complete，前缀 in- 表示否定。' },

    kettle:    { pos: 'n.',   zh: '水壶', note: 'put the kettle on 是英式说法，意为“烧水泡茶”。' },
    curtains:  { pos: 'n.',   zh: '窗帘（curtain 的复数）', note: 'draw the curtains 是“拉上窗帘”。' },
    neighbour: { pos: 'n.',   zh: '邻居', note: '英式拼写 neighbour，美式拼写 neighbor。' },
    bakery:    { pos: 'n.',   zh: '面包店', note: 'bake 是“烘烤”，-ery 表示场所。' },
    ajar:      { pos: 'adj.', zh: '半开的；虚掩的', note: '常与 door 搭配：the door was ajar。' },
    lane:      { pos: 'n.',   zh: '小巷；车道', note: '乡间小路和高速公路车道都可以叫 lane。' },

    folded:    { pos: 'v.',   zh: '折叠（fold 的过去式）', note: 'fold a paper boat 就是“折一只纸船”。' },
    bends:     { pos: 'v.',   zh: '弯曲（bend 的第三人称单数）', note: 'river bends 指河流拐弯的地方。' },
    current:   { pos: 'n.',   zh: '水流；电流', note: '作形容词时意思是“当前的”。' },
    wave:      { pos: 'v.',   zh: '挥手；n. 波浪', note: 'wave goodbye 是“挥手告别”。' },
    harbour:   { pos: 'n.',   zh: '港口；避风港', note: '英式拼写 harbour，美式拼写 harbor。' },
    follow:    { pos: 'v.',   zh: '跟随；关注', note: 'follow me 是“跟我来”。' }
  };

  var songs = [
    {
      id: 'amazing-grace',
      title: 'Amazing Grace',
      credit: 'John Newton, 1772',
      source: 'public-domain',
      hue: 42,
      blurb: '一首关于被拯救与重见光明的赞美诗，英语世界最广为传唱的旋律之一。',
      note: '写于 1772 年，作者 John Newton 曾是奴隶贩子，后来成为废奴运动支持者。歌词已进入公有领域。',
      lines: [
        { text: 'Amazing grace, how sweet the sound', zh: '奇异恩典，声音何等甜美', word: 'grace' },
        { text: 'That saved a wretch like me', zh: '它拯救了像我这样可怜的人', word: 'wretch' },
        { text: 'I once was lost, but now am found', zh: '我曾迷失，如今被寻回', word: 'lost' },
        { text: 'Was blind, but now I see', zh: '曾经眼盲，如今得见光明', word: 'blind' },
        { text: 'Through many dangers, toils and snares', zh: '穿过无数危险、辛劳与陷阱', word: 'snares' },
        { text: "'Tis grace has brought me safe thus far", zh: '是恩典一路护我平安至今', word: 'safe' }
      ]
    },
    {
      id: 'auld-lang-syne',
      title: 'Auld Lang Syne',
      credit: 'Robert Burns, 1788',
      source: 'public-domain',
      hue: 200,
      blurb: '跨年夜必唱的告别歌，用苏格兰方言追问：旧日的情谊怎能忘记？',
      note: '歌词用苏格兰方言写成：auld = old，lang syne = long ago，tak = take，o\' = of，gie\'s = give us。',
      lines: [
        { text: 'Should auld acquaintance be forgot', zh: '旧日的相识怎能被遗忘', word: 'acquaintance' },
        { text: 'And never brought to mind?', zh: '从此不再被想起？', word: 'mind' },
        { text: 'For auld lang syne, my dear', zh: '为了往昔的时光，亲爱的', word: 'dear' },
        { text: "We'll tak a cup o' kindness yet", zh: '我们再来共饮一杯善意', word: 'kindness' },
        { text: "And there's a hand, my trusty friend", zh: '伸出你的手吧，我可信赖的朋友', word: 'trusty' },
        { text: "And gie's a hand o' thine", zh: '也把你的手交给我', word: 'thine' }
      ]
    },
    {
      id: 'scarborough-fair',
      title: 'Scarborough Fair',
      credit: 'Traditional English ballad',
      source: 'public-domain',
      hue: 150,
      blurb: '一首古老的英格兰民谣，用四种香草做暗号，托人向旧日恋人传话。',
      note: '斯卡布罗集市是英格兰约克郡的中世纪集市。原句 “Without no seams” 是方言里的双重否定，标准英语应为 “without any seams”。',
      lines: [
        { text: 'Are you going to Scarborough Fair?', zh: '你要去斯卡布罗集市吗？', word: 'fair' },
        { text: 'Parsley, sage, rosemary and thyme', zh: '欧芹、鼠尾草、迷迭香和百里香', word: 'thyme' },
        { text: 'Remember me to one who lives there', zh: '代我向住在那里的一个人问好', word: 'remember' },
        { text: 'She once was a true love of mine', zh: '她曾是我真心爱过的人', word: 'true' },
        { text: 'Tell her to make me a cambric shirt', zh: '让她为我做一件细麻布衬衫', word: 'shirt' },
        { text: 'Without no seams nor needlework', zh: '不用针线，也不要接缝', word: 'seams' }
      ]
    },
    {
      id: 'oh-susanna',
      title: 'Oh! Susanna',
      credit: 'Stephen Foster, 1848',
      source: 'public-domain',
      hue: 22,
      blurb: '美国淘金时代最流行的歌之一：带着班卓琴，去路易斯安那寻找心上人。',
      note: 'Stephen Foster 被称为“美国音乐之父”。这首歌 1848 年出版，早已进入公有领域。',
      lines: [
        { text: 'I come from Alabama with my banjo on my knee', zh: '我来自阿拉巴马，班卓琴搁在膝上', word: 'banjo' },
        { text: "I'm going to Louisiana, my true love for to see", zh: '我要去路易斯安那，去见我的真爱', word: null },
        { text: 'It rained all night the day I left', zh: '我离开的那天，雨下了一整夜', word: 'rained' },
        { text: 'The weather it was dry', zh: '天气却是干燥的', word: 'weather' },
        { text: 'The sun so hot I froze to death', zh: '太阳那么毒，我却冻得要死', word: 'froze' },
        { text: "Susanna, don't you cry", zh: '苏珊娜，你别哭', word: null }
      ]
    },
    {
      id: 'swing-low',
      title: 'Swing Low, Sweet Chariot',
      credit: 'Traditional spiritual',
      source: 'public-domain',
      hue: 268,
      blurb: '19 世纪的黑人灵歌，把《圣经》里的马车唱成通往自由的希望。',
      note: '这首灵歌由 Wallis Willis 在 19 世纪创作，常被理解为奔向自由的隐喻。',
      lines: [
        { text: 'Swing low, sweet chariot', zh: '轻轻摆动吧，甜美的马车', word: 'chariot' },
        { text: 'Coming for to carry me home', zh: '来接我回家', word: 'carry' },
        { text: 'I looked over Jordan and what did I see', zh: '我望向约旦河对岸，看见了什么', word: null },
        { text: 'A band of angels coming after me', zh: '一群天使正朝我而来', word: 'band' },
        { text: 'If you get there before I do', zh: '如果你比我先到那里', word: 'before' },
        { text: "Tell all my friends I'm coming too", zh: '告诉我所有的朋友，我也来了', word: null }
      ]
    },
    {
      id: 'the-water-is-wide',
      title: 'The Water Is Wide',
      credit: 'Traditional Scottish folk song',
      source: 'public-domain',
      hue: 190,
      blurb: '一条渡不过的河，一段放不下的爱。简单的词句里全是英语的呼吸。',
      note: '这首苏格兰民谣至少可以追溯到 17 世纪，曾以 “O Waly, Waly” 的名字流传。',
      lines: [
        { text: "The water is wide, I cannot get o'er", zh: '水面辽阔，我无法渡过', word: 'wide' },
        { text: 'And neither have I wings to fly', zh: '我也没有翅膀可以飞翔', word: 'wings' },
        { text: 'Give me a boat that can carry two', zh: '给我一条能载两人的小船', word: 'boat' },
        { text: 'And both shall row, my love and I', zh: '我们一同划桨，我的爱人和我', word: 'row' },
        { text: 'A ship there is and she sails the sea', zh: '有一艘船，正航行在海上', word: 'sails' },
        { text: "She's loaded deep as deep can be", zh: '它满载而行，吃水很深', word: 'loaded' }
      ]
    },
    {
      id: 'neon-rain',
      title: 'Neon Rain',
      credit: 'Original lyrics for LyricLift',
      source: 'original',
      hue: 320,
      blurb: '原创城市夜景：雨、出租车、霓虹，还有一个走得很慢的人。',
      note: '为 LyricLift 原创的歌词，采用 CC0-1.0 释出，可自由使用与改编。',
      lines: [
        { text: 'Streetlights smear like paint across the glass', zh: '路灯像颜料在玻璃上晕开', word: 'smear' },
        { text: 'I count the taxis as they pass', zh: '我数着一辆辆驶过的出租车', word: 'count' },
        { text: 'The city hums a low and steady tune', zh: '城市低低地哼着稳定的旋律', word: 'hums' },
        { text: 'A silver moon is climbing over June', zh: '一轮银月正爬上六月的夜空', word: 'climbing' },
        { text: 'My shadow stretches long along the street', zh: '我的影子在街上拉得很长', word: 'shadow' },
        { text: 'And every step I take feels incomplete', zh: '我走的每一步都像缺了点什么', word: 'incomplete' }
      ]
    },
    {
      id: 'small-town-morning',
      title: 'Small Town Morning',
      credit: 'Original lyrics for LyricLift',
      source: 'original',
      hue: 88,
      blurb: '原创小镇清晨：水壶、窗帘、邻居、面包店，一切都慢半拍。',
      note: '为 LyricLift 原创的歌词，采用 CC0-1.0 释出，含英式拼写 neighbour 与 harbour。',
      lines: [
        { text: 'The kettle sings before the alarm clock rings', zh: '闹钟响之前，水壶先唱起了歌', word: 'kettle' },
        { text: 'The curtains glow and let the sunlight in', zh: '窗帘透亮，让阳光照进来', word: 'curtains' },
        { text: 'A neighbour waves and waters all her flowers', zh: '邻居挥挥手，给她所有的花浇水', word: 'neighbour' },
        { text: 'The bakery opens in the early hours', zh: '面包店一大早就开了门', word: 'bakery' },
        { text: 'I lace my boots and leave the door ajar', zh: '我系好靴带，把门虚掩着', word: 'ajar' },
        { text: 'The postman whistles down the quiet lane', zh: '邮差沿着安静的小巷吹着口哨', word: 'lane' }
      ]
    },
    {
      id: 'paper-boat',
      title: 'Paper Boat',
      credit: 'Original lyrics for LyricLift',
      source: 'original',
      hue: 330,
      blurb: '原创告别之歌：把烦恼折成纸船，等天气转好再出发。',
      note: '为 LyricLift 原创的歌词，采用 CC0-1.0 释出，可自由使用与改编。',
      lines: [
        { text: 'I folded all my worries into a paper boat', zh: '我把所有烦恼折成一只纸船', word: 'folded' },
        { text: 'And set it sailing where the river bends', zh: '让它在河流转弯的地方漂走', word: 'bends' },
        { text: 'The current takes it slowly out of sight', zh: '水流带着它慢慢消失在视野里', word: 'current' },
        { text: 'I wave goodbye and hope it finds a friend', zh: '我挥手告别，希望它能交到朋友', word: 'wave' },
        { text: 'Somewhere a lighthouse keeps the harbour warm', zh: '某处有座灯塔，让港口保持温暖', word: 'harbour' },
        { text: 'And I will follow when the weather turns', zh: '等天气转变，我就会跟上', word: 'follow' }
      ]
    }
  ];

  var data = { version: 1, songs: songs, vocab: vocab };
  root.LYRICLIFT_DATA = data;
  if (typeof module === 'object' && module.exports) module.exports = data;
})(typeof globalThis !== 'undefined' ? globalThis : this);
