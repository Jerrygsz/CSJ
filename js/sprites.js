// 像素精灵：用字符网格 + 调色板生成离屏画布
(function () {
  function make(rows, pal) {
    const h = rows.length;
    // 各行宽度不必一致：取最长的一行，短行右侧当作留白
    let w = 0;
    for (const r of rows) if (r.length > w) w = r.length;
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const x = c.getContext('2d');
    for (let y = 0; y < h; y++) {
      const row = rows[y];
      for (let i = 0; i < w; i++) {
        const ch = row[i];
        const col = pal[ch];
        if (col) { x.fillStyle = col; x.fillRect(i, y, 1, 1); }
      }
    }
    return c;
  }

  const K = '#1b1b2a'; // 通用描边

  const DEFS = [
    { name: 'hanli', pal: { K, H: '#2a2a36', S: '#e9bd97', G: '#3e8e4f', g: '#27613a' }, rows: [
      '....KKKK....', '...KHHHHK...', '..KHHHHHHK..', '..KSSSSSSK..', '..KSKSSKSK..',
      '...KSSSSK...', '..KGGGGGGK..', '.KGgGGGGgGK.', '.KGgGGGGgGK.', '..KgGGGGgK..',
      '..KGGKKGGK..', '..KGK..KGK..', '..KGK..KGK..', '..KKK..KKK..'
    ] },
    { name: 'wolf', pal: { K, W: '#9aa0ad', R: '#cf3b3b' }, rows: [
      'K...........', 'KWRK........', 'KWWRKKKKK...', 'KWWWWWWWWK..', 'KWKWWWWWWK..',
      '.K.KWWWWWK..', '..KWWK.KWK..', '..KWK..KWK..', '..KK....KK..'
    ] },
    { name: 'snake', pal: { K, G: '#5fae5f' }, rows: [
      'GGGGG.....', 'GGGGGGG...', '.GGGGGGGG.', '..GGGGGGGG', '.GGG..GGG.', '..G....G..', '.K......K.'
    ] },
    { name: 'bat', pal: { K, P: '#9a5fb0' }, rows: [
      'K....KK....K', 'KK..KKKK..KK', '.KKKKKKKKKK.', '..KKPPPPKK..', '...KP..PK...', '....K..K....', '............'
    ] },
    { name: 'boar', pal: { K, B: '#8a5a3b', b: '#5e3c25' }, rows: [
      '....KKKK....', '..KBBBBBBK..', '.KBBBBBBBBK.', 'KBBBBBBBBBBK', 'KBbBBBBBBBbK',
      'K.BBBBBBBB.K', '..KBBBBBBK..', '..KBK.KBK...', '..KBK.KBK...', '..KK...KK...'
    ] },
    // 血玉蜘蛛：ch385「两只『血玉蜘蛛』…个头已经涨到了头颅般大小」「一级上阶」。
    // 俯视视角 —— 八条腿向四周张开、中间一团白身、头上两颗红眼（「血玉」的朱点）。
    // 一坑：只画一个白圆读成「一颗白纽扣」；蜘蛛靠「八条腿向外张 + 身子明显小于腿的跨度」
    // 才认得出来。腿是 K 描边线，身子是 W 白、w 是身下阴影、R 是那对红眼。
    { name: 'xueyuzhizhu', pal: { K, W: '#e8e8e4', w: '#b4b4ae', R: '#b03030' }, rows: [
      'K..K......K..K',
      '.K..K....K..K.',
      '..K..K..K..K..',
      '...K..KK..K...',
      '...KWWWWWWK...',
      '..KWWWWWWWWK..',
      '..KWWWRRWWWK..',
      '..KWWWRRWWWK..',
      '..KWWWWWWWWK..',
      '..KWWWWWWWWK..',
      '...KWWWWWWK...',
      '...K..KK..K...',
      '..K..K..K..K..',
      '.K..K....K..K.'
    ] },
    { name: 'bandit', pal: { K, H: '#2a2a36', S: '#e9bd97', d: '#6e5a3f', B: '#8a5a3b', b: '#5e3c25' }, rows: [
      '....KKKK....', '...KHHHHK...', '..KHHHHHHK..', '..KSSSSSSK..', '..KSKSSKSK..',
      '...KSSSSK...', '..KddddddK..', '.KdBBBBBBdK.', '.KdBbBBbBdK.', '..KdBBBBdK..',
      '..KddKKddK..', '..KdK..KdK..', '..KdK..KdK..', '..KKK..KKK..'
    ] },
    { name: 'assassin', pal: { K, H: '#15151f', S: '#e9bd97', d: '#23232e', B: '#15151f', b: '#0e0e14' }, rows: [
      '....KKKK....', '...KHHHHK...', '..KHHHHHHK..', '..KSSSSSSK..', '..KSKSSKSK..',
      '...KSSSSK...', '..KddddddK..', '.KdBBBBBBdK.', '.KdBbBBbBdK.', '..KdBBBBdK..',
      '..KddKKddK..', '..KdK..KdK..', '..KdK..KdK..', '..KKK..KKK..'
    ] },
    { name: 'ghoul', pal: { K, Z: '#aebf9a', z: '#7a8a66', g: '#6a8a5a' }, rows: [
      '....KKKK....', '...KZZZZK...', '..KZZZZZZK..', '..KZKKZZKZK.', '..KZZZZZZK..',
      '...KZzzZK...', '..KZZZZZZK..', '.KZgZZZZgZK.', '..KZZZZZZK..', '..KZK..KZK..',
      '..KZK..KZK..', '..KKK..KKK..', '............'
    ] },
    { name: 'blacklord', pal: { K, H: '#2a2a36', S: '#e9bd97', R: '#b03a3a', r: '#7a2020' }, rows: [
      '....KKKKKK....', '...KHHHHHHK...', '..KHHHHHHHHK..', '..KHSSSSSSHK..', '...KSSSSSSK...',
      '..KRRRRRRRRK..', '.KRRRRRRRRRRK.', '.KRrRRRRRrRRK.', '.KRRRRRRRRRRK.', '..KRRRRRRRRK..',
      '..KRKRRRRKRK..', '...KRK..KRK...', '...KRK..KRK...', '...KKK..KKK...', '..............', '..............'
    ] },
    { name: 'mo', pal: { K, H: '#d8d8e0', S: '#e9bd97', G: '#8a93a3', g: '#5a6478' }, rows: [
      '......KKKK......', '.....KHHHHK.....', '....KHHHHHHK....', '....KSSSSSSK....', '....KSKSKSKS....',
      '.....KSSSSK.....', '....KGGGGGGK....', '...KGGGGGGGGK...', '..KGGGGGGGGGGK..', '..KGgGGGGGGgGK..',
      '..KGGGGGGGGGGK..', '..KGGGGGGGGGGK..', '...KGGGGGGGGK...', '...KGKGGGGKGK...', '...KGK.GG.KGK...', '...KKK....KKK...'
    ] },
    // ---- 际遇人物 / 支线景物 ----
    { name: 'hermit', pal: { K, H: '#dfe2e6', S: '#d8b48f', G: '#7a7466', g: '#57523f' }, rows: [
      '....KKKK....', '...KHHHHK...', '..KHHHHHHK..', '..KSSSSSSK..', '..KSKSSKSK..',
      '...KSSSSK...', '..KGGGGGGK..', '.KGgGGGGgGK.', '.KGgGGGGgGK.', '..KgGGGGgK..',
      '..KGGKKGGK..', '..KGK..KGK..', '..KGK..KGK..', '..KKK..KKK..'
    ] },
    { name: 'disciple', pal: { K, H: '#2a2a36', S: '#e9bd97', G: '#3f6fa8', g: '#2b4d78' }, rows: [
      '....KKKK....', '...KHHHHK...', '..KHHHHHHK..', '..KSSSSSSK..', '..KSKSSKSK..',
      '...KSSSSK...', '..KGGGGGGK..', '.KGgGGGGgGK.', '.KGgGGGGgGK.', '..KgGGGGgK..',
      '..KGGKKGGK..', '..KGK..KGK..', '..KGK..KGK..', '..KKK..KKK..'
    ] },
    { name: 'rogue', pal: { K, H: '#22201c', S: '#d9b28c', G: '#6b5533', g: '#4a3a22' }, rows: [
      '....KKKK....', '...KHHHHK...', '..KHHHHHHK..', '..KSSSSSSK..', '..KSKSSKSK..',
      '...KSSSSK...', '..KGGGGGGK..', '.KGgGGGGgGK.', '.KGgGGGGgGK.', '..KgGGGGgK..',
      '..KGGKKGGK..', '..KGK..KGK..', '..KGK..KGK..', '..KKK..KKK..'
    ] },
    { name: 'grave', pal: { K, b: '#7a5a3b', s: '#5f5548' }, rows: [
      '..........', '.....K....', '....KbK...', '....KbK...', '..KKKKKK..',
      '.KssssssK.', 'KssssssssK', '.KssssssK.', '..KKKKKK..'
    ] },
    { name: 'bag', pal: { K, b: '#8a6a3a', B: '#6b5230' }, rows: [
      '..........', '...KKKK...', '..KbbbbK..', '.KbBBBBbK.', '.KBBBBBBK.',
      '.KBBBBBBK.', '..KBBBBK..', '...KKKK...'
    ] },
    { name: 'shigui', pal: { K, s: '#6d7078', S: '#8f949e' }, rows: [
      '..............', '....KKKKKK....', '...KssssssK...', '..KssSSssssK..',
      '..KsKKssKKsK..', '..KssssssssK..', '.KsssKKKKsssK.', '.KssKssssKssK.',
      '.KssKssssKssK.', '..KssKKKKssK..', '..KssssssssK..', '...KssssssK...',
      '....KKKKKK....', '..............'
    ] },
    { name: 'ape', pal: { K, B: '#7a5230', b: '#5a3c22', S: '#c99a6a' }, rows: [
      '....KKKK....', '...KBBBBK...', '..KBSSSSBK..', '..KSKSSKSK..', '...KSSSSK...',
      '..KBBBBBBK..', '.KBBBBBBBBK.', '.KBbBBBBbBK.', '.KBKBBBBKBK.', '..KBBBBBBK..',
      '..KBBK.KBBK.', '..KBBK.KBBK.', '..KKK...KKK.', '............'
    ] },
    { name: 'gem', pal: { C: '#5fd2e0', Y: '#e8f4f0' }, rows: [
      '.CCCC.', 'CCYYCC', 'CYCCYC', 'CYCCYC', 'CCYYCC', '.CCCC.'
    ] },
    { name: 'herb', pal: { R: '#d23a3a', W: '#f0c0c0', G: '#4f9a4f' }, rows: [
      '...R...', '...R...', '..RRR..', '.RRWRR.', '..RRR..', '...R...', '...G...'
    ] },
    { name: 'tree', pal: { G: '#3f8f4f', g: '#2f7a3f', b: '#6e4a2b', B: '#7a5a3b' }, rows: [
      '.....GGGGGG.....', '...GGGGGGGGGG...', '..GGGGGGGGGGGG..', '.GGGGGgGGGGGGGG.',
      '.GGGGGGGGGGGGGG.', '.GGGGGGGGGGGGGG.', '..GGGGGGGGGGGG..', '...GGGGGGGGGG...',
      '.....bBBb.......', '.....bBBb.......', '.....bBBb.......', '.....bBBb.......',
      '.....bBBb.......', '....b.BBb.......', '....b.bBb.......', '....b..b........', '....b..b........', '....b..b........'
    ] },
    { name: 'rock', pal: { K, w: '#9aa0ad', d: '#6a7180' }, rows: [
      '............', '...KKKKKK...', '..KwwwwwwK..', '.KwwwwwwwwK.', '.KwddwwddwK.', '..KwwwwwwK..', '...KKKKKK...'
    ] },
    { name: 'tuft', pal: { g: '#4f9a4f' }, rows: [
      '........', '..g.g...', '.ggggg..', 'ggggggg.'
    ] },
    { name: 'sword', pal: { K, W: '#d8e0ee' }, rows: [
      '.KKWWWWK.', 'KKWWWWWWK', '.KKWWWWK.'
    ] },
    { name: 'ebullet', pal: { K, P: '#c060c0', R: '#ff5050' }, rows: [
      '.KKK.', 'KPRPK', 'PRRRP', 'KPRPK', '.KKK.'
    ] },

    // ================= 筑基 · 金丹篇（越国 / 乱星海） =================
    // 鬼灵门少主王蝉：一身锦袍，腰上挂金。笑起来眼睛不动。
    { name: 'wangchan', pal: { K, H: '#2a2030', S: '#f0cba4', G: '#8e2f3a', g: '#6b1f2a', Y: '#ffd24a' }, rows: [
      '....KKKK....', '...KHHHHK...', '..KHHHHHHK..', '..KSSSSSSK..', '..KSKSSKSK..',
      '...KSSSSK...', '..KGGGGGGK..', '.KGYGGGGYGK.', '.KGYGGGGYGK.', '..KgGGGGgK..',
      '..KGGKKGGK..', '..KGK..KGK..', '..KGK..KGK..', '..KKK..KKK..'
    ] },
    // 女修（汪凝 / 紫灵那一类）：长发过肩，衣色偏紫
    { name: 'nvxiu', pal: { K, H: '#1e1a24', S: '#f2d0ac', G: '#b85f8a', g: '#8a3f66' }, rows: [
      '...KKKKKK...', '..KHHHHHHK..', '..KHHHHHHK..', '..KHSSSSHK..', '..KHSKSSKH..',
      '...KSSSSK...', '..KGGGGGGK..', '.KGgGGGGgGK.', '.KGgGGGGgGK.', '..KGGGGGGK..',
      '..KGGGGGGK..', '..KGK..KGK..', '..KKK..KKK..', '..KKK..KKK..'
    ] },
    // 乱星海的老渔夫：斗笠压得低，一身咸味
    { name: 'laoyu', pal: { K, W: '#c8a861', S: '#d8b48f', G: '#5b6b78', g: '#3f4c56' }, rows: [
      '...KKKKKK...', '..KWWWWWWK..', '.KWWWWWWWWK.', '..KSSSSSSK..', '..KSKSSKSK..',
      '...KSSSSK...', '..KGGGGGGK..', '.KGgGGGGgGK.', '.KGgGGGGgGK.', '..KgGGGGgK..',
      '..KGGKKGGK..', '..KGK..KGK..', '..KKK..KKK..'
    ] },
    // 金青：青衫散修，在乱星海做古修遗址的买卖
    { name: 'jinqing', pal: { K, H: '#2b2b30', S: '#e9bd97', G: '#3f7a63', g: '#2b5544' }, rows: [
      '....KKKK....', '...KHHHHK...', '..KHHHHHHK..', '..KSSSSSSK..', '..KSKSSKSK..',
      '...KSSSSK...', '..KGGGGGGK..', '.KGgGGGGgGK.', '.KGgGGGGgGK.', '..KgGGGGgK..',
      '..KGGKKGGK..', '..KGK..KGK..', '..KGK..KGK..', '..KKK..KKK..'
    ] },
    // 鬼修：面无血色，袍子是深的，眼窝是空的
    { name: 'guixiu', pal: { K: '#141018', H: '#1a2a22', B: '#c8d8c0', D: '#2a3b33', d: '#1a271f' }, rows: [
      '....KKKK....', '...KHHHHK...', '..KHHHHHHK..', '..KBBBBBBK..', '..KBKBBKBK..',
      '...KBBBBK...', '..KDDDDDDK..', '.KDdDDDDdDK.', '.KDdDDDDdDK.', '..KdDDDDdK..',
      '..KDDKKDDK..', '..KDK..KDK..', '..KDK..KDK..', '..KKK..KKK..'
    ] },
    // 海妖兽：脊背有一道背鳍，眼睛是暗红的
    { name: 'haishou', pal: { K: '#101828', W: '#3f6f8f', w: '#2b5570', R: '#d04040', T: '#e8f0f8' }, rows: [
      '..K.............', '.KWK............', 'KWWWK...........', 'KWWWWWKKKKKKK...',
      'KWWWWWWWWWWWWK..', '.KWWWWWWWWWWWWK.', '..KWWKWWKWWWWWK.', '..KWWK.WWK.KWWK.',
      '..KRRK.KRRK.KKK.', '...KK...KK......'
    ] },
    // 机关傀儡：黑铁打的身子，胸口一块火纹
    { name: 'kui', pal: { K: '#1a1a24', M: '#7d8595', m: '#5a6272', R: '#ff7a3a' }, rows: [
      '..KKKKKKKKKK..', '.KMMMMMMMMMMK.', '.KMKMMMMMMKMK.', '.KMMMMMMMMMMK.',
      '.KMMKKKKKKMMK.', '.KMMKRRRRKMMK.', '.KMMKKKKKKMMK.', '.KMMMMMMMMMMK.',
      '..KKKKKKKKKK..', '..KmK....KmK..', '..KmK....KmK..', '..KmK....KmK..',
      '..KKK....KKK..'
    ] },
    // 毒蛟：昂着头立起来，一对短角，毒绿的鳞，眼睛是烧红的
    { name: 'dujiao', pal: { K: '#0e1a14', G: '#3f7a52', g: '#27543a', R: '#ff5a2a', T: '#dfe8d0' }, rows: [
      '..K......K..', '..KGK..KGK..', '..KGGGGGGK..', '..KGRGGRGK..', '..KGGGGGGK..',
      '...KGGGGK...', '...KGTTGK...', '....KGGK....', '...KGGGGK...', '..KGGGGGGK..',
      '..KGKGGKGK..', '..KGK..KGK..', '.KGGK..KGGK.', '.KgGK..KGgK.', '..KK....KK..'
    ] },
    // 地火：地脉火气凝出来的，没有固定形状，火舌卷成人形
    { name: 'huoling', pal: { K: '#3a1206', R: '#ff4a12', O: '#ff8a2a', Y: '#ffe27a' }, rows: [
      '.....KKK......', '....KRRK......', '...KRROK......', '..KROYOK......',
      '.KROYYYOK.....', 'KROYYYYYOK....', 'KROYYYYYYOK...', 'KROYYYYYYOK...',
      '.KOYYYYYOK....', '..KOYYYOK.....', '...KOOOK......', '....KKK.......'
    ] },
    // 内门弟子：白袍玉冠，和杂役的深绿一眼就能分开
    { name: 'neimen', pal: { K, H: '#242430', S: '#e9bd97', G: '#dfe6ee', g: '#aab4c2', B: '#8a6a2a' }, rows: [
      '....KKKK....', '...KHHHHK...', '..KHHHHHHK..', '..KSSSSSSK..', '..KSKSSKSK..',
      '...KSSSSK...', '..KGGGGGGK..', '.KGGGGGGGGK.', '.KGgGGGGgGK.', '..KBBBBBBK..',
      '..KGGGGGGK..', '..KGGKKGGK..', '..KGK..KGK..', '..KKK..KKK..'
    ] },
    // 林师兄：墨紫袍，脸白得没有血色，眼窝是陷进去的（千竹教的夺舍功夫在身上）
    { name: 'linmo', pal: { K: '#0d0a10', H: '#141018', S: '#cfd4cd', G: '#3a2f4a', g: '#281f34', B: '#6d1c26' }, rows: [
      '....KKKK....', '...KHHHHK...', '..KHHHHHHK..', '..KSSSSSSK..', '..KSKSSKSK..',
      '...KSSSSK...', '..KGGGGGGK..', '.KGGGGGGGGK.', '.KGgGGGGgGK.', '..KBBBBBBK..',
      '..KGGGGGGK..', '..KGGKKGGK..', '..KGK..KGK..', '..KKK..KKK..'
    ] },
    // ---- 灵宠 ----
    // 啼魂兽：灰白小兽，尾巴翘着，眼睛是红的
    { name: 'tihun', pal: { K: '#1b1b2a', W: '#cfd6e0', w: '#9aa4b4', R: '#ff6a6a' }, rows: [
      '..KKKK......', '.KWWWWK.....', 'KWWKWWWK....', 'KWWWWWWKKK..', 'KWWWWWWWWWK.',
      '.KWWWWRWWWK.', '..KWWWWWWK..', '..KWWWWWK...', '..KWK.KWK...', '..KK...KK...'
    ] },
    // 噬金虫：金壳，背上三道纹
    { name: 'shijin', pal: { K: '#241a06', G: '#e8c552', g: '#a8862a', R: '#ff5a3a' }, rows: [
      '..KKKK....', '.KGGGGK...', 'KGKGGKGKK.', 'KGGGGGGGGK', 'KGgGGgGGGK',
      '.KGGGGGGK.', '..KGGGGK..', '..KRKKRK..', '...KK.KK..'
    ] },
    // 六翼霜蚣：冰蓝身子，两侧短翼
    { name: 'liuyi', pal: { K: '#102029', B: '#8fd0e8', b: '#4f8fa8' }, rows: [
      '..K......K....', '.KBK....KBK...', 'KBBKKKKKKBBK..', 'KBBBBBBBBBBK..',
      '.KBBbbbbBBK...', '..KBK..KBK....', '..KBK..KBK....', '...K....K.....'
    ] },
    // 银月（器灵本体）：银白小狼，眼睛是月色的
    { name: 'yinyuepet', pal: { K: '#151a24', W: '#e8eef8', w: '#a8b6cc', B: '#9ad8ff' }, rows: [
      '..K.....K...', '.KWK...KWK..', '.KWWKKKWWK..', 'KWWWKWWWWK..', 'KWWBWWWBWWK.',
      '.KWWWWWWK...', '..KWWWWK....', '..KWK.WK....', '..KK...KK...'
    ] },
    // 冰凤：冰蓝羽，尾羽长
    { name: 'bingfeng', pal: { K: '#101a24', B: '#bfe6f5', b: '#6aa8c8', Y: '#ffe9a0' }, rows: [
      '.....KKK......', '....KBBBK.....', '...KBBBBBK....', '..KBBKBBKBBK..',
      '.KBBBBBBBBBK..', 'KBBKBBBBBKBBK.', '.KK.KBBBBK.KK.', '....KBBK......',
      '...KBK.KBK....', '..KK.....KK...'
    ] },
    // 飞鸽：联机「飞鸽传书」的鸽子。正视图振翅，白羽灰影金喙，与画面同一套描边配色
    { name: 'dove', pal: { K: '#1b1b2a', W: '#f2ece0', D: '#c9c2b4', Y: '#c9a24a', E: '#2b241a' }, rows: [
      '.....KKK.....', '....KWWWK....', '....KWWEK....', '..KKKWWWKKK..',
      '.KWWKWWWKWWK.', 'KWWWWWWWWWWWK', '.KWDWWWWWDWK.', '..KWWWWWWWK..',
      '....KYYYK....'
    ] },

    // ================= 具名人物（按原著描写各画一张） =================
    // 共用模板的毛病：青颜真人、热火仙尊、景阳上人、采药老汉全是同一个 hermit，
    // 十二个 boss 共用一张 mo —— 玩家分不出谁是谁，人物就白写了。
    // 这里每人一张，骨架仍是同一套 12/14 宽小人（风格不散），
    // 差异全落在「头顶轮廓 + 面容 + 袍色 + 腰饰」这四处，也是像素小人唯一看得清的四处。

    // 墨大夫：原著「面色焦黄、病怏怏」「脸上黑气」「手上有老茧」→ 医者方巾、枯黄脸、下巴一团黑气、腰挂药囊
    { name: 'mo2', pal: { K: '#12161a', W: '#cfcbbc', S: '#d9bd86', M: '#6b6350', G: '#7e848c', g: '#575d66', B: '#8a6a2a' }, rows: [
      '...KKKKKK...',
      '..KWWWWWWK..',
      '..KWSSSSWK..',
      '..KSSSSSSK..',
      '..KSKSSKSK..',
      '...KSMMSK...',
      '..KGGGGGGK..',
      '.KGgGGGGgGK.',
      '.KGgGGGGgGK.',
      '..KgBBBBgK..',
      '..KGGKKGGK..',
      '..KGK..KGK..',
      '..KGK..KGK..',
      '..KKK..KKK..'
    ] },
    // 厉飞雨：瘦削俊秀、剑使得最利落。高束发（剑客束发才利落）、深蓝劲装、皮带束腰
    { name: 'lifeiyu', pal: { K: '#1b1b2a', H: '#23202a', S: '#e2bd97', G: '#2b3a5c', g: '#1b2740', B: '#7a5a3a' }, rows: [
      '....KHHK....',
      '...KHHHHK...',
      '..KSHHHHSK..',
      '..KSSSSSSK..',
      '..KSKSSKSK..',
      '...KSSSSK...',
      '..KGGGGGGK..',
      '.KGgGGGGgGK.',
      '.KGgGGGGgGK.',
      '..KgBBBBgK..',
      '..KGGKKGGK..',
      '..KGK..KGK..',
      '..KGK..KGK..',
      '..KKK..KKK..'
    ] },
    // 张铁：百锻堂的铁匠，后来被炼成巨汉。光头、赤膊宽肩、皮围裙
    { name: 'zhangtie', pal: { K: '#1a1614', S: '#d9ab7e', B: '#7a5a3a', b: '#573c24', s: '#3e2c1a' }, rows: [
      '...KSSSSK...',
      '..KSSSSSSK..',
      '..KSSSSSSK..',
      '..KSKSSKSK..',
      '...KSSSSK...',
      '..KSSSSSSK..',
      '.KSSSSSSSSK.',
      '.KBBBBBBBBK.',
      '.KBbbbbbbBK.',
      '.KBbbbbbbBK.',
      '..KssKKssK..',
      '..KsK..KsK..',
      '..KsK..KsK..',
      '..KKK..KKK..'
    ] },
    // 李化元：黄枫谷韩立的师傅。玉冠、灰发、白须、赭黄袍、玉带 —— 门里长老的分量
    { name: 'lihuayuan', pal: { K: '#1b1b2a', Y: '#c8d4d0', H: '#3a3630', S: '#d8b48f', W: '#e2e0d6', G: '#a8823c', g: '#7d5e26', B: '#5f8a7c' }, rows: [
      '...KKKKKK...',
      '..KYYYYYYK..',
      '..KHHHHHHK..',
      '..KSSSSSSK..',
      '..KSKSSKSK..',
      '..KSWWWWSK..',
      '..KGGGGGGK..',
      '.KGgGGGGgGK.',
      '.KGgGGGGgGK.',
      '..KgBBBBgK..',
      '..KGGKKGGK..',
      '..KGK..KGK..',
      '..KGK..KGK..',
      '..KKK..KKK..'
    ] },
    // 南宫婉：掩月宗。「面容娇艳欲滴」「常年头戴面纱」→ 面纱是她的招牌，白衣是掩月宗的色
    // 面纱原本只占下巴一行，在纸上读不出来；改成罩住口鼻、两侧垂到胸前，
    // 纱色调到 s≈0.18，墨化后才落得到石绿档（再淡就整片归宣纸白，和白袍糊在一起）
    { name: 'nangongwan', pal: { K: '#1b1b2a', H: '#1d1a22', S: '#f0cfab', W: '#9fbcb4', G: '#e8e8e2', g: '#c0c2bc', B: '#7c9e96' }, rows: [
      '....KKKK....',
      '...KHHHHK...',
      '..KHHHHHHK..',
      '..KSSSSSSK..',
      '..KSKSSKSK..',
      '..KWWWWWWK..',
      '..KWGGGGWK..',
      '.KWgGGGGgWK.',
      '.KWgGGGGgWK.',
      '..KgBBBBgK..',
      '..KGGGGGGK..',
      '..KGK..KGK..',
      '..KKK..KKK..',
      '..KKK..KKK..'
    ] },
    // 紫灵：乱星海最出名的美人，「衣裳偏紫」。高髻、紫衣、金带 —— 一看就是被人围着的那位
    { name: 'ziling', pal: { K: '#1b1b2a', H: '#241a2c', S: '#f4d8bc', G: '#7a4a8c', g: '#563068', B: '#c8a850' }, rows: [
      '.....KK.....',
      '....KHHK....',
      '...KHHHHK...',
      '..KSSSSSSK..',
      '..KSKSSKSK..',
      '...KSSSSK...',
      '..KGGGGGGK..',
      '.KGgGGGGgGK.',
      '.KGgGGGGgGK.',
      '..KgBBBBgK..',
      '..KGGGGGGK..',
      '..KGK..KGK..',
      '..KKK..KKK..',
      '..KKK..KKK..'
    ] },
    // 元瑶：「肌肤赛雪」「黑衣黑裙」「婀娜身段」→ 黑裙、露肩、雪肤、暗红腰带
    // 腰带原来是 h≈348 的暗红，墨化落到"墨紫"档，跟黑裙并成一片，等于没系；
    // 挪到 h≈3 的正朱砂相（#a02a24），才压得住黑
    { name: 'yuanyao', pal: { K: '#12100f', H: '#16141a', S: '#f8e0c8', G: '#1e1c22', g: '#2e2c34', B: '#a02a24' }, rows: [
      '....KKKK....',
      '..KHHHHHHK..',
      '..KHHSSHHK..',
      '..KSSSSSSK..',
      '..KSKSSKSK..',
      '..KSSSSSSK..',
      '..KGGGGGGK..',
      '.KGSGGGGSGK.',
      '.KGgGGGGgGK.',
      '..KGBBBBGK..',
      '..KGGGGGGK..',
      '..KGK..KGK..',
      '..KKK..KKK..',
      '..KKK..KKK..'
    ] },
    // 大衍神君：寄身傀儡，「一身黄衫，肌肤如玉，神情冰冷，一丝笑容都没有」→ 玉肤、黄衫、面无表情
    { name: 'dayan', pal: { K: '#1b1b2a', H: '#2b2820', S: '#f0e8dc', G: '#c8a84a', g: '#9a7d2c', B: '#6a6250' }, rows: [
      '....KKKK....',
      '...KHHHHK...',
      '..KHHHHHHK..',
      '..KSSSSSSK..',
      '..KSKSSKSK..',
      '...KSSSSK...',
      '..KGGGGGGK..',
      '.KGgGGGGgGK.',
      '.KGgGGGGgGK.',
      '..KgBBBBgK..',
      '..KGGKKGGK..',
      '..KGK..KGK..',
      '..KGK..KGK..',
      '..KKK..KKK..'
    ] },
    // 陆师兄：内门弟子，白玉冠、白袍、玉带。比白袍杂役多一顶冠、一条宽玉带
    { name: 'luxiong', pal: { K: '#1b1b2a', W: '#eef2f4', H: '#2c2c34', S: '#e8c8a4', G: '#e6e8e4', g: '#b8bcc0', B: '#7aa0a8' }, rows: [
      '...KKKKKK...',
      '..KWWWWWWK..',
      '..KHHHHHHK..',
      '..KSSSSSSK..',
      '..KSKSSKSK..',
      '...KSSSSK...',
      '..KGGGGGGK..',
      '.KGGGGGGGGK.',
      '.KGgGGGGgGK.',
      '..KBBBBBBK..',
      '..KGGGGGGK..',
      '..KGK..KGK..',
      '..KGK..KGK..',
      '..KKK..KKK..'
    ] },
    // 青颜真人：散修里的「真人」，道髻、青袍、白须。
    // ch129「一张青色斑斑的脸孔，实在有些惊人」——青斑是他这个外号的来处，脸上必须有 C。
    { name: 'qingyan', pal: { K: '#1b1b2a', H: '#33302a', S: '#dcc09a', W: '#e4e2d6', G: '#3d8a78', g: '#285f52', B: '#8a7a4a', C: '#5e9e88' }, rows: [
      '....KKKK....',
      '...KHHHHK...',
      '..KHHHHHHK..',
      '..KSSSCSSK..',
      '..KSKCSKSK..',
      '..KSWWWWSK..',
      '..KGGGGGGK..',
      '.KGgGGGGgGK.',
      '.KGgGGGGgGK.',
      '..KgBBBBgK..',
      '..KGGKKGGK..',
      '..KGK..KGK..',
      '..KGK..KGK..',
      '..KKK..KKK..'
    ] },
    // 热火仙尊：赤袍裹身，袍上两道暗火纹，金带。仙尊得有点压人的红
    { name: 'rehuo', pal: { K: '#1b1b2a', H: '#2a2028', S: '#e0b89a', R: '#b8362a', r: '#8a2418', g: '#8a2418', B: '#e8c452' }, rows: [
      '...KKKKKK...',
      '..KHHHHHHK..',
      '..KSSSSSSK..',
      '..KSKSSKSK..',
      '...KSSSSK...',
      '..KRRRRRRK..',
      '.KRRRRRRRRK.',
      '.KRrRRRRrRK.',
      '..KRRRRRRK..',
      '..KgBBBBgK..',
      '..KRRKKRRK..',
      '..KRK..KRK..',
      '..KRK..KRK..',
      '..KKK..KKK..'
    ] },
    // 景阳上人：寿眉长垂的老修士，素袍，不张扬
    { name: 'jingyang', pal: { K: '#1b1b2a', H: '#4a463c', S: '#dcc4a0', W: '#f2f0e6', G: '#d6d4c8', g: '#a8a89c', B: '#6a7a6a' }, rows: [
      '...KKKKKK...',
      '..KHHHHHHK..',
      '..KSSSSSSK..',
      '..KSKSSKSK..',
      '..KSWWWWSK..',
      '...KSSSSK...',
      '..KGGGGGGK..',
      '.KGgGGGGgGK.',
      '.KGgGGGGgGK.',
      '..KgBBBBgK..',
      '..KGGKKGGK..',
      '..KGK..KGK..',
      '..KGK..KGK..',
      '..KKK..KKK..'
    ] },
    // 蟹道人：原著「面容儒雅的中年男子」「脸色木然」。方巾、褐袍，越朴素越像他
    { name: 'xiedaoren', pal: { K: '#1b1b2a', W: '#8a7a62', S: '#d8b892', G: '#6a5844', g: '#4a3c2c', B: '#3e3428' }, rows: [
      '...KKKKKK...',
      '..KWWWWWWK..',
      '..KWSSSSWK..',
      '..KSSSSSSK..',
      '..KSKSSKSK..',
      '...KSSSSK...',
      '..KGGGGGGK..',
      '.KGgGGGGgGK.',
      '.KGgGGGGgGK.',
      '..KgBBBBgK..',
      '..KGGKKGGK..',
      '..KGK..KGK..',
      '..KGK..KGK..',
      '..KKK..KKK..'
    ] },
    // 金童：原著「约莫八九岁年纪的女童，头顶一束金色毛发高高竖立，粉雕玉琢」→ 那一束金毛就是她的身份
    { name: 'jintong', pal: { K: '#241a08', Y: '#e8c040', S: '#f6ddc4', G: '#c8a848', g: '#a8862a', B: '#8a5a2a' }, rows: [
      '......Y.....',
      '.....YY.....',
      '...KKKKKK...',
      '..KYYYYYYK..',
      '..KSSSSSSK..',
      '..KSKSSKSK..',
      '...KSSSSK...',
      '..KGGGGGGK..',
      '.KGgGGGGgGK.',
      '..KgBBBBgK..',
      '..KGGGGGGK..',
      '..KGK..KGK..',
      '..KKK..KKK..',
      '..KKK..KKK..'
    ] },
    // 柳乐儿：「瓷娃娃般精致面容」的女童。深褐发、瓷白脸、青布衫
    { name: 'liuleer', pal: { K: '#1b1b2a', H: '#241c18', S: '#f8e4d0', G: '#8a9a76', g: '#66755a', B: '#a8845a' }, rows: [
      '....KKKK....',
      '...KHHHHK...',
      '..KHHHHHHK..',
      '..KSSSSSSK..',
      '..KSKSSKSK..',
      '...KSSSSK...',
      '..KGGGGGGK..',
      '.KGgGGGGgGK.',
      '..KgBBBBgK..',
      '..KGGGGGGK..',
      '..KGGGGGGK..',
      '..KGK..KGK..',
      '..KKK..KKK..',
      '..KKK..KKK..'
    ] },

    // ================= 具名首领（后期同一个「魔修」「内门弟子」演了二十场的都在这） =================
    // 越皇：一国之主，冕板、赭黄龙袍、金纹玉带 —— 越国这条线的顶，得穿出「朝廷」而不是「魔修」
    { name: 'yuehuang', pal: { K: '#1b1b2a', Y: '#e8c452', H: '#2a2018', S: '#e0bc98', W: '#e4e0d4', G: '#b8862a', g: '#8a6320', B: '#5f7a5a' }, rows: [
      '...KKKKKK...',
      '..KYYYYYYK..',
      '..KHHHHHHK..',
      '..KSSSSSSK..',
      '..KSKSSKSK..',
      '..KSWWWWSK..',
      '..KGGGGGGK..',
      '.KGYGGGGYGK.',
      '.KGGGGGGGGK.',
      '..KgBBBBgK..',
      '..KGGKKGGK..',
      '..KGK..KGK..',
      '..KGK..KGK..',
      '..KKK..KKK..'
    ] },
    // 万天明：逆星盟主，六道传人一脉。玄袍上六点朱砂，腰缠朱带 —— 魔道的「法」都在这几个红点上
    { name: 'liudao', pal: { K: '#16121a', H: '#1e1a22', S: '#d8c0a0', G: '#241c28', g: '#382e3c', R: '#a8281c' }, rows: [
      '...KKKKKK...',
      '..KHHHHHHK..',
      '..KHSSSSHK..',
      '..KSSSSSSK..',
      '..KSKSSKSK..',
      '...KSSSSK...',
      '..KGGGGGGK..',
      '.KGRGGGGRGK.',
      '.KGgGGGGgGK.',
      '..KgRRRRgK..',
      '..KGGKKGGK..',
      '..KGK..KGK..',
      '..KGK..KGK..',
      '..KKK..KKK..'
    ] },
    // 乾老魔：阴罗宗大长老，修「五子同心魔」，真身附在五道白影里。左肩那一片白就是那五道影
    { name: 'qianlaomo', pal: { K: '#141018', H: '#2a2620', S: '#c8b094', W: '#e0ddd2', G: '#1e1a1e', g: '#2e2a30', B: '#7a2432' }, rows: [
      '...KKKKKK...',
      '..KHHHHHHK..',
      '..KSSSSSSK..',
      '..KSKSSKSK..',
      '...KSSSSK...',
      '..KWWWWSK...',
      '..KGGGGGGK..',
      '.KWGgGGGGgK.',
      '.KWGgGGGGgK.',
      '..KgBBBBgK..',
      '..KGGKKGGK..',
      '..KGK..KGK..',
      '..KGK..KGK..',
      '..KKK..KKK..'
    ] },
    // 玄骨上人：原著现身的是一副「少年」面孔，性情却阴狠嗜血。少年白脸 + 玄袍骨白纹，这个反差就是他的识别符
    { name: 'xuangu', pal: { K: '#141018', H: '#141018', S: '#e6d0b8', G: '#3a2f4c', g: '#251e33', W: '#d8d2c0', B: '#6a5040' }, rows: [
      '....KKKK....',
      '...KHHHHK...',
      '..KHHHHHHK..',
      '..KSSSSSSK..',
      '..KSKSSKSK..',
      '...KSSSSK...',
      '..KGGGGGGK..',
      '.KGgGGGGgGK.',
      '.KGWGGGGWGK.',
      '..KgBBBBgK..',
      '..KGGKKGGK..',
      '..KGK..KGK..',
      '..KGK..KGK..',
      '..KKK..KKK..'
    ] },
    // 夜叉王：灵界异族，青面、獠牙、骨甲。整场只有这一个长獠牙的，一眼就认得
    { name: 'yecha', pal: { K: '#10201a', B: '#3e7a62', T: '#f0ece0', W: '#d8d0bc' }, rows: [
      '..K.KKKK.K..',
      '..KKBBBBKK..',
      '..KBBBBBBK..',
      '..KBKBBKBK..',
      '..KBTBBTBK..',
      '...KBBBBK...',
      '..KWWWWWWK..',
      '.KWBWWWWBWK.',
      '.KWWWWWWWWK.',
      '..KWBBBBWK..',
      '..KWWKKWWK..',
      '..KWK..KWK..',
      '..KWK..KWK..',
      '..KKK..KKK..'
    ] },
    // 掩月宗大长老：掩月宗是女修宗门，一宗之主是位银发老妇。银发、月白袍、肩上一道青灰披帛
    { name: 'yanyue', pal: { K: '#1b1b2a', W: '#f4f2ea', S: '#e8c9a4', G: '#b9c6c2', g: '#8e9d99', B: '#546f6b' }, rows: [
      '...KKKKKK...',
      '..KWWWWWWK..',
      '..KWWSSWWK..',
      '..KSSSSSSK..',
      '..KSKSSKSK..',
      '...KSSSSK...',
      '..KGGGGGGK..',
      '.KBGgGGGGgK.',
      '.KBGgGGGGgK.',
      '..KgBBBBgK..',
      '..KGGGGGGK..',
      '..KGK..KGK..',
      '..KKK..KKK..',
      '..KKK..KKK..'
    ] },
    // 寒骊上人：小极宫大长老，「声音犹若婴儿」，北地修寒焰；后现真身是「身高丈许、年轻数十岁的壮汉」。
    // 画的是他平日那副样子：玉冠、雪白须发、寒青袍 —— 小极宫在北地，一身冷色
    { name: 'hanlishang', pal: { K: '#1b2430', H: '#e8ecec', S: '#e0c8a8', W: '#f4f4ee', G: '#7fa8b4', g: '#4e7684', B: '#dfe8e8' }, rows: [
      '...KWWWWK...',
      '..KHHHHHHK..',
      '..KHSSSSHK..',
      '..KSSSSSSK..',
      '..KSKSSKSK..',
      '...KSSSSK...',
      '..KGWWWWGK..',
      '.KGgGGGGgGK.',
      '.KGWGGGGWGK.',
      '..KgBBBBgK..',
      '..KGGKKGGK..',
      '..KGK..KGK..',
      '..KGK..KGK..',
      '..KKK..KKK..'
    ] },
    // 陇家老祖：真灵第一世家陇家之主。原著只给了一个硬特征——「面色淡金的中年修士」，
    // 外加「一股非人的冰冷气息」。淡金脸 + 黑金袍 + 金肩章，人界篇里没有第二张金脸
    { name: 'longjia', pal: { K: '#14140f', H: '#2a2418', S: '#d8b060', G: '#241f18', g: '#171410', B: '#c8a850', W: '#f0d478' }, rows: [
      '...KKKKKK...',
      '..KHHHHHHK..',
      '..KHSSSSHK..',
      '..KSSSSSSK..',
      '..KSKSSKSK..',
      '...KSSSSK...',
      '..KGGGGGGK..',
      '.KGgGGGGgGK.',
      '.KGgGWGGgGK.',
      '..KgBBBBgK..',
      '..KGGKKGGK..',
      '..KGK..KGK..',
      '..KGK..KGK..',
      '..KKK..KKK..'
    ] },
    // 付家家主付天化：紫道山付家老祖，四百岁寿诞，「精神抖擞，红光满面」，
    // 平日是「严厉面孔」。红润脸 + 白须 + 紫袍，和别的老者区分在这张脸上
    { name: 'fujia', pal: { K: '#1a1420', H: '#d8d4cc', S: '#e8a878', G: '#5a3a6a', g: '#3f2850', B: '#c8a850', W: '#e8e4d8' }, rows: [
      '...KHHHHK...',
      '..KHHHHHHK..',
      '..KHSSSSHK..',
      '..KSSSSSSK..',
      '..KSKSSKSK..',
      '...KSSSSK...',
      '..KGWWWWGK..',
      '.KGgGGGGgGK.',
      '.KGgGGGGgGK.',
      '..KgBBBBgK..',
      '..KGGKKGGK..',
      '..KGK..KGK..',
      '..KGK..KGK..',
      '..KKK..KKK..'
    ] },
    // 青龙上人：九星宗合体修士。九仙山初见是「黄袍儒生」，倚天城再遇是「四十来岁、面容方正威严的青袍中年人」，
    // 「单手持着一本白玉厚书」。青袍 + 黄带（两处描写的折中）+ 手上一册白玉书
    { name: 'qinglong', pal: { K: '#141a20', H: '#241c14', S: '#e8c8a0', G: '#2f6a6a', g: '#1e4a4a', B: '#c8a040', W: '#f0f4f4' }, rows: [
      '...KWWWWK...',
      '..KHHHHHHK..',
      '..KHSSSSHK..',
      '..KSSSSSSK..',
      '..KSKSSKSK..',
      '...KSSSSK...',
      '..KGGGGGGK..',
      '.KWGgGGGGgK.',
      '.KWGgGGGGgK.',
      '..KgBBBBgK..',
      '..KGGKKGGK..',
      '..KGK..KGK..',
      '..KGK..KGK..',
      '..KKK..KKK..'
    ] },
    // 力尊者：魔界三尊者之一，「独角老者」，使一根黑色长棍，能化「三头六臂」。
    // 独角是他在原著里唯一的外形硬指标，所以画得比别人高一截（14×15），把角留出来；
    // 三头六臂这种东西 12 像素宽画不出来，画了也是糊的 —— 那一层交给战斗里的分身表现
    { name: 'lizunzhe', pal: { K: '#12100c', H: '#3a2c20', S: '#8a7a68', G: '#4a4438', g: '#332e26', B: '#1a1712', W: '#e0d8c8' }, rows: [
      '.....KWWK.....',
      '....KKKKKK....',
      '...KHHHHHHK...',
      '..KHHHHHHHHK..',
      '..KHSSSSSSHK..',
      '..KSSSSSSSSK..',
      '..KSKSSSSKSK..',
      '..KSWWSSWWSK..',
      '...KSSSSSSK...',
      '..KGGGGGGGGK..',
      '.KGGGgGGgGGGK.',
      '.KGGKgBBgKGGK.',
      '.KGGKGggGKGGK.',
      '..KKGK..KGKK..',
      '...KKK..KKK...'
    ] },
    // 血光圣祖：「身穿血袍的清秀少年」，目光「犹如寂空中的一对残月」。
    // 血袍的色相要压到 h≈2 的正朱砂相，原来的 348 会落进"墨紫"档，墨化后跟黑魔修并成一片
    { name: 'xueguang', pal: { K: '#1a0e12', H: '#1a1418', S: '#f0dcc8', G: '#9a1e1a', g: '#6a1210', B: '#3a2a2a', R: '#e03020' }, rows: [
      '...KKKKKK...',
      '..KHHHHHHK..',
      '..KHSSSSHK..',
      '..KSSSSSSK..',
      '..KSRSSRSK..',
      '...KSSSSK...',
      '..KGGGGGGK..',
      '.KGgGGGGgGK.',
      '.KGgGGGGgGK.',
      '..KgBBBBgK..',
      '..KGGKKGGK..',
      '..KGK..KGK..',
      '..KGK..KGK..',
      '..KKK..KKK..'
    ] },
    // 兽尊殿·魔尊：灵界魔道兽尊殿的「老怪物」，原著里殿中老者是「须发赤红」。
    // 赤红须发 + 兽骨肩甲，是这批魔尊里唯一带兽气的
    { name: 'shouzun', pal: { K: '#180f0c', H: '#b03a24', S: '#c09a78', G: '#4a3a28', g: '#332618', B: '#e0d8c0', W: '#e8dcc4' }, rows: [
      '...KHHHHK...',
      '..KHHHHHHK..',
      '..KHSSSSHK..',
      '..KSSSSSSK..',
      '..KSKSSKSK..',
      '..KHSSSSHK..',
      '..KGGGGGGK..',
      '.KWGgGGgGWK.',
      '.KGgGGGGgGK.',
      '..KgBBBBgK..',
      '..KGGKKGGK..',
      '..KGK..KGK..',
      '..KGK..KGK..',
      '..KKK..KKK..'
    ] },
    // 元刹圣祖分魂：魔界圣祖之一，分魂降临只余一团魔气。双角、紫黑魔身、赤目
    { name: 'yuansha', pal: { K: '#0e0a14', H: '#241a30', S: '#c8b0c0', G: '#2a1c38', g: '#1a1024', B: '#5c3a6a', T: '#8f7ab0', W: '#8f7ab0', R: '#e03020' }, rows: [
      '..TKKKKKKT..',
      '..KHHHHHHK..',
      '..KHSSSSHK..',
      '..KSSSSSSK..',
      '..KSRSSRSK..',
      '...KSSSSK...',
      '..KGGGGGGK..',
      '.KWGgGGgGWK.',
      '.KGgGGGGgGK.',
      '..KgBBBBgK..',
      '..KGGKKGGK..',
      '..KGK..KGK..',
      '..KGK..KGK..',
      '..KKK..KKK..'
    ] },
    // 守阵古修遗骸：守阵守到只剩一副枯骨的古修。骨色头身 + 残破青灰道袍 + 胸前两点阵纹
    { name: 'guxiuhai', pal: { K: '#14161a', H: '#d8ccb0', S: '#d8ccb0', G: '#4a5250', g: '#333a38', B: '#8a3a2a' }, rows: [
      '....KKKK....',
      '...KHHHHK...',
      '..KHHHHHHK..',
      '..KSSSSSSK..',
      '..KSKSSKSK..',
      '...KSSSSK...',
      '..KGGGGGGK..',
      '.KGgGBBGgGK.',
      '.KGgGBBGgGK.',
      '..KgGGGGgK..',
      '..KGKKKGKK..',
      '..KGK..KGK..',
      '..KKK..KKK..',
      '..KKK..KKK..'
    ] },
    // 落日之墓·噬炎：灵族的壮汉外形，本体却是一颗「噬火珠」。赤褐皮 + 胸口那颗赤珠
    { name: 'shiyan', pal: { K: '#1a0e08', H: '#2a180e', S: '#c88a5a', G: '#6a3a24', g: '#4a2616', B: '#3a2018', R: '#fff0c0' }, rows: [
      '...KKKKKK...',
      '..KHHHHHHK..',
      '..KHSSSSHK..',
      '..KSSSSSSK..',
      '..KSKSSKSK..',
      '...KSSSSK...',
      '..KGGGGGGK..',
      '.KGgGRRgGGK.',
      '.KGgGRRgGGK.',
      '..KgBBBBgK..',
      '..KGGKKGGK..',
      '..KGK..KGK..',
      '..KGK..KGK..',
      '..KKK..KKK..'
    ] },
    // 鸾鸣门·双修夫妇：龙晗「一身灰袍，相貌伟奇，骨骼宽大」，与道侣凤冰联手可抗元婴后期。
    // 一个人一条 12 像素宽的身子画不下两位，所以画的是龙晗：宽肩（顶到边）+ 双肩赤凤羽，凤冰在那两道羽里
    { name: 'luanming', pal: { K: '#16161c', H: '#20201c', S: '#e0bc94', G: '#6a6a66', g: '#48484a', B: '#c8a040', R: '#b83028' }, rows: [
      '...KKKKKK...',
      '..KHHHHHHK..',
      '..KHSSSSHK..',
      '..KSSSSSSK..',
      '..KSKSSKSK..',
      '...KSSSSK...',
      '.KGGRGGRGGK.',
      '.KGGgGGgGGK.',
      '.KGGgGGgGGK.',
      '..KgBBBBgK..',
      '..KGGKKGGK..',
      '..KGK..KGK..',
      '..KGK..KGK..',
      '..KKK..KKK..'
    ] },
    // 广寒界·通灵傀儡：广寒界的冰玉傀儡。没有脸，只有两道蓝眼缝；关节镶铜（兼作墨化后的第四档色），
    // 让人一看就知道是"做出来的东西"而不是人
    { name: 'guanghan', pal: { K: '#16202a', G: '#cfe0e8', g: '#9fbcc8', H: '#8a7a5a', B: '#3a7a9a' }, rows: [
      '....KKKK....',
      '...KGGGGK...',
      '..KGGGGGGK..',
      '..KGGGGGGK..',
      '..KBKGGKBK..',
      '...KGGGGK...',
      '..KGGGGGGK..',
      '.KGKGBBGKGK.',
      '.KGKGGGGKGK.',
      '..KGHHHHGK..',
      '..KGGKKGGK..',
      '..KGK..KGK..',
      '..KHK..KHK..',
      '..KKK..KKK..'
    ] },

    // ===== 仙界篇首领（原著 X4/X5 卷）：此前 7 个具名者全共用「魔修 mo」 =====
    // 古或今：时间道祖、天庭之主。「面如冠玉，眉眼细长，唇边颌下皆生有黑色长须，
    //   端坐在白玉轮椅之上」→ 冠玉脸、黑色长须压到下巴、白袍金纹
    { name: 'guhuojin', pal: { K: '#14121a', H: '#14121a', S: '#f2e4d2', G: '#eae7dc', g: '#c6c2b2', B: '#1a1a1a', W: '#d0a850' }, rows: [
      '....KKKK....',
      '...KHHHHK...',
      '..KHHHHHHK..',
      '..KSSSSSSK..',
      '..KSKSSKSK..',
      '..KBSSSSBK..',
      '..KBBBBBBK..',
      '..KGGGGGGK..',
      '.KGWGGGGWGK.',
      '.KGGgWWgGGK.',
      '..KGGKKGGK..',
      '..KGK..KGK..',
      '..KGK..KGK..',
      '..KKK..KKK..'
    ] },
    // 奇摩子：天庭仙狱之主。「那位火发男子，正是家师奇摩子」→ 火发是唯一硬特征，
    //   发顶画成两簇外挑的火苗；袍用暗红（仙狱血色），金饰压一层
    { name: 'qimozi', pal: { K: '#180c0a', H: '#d84818', S: '#e8c9a4', G: '#2a1414', g: '#1a0c0c', B: '#c8a040', W: '#f09040' }, rows: [
      '..K.KKKK.K..',
      '..KKHHHHKK..',
      '..KHHHHHHK..',
      '..KHSSSSHK..',
      '..KSKSSKSK..',
      '...KSSSSK...',
      '..KGGGGGGK..',
      '.KGWGGGGWGK.',
      '.KGgGGGGgGK.',
      '..KgBBBBgK..',
      '..KGGKKGGK..',
      '..KGK..KGK..',
      '..KGK..KGK..',
      '..KKK..KKK..'
    ] },
    // 妙法仙尊：九元观四大圣使。「绿发少女」→ 绿发、月白仙裙、淡绿腰封。
    //   全书绿发的只她一个，发色本身就是身份证
    { name: 'miaofa', pal: { K: '#16201a', H: '#4a9a5a', S: '#f6dcc0', G: '#e8f0e6', g: '#c4d4c8', B: '#8ec49a' }, rows: [
      '...KKKKKK...',
      '..KHHHHHHK..',
      '..KHHHHHHK..',
      '..KHSSSSHK..',
      '..KSKSSKSK..',
      '...KSSSSK...',
      '..KGGGGGGK..',
      '.KGgGGGGgGK.',
      '.KGBGGGGBGK.',
      '..KgBBBBgK..',
      '..KGGKKGGK..',
      '..KGK..KGK..',
      '..KGK..KGK..',
      '..KKK..KKK..'
    ] },
    // 东方白：金源仙宫之主。「身着白色锦袍的中年男子…两鬓微霜，眼眸深邃」→
    //   白锦袍 + 两鬓灰白（发只在外侧两格灰）+ 金源宫的金冠
    { name: 'dongfangbai', pal: { K: '#1a1a20', H: '#2e2e34', S: '#e8cfa8', G: '#f2eee2', g: '#cfc9b8', B: '#c8a850', W: '#b8b4aa' }, rows: [
      '...KBBBBK...',
      '..KWHHHHWK..',
      '..KHHHHHHK..',
      '..KSSSSSSK..',
      '..KSKSSKSK..',
      '...KSSSSK...',
      '..KGGGGGGK..',
      '.KGgGGGGgGK.',
      '.KGBGGGGBGK.',
      '..KgBBBBgK..',
      '..KGGKKGGK..',
      '..KGK..KGK..',
      '..KGK..KGK..',
      '..KKK..KKK..'
    ] },
    // 东离虎：天庭道祖。「名为东离虎的虬髯大汉」→ 络腮虬髯（两颊 + 颌下满须）、
    //   宽肩（肩行顶满 12 格）、深褐战甲 + 金边
    { name: 'donglihu', pal: { K: '#1a140e', H: '#2a1c12', S: '#c98f5a', G: '#3a3026', g: '#241c16', B: '#2a1a10', W: '#b89050' }, rows: [
      '...KKKKKK...',
      '..KHHHHHHK..',
      '..KHHHHHHK..',
      '..KSSSSSSK..',
      '..KSKSSKSK..',
      '..KBSSSSBK..',
      '..KBBBBBBK..',
      '.KGGGGGGGGK.',
      '.KGWGGGGWGK.',
      '..KgBBBBgK..',
      '..KGGKKGGK..',
      '..KGK..KGK..',
      '..KGK..KGK..',
      '..KKK..KKK..'
    ] },
    // 萧晋寒：北寒仙宫宫主。「冰晶巨碑顶端，一袭雪袍的萧晋寒，双手拄剑站立其上」→
    //   雪袍 + 身前一把竖剑（袍中央那条白线就是剑），冰蓝做北寒的点色。
    //   剑色必须比雪袍深一档：第一版给的是近白色，雪袍上一条白线等于没画
    { name: 'xiaojinhan', pal: { K: '#1c2430', H: '#33404f', S: '#f0dcc4', G: '#eef2f6', g: '#c4d2dc', B: '#6aa8c8', W: '#86b0c8' }, rows: [
      '...KKKKKK...',
      '..KHHHHHHK..',
      '..KHHHHHHK..',
      '..KSSSSSSK..',
      '..KSKSSKSK..',
      '...KSSSSK...',
      '..KGGGGGGK..',
      '.KGgGGGGgGK.',
      '.KGBGGGGBGK.',
      '..KGGWWGGK..',
      '..KGGWWGGK..',
      '..KGKWWKGK..',
      '..KGKWWKGK..',
      '..KKKWWKKK..'
    ] },
    // 鬼木：幽冥界域主座下。「黑袍幽奴…白色小兽歪着头…化为一团白影窜入了鬼木怀里」→
    //   黑袍 + 面皮青灰（幽奴非人）+ 胸前两行白色小兽
    { name: 'guimu', pal: { K: '#10141a', H: '#14181e', S: '#bfc8c8', G: '#1c2028', g: '#12151b', B: '#e8ecf0', W: '#5a7a8a' }, rows: [
      '...KKKKKK...',
      '..KHHHHHHK..',
      '..KHHHHHHK..',
      '..KSSSSSSK..',
      '..KSKSSKSK..',
      '...KSSSSK...',
      '..KGGGGGGK..',
      '.KGgGBBgGGK.',
      '.KGgGBBgGGK.',
      '..KgWWWWgK..',
      '..KGGKKGGK..',
      '..KGK..KGK..',
      '..KGK..KGK..',
      '..KKK..KKK..'
    ] },
    // 骨皇：幽冥界骨皇。「被他称作骨皇的百骨骷髅」→ 整张脸没有肉，只有黑洞眼窝和
    //   鼻骨；头顶三根骨冠，肋部横缝；坐骑巨龟交给出场文案，不在小图里塞
    { name: 'guhuang', pal: { K: '#1a1814', W: '#e8e4d4', w: '#b8b4a4', B: '#8a8474' }, rows: [
      '..K.KKKK.K..',
      '..KKWWWWKK..',
      '..KwWWWWwK..',
      '..KWWWWWWK..',
      '..KWKWWKWK..',
      '..KWWKKWWK..',
      '..KWWWWWWK..',
      '.KWWWWWWWWK.',
      '.KWKWWWWKWK.',
      '..KwWWWWwK..',
      '..KWWKKWWK..',
      '..KWK..KWK..',
      '..KWK..KWK..',
      '..KBK..KBK..'
    ] },
    // 百目天鬼：「百目」— 全书唯一以眼为名的首领。头顶两对、胸腹四对，黄眼压在
    //   灰紫身上；不画獠牙不画角，辨识点就是"身上到处是眼睛"
    { name: 'baimu', pal: { K: '#141018', G: '#4a4258', g: '#332c40', B: '#e8c040' }, rows: [
      '...KKKKKK...',
      '..KGGGGGGK..',
      '..KGGGGGGK..',
      '..KGBGGBGK..',
      '..KGBGGBGK..',
      '...KGGGGK...',
      '..KGGGGGGK..',
      '.KGBGBGBGBK.',
      '.KGGGGGGGGK.',
      '..KgBGGBgK..',
      '..KGGKKGGK..',
      '..KGK..KGK..',
      '..KGK..KGK..',
      '..KKK..KKK..'
    ] },
    // 金光上人：七玄门篇的幕后仙师。「是一个三尺来高的侏儒」「这红袍侏儒」→
    //   头大身短（头占 7 行、腿只 3 行）+ 红袍金饰。12px 表现不了三尺，
    //   就靠头身比和"比谁都矮"的辨识度
    { name: 'jinguang', pal: { K: '#1a0e0a', H: '#2a1a12', S: '#e8c9a4', G: '#9a2018', g: '#6a1410', B: '#d8b048' }, rows: [
      '...KKKKKK...',
      '..KHHHHHHK..',
      '..KHHHHHHK..',
      '..KSSSSSSK..',
      '..KSKSSKSK..',
      '..KSSSSSSK..',
      '...KSSSSK...',
      '..KGGGGGGK..',
      '.KGBGGGGBGK.',
      '.KGgGGGGgGK.',
      '..KgBBBBgK..',
      '..KGK..KGK..',
      '..KKK..KKK..',
      '..KKK..KKK..'
    ] },
    // 凶司王：灵界凶兽化形。「头顶有一对巨大之极的弯角，四肢均都比常人长出一大截，
    //   赤红双目」→ 角从头顶两侧外翻两格（不贴最外缘，否则被墨轮廓吃掉）、
    //   手臂多出一行（垂到腰下）、双眼赤红。角是石灰，不能用深色：深色的角贴在黑身上等于没长
    { name: 'xiongsiwang', pal: { K: '#0e0a0e', G: '#1e1a24', g: '#141018', B: '#8a8098', R: '#e03020' }, rows: [
      '.KB......BK.',
      '..KBGGGGBK..',
      '..KGGGGGGK..',
      '..KGGGGGGK..',
      '..KGRGGRGK..',
      '...KGGGGK...',
      '..KGGGGGGK..',
      '.KGgGGGGgGK.',
      'KGGgGGGGgGGK',
      'KGGgGGGGgGGK',
      '..KgBBBBgK..',
      '..KGK..KGK..',
      '..KGK..KGK..',
      '..KKK..KKK..'
    ] },
    // 吞天圣祖：魔界圣祖。「白发老翁，一身皂袍，两手奇长过膝」→ 白发白须、
    //   皂袍、手臂多垂一行到腰下。圣祖的排场交给出场文案
    { name: 'tuntian', pal: { K: '#141210', H: '#e8e4dc', S: '#e0c4a0', G: '#242220', g: '#161412', B: '#e8e4dc' }, rows: [
      '...KKKKKK...',
      '..KHHHHHHK..',
      '..KHHHHHHK..',
      '..KHSSSSHK..',
      '..KSKSSKSK..',
      '..KBSSSSBK..',
      '..KBBBBBBK..',
      '..KGGGGGGK..',
      '.KGGgGGgGGK.',
      'KGgBBBBBBgGK',
      'KGgGGKKGGgGK',
      '..KGK..KGK..',
      '..KGK..KGK..',
      '..KKK..KKK..'
    ] },

    // ---------- 第二档：有原著硬外貌依据的具名首领 ----------
    // 依据核实原则：只认"人名与长相词同句出现"的原文。查不到的一律不画——
    //   黑枭王、佛骨王、紫杉、大罗鬼王、第一魔尊、天外魔君、米尊者、天象尊者、
    //   古魔主魂、银阶木族，全书没有一句写他们长什么样，硬画就是编造。

    // 元魇：魔界三大始祖之一。§2087「黑袍青年」（灵王虚影冲其抱拳、宝花称其"道友"）→
    //   黑袍青年 + 披发垂肩 + 胸前血玉。和玄骨/六道同为黑袍，靠披发轮廓与胸前那块朱玉分开
    { name: 'yuanyan', pal: { K: '#0e0c12', H: '#16121c', S: '#e6d8d0', G: '#2a2434', g: '#1a1626', B: '#3a2040', W: '#d02018' }, rows: [
      '...KKKKKK...',
      '..KHHHHHHK..',
      '..KHHHHHHK..',
      '..KHSSSSHK..',
      '..KSKSSKSK..',
      '..KSSSSSSK..',
      '..KGGGGGGK..',
      '.KHgGWWGgHK.',
      '.KHgGWWGgHK.',
      '..KgBBBBgK..',
      '..KGGGGGGK..',
      '..KGK..KGK..',
      '..KGK..KGK..',
      '..KKK..KKK..'
    ] },
    // 宝花圣祖：魔界三大始祖。「白裙女子」「本圣祖」「美眸晶光闪动」→
    //   白裙 + 黑发高髻 + 朱红披帛垂两侧 + 额间花钿。全身只两处朱，墨化后是整张图上最跳的点
    { name: 'baohua', pal: { K: '#241c1c', H: '#141018', S: '#f4dcc8', G: '#eef2f0', g: '#c4ccc8', B: '#c02820', W: '#d8b048' }, rows: [
      '....KKKK....',
      '...KHHHHK...',
      '..KHHHHHHK..',
      '..KHSSSSHK..',
      '..KHSBBSHK..',
      '..KSKSSKSK..',
      '..KSSSSSSK..',
      '.KBGGGGGGBK.',
      '.KBGGGGGGBK.',
      '.KBGgWWgGBK.',
      '..KGGGGGGK..',
      '..KGK..KGK..',
      '..KGK..KGK..',
      '..KKK..KKK..'
    ] },
    // 黄元子：大乘。「枯瘦男子」「黄袍男子」「身材瘦削」→
    //   整个人收窄两格（肩只有 4 格宽）+ 藤黄袍 + 白须从颌下一直垂到胸口盖住肩线
    { name: 'huangyuanzi', pal: { K: '#1a1610', H: '#2a2418', S: '#dcc0a0', G: '#b89020', g: '#8a6a10', B: '#4a3a20', W: '#d0d8dc' }, rows: [
      '...KKKKKK...',
      '..KHHHHHHK..',
      '..KHHHHHHK..',
      '..KHSSSSHK..',
      '..KSKSSKSK..',
      '..KSSSSSSK..',
      '..KWWWWWWK..',
      '...KGGGGK...',
      '..KGgGGgGK..',
      '..KGgBBgGK..',
      '...KGGGGK...',
      '...KGKKGK...',
      '...KGKKGK...',
      '...KKKKKK...'
    ] },
    // 银翅夜叉：鬼物。「背后一只银翅却从后一伸的挡在其身前」「嘴边獠牙暴涨倍许，
    //   双目迸射万道银芒」→ 造型的全部就是那对翅：占到 14 宽，两片银翅各两格、
    //   从肩垂到膝盖，獠牙与双目的银是同一档色
    { name: 'yinchiyecha', pal: { K: '#14161a', H: '#2a3038', S: '#9aa4ac', G: '#2a3038', g: '#1a1f24', B: '#c8d4dc', W: '#e8eef2' }, rows: [
      '....KKKKKK....',
      '...KHHHHHHK...',
      '...KHHHHHHK...',
      '...KHSSSSHK...',
      '...KSKSSKSK...',
      '...KSWSSWSK...',
      'KWWKGGGGGGKWWK',
      'KWWKGggggGKWWK',
      'KWWKGgBBgGKWWK',
      'KWWKGGGGGGKWWK',
      'KWWKGGGGGGKWWK',
      '.KWKGGGGGGKWK.',
      '...KGGKKGGK...',
      '....KK..KK....'
    ] },
    // 敖啸老祖：妖族大乘。「敖啸那头老狼」「敖啸妖王是家祖」+「清秀异常脸孔」
    //   「清秀儒雅的面孔」→ 银月一族狼妖，所以银发有出处（不是给老祖硬加白发）：
    //   银发 + 清秀年轻脸 + 深青袍 + 玉带。和白须青颜真人同是青袍，
    //   靠"银发而非白须、脸是青年而非老者"分开
    { name: 'aoxiao', pal: { K: '#141a1c', H: '#c8d0d4', S: '#f0dcc8', G: '#1e3a3c', g: '#122426', B: '#7ab0a8', W: '#e0e8e8' }, rows: [
      '..K.KKKK.K..',
      '..KKHHHHKK..',
      '..KHHHHHHK..',
      '..KHSSSSHK..',
      '..KSKSSKSK..',
      '..KSSSSSSK..',
      '..KGGGGGGK..',
      '.KGgGGGGgGK.',
      '.KGgBBBBgGK.',
      '..KGgGGgGK..',
      '..KGGGGGGK..',
      '..KGK..KGK..',
      '..KGK..KGK..',
      '..KKK..KKK..'
    ] },
    // 至阳上人：正道盟太真门。「约四十余岁，皮肤晶莹洁白，五官端正儒雅」→
    //   皮肤是全库最亮的一档（#faf0e4，故意比别的角色白一档）+ 象牙白道袍 + 朱红领缘
    //   与腰带 + 玉簪穿道髻
    { name: 'zhiyang', pal: { K: '#1c1a16', H: '#2a2620', S: '#faf0e4', G: '#e6e8ee', g: '#c0c4cc', B: '#c02820', W: '#d8ece0' }, rows: [
      '...KKKKKK...',
      '...KHWHHK...',
      '..KHHHHHHK..',
      '..KHSSSSHK..',
      '..KSKSSKSK..',
      '..KSSSSSSK..',
      '..KBGGGGBK..',
      '.KGgGGGGgGK.',
      '.KGgGGGGgGK.',
      '..KgBBBBgK..',
      '..KGGGGGGK..',
      '..KGK..KGK..',
      '..KGK..KGK..',
      '..KKK..KKK..'
    ] },
    // 柳自在：天狐一族大罗。「青袍中年男子」→ 青袍（偏冷石青，不是青颜的草青）+
    //   两鬓银灰 + 玉带。狐族不靠耳朵（原文没写），靠细长眼与银鬓区分
    { name: 'liuzizai', pal: { K: '#141a1c', H: '#22282a', S: '#ecd8c4', G: '#2a4a58', g: '#1a3038', B: '#c8b070', W: '#c8ccd0' }, rows: [
      '...KKKKKK...',
      '..KHHHHHHK..',
      '..KHHHHHHK..',
      '..KHSSSSHK..',
      '..KSKSSKSK..',
      '..KSSSSSSK..',
      '..KGGGGGGK..',
      '.KGWGGGGWGK.',
      '.KGgBBBBgGK.',
      '..KGgGGgGK..',
      '..KGGGGGGK..',
      '..KGK..KGK..',
      '..KGK..KGK..',
      '..KKK..KKK..'
    ] },
    // 不灭天尊：大乘。「幻化出一名满脸蛇纹的青年道士，双目赫然瞳孔倒竖和巨蟒一般无二」→
    //   原著把长相写死了：满脸青绿蛇纹 + 金色竖瞳。蛇纹是这张图唯一的身份证明，
    //   所以整张脸都铺纹，只留眼周一圈干净好让金瞳跳出来
    { name: 'bumietianzun', pal: { K: '#101a14', H: '#1a2a20', S: '#d8dcc8', G: '#1e3024', g: '#121e16', B: '#4a8a50', W: '#e0b030' }, rows: [
      '...KKKKKK...',
      '..KHHHHHHK..',
      '..KHHHHHHK..',
      '..KHSSSSHK..',
      '..KSKSSKSK..',
      '..KSBSSBSK..',
      '..KBSSSSBK..',
      '..KGGGGGGK..',
      '.KGgBBGGgGK.',
      '..KgBBBBgK..',
      '..KGGGGGGK..',
      '..KGK..KGK..',
      '..KGK..KGK..',
      '..KKK..KKK..'
    ] },
    // 鬼灵子：仙界鬼修首脑。「本就苍白的脸」「身形一散，化作一片鬼雾」→
    //   惨白面孔 + 灰紫鬼雾。下半身不收腿，直接收成一根锥形雾尾——这是"化雾"
    //   唯一在 12 格内的表达方式，也是它和其他所有鬼修的分水岭
    { name: 'guilingzi', pal: { K: '#1a1620', H: '#2a2430', S: '#e8e4ec', G: '#7a6a88', g: '#544a60', B: '#8a7a98', W: '#b8acc4' }, rows: [
      '...KKKKKK...',
      '..KHHHHHHK..',
      '..KHHHHHHK..',
      '..KHSSSSHK..',
      '..KSKSSKSK..',
      '..KSSSSSSK..',
      '..KGGGGGGK..',
      '.KGgGGGGgGK.',
      '.KGgBBBBgGK.',
      '..KWGWWGWK..',
      '..KWGWWGWK..',
      '...KWWWWK...',
      '....KWWK....',
      '.....KK.....'
    ] },
    // 陆夫人：御灵宗。「对一旁的黑袍女子说道」→ 黑袍女子 + 高髻 + 银冠。
    //   和元魇同是黑袍，她是女性高髻配银饰、腰封是银，元魇是披发配胸前朱玉
    { name: 'lufuren', pal: { K: '#0e0c10', H: '#181418', S: '#e8d8d0', G: '#1e2a30', g: '#141c22', B: '#a8b0b8', W: '#3a2a38' }, rows: [
      '....KKKK....',
      '...KHHHHK...',
      '..KBBBBBBK..',
      '..KHSSSSHK..',
      '..KSKSSKSK..',
      '..KSSSSSSK..',
      '..KGGGGGGK..',
      '.KGgGGGGgGK.',
      '.KGgGGGGgGK.',
      '..KgBBBBgK..',
      '..KGGGGGGK..',
      '..KGK..KGK..',
      '..KGK..KGK..',
      '..KKK..KKK..'
    ] },
    // 马良：九元观真仙。「一名被符链捆束的俊美青年，眉宇间处的金色灵纹骤然闪了一下」→
    //   俊美青年 + 眉间金纹 + 金冠。袍色是淡金白（#f0e8c8）——和宝花的冷白、
    //   至阳的赭白凑成三档不同的"白"，墨化后各走各的淡彩
    { name: 'maliang', pal: { K: '#2a2418', H: '#1e1a14', S: '#f6e4d0', G: '#f6f2e2', g: '#d8d2bc', B: '#a88020', W: '#a88020' }, rows: [
      '...KKBBKK...',
      '..KHHHHHHK..',
      '..KHHHHHHK..',
      '..KHSBBSHK..',
      '..KSWSSWSK..',
      '..KSSSSSSK..',
      '..KGGGGGGK..',
      '.KGgGGGGgGK.',
      '.KGgGGGGgGK.',
      '..KgBBBBgK..',
      '..KGGGGGGK..',
      '..KGK..KGK..',
      '..KGK..KGK..',
      '..KKK..KKK..'
    ] },
    // 妙鹤真人：「这道士」「面容变得如此年轻，容貌却和当年没有多大改变」→
    //   道士髻 + 青年面孔 + 灰蓝道袍 + 胸前白鹤纹（"妙鹤"落在衣上，不在脸上）
    { name: 'miaohe', pal: { K: '#161a1c', H: '#242a2c', S: '#f0dcc4', G: '#4a5a68', g: '#303c46', B: '#8ab0b8', W: '#e4ecec' }, rows: [
      '...KKKKKK...',
      '..KHHHHHHK..',
      '..KHHHHHHK..',
      '..KHSSSSHK..',
      '..KSKSSKSK..',
      '..KSSSSSSK..',
      '..KGGGGGGK..',
      '.KGgGGGGgGK.',
      '.KGgWWWWgGK.',
      '..KgBBBBgK..',
      '..KGGGGGGK..',
      '..KGK..KGK..',
      '..KGK..KGK..',
      '..KKK..KKK..'
    ] },
    // 冷焰老祖：「面孔方正，双目炯然」→ 方正的脸（下巴收成直角，不尖）+
    //   冷青焰色袍。名号里那个"焰"落在袍上的青蓝火苗上，不画成红火
    { name: 'lengyan', pal: { K: '#12181c', H: '#1e2830', S: '#e8d4bc', G: '#5a7a92', g: '#3c5668', B: '#6ac8d8', W: '#d0f0f8' }, rows: [
      '...KKKKKK...',
      '..KHHHHHHK..',
      '..KHHHHHHK..',
      '..KHSSSSHK..',
      '..KSWSSWSK..',
      '..KSSSSSSK..',
      '..KGGGGGGK..',
      '.KGgGGGGgGK.',
      '.KGgGGGGgGK.',
      '..KgBWWBgK..',
      '..KGGWWGGK..',
      '..KGK..KGK..',
      '..KGK..KGK..',
      '..KKK..KKK..'
    ] },
    // 黑天魔祖：「身形砰然碎裂，化为了一片黑色烟雾」「黑雾凝结，化作一只巨大手掌」→
    //   整个人是一团凝住的黑雾：轮廓比常人宽一格，下摆散成一缕缕，只有一对眼睛是实色
    { name: 'heitian', pal: { K: '#0c0a0e', H: '#141018', S: '#3a3038', G: '#1a1620', g: '#100c14', B: '#d03018', W: '#4a4048' }, rows: [
      '...KKKKKK...',
      '..KHHHHHHK..',
      '..KHHHHHHK..',
      '..KHSSSSHK..',
      '..KSKBBKSK..',
      '..KSSSSSSK..',
      '..KGGGGGGK..',
      '.KGgGGGGgGK.',
      '.KGgGGGGgGK.',
      '.KGgGGGGgGK.',
      '.KGGGGGGGGK.',
      'KGgGKGGKgGGK',
      'KGK.GGGG.KGK',
      '.K...KK...K.'
    ] },
    // 魔猿 16x16（兽形要更多格）：「身穿紫色战甲的黑色魔猿」「头生三只独角，阔口獠牙，
    //   双臂奇长过膝」→ 12x14 的 168 格分不下来；前六版在「紫衣人 / 黑块」之间反复。
    //   三只尖角间隔 4 格；脸 7 行 x 12 宽吃满面积；阔口 2 行高、上下各两枚獠牙
    //   （只画一行白牙是白胡子）。四条硬约束：
    //   ① 躯干收成梯形（肩宽 → 胸 → 收腰），矩形紫甲 + 两根柱子读成「两个方块叠着」；
    //   ② 手臂要做手（末端比臂宽一格）+ 肘内收 —— 直通到底的柱子读不出是手臂；
    //   ③ 四肢 2 格宽（1 格宽被 outline 沿边补 K，走成一串点）；
    //   ④ 毛色比躯干亮一档（全黑会糊在深色背景里）
    { name: 'moyuanbeast', pal: { K: '#0b0910', H: '#241f2a', M: '#3d3646', S: '#7a5c4e', G: '#6a3690', g: '#43215e', B: '#f2eee0', W: '#b8b0c4', R: '#e03018' }, rows: [
      '...KWK.KWK.KWK..',
      '..KWWWKWWWKWWWK.',
      '.KHHHHHHHHHHHHK.',
      '.KHHHHHHHHHHHHK.',
      '.KSSHHHHHHHHSSK.',
      '.KHHSSSSSSSSHHK.',
      '.KHHSRSSSSRSHHK.',
      '.KHHHSSSSSSHHHK.',
      '.KHHSSSSSSSSHHK.',
      '.KSSBKKKKKKBSSK.',
      '.KSSSBKKKKBSSSK.',
      'KMMMMHHHHHHMMMMK',
      'MMKKGGGGGGGGKKMM',
      'MMKGGGGGGGGGGKMM',
      'KMMGGggggggGGMMK',
      'MMMKHHHKKHHHHMMM'
    ] },
    // 修罗蛛·族母 16x16：「玉手一动的往发髻上一抚而过，竟掐下了一小缕长发」→ 上身人形
    //   （发髻金簪、两鬓长发、腹上修罗之心），下身人首蛛腹 + 两侧各两条腿。
    //   12x14 里蛛腿怎么摆都读成护肩/护耳/珠串（蛛腹和上身同宽，腿没伸展空间）。
    //   16 宽下蛛腹 8 格、上身 6 格，剪影上窄下宽。
    //   蛛腿 2 格宽、只给 2 行（3 行 6 格的块读成两片翅膀）；另给蛛腹加两道横纹 ——
    //   分节的腹部是蛛最强的符号，比腿更能在小尺寸下读出来
    { name: 'xiuluo', pal: { K: '#120a12', H: '#241826', S: '#f4e2cc', G: '#4a2642', g: '#2a1430', B: '#d0a840', W: '#f0ecf8', T: '#a082ac' }, rows: [
      '.....KBBBBK.....',
      '....KHHHHHHK....',
      '...KHHHHHHHHK...',
      '...KHSKSSKSHK...',
      '...KHSSSSSSHK...',
      '...KHHSSSSHHK...',
      '...KHGGGGGGHK...',
      '....KGggggGK....',
      '..KKKGGGGGGKKK..',
      '.KTTKGGGGGGKTTK.',
      'KTTTKggggggKTTTK',
      'KKTGGGWWGGGTKK..',
      '.KGGGGWWGGGGK...',
      '.KTGGGGGGGGTK...',
      'KTTKggggggKTTK..',
      'KKKKGGGGGGKKKK..'
    ] },
    // 螟虫之母·元神：「那矮小身影，赫然是螟虫之母元神幻化的女童」→
    //   头 8 宽 8 行、身体 4 宽 6 行，差一倍才读得出是小孩。头发只给 3 行
    //   （5 行会把脸压没），眼睛 2x2 整块不画瞳（瞳在眼角会左右不对称，读成斜视）。
    //   发近黑 + 脸苍白 + 深眼窝：第一版用了亮绿眼和腮红，读成青蛙绿娃娃。
    //   她是封在晶核里的元神，不是吉祥物。不画虫子形态 —— 出场的就是女童
    { name: 'mingchong', pal: { K: '#0a0d0c', H: '#14171a', S: '#cdd4c4', E: '#2a3a2e', G: '#2e4038', g: '#1c2822' }, rows: [
      '..KHHHHHHK..',
      '.KHHHHHHHHK.',
      '.KHHHHHHHHK.',
      '.KHHHHHHHHK.',
      '.KHHHHHHHHK.',
      '.KSEESSEESK.',
      '.KSEESSEESK.',
      '.KSSSKKSSSK.',
      '..KKGGGGKK..',
      '...KggggK...',
      '...KGGGGK...',
      '...KGGGGK...',
      '...KggggK...',
      '...KggggK...'
    ] },
    // 柳岐老祖 16x16：原著写得最实的一位 ——「木架上的巨狐」「九条尾巴的雪白巨狐」，
    //   天狐族道祖，被九幽族用四根锁链锁在洗煞雷池中央的十字木架上。
    //   此前挂的是 haishou（横躺的蓝灰蛟龙），八竿子打不着，是本轮审计最大的漏网。
    //
    //   前两版都栽在同一件事上：想同时装「侧视长身体 + 尾巴」。16 格里侧视兽的身体
    //   一横铺就占掉 12 格宽，头只剩 4 格、腿只剩 2 格 —— 实拍读成「一颗心」和
    //   「一个箭头」，连是不是动物都看不出。
    //   第三版换正面头像：立耳 + 细长眼 + 收窄的吻 + 两只前爪。狐最强的识别符本来就
    //   在脸上，不在身上；而且她是「被四根锁链缚在木架上抬着头」的，正面特写正是
    //   这个场景。九条尾巴不画 —— 16px 下任何多尾画法都会糊成一团，这个信息交给
    //   boss 名和入场文字，不交给像素。
    //   瞳色用原著写的「淡灰色」#6a7284：比白毛深，才在纸底上立得住。
    //   第三版修「像猫不像狐」：耳朵拔高到 5 行且外缘直、内缘斜（猫耳短而圆），
    //   眼睛改 2 格宽 1 行（方块眼读成「呆」），吻部收窄到底并加一个深色鼻点。
    { name: 'liuqi', pal: { K: '#14141c', W: '#e8e8ee', S: '#6a7284', G: '#5a4a3a' }, rows: [
      '..K..........K..',
      '.KWK........KWK.',
      '.KWWK......KWWK.',
      '.KWWWK....KWWWK.',
      '..KWWWKKKKWWWK..',
      '..KWWWWWWWWWWK..',
      '..KWWSSWWWSSWK..',
      '..KWWWWWWWWWWK..',
      '...KWWWWWWWWK...',
      '....KWWGGWWK....',
      '....KKWWWWKK....',
      '.....KWWWWK.....',
      '...KKWWWWWWKK...',
      '..KWWWWWWWWWWK..',
      '..KWWK....KWWK..',
      '..KKKK....KKKK..'
    ] },
    // --- 以下三张是「类型骨架」，不是某一个具体妖兽的长相 ---
    // 口径：原著对这些 boss 一句外貌都没写（万灵兽/刑兽/磁光兽/鳞犼/七级妖兽…），
    //   画具体长相就是编造。但让它们继续共用 haishou（一条横躺的蓝灰蛟龙）同样是错 ——
    //   兽形 boss 挂蛟龙，等于把「蛟」这个物种按在每一个「兽」头上。
    //   所以给「兽」这一档三个中性骨架：中型 / 大型厚重 / 低伏爬行。
    //   三张都不画角、翼、鳞、冠 —— 这些是物种特征，一画就是编造。
    //
    //   第一版按「侧视四足」画，三张全废：实拍读成「驮着球的羊」「方形野猪」「蜘蛛」。
    //   侧视在 16 格里必然身体铺满 12 格宽，头被压到 4 格、腿压到 2 格，
    //   比例一失衡就退回成「一块肉」。改成正面：头占上半屏、两立耳、两眼、吻，
    //   身体压暗一档、腿 2 格宽 —— 跟第三档魔猿同一套结构，那一套是验过的
    //   （「头占全身 ≥0.5 才读得出是兽」）。
    //
    // beast4 · 中型（犬豹体型）：妖兽(yaoshou2)、鳞犼守门/鳞犼像
    //   第二版被读成「穿深色围裙的猫头人」：身体是 16 格满宽的等宽横条，
    //   没有肩腰差就是一块板。第三版把躯干压成梯形（肩 16 → 腰 12），
    //   头从 9 行收到 8 行，让「肩—腰」这一级坡度露出来。
    { name: 'beast4', pal: { K: '#12100c', W: '#8a7862', w: '#4e4234', R: '#d84a30' }, rows: [
      '..KK........KK..',
      '.KWWK......KWWK.',
      '.KWWWK....KWWWK.',
      '..KWWWKKKKWWWK..',
      '.KWWWWWWWWWWWWK.',
      '.KWWRWWWWWWRWWK.',
      '.KWWWWWKKWWWWWK.',
      '..KWWWWWWWWWWK..',
      'KKKwwwwwwwwwwKKK',
      'KwwwwwwwwwwwwwwK',
      '.KwwwwwwwwwwwwK.',
      '..KwwwwwwwwwwK..',
      '..KwwwwwwwwwwK..',
      '..KwwK....KwwK..',
      '..KwwK....KwwK..',
      '..KKKK....KKKK..'
    ] },
    // beast4big · 大型厚重（熊象体型）：七级妖兽、万灵兽
    //   读成「大」不能靠放大，靠比例差：头压到 7 行、躯干撑满 16 格、腿给 3 格宽。
    //   第二版头身都是纯色块，读成「戴熊头的方箱子」—— 第三版给躯干加一道腰线（b）。
    { name: 'beast4big', pal: { K: '#100e0c', W: '#8a7a62', w: '#55483a', b: '#3a2e22', S: '#b0a084' }, rows: [
      '...KK......KK...',
      '..KWWK....KWWK..',
      '..KWWWKKKKWWWK..',
      '..KWWWWWWWWWWK..',
      '..KWWSWWWWSWWK..',
      '..KWWWWKKWWWWK..',
      '...KWWWWWWWWK...',
      'KKKwwwwwwwwwwKKK',
      'KbwwwwwwwwwwwwbK',
      'KbwwwwwwwwwwwwbK',
      'KbbwwwwwwwwwwbbK',
      'KbbwwwwwwwwwwbbK',
      'KbbwwwwwwwwwwbbK',
      '.KwwwwK..KwwwwK.',
      '.KwwwwK..KwwwwK.',
      '.KKKKKK..KKKKKK.'
    ] },
    // beast4low · 低伏爬行（蜥/鳄类，贴地）：刑兽、磁光兽
    //   第二版被读成「蜘蛛」：四条 1 格宽的腿向外张，加上身体是一摊暗块，
    //   就是节肢动物。第三版把腿收回两条 2 格宽短腿，改由「身体压到 row6-10、头在左侧抬起」
    //   这个姿态差去表达「伏」，不再靠腿的数量 —— 腿越多越像虫。
    { name: 'beast4low', pal: { K: '#0e1210', W: '#5a6a5e', w: '#3c4a40', S: '#a8b8a8' }, rows: [
      '................',
      '..KK............',
      '.KWWK...........',
      '.KWWSK......KK..',
      'KWWWWWK....KWWK.',
      'KWWWWWWKKKKWWWK.',
      '.KWWWWWWWWWWWWK.',
      '..KwwWWWWWWWWWK.',
      '..KwwwwWWWWWWWK.',
      '...KwwwwwwwwwK..',
      '....KKwwwwwwKK..',
      '....KWWK.KWWK...',
      '....KWWK.KWWK...',
      '....KKKK.KKKK...',
      '................',
      '................'
    ] },
    // 银阶木族 16x16：灵界种族，原著没有一句写长相。
    //   不画具体长相，但「木族」这个类型本身是有公共语汇的：树皮躯干 + 枝干手臂 + 头顶枝叶。
    //   这三样是「木」的属性，不是某位木族长老的肖像，所以按类型给骨架不算编造。
    //
    //   第一版被读成「戴头盔的方块人」：头顶三根短枝在 16px 下就是三根毛/盔缨，
    //   躯干做成整块矩形 + 两只方块手，就成了「人穿木桶」。
    //   第二版树冠做成一整条等宽的绿横带，读成「一顶宽檐绿帽」—— 规整的横条必然是帽檐。
    //   第三版：树冠左侧抬高右侧压低（不对称才像枝不像檐），手臂收成 1 格宽的枝尖
    //   而不是 3 格方手，腿做成两股分叉的根。
    { name: 'woodling', pal: { K: '#0e0c08', B: '#7a6248', b: '#4a3a2a', L: '#4a6a44', S: '#c8b898' }, rows: [
      '.KK..K..K..KK...',
      'KLLKKLKKLKKLLK..',
      'KLLLLLLLLLLLLK..',
      '.KLLLLLLLLLLK...',
      '..KKLLLLLLKK....',
      '...KBBBBBBK.....',
      '...KBSSSSBK.....',
      '...KBbSSbBK.....',
      '...KBSSSSBK.....',
      '..KKBBBBBBBBKK..',
      '.KBBBBBBBBBBBBK.',
      '.KBK.KBBK.KBK...',
      '..K..KBBK..K....',
      '.....KBbBK......',
      '....KBBKBBK.....',
      '...KKK..KKK.....'
    ] },

    // ============ 第四档：有台词、有原著描写、却一直没有脸的 NPC ============
    // 这批不是 boss，是「说话的人」。此前 NPC_FACE 只登记了 71 个名字，
    // 全库扫下来还有 148 个有名字的说话人在对话时没有头像 —— 游戏不报错，
    // 只是安静地少一张像。这里只画原著写明了长相的那十个；
    // 没依据的一个都不画（口径与前面各档一致）。
    //
    // 轮迥殿主：「头大硕大斗笠，身披厚重蓑衣」，斗笠「始终遮掩面容」。
    //   第一版实拍读成「戴方帽穿背心」—— 两个错：
    //   ① 斗笠只有 8 格宽、和肩同宽，读成帽子。斗笠必须宽过肩（10 格、出到画布两侧），
    //      才是「硕大」；② 蓑衣只有一种褐色，整件是块布。加亮/暗交替行，
    //      竖条读成背带，横纹才读成草编。
    //   脸只留下巴一行：笠影（h）盖住眉到鼻，眼睛根本不出现 —— 这是他的识别点。
    { name: 'lunhui', pal: { K: '#1a1712', D: '#6a5a44', d: '#3e3326', h: '#332d24', S: '#d8bc9a' }, rows: [
      '.....KK.....',
      '...KKDDKK...',
      '.KDDDDDDDDK.',
      'KDDDDDDDDDDK',
      '..KhhhhhhK..',
      '...KSSSSK...',
      '..KddddddK..',
      '.KdddDDdddK.',
      '.KDDdDDdDDK.',
      '.KdddDDdddK.',
      '.KDDdDDdDDK.',
      '..KDDDDDDK..',
      '..KDDKKDDK..',
      '..KKK..KKK..'
    ] },
    // 蛟三：「头戴蛟三面具的红袍男子」。前两版面具铺满整张脸，读成「动物头套」。
    //   面具只到下颌（收成 4 格），露出颈线，头套才变回面具；红袍补一条深腰带。
    { name: 'jiaosan', pal: { K: '#17130f', M: '#6e6054', R: '#a8302c', r: '#7a1f1e', d: '#4e1515' }, rows: [
      '.KM......MK.',
      '..KMK..KMK..',
      '..KMMMMMMK..',
      '..KMKMMKMK..',
      '..KMMMMMMK..',
      '...KMMMMK...',
      '..KRRRRRRK..',
      '.KRRRRRRRRK.',
      '.KRrRRRRrRK.',
      '..KddddddK..',
      '..KRRRRRRK..',
      '..KRRKKRRK..',
      '..KRK..KRK..',
      '..KKK..KKK..'
    ] },
    // 甘九真：「红纱遮盖下的面容上闪过一丝鄙夷」—— 这句话说明眼睛是可见的。
    //   第二版把纱盖在眼上、露出下巴，读成「嘴里含着东西」。改成纱盖口鼻、上露双眼，
    //   人才立起来；红裙补深腰带。
    { name: 'ganjiuzhen', pal: { K: '#1a1216', H: '#3a2a2e', S: '#e0c0a4', R: '#b03a2a', r: '#8a2520', d: '#6a1c18' }, rows: [
      '...KKKKKK...',
      '..KHHHHHHK..',
      '..KHSSSSHK..',
      '..KSSSSSSK..',
      '..KSKSSKSK..',
      '...KRRRRK...',
      '..KRRRRRRK..',
      '.KRrRRRRrRK.',
      '..KddddddK..',
      '..KRRRRRRK..',
      '.KRRRRRRRRK.',
      '..KRRRRRRK..',
      '..KRK..KRK..',
      '..KKK..KKK..'
    ] },
    { name: 'hanqiu', pal: { K: '#12181c', W: '#94a8b4', w: '#6c8090', X: '#333f48' }, rows: [
      '..KKKKKKKK..',
      '..KWWWWWWK..',
      '..KWwWWwWK..',
      '..KWWWWWWK..',
      '..KWKWWKWK..',
      '..KWWWWWWK..',
      '...KWWWWK...',
      '.KWWWWWWWWK.',
      '.KWwWWWWwWK.',
      '..KXXXXXXK..',
      '..KWWWWWWK..',
      '..KWWKKWWK..',
      '..KWWK.KWWK.',
      '..KKKK.KKKK.'
    ] },
    { name: 'chenruyan', pal: { K: '#16201c', J: '#4a6a5a', H: '#2e2a34', S: '#e8c8a8', B: '#5a9ab0', b: '#3a7088', W: '#dce8ec' }, rows: [
      '.JJ......JJ.',
      '.JJ......JJ.',
      '..JKKKKKKJ..',
      '..KHHHHHHK..',
      '..KSSSSSSK..',
      '..KSKSSKSK..',
      '...KSSSSK...',
      '..KBBBBBBK..',
      '.KBbBBBBbBK.',
      '..KWWWWWWK..',
      '..KBBBBBBK..',
      '..KBBKKBBK..',
      '..KBK..KBK..',
      '..KKK..KKK..'
    ] },
    // 文仲：通天剑派执剑长老，「俊美青年」。原著没写衣服，按门派给月白袍。
    //   #dfe8f0 走冷调：偏暖的高明度白会被墨化成肤色（至阳上人踩过）。
    { name: 'wenzhong', pal: { K: '#1b1e26', H: '#2a2a32', S: '#f0d2b4', W: '#dfe8f0', w: '#a8b6c4', G: '#c8a850' }, rows: [
      '...KKKKKK...',
      '..KHHHHHHK..',
      '..KSSSSSSK..',
      '..KSKSSKSK..',
      '...KSSSSK...',
      '..KWWWWWWK..',
      '.KWWWWWWWWK.',
      '.KWwWWWWwWK.',
      '..KGGGGGGK..',
      '..KWWWWWWK..',
      '..KWWKKWWK..',
      '..KWK..KWK..',
      '..KWK..KWK..',
      '..KKK..KKK..'
    ] },
    // 青元子：「身穿一件灰袍，背着一口绿莹莹的小剑，面容普通却留有长髯」。
    //   和已有的青颜真人（青袍白须）最容易撞图 —— 区分点是
    //   ① 袍色灰 vs 青 ② 背后露出的绿剑（右侧一列 L）。
    //   剑只露三格：画长了就变成「身侧立着一个人」，不是背在背后。
    { name: 'qingyuanzi', pal: { K: '#17170f', H: '#3a3630', S: '#d8bc9a', W: '#e8e8e4', G: '#6a6a66', g: '#4a4a46', L: '#3a8a5a' }, rows: [
      '....KKKK....',
      '...KHHHHK...',
      '..KHHHHHHK..',
      '..KSSSSSSK..',
      '..KSKSSKSK..',
      '..KSWWWWSK..',
      '..KGGGGGGK.L',
      '.KGgGGGGgGKL',
      '.KGgGGGGgGK.',
      '.KGgGGGGgGK.',
      '..KgGGGGgK..',
      '..KGGKKGGK..',
      '..KGK..KGK..',
      '..KKK..KKK..'
    ] },
    // 刘靖：「儒雅的面容」，越京血祭一战的布阵者。儒雅靠浅青长衫 + 齐整发冠表达，
    //   不加胡须 —— 加须就老了，原著里他是同辈师兄。
    { name: 'liujing', pal: { K: '#1a2024', H: '#3a3a44', S: '#e8c8a4', C: '#a8c0c8', c: '#7a949c' }, rows: [
      '....KKKK....',
      '...KHHHHK...',
      '..KHHHHHHK..',
      '..KSSSSSSK..',
      '..KSKSSKSK..',
      '...KSSSSK...',
      '..KCCCCCCK..',
      '.KCcCCCCcCK.',
      '.KCcCCCCcCK.',
      '..KcCCCCcK..',
      '..KCCKKCCK..',
      '..KCK..KCK..',
      '..KCK..KCK..',
      '..KKK..KKK..'
    ] },
    // 风希：「高瘦的身影」，裂风一族大妖。瘦靠收窄肩线（只 6 格）表达，
    //   翅膀只给肩侧两格羽 —— 12 格里画满一对翅，人就没了。
    { name: 'fengxi', pal: { K: '#161a18', H: '#2a2620', S: '#c8b090', G: '#4a5a68', W: '#b8bcc0' }, rows: [
      '...KKKKKK...',
      '..KHHHHHHK..',
      '..KSSSSSSK..',
      '..KSKSSKSK..',
      '...KSSSSK...',
      '..KGGGGGGK..',
      'KKWGGGGGGWKK',
      'KWWGGGGGGWWK',
      '.KWGGGGGGWK.',
      '..KGGKKGGK..',
      '..KGK..KGK..',
      '..KGK..KGK..',
      '..KKK..KKK..',
      '............'
    ] },
    // 凌玉灵：「艳美的脸」「艳丽面容」。原著没给衣色，用绛紫而非红 ——
    //   同场的甘九真已经是红裙，两个红衣女子并肩出现就是撞色。
    { name: 'lingyuling', pal: { K: '#1d1620', H: '#3a2a3a', S: '#f2d4bc', P: '#8a4a7a', p: '#5e2f54' }, rows: [
      '...KKKKKK...',
      '..KHHHHHHK..',
      '..KHSSSSHK..',
      '..KSSSSSSK..',
      '..KSKSSKSK..',
      '...KSSSSK...',
      '..KPPPPPPK..',
      '.KPpPPPPpPK.',
      '.KPpPPPPpPK.',
      '..KPPPPPPK..',
      '..KPPKKPPK..',
      '..KPK..KPK..',
      '..KPK..KPK..',
      '..KKK..KKK..'
    ] },
    // ================= 无名职业的类型骨架（第四批） =================
    // 口径与兽骨架一致：这些说话人没有名字（「大修士护卫」「天鼎宫傀儡」「鬼阵·鬼兵」），
    //   原著不会给一个无名角色长相，画一套具体五官就是编造。
    //   但让他们继续挂 `mo`（魔修）或干脆没有脸，是另一种错 —— 宫殿门口的守卫
    //   在对话框里长着魔修的白发，读到那一句就出戏。
    //   所以按「职业的公共语汇」给骨架：守卫穿甲、道兵覆面、鬼将无腿、执事捧册。
    //   这四样是身份决定的，不是某个人的长相，跟「兽骨架不画角翼鳞冠」是同一条规矩。
    //
    // 这四张第一版全部失败，根因是同一个（实拍才发现）：**头和身用了同一明度**。
    //   守卫的盔和甲同为钢灰、道兵盔甲同为金 —— 墨化后头身并成一整块，
    //   实拍读成「戴头盔的雪人」「金花瓶」。库里的 discrim 之所以立得住，
    //   靠的是「深发 + 浅袍」这组明度差。所以每张必须给头和身各一档：
    //   深盔 / 亮甲、暗面甲 / 亮肩甲、暗盔沿 / 白脸、玉冠 / 深袍。
    //
    // guard 守卫：原著有硬依据 ——「身穿鲜亮铠甲的侍卫，手持长矛，肃穆而立」
    //   「穿着厚厚金色铠甲，只露出半张脸」。所以盔沿压到眉骨，眼睛以下才是脸。
    //   躯干两侧走暗甲 = 手臂，这是 `disciple` 用了很久的写法，不是新发明。
    //   矛用木质暗杆 #6a5638 而不是亮银：水墨底是宣纸白，亮银杆墨化后跟纸同色，
    //   只剩两侧描边撑着，远看是一根虚线。刃用亮钢 A，跟暗杆拉开。
    { name: 'guard', pal: { K: '#14161c', H: '#48525e', h: '#323b45', A: '#96a4b0', a: '#6a7884', S: '#e0b894', W: '#6a5638' }, rows: [
      '....HHHH....AK',
      '..KHHHHHHK.AAK',
      '..KHHHHHHK.AAK',
      '..KhhhhhhK..WK',
      '..KSSSSSSK..WK',
      '..KSKSSKSK..WK',
      '...KSSSSK...WK',
      'KaaaaaaaaaaKWK',
      'KaAAAAAAAAaKWK',
      'KaAAAAAAAAaKWK',
      '.KaaaaaaaaK.WK',
      '.KAAK..KAAK.WK',
      '.KKKK..KKKK...',
      '..............'
    ] },
    // daobing 道兵：「紫纹金甲道兵」「瘦如麻杆的金甲道兵」—— 全书对道兵写得最实的一处。
    //   三个特征全落在剪影上：全覆面（整张图一个肤色都没有）、胸前一道紫纹、
    //   身形收窄（躯干 8 格，普通人形是 10 格）。「没有脸」本身就是这个兵种的识别点。
    //   第一版全身一个金，实拍是一只金花瓶 —— 改成「亮金盔顶 / 暗金面甲 / 亮金肩 / 暗金腿」
    //   四段明暗，才有上下结构。紫纹只横在中段两格，横贯整脸就读成盔上的箍。
    { name: 'daobing', pal: { K: '#181410', G: '#c8a03a', g: '#7e611c', P: '#6a4a8a' }, rows: [
      '...KKKKKK...',
      '..KGGGGGGK..',
      '..KggggggK..',
      '..KgPPPPgK..',
      '..KggggggK..',
      '...KggggK...',
      '..KGGGGGGK..',
      '..KGGGGGGK..',
      '..KggggggK..',
      '..KGGGGGGK..',
      '..KggggggK..',
      '..KgK..KgK..',
      '..KgK..KgK..',
      '..KKK..KKK..'
    ] },
    // guijiang 鬼将：「白面鬼将」「十殿阎罗的红袍鬼将」。
    //   「白面」是原著给的唯一长相，所以脸做成整片惨白，眼窝两个纯黑方口 ——
    //   这是「不是活人」的判据。头顶压一道暗盔沿，白脸才有上边界，否则白块会漫到画布外。
    //   为什么没有腿：鬼将不着地，下摆直接碎成锯齿。去掉腿是这张图最省事的差分，
    //   一排人形精灵里突然少两条腿，一眼就知道这个不对。
    //   这张只做对话小像用（NPC_FACE），不进战斗 —— 战斗里没腿会读成悬空 bug。
    { name: 'guijiang', pal: { K: '#101216', F: '#d4dad4', E: '#0c0e10', D: '#4a5460', d: '#333c46' }, rows: [
      '..KKKKKKKK..',
      '.KddddddddK.',
      '.KFFFFFFFFK.',
      '.KFEEFFEEFK.',
      '.KFFFFFFFFK.',
      '..KFFFFFFK..',
      '..KDDDDDDK..',
      '.KDDDDDDDDK.',
      '.KddddddddK.',
      '.KDDDDDDDDK.',
      '..KDDDDDDK..',
      '.KDDDDDDDDK.',
      '..KD.KKD.K..',
      '............'
    ] },
    // zhishi 执事：宗门里的庶务（执事 / 管事 / 随从 / 护法）。
    //   依据是「一块赤色令牌」+「执事长老令」—— 执事的身份符号就是那块令牌。
    //   差分点在**手臂**：库里所有 12x14 人形的胳膊都垂在身侧，
    //   这一张双手端在胸前、中间托一块赤牌，剪影一眼就分得出来。
    //   冠用青玉 #6a7c88 而不是深色：第一版冠和头发同色，实拍就是一个光头。
    { name: 'zhishi', pal: { K: '#14121a', H: '#6a7c88', S: '#dfb892', G: '#3a4a5a', g: '#26323e', R: '#a8332a' }, rows: [
      '.KKKKKKKKKK.',
      '.KHHHHHHHHK.',
      '..KHHHHHHK..',
      '..KSSSSSSK..',
      '..KSKSSKSK..',
      '...KSSSSK...',
      '..KGGGGGGK..',
      '.KGgGGGGgGK.',
      '.KGgGGGGgGK.',
      '..KSSRRSSK..',
      '..KGGRRGGK..',
      '..KGGGGGGK..',
      '..KGK..KGK..',
      '..KKK..KKK..'
    ] }
  ];

  // ---------- 人界人物 / 群众（第一批）：剧情动画素材 ----------
  // 只放考据确认、且 Sprites 里没有的名字；已有 hanli/mo/zhangtie/lifeiyu 等不重画。
  // 全部沿用 12×14 人形骨架，方便 StoryStage 与战斗通用；墨皮识别符往里收一格，
  // 不用贴边的 1px 特征，避免被 inkSprite 的外缘浓墨吃掉。
  const REN = [
    // 七玄门入门（ch1–5）
    { name: 'sanshu', label: '三叔·韩胖子', pal: { K, H: '#23242e', S: '#e0b48a', G: '#355f86', g: '#23405e', B: '#8a6a2a' }, rows: [
      '....KKKK....', '...KHHHHK...', '..KHHHHHHK..', '..KSSSSSSK..', '..KSKSSKSK..',
      '...KSSSSK...', '..KGGGGGGK..', '.KGgGGGGgGK.', '.KGgGBBBgGK.', '..KgGGGGgK..',
      '..KGGKKGGK..', '..KGK..KGK..', '..KGK..KGK..', '..KKK..KKK..'
    ] },
    { name: 'wuyan', label: '舞岩', pal: { K, H: '#2a2026', S: '#e9bd97', G: '#7a3a6a', g: '#562747', B: '#c9a227' }, rows: [
      '....KKKK....', '...KHHHHK...', '..KHHHHHHK..', '..KSSSSSSK..', '..KSKSSKSK..',
      '...KSSSSK...', '..KBBBBBBK..', '.KGgGGGGgGK.', '.KGgGGGGgGK.', '..KgGGGGgK..',
      '..KGGKKGGK..', '..KGK..KGK..', '..KGK..KGK..', '..KKK..KKK..'
    ] },
    { name: 'yuetangzhu', label: '岳堂主', pal: { K, H: '#cfcfd4', S: '#d98a6e', G: '#8a3a30', g: '#63271f', B: '#b09050' }, rows: [
      '....KKKK....', '...KHHHHK...', '..KHHHHHHK..', '..KSSSSSSK..', '..KSKSSKSK..',
      '...KSSSSK...', '..KGGGGGGK..', '.KGgGGGGgGK.', '.KGgGBBGgGK.', '..KgGGGGgK..',
      '..KGGKKGGK..', '..KGK..KGK..', '..KGK..KGK..', '..KKK..KKK..'
    ] },
    { name: 'wanghufa', label: '王护法', pal: { K, H: '#1c2028', S: '#e0b48a', G: '#2c4666', g: '#1b3047', B: '#9aa0ad' }, rows: [
      '....KKKK....', '...KHHHHK...', '..KHHHHHHK..', '..KSSSSSSK..', '..KSKSSKSK..',
      '...KSSSSK...', '..KGGGGGGK..', '.KGgGGGGgGK.', '.KGgGBBGgGK.', '..KgGGGGgK..',
      '..KGGKKGGK..', '..KGK..KGK..', '..KGK..KGK..', '..KKK..KKK..'
    ] },
    { name: 'zhangjun', label: '张均师兄', pal: { K, H: '#202028', S: '#d9ad84', G: '#3f5c78', g: '#2a4056', B: '#7a8270' }, rows: [
      '....KKKK....', '...KHHHHK...', '..KHHHHHHK..', '..KSSSSSSK..', '..KSKSSKSK..',
      '...KSSSSK...', '..KGGGGGGK..', '.KGgGGGGgGK.', '.KGgGGGGgGK.', '..KgGGGGgK..',
      '..KGGKKGGK..', '..KGK..KGK..', '..KGK..KGK..', '..KKK..KKK..'
    ] },
    { name: 'wumingrui', label: '吴铭瑞师兄', pal: { K, H: '#2a2620', S: '#d9ad84', G: '#5a624a', g: '#3c4230', B: '#9a8050' }, rows: [
      '....KKKK....', '...KHHHHK...', '..KHHHHHHK..', '..KSSSSSSK..', '..KSKSSKSK..',
      '...KSSSSK...', '..KGGGGGGK..', '.KGgGGGGgGK.', '.KGgGGGGgGK.', '..KgGGGGgK..',
      '..KGGKKGGK..', '..KGK..KGK..', '..KGK..KGK..', '..KKK..KKK..'
    ] },
    // 神手谷终局（ch42–64）
    { name: 'yuzitong', label: '余子童', pal: { K, H: '#cfd2d8', S: '#e2c6a8', G: '#9aa0ab', g: '#6e7580', B: '#b0b6c0' }, rows: [
      '....KKKK....', '...KHHHHK...', '..KHHHHHHK..', '..KSSSSSSK..', '..KSKSSKSK..',
      '...KSSSSK...', '..KGGGGGGK..', '.KGgGGGGgGK.', '.KGgGGGGgGK.', '..KgGGGGgK..',
      '..KGGKKGGK..', '..KGK..KGK..', '..KGK..KGK..', '..KKK..KKK..'
    ] },
    { name: 'quhun', label: '曲魂·铁奴', pal: { K, H: '#262b26', S: '#9fa089', G: '#3d4a38', g: '#2a3527', B: '#6d6b3c' }, rows: [
      '....KKKK....', '...KHHHHK...', '..KHHHHHHK..', '..KSSSSSSK..', '..KSKSSKSK..',
      '...KSSSSK...', '..KGGGGGGK..', '.KGgGGGGgGK.', '.KGgGBBGgGK.', '..KgGGGGgK..',
      '..KGGKKGGK..', '..KGK..KGK..', '..KGK..KGK..', '..KKK..KKK..'
    ] },
    // 七玄门覆灭（ch81–95）
    { name: 'wangjuechu', label: '王绝楚', pal: { K, H: '#2a2c34', S: '#e0c4aa', G: '#d8dce2', g: '#a8afba', B: '#6a5230' }, rows: [
      '....KKKK....', '...KHHHHK...', '..KHHHHHHK..', '..KSSSSSSK..', '..KSKSSKSK..',
      '...KSSSSK...', '..KGGGGGGK..', '.KGgGGGGgGK.', '.KGgGBBGgGK.', '..KgGGGGgK..',
      '..KGGKKGGK..', '..KGK..KGK..', '..KGK..KGK..', '..KKK..KKK..'
    ] },
    { name: 'jiatianlong', label: '贾天龙', pal: { K, H: '#1d1a1c', S: '#dcc0a8', G: '#7a2f2c', g: '#57201e', B: '#9a3a30' }, rows: [
      '....KKKK....', '...KHHHHK...', '..KHHHHHHK..', '..KSSSSSSK..', '..KSKSSKSK..',
      '...KSSSSK...', '..KGGGGGGK..', '.KGgGGGGgGK.', '.KGgGBBGgGK.', '..KgGGGGgK..',
      '..KGGKKGGK..', '..KGK..KGK..', '..KGK..KGK..', '..KKK..KKK..'
    ] },
    // 嘉元城墨府（ch100–124）
    { name: 'sunergou', label: '孙二狗', pal: { K, H: '#26211c', S: '#c99a72', G: '#6a5840', g: '#493c2b', B: '#8a6a3a' }, rows: [
      '....KKKK....', '...KHHHHK...', '..KHHHHHHK..', '..KSSSSSSK..', '..KSKSSKSK..',
      '...KSSSSK...', '..KGGGGGGK..', '.KGgGGGGgGK.', '.KGgGBBGgGK.', '..KgGGGGgK..',
      '..KGGKKGGK..', '..KGK..KGK..', '..KGK..KGK..', '..KKK..KKK..'
    ] },
    // 黑熊：ch100「膀大腰圆的黑大汉」、ch102 一身三流好手的功夫。光头 + 络腮胡 + 赤膊短褂，
    // 六人里唯一没有袍裾的——先看剪影就该分出他不是帮里那些脚夫。
    { name: 'heixiong', label: '黑熊', pal: { K: '#15151b', S: '#c08a5e', b: '#1f1a18', G: '#4a4238', g: '#332d26', B: '#6a4a2a' }, rows: [
      '...KKKKKK...', '..KSSSSSSK..', '..KSSSSSSK..', '..KSSSSSSK..', '..KSKSSKSK..',
      '..KbbSSbbK..', '.KGGGGGGGGK.', '.KGgGGGGgGK.', '.KGgBBBBgGK.', '..KgGGGGgK..',
      '..KGGKKGGK..', '..KGK..KGK..', '..KGK..KGK..', '..KKK..KKK..'
    ] },
    // 严氏：ch109「三十许岁的美艳夫人」、ch104「生性沉稳，心计过人，有大家风范」。
    // 这一幕是「一身缟素」的次日（ch115），所以几位夫人都是素服——认人靠头肩剪影与腰封颜色，
    // 不能再靠袍色。严氏高髻 + 一支金簪，腰封压深绛（当家寡妇的那一条）。
    { name: 'yanfuren', label: '严氏', pal: { K, H: '#1c1d26', Y: '#c9a227', S: '#e6bf9a', G: '#d2cbbc', g: '#9c9587', B: '#6a3348' }, rows: [
      '...KKKKKK...', '..KHHYHHHK..', '..KHHHHHHK..', '..KSSSSSSK..', '..KSKSSKSK..',
      '...KSSSSK...', '..KGGGGGGK..', '.KGgGGGGgGK.', '.KGgGBBGgGK.', '..KgGGGGgK..',
      '..KGGGGGGK..', '..KGK..KGK..', '..KGK..KGK..', '..KKK..KKK..'
    ] },
    // 二夫人李氏：ch111「三十一二岁，秀丽端庄，眉宇间隐有一股书卷之气」，月白素衫。
    { name: 'lieru', label: '李氏', pal: { K: '#1b1b2a', H: '#242430', S: '#e6c4a0', W: '#dcdad0', w: '#a9a79c', B: '#7a94a8' }, rows: [
      '...KKKKKK...', '..KHHHHHHK..', '..KHHHHHHK..', '..KSSSSSSK..', '..KSKSSKSK..',
      '...KSSSSK...', '..KWWWWWWK..', '.KWwWWWWwWK.', '.KWwWBBWwWK.', '..KwWWWWwK..',
      '..KWWKKWWK..', '..KWK..KWK..', '..KWK..KWK..', '..KKK..KKK..'
    ] },
    // 三夫人刘氏：ch110「二十三四的少妇……比墨玉珠还要美艳三分」，练天狐大法。
    // 素服里唯一露肩的一个——孝服也压不住她，ch116 她照样笑得花枝招展。
    { name: 'liuru', label: '刘氏', pal: { K: '#1b1b2a', H: '#1a1620', S: '#f2d2ae', G: '#e2d3d2', g: '#b3a0a2', B: '#c9a227' }, rows: [
      '...KKKKKK...', '..KHHHHHHK..', '..KHHHHHHK..', '..KSSSSSSK..', '..KSKSSKSK..',
      '...KSSSSK...', '.KSGGGGGGSK.', '.KGgGGGGgGK.', '.KGgGBBGgGK.', '..KgGGGGgK..',
      '..KGGKKGGK..', '..KGK..KGK..', '..KGK..KGK..', '..KKK..KKK..'
    ] },
    // 五夫人王氏：ch111「二十六七，一脸的冷霜……目光中寒光闪动」，掌暗舵。
    // 素服里最冷的一个：冷灰蓝衫，与李氏的月白拉开一档。
    { name: 'wangru', label: '王氏', pal: { K: '#15151f', H: '#1a1a24', S: '#e0c0a0', G: '#a8b0ba', g: '#7e868f', B: '#4a5058' }, rows: [
      '...KKKKKK...', '..KHHHHHHK..', '..KHHHHHHK..', '..KSSSSSSK..', '..KSKSSKSK..',
      '...KSSSSK...', '..KGGGGGGK..', '.KGgGGGGgGK.', '.KGgGBBGgGK.', '..KgGGGGgK..',
      '..KGGKKGGK..', '..KGK..KGK..', '..KGK..KGK..', '..KKK..KKK..'
    ] },
    { name: 'moyuzhu', label: '墨玉珠', pal: { K, H: '#1c1d26', S: '#eac8a4', G: '#a83b48', g: '#7a2732', B: '#d8b45a' }, rows: [
      '....KKKK....', '...KHHHHK...', '..KHHHHHHK..', '..KSSSSSSK..', '..KSKSSKSK..',
      '...KSSSSK...', '..KGGGGGGK..', '.KGgGGGGgGK.', '.KGgGBBGgGK.', '..KgGGGGgK..',
      '..KGGKKGGK..', '..KGK..KGK..', '..KGK..KGK..', '..KKK..KKK..'
    ] },
    // 墨彩环：ch109「十五六岁的娇美女孩」、ch113 那个「小妖精」。双鬟是她的标识，别改成垂发。
    // 与几位夫人同为素服，只留一条浅碧腰封认人。
    { name: 'mocaihuan', label: '墨彩环', pal: { K, H: '#1c1d26', S: '#eac8a4', G: '#dcd8c8', g: '#aaa596', B: '#8fb07f' }, rows: [
      '..KKKKKKKK..', '.KHHHKKHHHK.', '..KHHHHHHK..', '..KSSSSSSK..', '..KSKSSKSK..',
      '...KSSSSK...', '..KGGGGGGK..', '.KGgGGGGgGK.', '.KGgGBBGgGK.', '..KgGGGGgK..',
      '..KGGKKGGK..', '..KGK..KGK..', '..KGK..KGK..', '..KKK..KKK..'
    ] },
    { name: 'mofengwu', label: '墨凤舞', pal: { K, H: '#1c1d26', S: '#eac8a4', G: '#c2a44a', g: '#907832', B: '#e0d078' }, rows: [
      '....KKKK....', '...KHHHHK...', '..KHHHHHHK..', '..KSSSSSSK..', '..KSKSSKSK..',
      '...KSSSSK...', '..KGGGGGGK..', '.KGgGGGGgGK.', '.KGgGBBGgGK.', '..KgGGGGgK..',
      '..KGGKKGGK..', '..KGK..KGK..', '..KGK..KGK..', '..KKK..KKK..'
    ] },
    { name: 'yange', label: '燕歌', pal: { K, H: '#26262e', S: '#dfb892', G: '#5a6478', g: '#3c4456', B: '#8a90a0' }, rows: [
      '....KKKK....', '...KHHHHK...', '..KHHHHHHK..', '..KSSSSSSK..', '..KSKSSKSK..',
      '...KSSSSK...', '..KGGGGGGK..', '.KGgGGGGgGK.', '.KGgGBBGgGK.', '..KgGGGGgK..',
      '..KGGKKGGK..', '..KGK..KGK..', '..KGK..KGK..', '..KKK..KKK..'
    ] },
    // ── 四平帮（ch120~122，嘉元城西城）──
    // 沈重山：ch121「手臂、胸膛长满黑毛的大汉，两只胳膊都比普通人要长了一大截，
    // 整个人看起来如同一个穿着衣裳的人形野兽」。认人靠两样：一是外伸的长臂，
    // 二是压在肩胸上的那层黑毛（M）—— 只把衣服画深，读出来是个普通的黑大汉。
    { name: 'shenzhongshan', label: '沈重山', pal: { K, H: '#141210', S: '#9a7452', G: '#5e4c3c', g: '#42352a', B: '#2e2620', M: '#141210' }, rows: [
      '....KKKK....', '...KHHHHK...', '..KHHHHHHK..', '..KSSSSSSK..', '..KSKSSKSK..',
      '..KMSSSSMK..', '.KMGGGGGGMK.', 'KMGgGGGGgGMK', 'KMGgGBBGgGMK', '..KgGGGGgK..',
      '..KGGKKGGK..', '..KGK..KGK..', '..KGK..KGK..', '..KKK..KKK..'
    ] },
    // 钱进：ch121「身穿肥大灰衫的黑胖子，腰大如水桶，足有平常人两个那么粗，说完就气喘」。
    // 胖要胖在骨架上：肩圆、腰外扩到满格、两腿短一截；只把 palette 调深读不出「水桶腰」。
    { name: 'qianjin', label: '钱进', pal: { K, H: '#211d19', S: '#c69a72', G: '#8b8880', g: '#66645e', B: '#48423a' }, rows: [
      '....KKKK....', '...KHHHHK...', '..KHHHHHHK..', '..KSSSSSSK..', '..KSKSSKSK..',
      '..KKSSSSKK..', '.KGGGGGGGGK.', 'KGGGGGGGGGGK', 'KGGgGGGGgGGK', '.KGGGGGGGGK.',
      '..KGGBBGGK..', '..KGKKKKGK..', '..KGK..KGK..', '..KKK..KKK..'
    ] },
    // 范沮：「脸上有颗黑痣的中年儒生，双目流露出阴狠之色」。方巾是平顶的，
    // 那颗痣（M）必须画出来 —— 三人同穿深色时，靠这颗痣和方巾才认得出是「毒秀才」。
    { name: 'fanju', label: '范沮', pal: { K, H: '#262230', S: '#d6b28c', G: '#586a58', g: '#3d4a3d', B: '#2c2c30', M: '#141216' }, rows: [
      '...KKKKKK...', '..KHHHHHHK..', '..KHHHHHHK..', '..KSSSSSSK..', '..KSKSSKSK..',
      '..KSSMSSSK..', '..KBBBBBBK..', '.KGgGGGGgGK.', '.KGgGBBGgGK.', '..KgGGGGgK..',
      '..KGGKKGGK..', '..KGK..KGK..', '..KGK..KGK..', '..KKK..KKK..'
    ] },
    // 沈三：ch121「始终没有开口说话的黑衣人，十八柄飞刀连发的绝技」。
    // 黑衣不能真给成墨团（和 K 轮廓糊成一块剪影），玄色里掺一档冷灰，腰间刀囊提亮。
    { name: 'shensan', label: '沈三', pal: { K, H: '#1b1b22', S: '#cdac88', G: '#2c3038', g: '#1e2128', B: '#9aa0a8' }, rows: [
      '....KKKK....', '...KHHHHK...', '..KHHHHHHK..', '..KSSSSSSK..', '..KSKSSKSK..',
      '...KSSSSK...', '..KGGGGGGK..', '.KGgGGGGgGK.', '.KGgGBBGgGK.', '..KgGBBGgK..',
      '..KGGKKGGK..', '..KGK..KGK..', '..KGK..KGK..', '..KKK..KKK..'
    ] },
    // 小金芝：「潇湘院的头牌，娇艳、丰满、风情万种」。高髻上一支珠花（Y），
    // 广袖艳红裙；肩头留出皮肤，才不像又一位穿红衣裳的夫人。
    { name: 'xiaojinzhi', label: '小金芝', pal: { K, H: '#221820', Y: '#d8b24a', S: '#f0cfa8', G: '#b23a54', g: '#8a2438', B: '#e2c9a4' }, rows: [
      '....KYKK....', '...KHHHHK...', '..KHHHHHHK..', '..KSSSSSSK..', '..KSKSSKSK..',
      '...KSSSSK...', '.KSSGGGGSSK.', 'KGGgGGGGgGGK', 'KGGgGBBGgGGK', '..KGgGGGgK..',
      '..KGGKKGGK..', '..KGK..KGK..', '..KGK..KGK..', '..KKK..KKK..'
    ] },
    // 欧阳飞天：「怒狮」，独霸山庄庄主，练有江湖顶尖横练硬功「霸王甲」，ch126 被韩立
    // 一道剑符削掉脑袋（赏月夜袭，回述）。认人靠两点：满脸虬髯盖满下半脸（黑熊只在颌下
    // 两撇）、铁灰甲片配金缘的宽肩铠。与黑熊同是宽肩壮汉，剪影靠髯形分开。
    { name: 'ouyangfeitian', label: '欧阳飞天', pal: { K, H: '#181410', S: '#c98f66', b: '#1d1712', G: '#565b63', g: '#3a3e45', B: '#9a7a34' }, rows: [
      '...KKKKKK...', '..KHHHHHHK..', '..KHHHHHHK..', '..KSSSSSSK..', '..KSKSSKSK..',
      '..KbbbbbbK..', '.KGGGGGGGGK.', '.KGgGGGGgGK.', '.KGgBBBBgGK.', '..KgGGGGgK..',
      '..KGGKKGGK..', '..KGK..KGK..', '..KGK..KGK..', '..KKK..KKK..'
    ] },
    // 马师伯：ch151「枯瘦的矮小老头，约五十来岁，留着两撇枯黄的小胡子，一双混浊的小眼睛，
    // 猛一看真像一只成了精的人形大耗子」。矮个（14 行里肩线压低一格）+ 枯黄髭 + 驼背灰袍。
    // 矮是他的剪影主特征：整行下移、头距顶边留两格，别画成常人身高换灰袍。
    { name: 'mashibo', label: '马师伯', pal: { K, H: '#2a241c', S: '#b08e62', G: '#6e6656', g: '#4e463a', B: '#8a7434', M: '#1a1610' }, rows: [
      '............', '....KKKK....', '...KHHHHK...', '..KHHHHHHK..', '..KSKSSKSK..',
      '..KbbbbbbK..', '.KGGGGGGGGK.', '.KGgGGGGgGK.', '.KGgGBBGgGK.', '..KgGGGGgK..',
      '..KGGKKGGK..', '..KGK..KGK..', '..KGK..KGK..', '..KKK..KKK..'
    ] },
    // 于执事：ch149 百机堂「中年执事模样的人」。青灰官袍 + 端正站姿，与门派杂役区别靠
    // 袍身直筒无补丁、腰束深色；别给他背东西拿器物，他只管翻竹简。
    { name: 'yuzhishi', label: '于执事', pal: { K, H: '#1c1a18', S: '#c8a078', G: '#4a5860', g: '#34404a', B: '#2a3038' }, rows: [
      '....KKKK....', '...KHHHHK...', '..KHHHHHHK..', '..KSSSSSSK..', '..KSKSSKSK..',
      '...KSSSSK...', '..KGGGGGGK..', '.KGgGGGGgGK.', '.KGgGBBGgGK.', '..KgGGGGgK..',
      '..KGGKKGGK..', '..KGK..KGK..', '..KGK..KGK..', '..KKK..KKK..'
    ] },
    // 太南小会 / 黄枫谷（ch126–171）
    // 万小山：ch126「身穿白衣的十五六岁少年」「眉清目秀，皮肤白嫩，养尊处优的世家公子哥」。
    // 白衣在宣纸米底上会糊，靠袍身暗部 g 与深描边 K 撑轮廓，别把 g 也调白。
    { name: 'wanshanxiao', label: '万小山', pal: { K, H: '#23232c', S: '#f2d4b0', G: '#e4e0d2', g: '#a9a294', B: '#b09050' }, rows: [
      '....KKKK....', '...KHHHHK...', '..KHHHHHHK..', '..KSSSSSSK..', '..KSKSSKSK..',
      '...KSSSSK...', '..KGGGGGGK..', '.KGgGGGGgGK.', '.KGgGBBGgGK.', '..KgGGGGgK..',
      '..KGGKKGGK..', '..KGK..KGK..', '..KGK..KGK..', '..KKK..KKK..'
    ] },
    { name: 'zhonglingdao', label: '钟灵道', pal: { K, H: '#4a4a52', S: '#dfc4a8', G: '#3a6a7a', g: '#274a56', B: '#9a8a5a' }, rows: [
      '....KKKK....', '...KHHHHK...', '..KHHHHHHK..', '..KSSSSSSK..', '..KSKSSKSK..',
      '...KSSSSK...', '..KGGGGGGK..', '.KGgGGGGgGK.', '.KGgGBBGgGK.', '..KgGGGGgK..',
      '..KGGKKGGK..', '..KGK..KGK..', '..KGK..KGK..', '..KKK..KKK..'
    ] },
    // 叶师叔：ch144~145「姓叶」的灰衣老者，筑基修士、黄枫谷实权，用灵石法器换走韩立的
    // 筑基丹。灰袍 + 花白发顶，和颜悦色但眼里在算账——别画成恶相，他是笑着压价的。
    { name: 'yeshishu', label: '叶师叔', pal: { K, H: '#c9c4b6', S: '#d8b088', G: '#8a8a84', g: '#5e5e58', B: '#6e6a60' }, rows: [
      '....KKKK....', '...KHHHHK...', '..KHHHHHHK..', '..KSSSSSSK..', '..KSKSSKSK..',
      '...KSSSSK...', '..KGGGGGGK..', '.KGgGGGGgGK.', '.KGgGBBGgGK.', '..KgGGGGgK..',
      '..KGGKKGGK..', '..KGK..KGK..', '..KGK..KGK..', '..KKK..KKK..'
    ] },
    { name: 'tianbuli', label: '田卜离', pal: { K, H: '#303038', S: '#dfc4a8', G: '#b8b8ae', g: '#898980', B: '#6a6a62' }, rows: [
      '....KKKK....', '...KHHHHK...', '..KHHHHHHK..', '..KSSSSSSK..', '..KSKSSKSK..',
      '...KSSSSK...', '..KGGGGGGK..', '.KGgGGGGgGK.', '.KGgGBBGgGK.', '..KgGGGGgK..',
      '..KGGKKGGK..', '..KGK..KGK..', '..KGK..KGK..', '..KKK..KKK..'
    ] },
    { name: 'nieying', label: '聂盈', pal: { K, H: '#1c1d26', S: '#eac8a4', G: '#3a5f9c', g: '#274272', B: '#b8c8e0' }, rows: [
      '....KKKK....', '...KHHHHK...', '..KHHHHHHK..', '..KSSSSSSK..', '..KSKSSKSK..',
      '...KSSSSK...', '..KGGGGGGK..', '.KGgGGGGgGK.', '.KGgGBBGgGK.', '..KgGGGGgK..',
      '..KGGKKGGK..', '..KGK..KGK..', '..KGK..KGK..', '..KKK..KKK..'
    ] },
    // 血色试炼 / 黑煞教（ch187–363）
    { name: 'dongxuaner', label: '董萱儿', pal: { K, H: '#24202c', S: '#eac8a4', G: '#a04a7a', g: '#743456', B: '#d8a0b8' }, rows: [
      '....KKKK....', '...KHHHHK...', '..KHHHHHHK..', '..KSSSSSSK..', '..KSKSSKSK..',
      '...KSSSSK...', '..KGGGGGGK..', '.KGgGGGGgGK.', '.KGgGBBGgGK.', '..KgGGGGgK..',
      '..KGGKKGGK..', '..KGK..KGK..', '..KGK..KGK..', '..KKK..KKK..'
    ] },
    { name: 'yanyu', label: '燕雨', pal: { K, H: '#20242c', S: '#dfb892', G: '#4a5a72', g: '#323e52', B: '#b0b6c0' }, rows: [
      '....KKKK....', '...KHHHHK...', '..KHHHHHHK..', '..KSSSSSSK..', '..KSKSSKSK..',
      '...KSSSSK...', '..KGGGGGGK..', '.KGgGGGGgGK.', '.KGgGBBGgGK.', '..KgGGGGgK..',
      '..KGGKKGGK..', '..KGK..KGK..', '..KGK..KGK..', '..KKK..KKK..'
    ] },
    // 燕铃（ch247「燕铃是位十五六岁的少女，从相貌上看长的活泼可人」）：
    // 燕家暖褐衣，比堂兄燕雨的靛蓝轻两档；腰间一条浅金，是这一家小辈的配色，
    // 和董萱儿的玫红、燕如嫣的紫灰都分得开。
    { name: 'yanling', label: '燕铃', pal: { K, H: '#2a2028', S: '#f4dcc0', G: '#b0703e', g: '#854f28', B: '#e8cc86' }, rows: [
      '....KKKK....', '...KHHHHK...', '..KHHHHHHK..', '..KSSSSSSK..', '..KSKSSKSK..',
      '...KSSSSK...', '..KGGGGGGK..', '.KGgGGGGgGK.', '.KGgGBBGgGK.', '..KgGGGGgK..',
      '..KGGKKGGK..', '..KGK..KGK..', '..KGK..KGK..', '..KKK..KKK..'
    ] },
    { name: 'yanruyan', label: '燕如嫣', pal: { K, H: '#1c1d26', S: '#eac8a4', G: '#8a5a94', g: '#633c6a', B: '#d8b8e0' }, rows: [
      '....KKKK....', '...KHHHHK...', '..KHHHHHHK..', '..KSSSSSSK..', '..KSKSSKSK..',
      '...KSSSSK...', '..KGGGGGGK..', '.KGgGGGGgGK.', '.KGgGBBGgGK.', '..KgGGGGgK..',
      '..KGGKKGGK..', '..KGK..KGK..', '..KGK..KGK..', '..KKK..KKK..'
    ] },
    { name: 'xinyin', label: '辛如音', pal: { K, H: '#1c1d26', S: '#eac8a4', G: '#6a7a8a', g: '#485663', B: '#9ab0c0' }, rows: [
      '....KKKK....', '...KHHHHK...', '..KHHHHHHK..', '..KSSSSSSK..', '..KSKSSKSK..',
      '...KSSSSK...', '..KGGGGGGK..', '.KGgGGGGgGK.', '.KGgGBBGgGK.', '..KgGGGGgK..',
      '..KGGKKGGK..', '..KGK..KGK..', '..KGK..KGK..', '..KKK..KKK..'
    ] },
    { name: 'linghu', label: '令狐老祖', pal: { K, H: '#d0d0d4', S: '#dcc0a8', G: '#5a5a70', g: '#3e3e50', B: '#b0a060' }, rows: [
      '....KKKK....', '...KHHHHK...', '..KHHHHHHK..', '..KSSSSSSK..', '..KSKSSKSK..',
      '...KSSSSK...', '..KGGGGGGK..', '.KGgGGGGgGK.', '.KGgGBBGgGK.', '..KgGGGGgK..',
      '..KGGKKGGK..', '..KGK..KGK..', '..KGK..KGK..', '..KKK..KKK..'
    ] },
    // 七玄门后期（ch29–99）：墨大夫终局 / 落日峰死斗 / 返乡。
    // 王绝楚、贾天龙、厉飞雨、余子童、张铁/曲魂、万小山等已在上面，直接复用不重画。
    // 金光上人：三尺侏儒，金丝红袍、金牙金饰，肩线几乎与头齐——用矮身宽底剪影。
    { name: 'jinguangshangren', label: '金光上人', pal: { K, H: '#3a2a20', S: '#d9b28c', R: '#b5302c', r: '#7f1f1c', Y: '#e0b438', B: '#f0d066' }, rows: [
      '...KKKKKK...', '..KHHHHHHK..', '.KHHHHHHHHK.', '.KHSSSSSSHK.',
      '.KSSBSBSSSK.', '..KSSSSSSK..', '..KYRRRRKY..', '.KYRRRRRRKY.',
      '.KYRrRRrRYK.', '.KYRRRRRRKY.', '..KRrRRrRK..', '..KRRKKRRK..',
      '..KRK..KRK..'
    ] },
    // 张袖儿：荷绿长裙 + 碧玉发簪 + 双辫，窄肩少女。
    { name: 'zhangxiuer', label: '张袖儿', pal: { K, H: '#2a2026', S: '#eac8a4', G: '#78a878', g: '#527a52', B: '#5aa87a' }, rows: [
      '....KKKK....', '..KKHHHHKK..', '.KBKHHHHKBK.', '..KSSSSSSK..',
      '..KSKSSKSK..', '...KSSSSK...', '..KGGGGGGK..', '.KGgGGGGgGK.',
      '.KGgGBBGgGK.', '..KgGGGGgK..', '..KGGKKGGK..', '..KGK..KGK..',
      '..KGK..KGK..', '..KKK..KKK..'
    ] },
    // 三位师叔：灰衣背剑客（冷脸高瘦、剑柄金）。
    { name: 'huishishu', label: '灰衣剑客师叔', pal: { K, H: '#2c2c34', S: '#d9b28c', G: '#8a8a90', g: '#62626a', B: '#c0a860' }, rows: [
      '....KKKK....', '...KHHHHK...', '..KHHHHHHK..', '..KSSSSSSK..',
      '..KSKSSKSK..', '...KSSSSK...', '..KGGGGGGK..', '.KGGKGGKGGK.',
      '.KGgKGGKgGK.', '..KgGGGGgK..', '..KGGKKGGK..', '..KGK..KGK..',
      '..KGK..KGK..', '..KKK..KKK..'
    ] },
    // 三位师叔：儒衫师叔（宽袖方肩、袖口暗器）。
    { name: 'rushishu', label: '儒衫师叔', pal: { K, H: '#30303a', S: '#dfc0a0', G: '#6a7a8c', g: '#485564', B: '#b8c8d8' }, rows: [
      '...KKKKKK...', '..KHHHHHHK..', '.KHHHHHHHHK.', '..KSSSSSSK..',
      '..KSKSSKSK..', '...KSSSSK...', 'KKGGGGGGGGKK', 'KGGgGGGGgGGK',
      'KGBgGGGGgBGK', '.KgGGGGGGgK.', '..KGGKKGGK..', '..KGK..KGK..',
      '..KGK..KGK..', '..KKK..KKK..'
    ] },
    // 三位师叔：络腮胡猛将（袒胸露怀、钢针胡须、倒三角宽肩，年过花甲）。
    { name: 'luosaihu', label: '络腮胡师叔', pal: { K, H: '#3a3228', S: '#d9ac86', G: '#7a5a3a', g: '#57402a' }, rows: [
      '...KKKKKK...', '..KHHHHHHK..', '.KHHHHHHHHK.', '..KSSSSSSK..',
      '.KSKSSSSKSK.', '..KSSSSSSK..', 'KKGGGGGGGGKK', 'KGSGSSSSGSGK',
      'KGSGSSSSGSGK', '.KgGGGGGGgK.', '..KGGKKGGK..', '..KGK..KGK..',
      '..KGK..KGK..', '..KKK..KKK..'
    ] },
    // 李长老：慈眉老者，青衫；中毒版面部铜钱毒斑用 P。
    { name: 'lizhanglao', label: '李长老', pal: { K, H: '#cfcfd4', S: '#e0b892', G: '#5a7a72', g: '#3c564f', P: '#7a5a9a', B: '#c9a227' }, rows: [
      '....KKKK....', '...KHHHHK...', '..KHHHHHHK..', '..KSSSSSSK..',
      '..KSKPSKSK..', '...KSSSSK...', '..KGGGGGGK..', '.KGgGGGGgGK.',
      '.KGgGBBGgGK.', '..KgGGGGgK..', '..KGGKKGGK..', '..KGK..KGK..',
      '..KGK..KGK..', '..KKK..KKK..'
    ] },
    // 赵长老：红脸魁梧、十指短粗，与络腮胡师叔区别在无须、正红脸。
    { name: 'zhaozhanglao', label: '赵长老', pal: { K, H: '#3a2a26', S: '#cf6a52', G: '#8a4a3a', g: '#643026', B: '#c09a5a' }, rows: [
      '...KKKKKK...', '..KHHHHHHK..', '.KHHHHHHHHK.', '..KSSSSSSK..',
      '.KSKSSSSKSK.', '..KSSSSSSK..', 'KKGGGGGGGGKK', 'KGGgGGGGgGGK',
      'KGBgGGGGgBGK', '.KGGGGGGGGK.', '..KGGKKGGK..', '..KGK..KGK..',
      '..KGK..KGK..', '..KKK..KKK..'
    ] },
    // 马荣：锦衣高级弟子，前倾跑姿，锦衣高领。
    { name: 'marong', label: '马荣', pal: { K, H: '#26242e', S: '#e0b48a', G: '#9a7a3a', g: '#6a5226', B: '#d0b060' }, rows: [
      '....KKKK....', '...KHHHHK...', '..KHHHHHHK..', '..KSSSSSSK..',
      '..KSKSSKSK..', '...KSSSSK...', '..KGGGGGGK..', '.KGgGGGGgGK.',
      '.KGgGBBGgGK.', '..KgGGGGgK..', '..KGGKKGGK..', '..KGK..KGK..',
      '..KGK..KGK..', '..KKK..KKK..'
    ] },
    // 蓝衣执法：野狼帮蓝袍执法，与红衣铁卫形成色块对比，腰牌 Y。
    { name: 'lanyizhifa', label: '蓝衣执法', pal: { K, H: '#22232e', S: '#d9b28c', G: '#3a5a8a', g: '#273c60', Y: '#c0a850' }, rows: [
      '....KKKK....', '...KHHHHK...', '..KHHHHHHK..', '..KSSSSSSK..',
      '..KSKSSKSK..', '...KSSSSK...', '..KGGGGGGK..', '.KGgGGGGgGK.',
      '.KGgGYGGgGK.', '..KgGGGGgK..', '..KGGKKGGK..', '..KGK..KGK..',
      '..KGK..KGK..', '..KKK..KKK..'
    ] },
    // 王门主亲信胖子：大腹便便、小眼睛、金色腰牌，圆球轮廓。
    { name: 'wangqinxin', label: '王门主亲信', pal: { K, H: '#26221c', S: '#c99a72', G: '#6a5840', g: '#493c2b', Y: '#d8b040' }, rows: [
      '....KKKK....', '...KHHHHK...', '..KHHHHHHK..', '..KSSSSSSK..',
      '..KSKSKSSK..', '...KSSSSK...', '.KGGGGGGGGK.', 'KGgGGGGGGgGK',
      'KGgGGYGGgGGK', 'KGgGGGGGGgGK', '.KGGKKKKGGK.', '..KGK..KGK..',
      '..KGK..KGK..', '..KKK..KKK..'
    ] },
    // 韩家小妹：出阁嫁衣版，花红嫁衣 + 红绸，尖下巴少女。
    { name: 'hanxiaomei', label: '韩家小妹·嫁衣', pal: { K, H: '#201d24', S: '#eac8a4', R: '#b83238', r: '#842126', Y: '#d8b040' }, rows: [
      '....KKKK....', '...KHHHHK...', '..KHHHHHHK..', '..KSSSSSSK..',
      '...KSSSSK...', '..KRRRRRRK..', '.KRgRRRRgRK.', '.KRgRYYRgRK.',
      '.KRgRRRRgRK.', '..KRgRRgRK..', '..KRRKKRRK..', '..KRK..KRK..',
      '..KRK..KRK..', '..KKK..KKK..'
    ] },
    // 云翅鸟：墨大夫监视灵鸟 / 韩立肩头标志，黄色羽毛小尺寸横向展翅，非人形。
    { name: 'yunchi', label: '云翅鸟', pal: { K, Y: '#e0b830', y: '#a8801c', O: '#c86a20' }, rows: [
      'K..........K', 'KYK......KYK', '.KYYKKKKYYK.', '..KYYYYYYK..',
      '..KYKYYKYK..', '..KYYYYYYK..', '...KYOYK...', '....KYYK....',
      '....KKKK....'
    ] },
    // 血色试炼 / 七派禁地（约 ch170–211，钟吾 ch193）：向之礼、封岳、钟吾是禁地同场试炼者。
    // 向之礼：黄枫谷十层功力的老滑头，攒「弱者联盟」投机活到最后；白发白须、眯眼、黄衫，袍窄。
    { name: 'xiangzhili', label: '向之礼·黄枫谷滑头', pal: { K, H: '#dcdcd8', S: '#e0b48a', M: '#d2d2c8', Y: '#b8a040', g: '#8a7630' }, rows: [
      '....KKKK....', '...KHHHHK...', '..KHHHHHHK..', '..KSSSSSSK..',
      '..KSKMKMSK..', '...KMMMMK...', '...KMMMMK...', '..KYYYYYYK..',
      '.KYgYYYYgYK.', '.KYgYYYYgYK.', '..KYgYYgYK..', '..KYK..KYK..',
      '..KYK..KYK..', '..KKK..KKK..'
    ] },
    // 封岳：天阙堡「狂人」，筑基未成十三层顶峰，满脸疤痕、鹰勾鼻、细长眼、蓝袍、煞气外露。
    { name: 'fengyue', label: '封岳·天阙堡狂人', pal: { K, H: '#1e2028', S: '#c99a72', X: '#a05040', N: '#c98f6a', B: '#2a3a5c', G: '#3c4c70', g: '#1e2a44' }, rows: [
      '...KKKKKK...', '..KHHHHHHK..', '..KHHHHHHK..', '..KSSXSSSK..',
      '..KSNSNSNK..', '...KSSSSK...', '..KSSXSSSK..', 'KKGBBBBBBGGK',
      'KGBBBBBBBBGK', 'KGBBBBBBBBGK', '.KGBBBBBBGK.', '..KBBKKBBK..',
      '..KBK..KBK..', '..KKK..KKK..'
    ] },
    // 钟吾：灵兽山丑汉，满脸大小麻子、一双大小眼，贪滑，驱飞蛇与巨型黄蜂；乱发、兽皮袍。
    { name: 'zhongwu', label: '钟吾·灵兽山丑汉', pal: { K, H: '#3a3028', S: '#c49a76', P: '#e8d8b0', p: '#9a7450', G: '#6a5a40', g: '#483c2a' }, rows: [
      '...KKKKKK...', '..KHHKHHHK..', '..KHHHHHHK..', '..KSSSSSSK..',
      '..KSPSSpSK..', '..KSpSSpSK..', '...KSSSSK...', '.KGGGGGGGGK.',
      '.KGgGGGGgGK.', '.KGpGGGGpGK.', '..KgGGGGgK..', '..KGGKKGGK..',
      '..KGK..KGK..', '..KKK..KKK..'
    ] },
    // 黄枫谷绿波洞同门（约 ch231–247，武炫 ch243）：于坤 / 宋蒙 / 武炫是李化元门下师兄，非禁地试炼者。
    // 于坤：大师兄，三十余岁瘦削儒生，满面笑容、斯文亲切（原著第 238 章「于坤的可怕」）；方巾窄肩青衫。
    { name: 'yukun', label: '于坤·黄枫谷大师兄', pal: { K, H: '#26262e', S: '#dfc0a0', Q: '#4a6a70', g: '#324a50' }, rows: [
      '..KKKKKKKK..', '..KHHHHHHK..', '..KHHHHHHK..', '..KSSSSSSK..',
      '..KSKSSKSK..', '...KSSSSK...', '...KSSSSK...', '...KQQQQK...',
      '..KQgQQgQK..', '..KQgQQgQK..', '..KQgQQgQK..', '..KQK..KQK..',
      '..KQK..KQK..', '..KKK..KKK..'
    ] },
    // 宋蒙：四师兄，五行法术实战第一，冷漠寡言、眼中精光暴射；宽肩厚背灰褐袍。
    { name: 'songmeng', label: '宋蒙·黄枫谷四师兄', pal: { K, H: '#23232a', S: '#d9ad84', W: '#f0e0a0', G: '#6a6258', g: '#4a443c' }, rows: [
      '....KKKK....', '...KHHHHK...', '..KHHHHHHK..', '..KSSSSSSK..',
      '..KWKSSKWK..', '..KSSSSSSK..', '...KSSSSK...', 'KKGGGGGGGGKK',
      'KGGGGGGGGGGK', 'KGgGGGGGGgGK', 'KGgGGGGGGgGK', '.KGGKKKKGGK.',
      '..KGK..KGK..', '..KKK..KKK..'
    ] },
    // 武炫：六弟子，二十许岁唇红齿白的英俊青年，因双修落选对韩立冷淡敌视；清瘦挺拔素白袍。
    { name: 'wuxuan', label: '武炫·黄枫谷六弟子', pal: { K, H: '#24242c', S: '#eac8a4', L: '#c85050', W: '#deded8', g: '#b0b0a8' }, rows: [
      '....KKKK....', '...KHHHHK...', '..KHHHHHHK..', '..KSSSSSSK..',
      '..KSKSSKSK..', '...KLLSSK...', '...KSSSSK...', '..KWWWWWWK..',
      '.KWgWWWWgWK.', '.KWgWWWWgWK.', '..KWgWWgWK..', '..KWK..KWK..',
      '..KWK..KWK..', '..KKK..KKK..'
    ] },
    // 陈胖子（ch272「这个摊位长有七八丈…摊主则是位胖乎乎的筑基中期修士」，
    // 同章「胖乎乎的肥手」「笑眯眯的」，ch273 揭出他是陈巧倩的五伯）：
    // 金鼓原营地那间金黄大屋里的最大摊主，韩立在此换龙吟草、买两张古方。
    // 胖子不能只靠加宽袍子 —— 头巾压到眉、脖子被双下巴吃掉、腰身一格不收，
    // 三处一起改，剪影才和宋蒙那种「宽肩厚背的壮汉」分得开。
    { name: 'chenpangzi', label: '陈胖子·金鼓原交易所摊主', pal: { K, H: '#3a2e24', S: '#e0b48c', G: '#8a6a3e', g: '#5e4728', B: '#c9a24a' }, rows: [
      '...KKKKKK...', '..KHHHHHHK..', '.KHHHHHHHHK.', '.KSSSSSSSSK.',
      '.KSKSSSSKSK.', '.KSSSSSSSSK.', '..KSSSSSSK..', '.KGGGGGGGGK.',
      'KGgGGGGGGgGK', 'KGgGBBGGGgGK', 'KGgGGGGGGgGK', '.KGGKKKKGGK.',
      '..KGK..KGK..', '..KKK..KKK..'
    ] },
    // ---- 乱星海（第三卷 D 篇）：ch365《王长青》船上两人 ----
    // 王长青：灰发白须的凡人老者，替顾东主做通译，站在仙师跟前一副诚惶诚恐的样子。
    // 剪影靠「灰白发 + 盖住下巴的白须 + 收窄的肩」和别的老者（墨大夫 / 叶师叔）分开；
    // 袍色取灰蓝，是船员里最不起眼的那一档，一看就不是主事的。
    { name: 'wangchangqing', label: '王长青·乱星海巨舟通译', pal: { K, H: '#b9bcc0', W: '#e6e8e6', S: '#dcb894', G: '#7c8792', g: '#5a636d', B: '#c9b47a' }, rows: [
      '....KKKK....', '...KHHHHK...', '..KHHHHHHK..', '..KSSSSSSK..',
      '..KSKSSKSK..', '...KWWWWK...', '..KGGGGGGK..', '.KGgGGGGgGK.',
      '.KGgGBBGgGK.', '..KgGGGGgK..', '..KGGKKGGK..', '..KGK..KGK..',
      '..KGK..KGK..', '..KKK..KKK..'
    ] },
    // 顾东主：ch365「衣饰最华贵的中年人」「财力气粗」。富态靠三样做出来 ——
    // 双下巴（脸占两行）、肩比常人多一格、腰上一圈通体的赤金带；
    // 绛紫锦袍是船上唯一的饱和色，人群里一眼认得出谁是东主。
    { name: 'gudongzhu', label: '顾东主·乱星海巨舟船主', pal: { K, H: '#3a2a34', S: '#e6bf96', G: '#7c3550', g: '#54223a', B: '#d8b04a' }, rows: [
      '....KKKK....', '...KHHHHK...', '..KHHHHHHK..', '..KSSSSSSK..',
      '..KSKSSKSK..', '..KSSSSSSK..', '.KGGGGGGGGK.', 'KGgBBBBBBgGK',
      'KGgGGGGGGgGK', '.KgGGGGGGgK.', '..KGGKKGGK..', '..KGK..KGK..',
      '..KGK..KGK..', '..KKK..KKK..'
    ] },
    // 金青（ch416「住在韩立附近的一位结丹期修士，为人还算正派」）：邀韩立破古修遗址残阵，
    // ch417 与胡月同发现两颗古珠（残图一分为二）。结丹散修、青白道袍、发髻整齐。
    // 和散修道士（灰袍白须老者）分得开：黑发髻 + 青袍（不是灰）+ 肩挺括（正派修士，不是宽袍道士）。
    { name: 'jinqing', label: '金青·乱星海结丹修士', pal: { K, H: '#2a2420', S: '#e0b48a', G: '#6a8a96', g: '#4a626e', B: '#c9b47a' }, rows: [
      '....KKKK....', '...KHHHHK...', '..KHHHHHHK..', '..KSSSSSSK..', '..KSKSSKSK..',
      '...KSSSSK...', '..KGGGGGGK..', '.KGgGGGGgGK.', '.KGgGBBGgGK.', '..KgGGGGgK..',
      '..KGGKKGGK..', '..KGK..KGK..', '..KGK..KGK..', '..KKK..KKK..'
    ] },
    // ---- 乱星海（第三卷 E 篇）：虚天殿 ch431–436 ----
    // 极阴祖师（ch432–435「一位披散着头发的老者」「面皮发青」，附在弟子乌丑身上进殿，
    // 一眼认出韩立袖中的血玉蜘蛛）。剪影靠三样分开：**披发垂到肩下**（两侧各一条竖向发绺，
    // 别的老者都是束发）、**青灰面皮**（比常人暗一档且偏绿）、**玄黑赤带**（魔道元婴的配色）。
    // 披发不能只画在头顶 —— 头顶一圈黑谁都有，垂到肩上才读得出「披」。
    { name: 'jiyin', label: '极阴祖师·乱星海魔道元婴', pal: { K, H: '#16161c', S: '#a6b298', G: '#242430', g: '#15151d', B: '#8c2626' }, rows: [
      '....KKKK....', '...KHHHHK...', '..KHHHHHHK..', '..KHSSSSHK..',
      '..KHKSKSHK..', '..KHSSSSHK..', '..KHGGGGHK..', '.KGHGGGGHGK.',
      '.KGHGBBGHGK.', '..KHGGGGHK..', '..KGGKKGGK..', '..KGK..KGK..',
      '..KGK..KGK..', '..KKK..KKK..'
    ] },
    // 青易居士（ch432「一位黄袍白眉的老年儒生，手捧一卷竹简」，万法门元婴，
    // 在殿里替众人道破「血玉蜘蛛是取虚天鼎的最佳灵兽」）。与王长青（灰蓝袍通译）分开：
    // 黄袍是殿里唯一的大面积土黄，加上两行白眉白须，人群里一眼认得出是那位老儒。
    { name: 'qingyi', label: '青易居士·万法门白眉儒生', pal: { K, H: '#d8d8ce', W: '#f2f0e6', S: '#dcb894', G: '#b08a3c', g: '#84662a', B: '#5a4a2c' }, rows: [
      '....KKKK....', '...KHHHHK...', '..KHHHHHHK..', '..KWWWWWWK..',
      '..KWKWWKWK..', '...KWWWWK...', '..KGGGGGGK..', '.KGgGGGGgGK.',
      '.KGgGBBGgGK.', '..KgGGGGgK..', '..KGGKKGGK..', '..KGK..KGK..',
      '..KGK..KGK..', '..KKK..KKK..'
    ] },
    // 星宫执法长老（ch435「两名白衣长老，须发如银」「星宫只管外殿，恃强凌弱、杀人夺宝者
    // 星宫追缉到底」）。与散修道士（灰褐袍）、王长青（灰蓝袍）分开：**纯白袍 + 银发白须**，
    // 殿里唯一一身素白，站哪儿都像个「监场的」。
    { name: 'xinggong', label: '星宫执法长老', pal: { K, H: '#dde1e4', W: '#f5f6f3', S: '#dcb894', G: '#dfe3e6', g: '#b6bcc0', B: '#7a8a9a' }, rows: [
      '....KKKK....', '...KHHHHK...', '..KHHHHHHK..', '..KSSSSSSK..',
      '..KSKSSKSK..', '...KWWWWK...', '..KGGGGGGK..', '.KGgGGGGgGK.',
      '.KGgGBBGgGK.', '..KgGGGGgK..', '..KGGKKGGK..', '..KGK..KGK..',
      '..KGK..KGK..', '..KKK..KKK..'
    ] },
    // 风希（四卷 ch542「这妖修头束银冠，脚穿麻鞋，除了两眼碧绿细小，长有角质尖鼻外，
    // 其他部分竟和人类男子一般无二」「刚刚经历完化形的第二阶」= 九级裂风兽）。
    // 三处必须做在能看见的地方：**银冠**（H 亮到接近白）、**碧绿细眼**（E，比袍色更艳）、
    // **角质尖鼻**（n 一枚，正脸露出一小截）。袍是青的（原著「青袍妖修」），
    // 与极阴（暗紫袍）、青易（土黄袍）都不撞色。
    { name: 'fengxi', label: '风希·外星海九级裂风兽', pal: { K, H: '#e2e6e2', S: '#e3c4a2', G: '#2f6f6a', g: '#1e4d4a', B: '#c8a44a', E: '#4fd08a', n: '#cdb489' }, rows: [
      '....KKKK....', '..KKHHHHKK..', '..KHHHHHHK..', '..KSSSSSSK..',
      '..KSESSESK..', '..KSSnSSSK..', '...KSSSSK...', '..KGGGGGGK..',
      '.KGgGGGGgGK.', '.KGgGBBGgGK.', '..KgGGGGgK..', '..KGGKKGGK..',
      '..KGK..KGK..', '..KnK..KnK..'
    ] },
    // 毒蛟·武道友（四卷 ch545「一个蛟首钢尾，浑身血红鳞片」「绿眼寒光一闪」，
    // 八级、天地灵族、货真价实的海族）。与战斗图里那条毒绿的 `dujiao` 分开：
    // 原著写到它时明说「血红鳞片」，按绿画就与台词打架。蛟首用两只短角 + 长吻认，
    // 血红鳞（R）打底、暗红（r）压分节，眼睛给绿（E）、獠牙给白（T）。
    // 钢尾在这个尺寸里读不出来，只在腿侧留一道暗红收笔，不硬画。
    { name: 'wujiao', label: '毒蛟·外星海八级蛟龙', pal: { K: '#150a0c', R: '#a8282c', r: '#7a1a1e', T: '#efe6d8', E: '#5fd08a' }, rows: [
      '..K......K..', '..KRK..KRK..', '..KRRRRRRK..', '..KRERRERK..',
      '..KRRRRRRK..', '...KRRRRK...', '...KRTTRK...', '....KRRK....',
      '...KRRRRK...', '..KRRRRRRK..', '..KRKRRKRK..', '..KRK..KRK..',
      '.KRRK..KRRK.', '.KrRK..KRrK.', '..KK....KK..'
    ] },
    // 龟妖·归道友（四卷 ch545「另一个龟壳青面，身材高大异常」「那背身粗大硬壳的青面龟妖」
    // 「刚刚度过化形之劫未足百年，对雷属性东西自然大感不舒服」）。
    // 龟靠背甲认：壳面横三行、壳缘一圈厚边（B），甲上留两道白高光（W）；
    // 青面（Q）+ 粗颈 + 方肩把他和毒蛟分开。比人高一头，靠 scale 拉，不靠画大格子。
    { name: 'guiyao', label: '龟妖·外星海八级玄龟', pal: { K: '#101814', Q: '#5f8f78', H: '#6b7a52', h: '#4a5638', B: '#8a9a70', S: '#4b7a62', W: '#d8e0c0' }, rows: [
      '....KKKK....', '...KQQQQK...', '..KQQQQQQK..', '..KQKQQKQK..',
      '..KQQQQQQK..', '...KQQQQK...', '..KBBBBBBK..', '.KBHWHHWHBK.',
      '.KBHHWWHHBK.', '.KBHWHHWHBK.', '..KBBBBBBK..', '..KSSKKSSK..',
      '..KSK..KSK..', '..KSK..KSK..', '..KSK..KSK..', '..KKK..KKK..'
    ] },
    // 乐上师（五卷 ch774~776「九盏元明灯」召圣禽青孔雀的慕兰上师）。
    // 与乐上师分开画，是因为场四他站在灯架后面，若拿女修顶，读者会把召圣禽的人认成陆夫人。
    // 白须白发（H 亮到近白）+ 深紫袍（G）+ 金腰（B），人群里一眼是「主持法事的老上师」。
    { name: 'leshanshi', label: '乐上师·慕兰法士上师', pal: { K, H: '#d8d8d0', S: '#dcb894', G: '#3f3a5a', g: '#2a2740', B: '#c8a44a' }, rows: [
      '....KKKK....', '...KHHHHK...', '..KHHHHHHK..', '..KSSSSSSK..',
      '..KSKSSKSK..', '...KSSSSK...', '..KGGGGGGK..', '.KGGGGBGGGK.',
      '.KGgGGGGgGK.', '..KgGGGGgK..', '..KGGKKGGK..', '..KGK..KGK..',
      '..KGK..KGK..', '..KKK..KKK..'
    ] },
    // 铜甲炼尸（五卷 ch774~776 陆夫人放出的两具铜甲炼尸）。
    // 与 ghoul（青灰尸）分开：青铜甲（B）压身、甲缘暗铜（b）、脸上是发绿的死皮（S）。
    // 肩比人宽一格，站着像一具立起来的铜甲，不是又一个瘦尸。
    { name: 'tongjia', label: '铜甲炼尸·陆夫人座下', pal: { K: '#141210', B: '#a8823c', b: '#7a5c26', S: '#8a9a78' }, rows: [
      '...KKKKKK...', '..KBBBBBBK..', '.KBBBBBBBBK.', '.KBBSSSSBBK.',
      '.KBSKSSKSBK.', '.KBSSSSSSBK.', '.KBBBBBBBBK.', 'KBBbBBBBbBBK',
      'KBBbBBBBbBBK', '.KBBBBBBBBK.', '..KBBKKBBK..', '..KBK..KBK..',
      '..KBK..KBK..', '..KKK..KKK..'
    ] },
    // 圣禽·青孔雀（五卷 ch775「乐上师燃九盏元明灯，召圣禽青孔雀」）。
    // 远景剪影：只给青绿羽（C/c）与一对金眼（E），不画细羽 ——
    // 它落在半空（y 为负），画细了反而像一只贴在天上的鸟贴纸。
    { name: 'shengqin', label: '圣禽·青孔雀', pal: { K: '#0e1a18', C: '#2f8a7a', c: '#1e5f56', E: '#e0c040' }, rows: [
      '....K..K..K.....', '...KCCCCCCCK....', '...KCECCCECK....', '....KCCCCCK.....',
      '...KCCCCCCCK....', '..KCCCCCCCCCK...', '..KCcCCCCCcCK...', '..KCCCCCCCCCK...',
      '...KCCCCCCCK....', '....KCCCCCK.....', '...KCCCCCCCK....', '..KCCcCCcCCCK...',
      '..KCCCCCCCCCK...', '..KCcCCCCCcCK...', '...KKKKKKKKK....', '....K.....K.....'
    ] }
  ];
  // 只登记进 DEFS：map 的统一生成在下面，这里不能提前碰 map（TDZ）。
  for (const d of REN) DEFS.push(d);
  window.REN_ROSTER = REN.map(d => ({ name: d.name, label: d.label }));
  window.REN_SPRITES = REN;

  // ---------- 人界群众（第一批）：路人 / 杂役 / 商贩 / 车船夫 ----------
  // 剪影必须分得开：头巾、草帽、斗笠、方巾、光头、面甲、扁担、赤膊、矮个。
  // 只靠换袍色路人会糊成一张脸；墨皮又把饱和度压低，所以差别做在头与肩上。
  const CROWD = [
    { name: 'cunfu', label: '村夫', pal: { K, H: '#2a2420', S: '#c99a72', G: '#8a7850', g: '#66573a', B: '#3a3028' }, rows: [
      '....KKKK....', '...KHHHHK...', '..KHHHHHHK..', '..KSSSSSSK..', '..KSKSSKSK..',
      '...KSSSSK...', '..KGGGGGGK..', '.KGgGGGGgGK.', '.KGgGBBGgGK.', '..KgGGGGgK..',
      '..KGGKKGGK..', '..KGK..KGK..', '..KGK..KGK..', '..KKK..KKK..'
    ] },
    { name: 'cunpo', label: '村妇', pal: { K, H: '#5a6470', S: '#d9ad84', G: '#6a7480', g: '#48505c', B: '#9aa0a8' }, rows: [
      '....KKKK....', '...KHHHHK...', '..KHHHHHHK..', '..KSSSSSSK..', '..KSKSSKSK..',
      '...KSSSSK...', '..KGGGGGGK..', '.KGgGGGGgGK.', '.KGgGBBGgGK.', '..KgGGGGgK..',
      '..KGGKKGGK..', '..KGK..KGK..', '..KGK..KGK..', '..KKK..KKK..'
    ] },
    { name: 'zayi', label: '杂役', pal: { K, H: '#26231e', S: '#cf9f76', G: '#72664e', g: '#514634', B: '#8a6a3a' }, rows: [
      '....KKKK....', '...KHHHHK...', '..KHHHHHHK..', '..KSSSSSSK..', '..KSKSSKSK..',
      '...KSSSSK...', '..KGGGGGGK..', '.KGgGGGGgGK.', '.KBgGGGGgBK.', '..KgGGGGgK..',
      '..KGGKKGGK..', '..KGK..KGK..', '..KGK..KGK..', '..KKK..KKK..'
    ] },
    { name: 'xiaofan', label: '小贩', pal: { K, H: '#2a241e', S: '#d9ad84', G: '#8a6a44', g: '#634b2e', B: '#a08850', T: '#7a5c34' }, rows: [
      '....KKKK....', '...KHHHHK...', '..KHHHHHHK..', '..KSSSSSSK..', '..KSKSSKSK..',
      '...KSSSSK...', '.TTKGGGGKTT.', '.KGgGGGGgGK.', '.KGgGBBGgGK.', '..KgGGGGgK..',
      '..KGGKKGGK..', '..KGK..KGK..', '..KGK..KGK..', '..KKK..KKK..'
    ] },
    { name: 'tanzhu', label: '坊市摊主', pal: { K, H: '#30333c', S: '#d9ad84', G: '#4a6a78', g: '#324a56', B: '#8a94a0' }, rows: [
      '....KKKK....', '...KHHHHK...', '..KHHHHHHK..', '..KSKSSKSK..', '...KSSSSK...',
      '...KSSSSK...', '..KGGGGGGK..', '.KGgGGGGgGK.', '.KGgGBBGgGK.', '..KgGGGGgK..',
      '..KGGKKGGK..', '..KGK..KGK..', '..KGK..KGK..', '..KKK..KKK..'
    ] },
    { name: 'huojie', label: '店伙计', pal: { K, H: '#252832', S: '#d9ad84', G: '#5a7c8c', g: '#3c5866', B: '#c0c8cc' }, rows: [
      '............', '....KKKK....', '...KHHHHK...', '..KHHHHHHK..', '..KSSSSSSK..',
      '..KSKSSKSK..', '...KSSSSK...', '..KGGGGGGK..', '.KGgGGGGgGK.', '.KGGGBBGGGK.',
      '..KgGGGGgK..', '..KGGKKGGK..', '..KGK..KGK..', '..KKK..KKK..'
    ] },
    { name: 'kuli', label: '码头苦力', pal: { K, H: '#231f1c', S: '#b98c64', G: '#8a3a2e', g: '#63271f', B: '#c04a3a', T: '#7a5c34' }, rows: [
      '....KKKK....', '...KHHHHK...', '..KHHHHHHK..', '..KSSSSSSK..', '..KSKSSKSK..',
      '...KSSSSK...', '.TTKSSSSKTT.', '.KSgSSSSgSK.', '.KSgTTSgSSK.', '..KgGGGGgK..',
      '..KGGKKGGK..', '..KGK..KGK..', '..KGK..KGK..', '..KKK..KKK..'
    ] },
    { name: 'chefu', label: '车夫', pal: { K, H: '#24201c', S: '#b98c64', G: '#6a5c46', g: '#4a4030', B: '#9a8a5a' }, rows: [
      '..KKKKKKKK..', '...KHHHHK...', '..KHHHHHHK..', '..KSSSSSSK..', '..KSKSSKSK..',
      '...KSSSSK...', '..KGGGGGGK..', '.KGgGGGGgGK.', '.KGgGBBGgGK.', '..KgGGGGgK..',
      '..KGGKKGGK..', '..KGK..KGK..', '..KGK..KGK..', '..KKK..KKK..'
    ] },
    { name: 'chuanfu', label: '船夫', pal: { K, H: '#2a2620', S: '#b98c64', G: '#3a6a70', g: '#284a50', B: '#9a8a5a', T: '#8a7a48' }, rows: [
      '.....KK.....', '...KTTTTK...', '..KTTTTTTK..', '..KSSSSSSK..', '..KSKSSKSK..',
      '...KSSSSK...', '..KGGGGGGK..', '.KGgGGGGgGK.', '.KGgGBBGgGK.', '..KgGGGGgK..',
      '..KGGKKGGK..', '..KGK..KGK..', '..KGK..KGK..', '..KKK..KKK..'
    ] },
    { name: 'shusheng', label: '书生', pal: { K, H: '#20242e', S: '#dfb892', G: '#8a94a8', g: '#626c80', B: '#d8d0b8' }, rows: [
      '..KKKKKKKK..', '..KHHHHHHK..', '..KHHHHHHK..', '..KSSSSSSK..', '..KSKSSKSK..',
      '...KSSSSK...', '..KGGGGGGK..', '.KGgGGGGgGK.', '.KGgGBBGgGK.', '..KgGGGGgK..',
      '..KGGKKGGK..', '..KGK..KGK..', '..KGK..KGK..', '..KKK..KKK..'
    ] },
    // 仲神师（ch746「一名中年儒生模样的法士」）：慕兰三大神师之一，元婴后期。
    // 深青儒衫 + 银腰封，与书生（灰蓝）分开；银光靠 storyStage 的 silverball / 动作光表现。
    { name: 'zhongshenshi', label: '仲神师·慕兰三大神师', pal: { K, H: '#1a1e26', S: '#e4c49c', G: '#3c4652', g: '#28303a', B: '#c8d4dc' }, rows: [
      '..KKKKKKKK..', '..KHHHHHHK..', '..KHHHHHHK..', '..KHSSSSHK..', '..KSKSSKSK..',
      '...KSSSSK...', '..KGGGGGGK..', '.KGgGGGGgGK.', '.KGgBBBBgGK.', '..KgGGGGgK..',
      '..KGGKKGGK..', '..KGK..KGK..', '..KGK..KGK..', '..KKK..KKK..'
    ] },
    // 突兀人（ch880「头戴火红狐皮帽，腰间束一条三色锦带」）：天澜草原的部族，
    // 三十年圣战打垮慕兰人，占了整片草原。皮袍土黄、帽檐一圈狐毛 —— 与慕兰法士的
    // 深青/银腰封一眼分开。长老、上阶仙师、呼大仙师、苍鹭部族长共用这一张。
    { name: 'tuwu', label: '突兀人·皮袍狐帽', pal: { K, H: '#b8452c', S: '#d8a878', G: '#8a6a44', g: '#5e4529', B: '#c9a227' }, rows: [
      '..KKKKKKKK..', '..KHHHHHHK..', '..KHHHHHHK..', '..KBBBBBBK..', '..KSSSSSSK..',
      '..KSKSSKSK..', '...KSSSSK...', '..KGGGGGGK..', '.KGgGGGGgGK.', '.KGgBBBBgGK.',
      '..KgGGGGgK..', '..KGGKKGGK..', '..KGK..KGK..', '..KKK..KKK..'
    ] },
    // 雷万鹤（ch233「肥肉满身的大胖子……两眼被挤得只剩下了两条细缝，下巴垂挂的皮肉
    // 一层叠一层……粗如巨桶的腰部」）：黄枫谷结丹师伯，异灵根雷属性，一道银光分六七道。
    // 靠三处认人：头巾压到眉、眼睛只剩一道横缝、下巴多出一格（双下巴顶掉脖子）——
    // 只把袍子加宽，会和宋蒙那种「宽肩厚背」的壮汉撞剪影。
    { name: 'leiwanhe', label: '雷万鹤·黄枫谷结丹师伯', pal: { K, H: '#232a30', S: '#e8bc94', G: '#4c5a66', g: '#333f49', B: '#a8bcc8' }, rows: [
      '...KKKKKK...', '..KHHHHHHK..', '.KHHHHHHHHK.', '.KSSSSSSSSK.',
      '.KSSKSSKSSK.', '.KSSSSSSSSK.', '..KSSSSSSK..', '.KSSSSSSSSK.',
      'KGgGGGGGGgGK', 'KGgGBBGGGgGK', 'KGgGGGGGGgGK', '.KGGKKKKGGK.',
      '..KGK..KGK..', '..KKK..KKK..'
    ] },
    // 陆泓（ch729「一名年约四十余岁的秃眉大汉，脸上有些凶恶」）：黄龙山守将，元婴中期，
    // 九国盟派他独守一面。靠三处认人：**眉骨上一条毛都没有**（眼上一行全是肤色）、
    // 短须只在唇下一点、颧骨外撑（颊不内收）—— 只把袍子换深，会和络腮胡老者撞剪影。
    { name: 'luohong', label: '陆泓·黄龙山守将', pal: { K: '#1b1b2a', H: '#2a2a30', S: '#dcb188', G: '#6a5240', g: '#47372a', B: '#8a7a58' }, rows: [
      '...KKKKKK...', '..KHHHHHHK..', '.KHHHHHHHHK.', '.KSSSSSSSSK.',
      '.KSSSSSSSSK.', '.KSSKSSKSSK.', '.KSSSSSSSSK.', '..KSKKSKSK..',
      'KGgGGGGGGgGK', 'KGgGBBGGGgGK', 'KGgGGGGGGgGK', '.KGGKKKKGGK.',
      '..KGK..KGK..', '..KKK..KKK..'
    ] },
    { name: 'daoshi', label: '散修道士', pal: { K, H: '#d0d3d8', S: '#dfb892', G: '#b8bcb4', g: '#8a8e88', B: '#6a5a3a' }, rows: [
      '....KKKK....', '...KHTHHK...', '..KHHHHHHK..', '..KSSSSSSK..', '..KSKSSKSK..',
      '...KSSSSK...', '..KGGGGGGK..', '.KGgGGGGgGK.', '.KGgGBBGgGK.', '..KgGGGGgK..',
      '..KGGKKGGK..', '..KGK..KGK..', '..KGK..KGK..', '..KKK..KKK..'
    ] },
    { name: 'heshang', label: '小和尚', pal: { K, H: '#c99a72', S: '#c99a72', G: '#8a8068', g: '#625a48', B: '#b8ac88' }, rows: [
      '....KKKK....', '...KSSSSK...', '..KSSSSSSK..', '..KSSSSSSK..', '..KSKSSKSK..',
      '...KSSSSK...', '..KGGGGGGK..', '.KGgGGGGgGK.', '.KGgGBBGgGK.', '..KgGGGGgK..',
      '..KGGKKGGK..', '..KGK..KGK..', '..KGK..KGK..', '..KKK..KKK..'
    ] },
    { name: 'tongzi', label: '孩童', pal: { K, H: '#26231e', S: '#d9ad84', G: '#8a6a4a', g: '#634b32', B: '#9a8a5a' }, rows: [
      '....KKKK....', '...KHHHHK...', '..KHHHHHHK..', '..KSSSSSSK..', '..KSKSSKSK..',
      '...KSSSSK...', '..KGGGGGGK..', '.KGgGGGGgGK.', '..KgGGGGgK..', '..KGGKKGGK..',
      '..KGK..KGK..', '..KKK..KKK..'
    ] },
    { name: 'jintongzi', label: '锦衣孩童', pal: { K, H: '#2a2026', S: '#e9bd97', G: '#7a3a6a', g: '#562747', B: '#c9a227' }, rows: [
      '....KKKK....', '...KHHHHK...', '..KHHHHHHK..', '..KSSSSSSK..', '..KSKSSKSK..',
      '...KSSSSK...', '..KBBBBBBK..', '.KGgGGGGgGK.', '..KgGGGGgK..', '..KGGKKGGK..',
      '..KGK..KGK..', '..KKK..KKK..'
    ] },
    { name: 'tiewei', label: '野狼帮铁卫', pal: { K, H: '#1e2026', S: '#c99a72', G: '#a83a2f', g: '#7a2820', B: '#b8bcc4' }, rows: [
      '....KKKK....', '...KHHHHK...', '..KHHHHHHK..', '..KBBBBBBK..', '..KSKSSKSK..',
      '...KBBBBK...', '..KGGGGGGK..', '.KGgGGGGgGK.', '.KGgGBBGgGK.', '..KgGGGGgK..',
      '..KGGKKGGK..', '..KGK..KGK..', '..KGK..KGK..', '..KKK..KKK..'
    ] },
    // 潇湘院陪酒女子（ch121「这三人也和沈重山一样，怀内都有一位面貌姣好的女子坐陪着」）。
    // 名字都没留下，是背景：衣色压得比小金芝淡两档，头面也不给珠花，
    // 三个人立在头牌边上，一眼看得出谁是「金姑娘」。
    { name: 'peijiu1', label: '陪酒女子', pal: { K, H: '#2a2430', S: '#e6c6a2', G: '#7a8aa0', g: '#566480', B: '#b0a0b8' }, rows: [
      '....KKKK....', '...KHHHHK...', '..KHHHHHHK..', '..KSSSSSSK..', '..KSKSSKSK..',
      '...KSSSSK...', '..KGGGGGGK..', '.KGgGGGGgGK.', '.KGgGBBGgGK.', '..KgGGGGgK..',
      '..KGGKKGGK..', '..KGK..KGK..', '..KGK..KGK..', '..KKK..KKK..'
    ] },
    { name: 'peijiu2', label: '陪酒女子', pal: { K, H: '#2e2226', S: '#ecd0ac', G: '#b08a96', g: '#8a6874', B: '#d8c0a0' }, rows: [
      '....KKKK....', '...KHHHHK...', '..KHHHHHHK..', '..KSSSSSSK..', '..KSKSSKSK..',
      '...KSSSSK...', '..KGGGGGGK..', '.KGgGGGGgGK.', '.KGgGBBGgGK.', '..KgGGGGgK..',
      '..KGGKKGGK..', '..KGK..KGK..', '..KGK..KGK..', '..KKK..KKK..'
    ] }
  ];
  for (const d of CROWD) DEFS.push(d);
  window.CROWD_ROSTER = CROWD.map(d => ({ name: d.name, label: d.label }));
  window.CROWD_SPRITES = CROWD;

  // ---------- 手绘跑步关键帧（四帧一轮，不增加任何文件） ----------
  // 程序化切片只能把整条腿上下挪 1.6 个精灵像素，挪不出「一腿提膝、一腿撑地」的形状。
  // 这里手写四组腿，只换精灵末尾那个人形腿块；X 是身体色占位符，逐精灵替换。
  // 帧序对上 sin(2·gait) 的四个象限：左提膝 → 并步 → 右提膝 → 蹬开。
  // 正面朝向的小人分不出前后，只能靠「一腿短一腿长」读出迈步，所以每帧两条腿必须一长一短。
  const RUN_LEGS = [
    ['..KXXKKXXK..', '..KXK..KXK..', '.KKK...KXK..', '.......KKK..'], // 左提膝外摆，右腿撑地
    ['..KXXKKXXK..', '...KXKKXK...', '...KXKKXK...', '...KKKKKK...'], // 并步：双腿收回身下
    ['..KXXKKXXK..', '..KXK..KXK..', '..KXK...KKK.', '..KKK.......'], // 右提膝外摆，左腿撑地
    ['..KXXKKXXK..', '..KXK..KXK..', '.KXK....KXK.', '.KK......KK.']  // 蹬开：双脚外八
  ];
  // 腿块只有三行的精灵（没有独立袍缘行）：把袍缘那一行让位给小腿。
  // 跑起来袍缘是直口的 —— 站着时那个豁口是站着才有的东西。
  const RUN_LEGS3 = RUN_LEGS.map(f => f.slice(1));
  // 墨大夫 16 宽，腿块也是三行（袍缘连着袍身 / 腿 / 脚），单独一组
  const RUN_LEGS_MO = [
    ['...KXKXXXXKXK...', '..KXK.XX..KXK...', '..........KKK...'],
    ['...KXKXXXXKXK...', '.....KXKKXK.....', '.....KKKKKK.....'],
    ['...KXKXXXXKXK...', '...KXK.XX..KXK..', '...KKK..........'],
    ['...KXKXXXXKXK...', '..KXK.XX...KXK..', '..KK.......KKK..']
  ];
  // 精灵名 → [模板, 身体色]。模板行数必须正好等于这个精灵腿块的行数。
  const RUN_SET = {
    hanli: [RUN_LEGS, 'G'], bandit: [RUN_LEGS, 'd'], assassin: [RUN_LEGS, 'd'],
    hermit: [RUN_LEGS, 'G'], disciple: [RUN_LEGS, 'G'], rogue: [RUN_LEGS, 'G'],
    wangchan: [RUN_LEGS, 'G'], jinqing: [RUN_LEGS, 'G'], guixiu: [RUN_LEGS, 'D'],
    laoyu: [RUN_LEGS3, 'G'], neimen: [RUN_LEGS3, 'G'], linmo: [RUN_LEGS3, 'G'],
    mo: [RUN_LEGS_MO, 'G']
  };
  window.RUN_SET = RUN_SET;   // 验收脚本照它逐条查
  for (const name in RUN_SET) {
    const spec = RUN_SET[name];
    const d = DEFS.find(x => x.name === name);
    if (!d) continue;
    const n = spec[0][0].length;
    for (let i = 0; i < 4; i++) {
      const legs = spec[0][i].map(r => r.split('X').join(spec[1]));
      DEFS.push({ name: name + '_run' + i, pal: d.pal, rows: d.rows.slice(0, d.rows.length - n).concat(legs) });
    }
  }
  // 帧库：把手绘跑步帧登记进 FRAME_SETS，供 game.js 的 framesOf/frameName/flashOf 取用。
  // （framesOf 只读 window.FRAME_SETS；缺失则跑步手绘帧永不生效，整页跑步都退回程序化切片）
  window.FRAME_SETS = { run: {} };
  for (const name in RUN_SET) window.FRAME_SETS.run[name] = { rows: RUN_SET[name][0] };

  const map = {};
  for (const d of DEFS) map[d.name] = make(d.rows, d.pal);

  // ---------- 鬼谷水墨 · 精灵墨阶重绘 ----------
  // 只换 UI 不够：一屏里界面已是宣纸墨线，主角和敌人还是满饱和的彩色像素小人，
  // 那一眼就"脏"。这里给每张精灵另烘一张「墨阶 + 浅绛设色」版本，切皮时零成本换用。
  //
  // 不是简单压灰：袍色是识别符（外门绿、元婴紫、邪修红），压灰就认不出人了。
  // 走的是国画「随类赋彩」——色相留着，饱和度压到矿物档（朱砂/赭石/枯黄/石绿/花青/墨紫），
  // 明度按墨阶走：亮处归宣纸、暗处归浓墨。既有墨分五色，又留得住"水墨里一点惊艳"。
  const MINERAL = [        // 按色相下界排好，取"最后一个不超过 h 的"
    [  0, 176,  58,  44],  // 朱砂
    [ 24, 156,  98,  56],  // 赭石
    [ 52, 148, 128,  74],  // 枯黄
    [ 95,  94, 122,  88],  // 石绿
    [175,  70, 104, 122],  // 花青
    [255, 116,  86, 138]   // 墨紫（比原来提纯一档：0.07 的饱和度在纸上读不出是紫）
  ];
  const MO = [239, 233, 219],  // 宣纸白
        M1 = [185, 179, 164],  // 淡墨
        M2 = [124, 118, 105],  // 中墨
        M3 = [ 74,  70,  61],  // 重墨
        M4 = [ 32,  29,  24];  // 浓墨（轮廓）

  function mixc(a, b, t) {
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  }
  function hslOf(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
    const l = (mx + mn) / 2;
    const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
    let h = 0;
    if (d !== 0) {
      if (mx === r) h = ((g - b) / d) % 6;
      else if (mx === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h *= 60; if (h < 0) h += 360;
    }
    return [h, s, l];
  }
  // 单像素归色：低饱和走墨阶五色，高饱和先取矿物色再按明度并到墨阶里
  //
  // 画精灵时踩过的两个坑，写在这里省得再踩：
  // ① 1px 的识别特征别贴最外缘 —— inkSprite 会给边缘补一圈浓墨轮廓，贴在边上的那格直接被覆盖掉
  //    （陇家老祖的金肩章、鸾鸣门的赤凤羽、元刹的双角都这么丢过一次）。往里收一格才留得住。
  // ② 红要压在 h≈0~12 之间。h≈345~360 的"深红"在色相环上归的是墨紫档，
  //    墨化后跟黑魔修并成一片 —— 元瑶的腰带、血光圣祖的赤目都吃过这个亏。
  function inkPixel(r, g, b) {
    const hsl = hslOf(r, g, b), h = hsl[0], s = hsl[1], l = hsl[2];
    if (l < 0.13) return M4;                       // 深色一律浓墨（原描边是深蓝黑，必须归墨）
    // 近中性色不能一棍子打成灰：白袍/面纱/银发原本靠"是哪种白"区分，
    // 全归同一档之后四个人就只剩一个轮廓。国画本来就有淡彩设色（淡青/淡赭/淡花青），
    // 所以 s 在 0.07~0.17 之间按色相掺一档淡彩；s<0.07 才是真无彩，仍走纯墨阶，纸不会发脏。
    if (s < 0.17) {
      const base = l > 0.74 ? MO : l > 0.58 ? M1 : l > 0.40 ? M2 : l > 0.22 ? M3 : M4;
      const tint = s < 0.07 ? 0 : (s - 0.07) / 0.10;
      if (tint <= 0) return base;
      let mc = MINERAL[0];
      for (const m of MINERAL) { if (h >= m[0]) mc = m; }
      return mixc(base, [mc[1], mc[2], mc[3]], tint * (l > 0.74 ? 0.30 : 0.24));
    }
    let c = MINERAL[0];
    for (const m of MINERAL) { if (h >= m[0]) c = m; }
    const col = [c[1], c[2], c[3]];
    // 肤色单列一档：赭石相、中高饱和、中高明度。
    // 不单列的话，一张脸和白袍在纸上归到同一个宣纸白，人就只剩个黑轮廓，认不出是谁。
    const skin = h >= 10 && h <= 46 && s > 0.20 && l > 0.52;
    const k = skin ? 0.34 : 0.18;                   // 高明度档的掺色比例
    if (l > 0.74) return mixc(MO, col, k);          // 高明度：留白，只留一丝色
    if (l > 0.60) return mixc(M1, col, skin ? 0.58 : 0.45);   // 亮面
    if (l > 0.42) return mixc(M2, col, 0.55);      // 中间调
    if (l > 0.24) return mixc(M3, col, 0.45);      // 暗面
    return mixc(M4, col, 0.30);                     // 极暗：浓墨里透一点色
  }
  function inkSprite(src) {
    const w = src.width, h = src.height;
    if (!w || !h || !src.getContext) return src;
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const x = c.getContext && c.getContext('2d');
    if (!x || !x.getImageData) return src;          // 测试垫片没有像素 API：原样返回
    let img;
    try {
      x.drawImage(src, 0, 0);
      img = x.getImageData(0, 0, w, h);
    } catch (e) { return src; }
    const p = img.data, n = w * h;
    const solid = new Uint8Array(n);
    for (let i = 0; i < n; i++) solid[i] = p[i * 4 + 3] > 8 ? 1 : 0;
    // 有描边的精灵先按原样归色，再决定要不要补轮廓
    const out = new Float32Array(n * 3);
    let edgeDark = 0, edgeAll = 0, area = 0;
    for (let i = 0; i < n; i++) {
      if (!solid[i]) continue;
      area++;
      const k = i * 4;
      const rgb = inkPixel(p[k], p[k + 1], p[k + 2]);
      out[i * 3] = rgb[0]; out[i * 3 + 1] = rgb[1]; out[i * 3 + 2] = rgb[2];
    }
    // 轮廓检测：边缘像素里已经够黑的比例（原图自带的 K 描边）
    for (let y = 0; y < h; y++) for (let xx = 0; xx < w; xx++) {
      const i = y * w + xx;
      if (!solid[i]) continue;
      const l = (out[i * 3] + out[i * 3 + 1] + out[i * 3 + 2]) / 3;
      if (xx > 0 && solid[i - 1] && xx < w - 1 && solid[i + 1] &&
          y > 0 && solid[i - w] && y < h - 1 && solid[i + w]) continue;
      edgeAll++;
      if (l < 90) edgeDark++;
    }
    // 统一 1px 浓墨轮廓：只对「够大 + 原本没描边」的精灵补，图标太小补一圈就吃没了
    if (area >= 64 && edgeAll > 0 && edgeDark / edgeAll < 0.45) {
      for (let y = 0; y < h; y++) for (let xx = 0; xx < w; xx++) {
        const i = y * w + xx;
        if (!solid[i]) continue;
        if ((xx > 0 && solid[i - 1]) && (xx < w - 1 && solid[i + 1]) &&
            (y > 0 && solid[i - w]) && (y < h - 1 && solid[i + w])) continue;
        out[i * 3] = M4[0]; out[i * 3 + 1] = M4[1]; out[i * 3 + 2] = M4[2];
      }
    }
    for (let i = 0; i < n; i++) {
      const k = i * 4;
      if (!solid[i]) { p[k + 3] = 0; continue; }
      p[k] = out[i * 3]; p[k + 1] = out[i * 3 + 1]; p[k + 2] = out[i * 3 + 2]; p[k + 3] = 255;
    }
    x.putImageData(img, 0, 0);
    return c;
  }
  const inkCache = new WeakMap();   // 原画布 → 墨化画布（同一张只烘一次）
  function inkOf(src) {
    if (!src || !src.width) return src;
    let v = inkCache.get(src);
    if (v === undefined) {
      try { v = inkSprite(src); } catch (e) { v = src; }
      inkCache.set(src, v);
    }
    return v || src;
  }
  // 用 Proxy 接一层：游戏里 40 多处 Sprites[name] 一处都不用改，
  // 皮肤一开就整体换墨版，关掉立刻回原色。
  window.Sprites = new Proxy(map, {
    get(t, k) {
      const v = t[k];
      if (v && typeof v === 'object' && v.width > 0 && window.SKIN_INK === true) return inkOf(v);
      return v;
    },
    set(t, k, v) { t[k] = v; return true; }
  });
  window.__inkSprite = inkOf;   // 验收脚本用

  // ---------- 主角立绘：袍色随境界，甲色随护甲 ----------
  // 换护甲不是换个数字，是人看得见。同一个身架，改配色与腰带，一眼就知道换了什么。
  const HERO_ROWS = [
    '....KKKK....', '...KHHHHK...', '..KHHHHHHK..', '..KSSSSSSK..', '..KSKSSKSK..',
    '...KSSSSK...', '..KGGGGGGK..', '.KGGGGGGGGK.', '.KGgBBBBgGK.', '..KgGGGGgK..',
    '..KGGKKGGK..', '..KGK..KGK..', '..KGK..KGK..', '..KKK..KKK..'
  ];
  const heroCache = {};
  window.buildHeroSprite = function (opt) {
    opt = opt || {};
    const key = [opt.robe, opt.shade, opt.belt, opt.hair, opt.skin].join('|');
    if (heroCache[key]) return heroCache[key];
    const pal = {
      K: '#1b1b2a',
      H: opt.hair || '#2a2a36',
      S: opt.skin || '#e9bd97',
      G: opt.robe || '#3e8e4f',
      g: opt.shade || '#27613a',
      B: opt.belt || '#8a6a2a'
    };
    const c = make(HERO_ROWS, pal);
    heroCache[key] = c;
    return c;
  };
  // 手绘跑步帧也要跟着换色。主角的袍色随境界、甲色随护甲变（上面那个函数），
  // 帧要是还用炼气期的绿，人一跑起来袍子就会闪一下回绿 —— 这个坑只有真穿上护甲才看得见。
  const heroRunCache = {};
  window.buildHeroRun = function (opt) {
    opt = opt || {};
    const key = [opt.robe, opt.shade, opt.belt, opt.hair, opt.skin].join('|');
    if (heroRunCache[key]) return heroRunCache[key];
    const pal = {
      K: '#1b1b2a',
      H: opt.hair || '#2a2a36',
      S: opt.skin || '#e9bd97',
      G: opt.robe || '#3e8e4f',
      g: opt.shade || '#27613a',
      B: opt.belt || '#8a6a2a'
    };
    const tpl = RUN_SET.hanli[0], n = tpl[0].length;
    const out = [];
    for (let i = 0; i < 4; i++) {
      const legs = tpl[i].map(r => r.split('X').join('G'));
      out.push(make(HERO_ROWS.slice(0, HERO_ROWS.length - n).concat(legs), pal));
    }
    heroRunCache[key] = out;
    return out;
  };
  // 给 game.js 的统一入口：applyHeroSprite / heroLookNow 都靠它按当前袍色重绘手绘帧。
  // 目前只有 run 帧是手绘的，其余动作（idle/strike/hurt）没有手绘帧时返回 null，
  // 让 game.js 的 for 循环安全地跳过（不会把跑步帧误挂到其它动作上）。
  // 之前的版本漏了这个函数，导致 applyHeroSprite 只换了立绘、没换帧，
  // 主角一跑起来袍子就闪回炼气期的绿（verify-anim 第 8 节 firstDiff=7 的根因）。
  window.buildHeroFrames = function (look, action) {
    if (action !== 'run') return null;
    return window.buildHeroRun(look);
  };
  // 境界基准配色（没穿护甲时用它）
  window.HERO_ROBE = [
    { robe: '#3e8e4f', shade: '#27613a', belt: '#8a6a2a' }, // 炼气 · 外门绿
    { robe: '#2f6f7d', shade: '#1e4d57', belt: '#9a8a5a' }, // 筑基 · 青
    { robe: '#c2cad6', shade: '#8b95a4', belt: '#b99a55' }, // 结丹 · 月白
    { robe: '#5b4780', shade: '#3a2c56', belt: '#d4af37' }, // 元婴 · 紫金
    { robe: '#24242e', shade: '#3a3a46', belt: '#d4af37' }  // 化神 · 玄金
  ];
  // 护甲外观：穿了什么，身上就是什么颜色
  window.ARMOR_LOOK = {
    a_bu: { robe: '#6f6a60', shade: '#4a463e', belt: '#5a5248' },
    a_lupi: { robe: '#7a5a3a', shade: '#553d26', belt: '#3e2c1a' },
    a_ruanwei: { robe: '#4a4a52', shade: '#33333a', belt: '#6a6a72' },
    a_hanyu: { robe: '#7fb8c8', shade: '#4f8494', belt: '#c8e6ee' },
    a_xuangui: { robe: '#2f4a3a', shade: '#1c3026', belt: '#6a8a5a' },
    a_yunwen: { robe: '#e2e8f0', shade: '#b0bac8', belt: '#c8a850' },
    a_xuemo: { robe: '#5a1f2a', shade: '#3a1219', belt: '#c8a850' },
    a_jiaolong: { robe: '#2a3a5a', shade: '#18243a', belt: '#c0c8d8' },
    a_tiancan: { robe: '#d8d2c0', shade: '#a89e86', belt: '#b03a3a' }
  };
})();
