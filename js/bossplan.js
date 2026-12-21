// 凡人长生劫 · Boss 战法档案（AF 版：全 Boss 覆盖）
//
// 为什么有这张表：首领的招式表（bosskit / arts 补表）已经把「出手」分开了，
// 但三件事仍然是一个模子 —— 怎么打、怎么破、怎么拿彩头。于是每一场都是
// 「躲预警 → 破罩 → 集火」，打完只剩灵石与随机材料。
//
// 覆盖范围（AF 版起 130 个名字 / 133 个 Boss 位）：
//   81 只主线 Boss（点击即 G.boss 单槽 · 首通彩头记 save.bossBadges[图id]）
//   + 20 只 extraBoss 续战强敌（主线倒下后接场，仍是 G.boss 槽，彩头记 save.bossBadges[图id#名]）
//   + 1 只 outroBoss 收场追袭（燕家堡·王蝉·血云追袭）
//   + 24 只 coBoss 同场强敌（与主将同场，精英位，走同一套规则但只由各实体自己吃）
//   + 4 只 chaseBoss 追兵强敌（黄龙山 / 天澜草原逃亡图定时现身）
//   万天明 / 陇家老祖 / 天外魔君·化身 三个名字主线与同场/续战复用同一条档案。
//
// 这张表给每只首领补上三件套（全部数据驱动，引擎消费见 js/game.js 的 bossPlan* 系列）：
//   1. 攻法 r —— 一条真的改变战斗节奏的规则（引擎消费，不是文案）：
//      standard 看招：无附加规则，全凭招式预警躲、破罩、集火
//      armor    铁壁：未露破绽时只吃 keep 伤；破罩 / 弹反破绽 / 断招硬直 / 孤立 / 现形窗口
//                     才吃满并加成 —— 先造破绽，再倾泻
//      interrupt 蓄势：领招（光柱/横扫/爆发/落雨/困阵/地刺/贯刺）前摇延长并标「可断」；
//                     前摇里被打够 needPct 血或被打出硬直 → 招废 + 硬直 + 破绽 —— 留爆发断招
//      bond     羁绊：它召的爪牙还在时本体减伤并缓慢回气；爪牙被清光 → 孤立破绽 —— 先清小怪
//      wardregen 回光：护罩未破会缓慢回充；破罩后 lockSec 秒不回充（WARD_SEC 六秒满伤窗仍在）
//                     —— 一鼓作气破罩，趁易伤集火
//      rage     狂性：开战 at 秒后每 step 秒叠一档（伤害 +dmg、移速 +spd，至多 max 档）—— 速战速决
//      thorns   反噬：每 every 秒起 dur 秒「护体反噬」（身周泛橙），此间打它按 pct 反震回来
//                     —— 泛橙时停手，用弹反或等它散
//      swift    遁影：每 every 秒遁走一次并留影，落地现形 vuln 秒（破绽易伤）—— 停追、等现形再打
//   2. 破法 g —— 一句话攻略，开战常驻在血条下方（#bosstip），也从这里生成
//   3. 彩头 b —— 每个 Boss 一条不同的「怎么拿奖励」：本场达成条件 → 首通时额外彩头（灵石 + 素材）
//      c: noHit 全程未掉血 | fast sec 秒内击破 | interrupt 断招 n 次 | parry 弹反 n 次
//         break 破罩 n 次 | clear 击破时无存活爪牙 | clean 击破时气血 ≥ pct
//      l: 彩头名（结算面板「破法 · xx」）  st: 灵石  mat: [素材 id, 数量]
//      彩头每图只领一次：主线记 save.bossBadges[图id]，续战/追袭/同场/追兵记 save.bossBadges[图id#名]；
//      同一局里多个彩头（主线 + 续战 + 同场 + 追兵）各记各的，重打再达成不重复发（面板仍显示已达成）
//      loot: 它的保底战利品素材池（必掉 3 份，从这里抽；只许用本图 mats 里有的）
//   4. 细化（js/bossdetail.js · BOSS_DETAIL）—— 每只单独一套参数覆盖 k、攻法细节 d、三步攻略 s、彩头条件 t：
//      引擎把 k 合并进 BOSS_PLAN_RULES[r] 后再生效（b.planRule），血条下 / 结算面板 / 彩头结算三处消费
//      d / s / t。闸门还守：k 键合法且在范围内、与默认至少差两项、d 必点出它自己的招式名、s 恰三步、
//      t 含条件数值（秒数 / 次数 / 百分比）。
//
// 口径：原著里它是什么身份，就给它什么攻法 —— 体修/硬壳/傀儡走铁壁，法修/阵修/血祭走蓄势，
// 召群驱尸/虫母蛛母走羁绊，护体金光/灵盾/回气走回光，血道兽性走狂性，毒雾阴煞烈焰走反噬，
// 遁光/分身/腾跃走遁影。数值全是「加规矩」不是「加数值」：单击伤害与血条仍归 BALANCE.BOSS 管。
// 闸门：qa/verify-boss-plan.mjs 逐门守（规则键、攻略字数、彩头素材存在且在本地图 mats、规则与招式/召唤兼容、彩头条件可达成、组合不扎堆）。

window.BOSS_PLAN_RULES = {
  standard:  { tag: '看招', open: 1.15, openSec: 2.0, desc: '无附加规则：看预警、破罩、躲招、集火；弹反成功能开两秒小破绽' },
  armor:     { tag: '铁壁', keep: 0.62, open: 1.20, openSec: 2.4, desc: '未露破绽只吃六成伤；破罩 / 弹反 / 断招 / 孤立 / 现形窗口吃满并加成' },
  interrupt: { tag: '蓄势', teleAdd: 0.22, needPct: 0.05, stun: 1.1, openSec: 2.6, open: 1.20, desc: '大招前摇变长且可断：前摇内打够 5% 血或打出硬直即断招，招废 + 硬直 + 破绽' },
  bond:      { tag: '羁绊', keep: 0.68, regenPct: 0.0022, openSec: 4.5, open: 1.22, desc: '爪牙在时减伤回气；爪牙清光后孤立 4.5 秒易伤' },
  wardregen: { tag: '回光', regenPct: 0.045, every: 1.0, lockSec: 7, openSec: 2.2, open: 1.20, desc: '护罩每息回充 4.5%；破罩后七秒不回充，趁六秒满伤窗集火' },
  rage:      { tag: '狂性', at: 40, step: 14, max: 4, dmg: 0.14, spd: 0.08, p2: 0.85, desc: '开战四十息后每十四息叠一档狂性：伤害 +14%、移速 +8%，至多四档' },
  thorns:    { tag: '反噬', first: 4, every: 10, dur: 2.6, pct: 0.16, gap: 0.32, p2: 0.85, desc: '定期起护体反噬（身周泛橙）：此间打它会被反震 16%（弹反反震不触发）' },
  swift:     { tag: '遁影', first: 4, every: 8.5, dist: 190, vuln: 1.9, open: 1.28, p2: 0.85, desc: '定期遁走并留影，落地现形约两秒（破绽易伤）' }
};

window.BOSS_PLAN = {
  // ============ 人界 ============
  '厉飞雨（切磋）': { r: 'standard', g: '同门切磋点到为止：看准突刺侧身，别硬接',
    b: { c: 'noHit', l: '片叶不沾', st: 30, mat: ['m_jingtie', 1] }, loot: ['m_jingtie'] },
  '狼妖': { r: 'rage', g: '狼性越拖越凶 —— 四十息内解决，别被扑咬拖住',
    b: { c: 'fast', l: '三十息内', sec: 30, st: 25, mat: ['m_wolfdan', 1] }, loot: ['m_wolfdan', 'm_shedan'] },
  '石甲兽': { r: 'armor', g: '石壳在身只吃六成伤 —— 破罩或弹反冲撞露破绽再砸',
    b: { c: 'parry', l: '以巧破壳', n: 2, st: 30, mat: ['m_xuantie', 1] }, loot: ['m_jingtie', 'm_xuantie'] },
  '灵猿': { r: 'swift', g: '腾跃落地就现形 —— 别追，等破绽再打',
    b: { c: 'clean', l: '留得青山', pct: 0.5, st: 25, mat: ['m_huangjingzhi', 1] }, loot: ['m_huangjingzhi', 'm_sanwucao'] },
  '同门 陆师兄': { r: 'interrupt', g: '一剑贯日蓄势长 —— 留爆发把这一剑打断',
    b: { c: 'interrupt', l: '一剑不落', n: 1, st: 35, mat: ['m_hantie', 1] }, loot: ['m_hantie'] },
  '墨大夫·墨居仁': { r: 'bond', g: '先清尸虫尸傀 —— 爪牙一净，他孤立无援才吃满伤',
    b: { c: 'clear', l: '蛊清傀散', st: 45, mat: ['m_shihui', 2] }, loot: ['m_shihui', 'm_xuesha'] },
  '金光上人': { r: 'wardregen', g: '金光罩会回充 —— 一鼓作气破罩，六秒内集火',
    b: { c: 'break', l: '连破金罩', n: 2, st: 50, mat: ['m_xuantie', 1] }, loot: ['m_xuantie', 'm_lingmo'] },
  '银色巨蟒': { r: 'armor', g: '蟒鳞护身只吃六成 —— 弹反冲撞露破绽，再打七寸',
    b: { c: 'noHit', l: '片鳞不沾', st: 35, mat: ['m_chongjing', 1] }, loot: ['m_chongjing'] },
  '墨蛟': { r: 'thorns', g: '毒瘴反噬 —— 泛橙时收手避一避，别硬打',
    b: { c: 'fast', l: '不恋毒瘴', sec: 34, st: 40, mat: ['m_longlin', 1] }, loot: ['m_longlin', 'm_xuantie'] },
  '血池炼尸': { r: 'bond', g: '召来阴魂先清掉 —— 尸身失援才吃满伤',
    b: { c: 'noHit', l: '一尘不染', st: 45, mat: ['m_xuesha', 1] }, loot: ['m_xuesha', 'm_yusui'] },
  '地火之灵': { r: 'wardregen', g: '火脉灌体护罩回充 —— 趁破罩六秒，一口气压灭',
    b: { c: 'clean', l: '火里留命', pct: 0.5, st: 50, mat: ['m_huoling', 1] }, loot: ['m_huoling', 'm_yusui'] },
  '千竹教·林师兄': { r: 'bond', g: '先拔竹傀 —— 傀儡一净，他孤立无援',
    b: { c: 'clean', l: '拔傀制竹', pct: 0.5, st: 45, mat: ['m_fuzhi', 1] }, loot: ['m_fuzhi', 'm_yusui'] },
  '鬼灵门少主·王蝉': { r: 'swift', g: '血遁飘忽 —— 别追，落地现形再打，三十息内解决',
    b: { c: 'fast', l: '血云未起', sec: 30, st: 55, mat: ['m_xueyu', 1] }, loot: ['m_xueyu'] },
  '鬼灵门·执法长老': { r: 'thorns', g: '血煞罩体反噬 —— 泛橙时停手，弹反剑气耗过去',
    b: { c: 'parry', l: '煞不近身', n: 2, st: 50, mat: ['m_xuesha', 1] }, loot: ['m_xueyu', 'm_xuesha'] },
  '魔道执事': { r: 'bond', g: '驱尸先清 —— 尸傀一散，他撑不住三十息',
    b: { c: 'fast', l: '三十息清尸', sec: 28, st: 45, mat: ['m_xuantie', 1] }, loot: ['m_xuantie'] },
  '越皇': { r: 'interrupt', g: '血炼神光可断 —— 蓄势时集火断招，断了他皇气就散',
    b: { c: 'noHit', l: '皇气不沾', st: 55, mat: ['m_xueyu', 1] }, loot: ['m_xueyu', 'm_xuesha'] },
  '付家家主': { r: 'interrupt', g: '血祭符阵可断 —— 集火打断，别让雨落满',
    b: { c: 'fast', l: '雨未落尽', sec: 30, st: 70, mat: ['m_gengjing', 1] }, loot: ['m_gengjing'] },
  '六连殿·古长老': { r: 'wardregen', g: '护体灵光会回充 —— 破罩就倾泻，趁六秒易伤',
    b: { c: 'break', l: '连破灵光', n: 2, st: 70, mat: ['m_yusui', 1] }, loot: ['m_yusui', 'm_yaodan'] },
  '七级妖兽': { r: 'armor', g: '妖躯硬 —— 破罩、弹反扑噬后露破绽再打',
    b: { c: 'clean', l: '留力七分', pct: 0.5, st: 60, mat: ['m_yaodan', 1] }, loot: ['m_yaodan'] },
  '守阵古修遗骸': { r: 'wardregen', g: '残阵回气 —— 破罩一鼓作气打断阵纹',
    b: { c: 'break', l: '破阵断纹', n: 2, st: 70, mat: ['m_lingru', 1] }, loot: ['m_lingru', 'm_yusui'] },
  '玄骨上人': { r: 'interrupt', g: '修罗圣火蓄势长 —— 集火断招，别让三色火成',
    b: { c: 'interrupt', l: '圣火不成', n: 1, st: 70, mat: ['m_yaodan', 1] }, loot: ['m_yaodan', 'm_xueyu'] },
  '八级妖兽·毒蛟': { r: 'thorns', g: '毒雾反噬 —— 泛橙时退开，净身再取妖丹',
    b: { c: 'clean', l: '瘴里取珠', pct: 0.6, st: 70, mat: ['m_jinlei', 1] }, loot: ['m_yaodan', 'm_banyao'] },
  '六道传人': { r: 'wardregen', g: '紫云护体回充 —— 趁破罩六秒倾泻',
    b: { c: 'parry', l: '弹散紫云', n: 2, st: 70, mat: ['m_yanghun', 1] }, loot: ['m_yanghun', 'm_xueyu'] },
  '尸魈': { r: 'bond', g: '唤尸先清 —— 群尸净尽，尸身才吃满伤',
    b: { c: 'clean', l: '群尸净尽', pct: 0.5, st: 70, mat: ['m_xueyu', 1] }, loot: ['m_shihui', 'm_xueyu'] },
  '古剑门·领剑弟子': { r: 'swift', g: '剑遁挪位落地现形 —— 弹反落点剑气再进',
    b: { c: 'parry', l: '以剑还剑', n: 2, st: 65, mat: ['m_xuantie', 1] }, loot: ['m_lingmo', 'm_yusui'] },
  '禁制灵傀': { r: 'armor', g: '傀身只吃六成 —— 禁制罩破或打硬直才倾泻',
    b: { c: 'fast', l: '三十四息破傀', sec: 34, st: 70, mat: ['m_gangyin', 1] }, loot: ['m_gengjing', 'm_yusui'] },
  '掩月宗大长老': { r: 'swift', g: '月遁无影 —— 落地现形再打，片月不沾身',
    b: { c: 'noHit', l: '月不沾衣', st: 65, mat: ['m_yusui', 1] }, loot: ['m_xuantie', 'm_yusui'] },
  '陆夫人': { r: 'wardregen', g: '护体灵光会回充 —— 破罩集火，别让她磨回来',
    b: { c: 'noHit', l: '衣不沾尘', st: 65, mat: ['m_hanhuo', 1] }, loot: ['m_yusui', 'm_hanhuo'] },
  '阴罗宗四长老': { r: 'bond', g: '召魂先散 —— 阴魂一净，他撑不住三十息',
    b: { c: 'fast', l: '阴魂先散', sec: 30, st: 70, mat: ['m_yanghun', 1] }, loot: ['m_xueyu', 'm_yanghun'] },
  '古魔主魂': { r: 'rage', g: '魔性越拖越凶 —— 别让它近身，速战',
    b: { c: 'noHit', l: '魔焰不近', st: 75, mat: ['m_gangyin', 1] }, loot: ['m_lingzhu', 'm_gangyin'] },
  '阴罗宗大长老·乾老魔': { r: 'thorns', g: '血焰反噬 —— 泛橙时停手，弹反或等它散',
    b: { c: 'clean', l: '血焰不侵', pct: 0.5, st: 80, mat: ['m_yanghun', 1] }, loot: ['m_gangyin', 'm_yanghun'] },
  '元刹圣祖分魂': { r: 'bond', g: '召魔为兵先清 —— 兵散威消，本体才吃满伤',
    b: { c: 'clean', l: '兵散威消', pct: 0.5, st: 80, mat: ['m_xuanbing', 1] }, loot: ['m_gangyin', 'm_yanghun'] },
  '寒骊上人': { r: 'thorns', g: '寒煞反噬 —— 泛橙时避一避，别碰它冰环',
    b: { c: 'fast', l: '寒煞不缠', sec: 34, st: 75, mat: ['m_xuanbing', 1] }, loot: ['m_xuanbing', 'm_hanhuo'] },
  '鸾鸣门·双修夫妇': { r: 'standard', g: '双剑合璧看预警 —— 弹反合击贯刺，别站中线',
    b: { c: 'parry', l: '弹断合璧', n: 2, st: 80, mat: ['m_gengjing', 1] }, loot: ['m_gengjing', 'm_gangyin'] },
  '万天明': { r: 'interrupt', g: '天罗真雷可断 —— 蓄势时集火，别让雷落',
    b: { c: 'fast', l: '雷未落', sec: 32, st: 85, mat: ['m_gangyin', 1] }, loot: ['m_gangyin', 'm_yanghun'] },
  '虞阳城·高阶炼体士': { r: 'armor', g: '横练铁身只吃六成 —— 破罩露破绽再打',
    b: { c: 'break', l: '破罩见肉', n: 1, st: 85, mat: ['m_gangyin', 1] }, loot: ['m_gangyin', 'm_yinzhi'] },
  '落日之墓·噬炎': { r: 'rage', g: '火性越拖越凶 —— 速战，别让火雨铺满',
    b: { c: 'clean', l: '火里留命', pct: 0.5, st: 85, mat: ['m_yaodan', 1] }, loot: ['m_yaodan', 'm_xueyu'] },
  '银阶木族': { r: 'interrupt', g: '木灵缠绕蓄势长 —— 集火断根，别让它缠住',
    b: { c: 'parry', l: '断根弹木', n: 2, st: 90, mat: ['m_zhenlinglin', 1] }, loot: ['m_zhenlinglin', 'm_yaodan'] },
  '夜叉族·夜叉王': { r: 'bond', g: '召妖修为兵 —— 妖兵先散，妖王才吃满伤',
    b: { c: 'fast', l: '妖兵先散', sec: 30, st: 90, mat: ['m_yaodan', 1] }, loot: ['m_yaodan', 'm_zhenlingxue'] },
  '地渊·阴兽': { r: 'thorns', g: '阴气反噬 —— 泛橙时退开，阴风别沾',
    b: { c: 'noHit', l: '阴风不沾', st: 95, mat: ['m_zhenlingxue', 1] }, loot: ['m_yaodan', 'm_yanghun'] },
  '血云·血祭大阵': { r: 'interrupt', g: '血柱冲天可断 —— 蓄势时集火断柱',
    b: { c: 'interrupt', l: '双断血柱', n: 2, st: 95, mat: ['m_zhenlingxue', 1] }, loot: ['m_zhenlingxue', 'm_zhenlinglin'] },
  '魔金山脉·魔猿': { r: 'armor', g: '魔猿皮糙只吃六成 —— 破罩露破绽再砸',
    b: { c: 'fast', l: '三十二息伏猿', sec: 32, st: 100, mat: ['m_zhenlingxue', 1] }, loot: ['m_zhenlingxue', 'm_yaodan'] },
  '广寒界·通灵傀儡': { r: 'armor', g: '寒铁傀身只吃六成 —— 破罩露破绽再打',
    b: { c: 'break', l: '破罩见机', n: 1, st: 100, mat: ['m_zhenlingxue', 1] }, loot: ['m_zhenlingxue', 'm_yaodan'] },
  '灵将': { r: 'wardregen', g: '灵盾回充 —— 破罩趁六秒倾泻，别磨',
    b: { c: 'break', l: '连破灵盾', n: 2, st: 100, mat: ['m_zhenlinglin', 1] }, loot: ['m_zhenlinglin', 'm_yaodan'] },
  '陇家老祖': { r: 'bond', g: '傀儡压阵先拔 —— 傀散人孤，本体才吃满伤',
    b: { c: 'clear', l: '傀散人孤', st: 100, mat: ['m_zhenlingxue', 1] }, loot: ['m_zhenlingxue', 'm_zhenlinglin'] },
  '万灵台·万灵兽': { r: 'rage', g: '兽性越拖越凶 —— 速杀，别被凶兽扑住',
    b: { c: 'fast', l: '兽吼未歇', sec: 32, st: 105, mat: ['m_zhenlingpo', 1] }, loot: ['m_zhenlingxue', 'm_zhenlinglin'] },
  '地渊·刑兽': { r: 'interrupt', g: '地刺岩崩可断 —— 蓄势时集火断刑',
    b: { c: 'clean', l: '刑未加身', pct: 0.5, st: 105, mat: ['m_zhenlingxue', 1] }, loot: ['m_zhenlingxue', 'm_gangyin'] },
  '力尊者': { r: 'armor', g: '一力降十会只吃六成 —— 弹反黑棍，破绽再打',
    b: { c: 'parry', l: '以巧卸力', n: 2, st: 110, mat: ['m_yimojin', 1] }, loot: ['m_yimojin', 'm_yaodan'] },
  '血光圣祖·阳刹化身': { r: 'swift', g: '血光遁落地现形 —— 别追光，现形再打',
    b: { c: 'clean', l: '光遁留命', pct: 0.5, st: 110, mat: ['m_zhenlingxue', 1] }, loot: ['m_yimojin', 'm_yaodan'] },
  '青龙上人': { r: 'interrupt', g: '青蛟剑气可断 —— 集火断剑，别让蛟起',
    b: { c: 'clean', l: '断蛟留威', pct: 0.5, st: 110, mat: ['m_yimojin', 1] }, loot: ['m_yimojin', 'm_zhenlingxue'] },
  '兽尊殿·魔尊': { r: 'rage', g: '兽潮越拖越凶 —— 弹反噬咬，速战速决',
    b: { c: 'parry', l: '弹开兽吻', n: 2, st: 110, mat: ['m_zhenlingxue', 1] }, loot: ['m_yimojin', 'm_yaodan'] },
  '元魇始祖·化身': { r: 'swift', g: '魇影分身落地现形 —— 别追影，现形再打',
    b: { c: 'noHit', l: '魇影不沾', st: 110, mat: ['m_yimojin', 1] }, loot: ['m_yimojin', 'm_zhenlingxue'] },
  '矿脉·磁光兽': { r: 'armor', g: '磁光护身只吃六成 —— 破罩露破绽再打',
    b: { c: 'clean', l: '磁光不侵', pct: 0.5, st: 115, mat: ['m_yimojin', 1] }, loot: ['m_yimojin', 'm_xueyami'] },
  '吞天圣祖·化身': { r: 'thorns', g: '吞噬反噬 —— 泛橙时退开，别陷漩涡',
    b: { c: 'fast', l: '不陷漩涡', sec: 34, st: 115, mat: ['m_zhenlingxue', 1] }, loot: ['m_zhenlingxue', 'm_yaodan'] },
  '夜叉族·黑枭王': { r: 'rage', g: '枭性越拖越凶 —— 速战，别让血翼风暴起',
    b: { c: 'clean', l: '血翼未成', pct: 0.5, st: 115, mat: ['m_zhenlingxue', 1] }, loot: ['m_zhenlingxue', 'm_zhenlinglin'] },
  '大乘修士': { r: 'wardregen', g: '护体灵光回充 —— 破罩趁六秒倾泻法宝',
    b: { c: 'break', l: '连破灵光', n: 2, st: 120, mat: ['m_xuantianteng', 1] }, loot: ['m_xuantianteng', 'm_zhenlingxue'] },
  '白光界·金差': { r: 'interrupt', g: '土皇钉与白光柱可断 —— 集火断钉止镇',
    b: { c: 'clean', l: '断钉止镇', pct: 0.5, st: 120, mat: ['m_xuantianteng', 1] }, loot: ['m_xuantianteng', 'm_yaodan'] },
  '螟虫之母·元神': { r: 'bond', g: '虫海先清 —— 虫群一净，元神才吃满伤',
    b: { c: 'clear', l: '虫海清空', st: 120, mat: ['m_yimojin', 1] }, loot: ['m_yimojin', 'm_yaodan'] },
  '修罗蛛·族母': { r: 'bond', g: '蛛子先清 —— 子散母孤，蛛丝别沾身',
    b: { c: 'noHit', l: '蛛丝不沾', st: 125, mat: ['m_zhenlingxue', 1] }, loot: ['m_zhenlingxue', 'm_zhenlinglin'] },
  '黄元子': { r: 'swift', g: '分化凝真落地现形 —— 别追，三十四息内解决',
    b: { c: 'fast', l: '分身难追', sec: 34, st: 125, mat: ['m_zhenlingxue', 1] }, loot: ['m_zhenlingxue', 'm_yaodan'] },
  '天鼎宫·守鼎傀儡': { r: 'armor', g: '铜身机关只吃六成 —— 破罩露破绽再打',
    b: { c: 'clean', l: '铜身无隙', pct: 0.6, st: 130, mat: ['m_zhenlingxue', 1] }, loot: ['m_zhenlingxue', 'm_zhenlinglin'] },
  '凶司王': { r: 'rage', g: '凶煞越拖越凶 —— 三十息内解决',
    b: { c: 'fast', l: '煞起之前', sec: 30, st: 130, mat: ['m_zhenlingxue', 1] }, loot: ['m_zhenlingxue', 'm_xuantianteng'] },
  '马良·真仙之身': { r: 'wardregen', g: '真仙之身回气 —— 破罩趁六秒，断其回充',
    b: { c: 'break', l: '破身断气', n: 2, st: 140, mat: ['m_xuantianteng', 1] }, loot: ['m_zhenlingxue', 'm_xuantianteng'] },
  '马良·九元观真仙': { r: 'interrupt', g: '万灵血玺可断 —— 蓄势集火断玺，血河别沾',
    b: { c: 'noHit', l: '血河不沾', st: 150, mat: ['m_xuantianteng', 1] }, loot: ['m_zhenlingxue', 'm_xuantianteng'] },
  '灵界第一大乘': { r: 'interrupt', g: '灵气柱可断 —— 蓄势时集火断柱',
    b: { c: 'fast', l: '灵柱未起', sec: 34, st: 150, mat: ['m_xuantianteng', 1] }, loot: ['m_xuantianteng', 'm_yaodan'] },
  '天象尊者': { r: 'interrupt', g: '万木冲天可断 —— 蓄势集火，连断两招',
    b: { c: 'interrupt', l: '双断木阵', n: 2, st: 150, mat: ['m_zhenlingxue', 1] }, loot: ['m_zhenlingxue', 'm_zhenlinglin'] },
  '天外魔君·化身': { r: 'thorns', g: '魔气反噬 —— 泛橙时停手，弹反魔念耗过去',
    b: { c: 'parry', l: '弹尽心魔', n: 2, st: 160, mat: ['m_xuantianteng', 1] }, loot: ['m_zhenlingxue', 'm_xuantianteng', 'm_zhenlinglin'] },
  // ============ 仙界 ============
  '白胖僧人': { r: 'armor', g: '石化之身只吃六成 —— 避石掌、破罩露破绽再打',
    b: { c: 'noHit', l: '石不沾身', st: 170, mat: ['m_xianyuanshi', 1] }, loot: ['m_xianyuanshi', 'm_xuanhuang'] },
  '百目天鬼': { r: 'thorns', g: '鬼目反噬 —— 泛橙时避一避，别硬打',
    b: { c: 'clean', l: '鬼目不侵', pct: 0.5, st: 170, mat: ['m_xianyuanshi', 1] }, loot: ['m_xianyuanshi', 'm_xuanhuang'] },
  '萧晋寒·天庭使者': { r: 'interrupt', g: '冰峰镇压可断 —— 蓄势时集火断冰',
    b: { c: 'break', l: '破符断冰', n: 1, st: 180, mat: ['m_xianyuanshi', 1] }, loot: ['m_xianyuanshi', 'm_xuanhuang'] },
  '太乙境噬金仙': { r: 'armor', g: '金身只吃六成 —— 弹反噬金扑咬，露破绽再打',
    b: { c: 'parry', l: '弹牙噬金', n: 2, st: 180, mat: ['m_xianyuanshi', 1] }, loot: ['m_xianyuanshi', 'm_shijian'] },
  '鬼木': { r: 'thorns', g: '阴藤反噬 —— 泛橙时退开，阴气别沾',
    b: { c: 'noHit', l: '不沾阴藤', st: 190, mat: ['m_xianyuanshi', 1] }, loot: ['m_xianyuanshi', 'm_shijian'] },
  '血池·鳞犼像': { r: 'armor', g: '血池护像只吃六成 —— 破罩露破绽再打',
    b: { c: 'break', l: '破罩见像', n: 1, st: 200, mat: ['m_xianyuanshi', 1] }, loot: ['m_xianyuanshi', 'm_shijian'] },
  '东方白·金源宫主': { r: 'interrupt', g: '金源光柱可断 —— 蓄势集火断柱散金',
    b: { c: 'parry', l: '弹断金锋', n: 2, st: 210, mat: ['m_xianyuanshi', 1] }, loot: ['m_xianyuanshi', 'm_shijian'] },
  '大罗鬼王': { r: 'thorns', g: '鬼域反噬 —— 泛橙时退开，别在鬼域里硬打',
    b: { c: 'clean', l: '鬼域不侵', pct: 0.5, st: 220, mat: ['m_xianyuanshi', 1] }, loot: ['m_xianyuanshi', 'm_shijian'] },
  '奇摩子': { r: 'swift', g: '火盆分身落地现形 —— 弹反短斧，现形再打',
    b: { c: 'parry', l: '弹斧灭火', n: 2, st: 230, mat: ['m_xianyuanshi', 1] }, loot: ['m_xianyuanshi', 'm_shijian'] },
  '鬼灵子': { r: 'bond', g: '召魂先散 —— 阴魂一净，鬼道才吃满伤',
    b: { c: 'clear', l: '魂散鬼孤', st: 240, mat: ['m_xianyuanshi', 1] }, loot: ['m_xianyuanshi', 'm_shijian'] },
  '妙法仙尊': { r: 'interrupt', g: '敕令与法域可断 —— 蓄势集火断法',
    b: { c: 'noHit', l: '法域不沾', st: 250, mat: ['m_xianyuanshi', 1] }, loot: ['m_xianyuanshi', 'm_shijian'] },
  '骨皇': { r: 'wardregen', g: '骨甲回充 —— 破甲趁六秒倾泻',
    b: { c: 'break', l: '连破骨甲', n: 2, st: 260, mat: ['m_xianyuanshi', 1] }, loot: ['m_xianyuanshi', 'm_shijian'] },
  '东离虎·道祖': { r: 'rage', g: '虎性越拖越凶 —— 弹反虎爪，速战伏虎',
    b: { c: 'parry', l: '弹爪伏虎', n: 2, st: 270, mat: ['m_xianyuanshi', 1] }, loot: ['m_xianyuanshi', 'm_shijian'] },
  '古或今·混沌之身': { r: 'interrupt', g: '混沌法域与一击可断 —— 蓄势集火，连断两招',
    b: { c: 'interrupt', l: '两断混沌', n: 2, st: 300, mat: ['m_xianyuanshi', 2] }, loot: ['m_xianyuanshi', 'm_shijian'] },

  // ============================================================
  // AF 版：49 只非主线 Boss（extraBoss / outroBoss / chaseBoss / coBoss）
  // ============================================================

  // ============ extraBoss · 续战强敌（主线之后现身） ============
  '山贼头目': { r: 'rage', g: '亡命山贼越打越凶 —— 趁他没红眼，速战速决',
    b: { c: 'parry', l: '刀下留人', n: 1, st: 15, mat: ['m_chijing', 1] }, loot: ['m_jingtie', 'm_chijing'] },
  '野狼帮帮主·贾天龙': { r: 'armor', g: '铁线拳横练护体只吃六成六 —— 破罩或弹反冲撞露破绽再砸',
    b: { c: 'break', l: '铁线开襟', n: 1, st: 20, mat: ['m_xuantie', 1] }, loot: ['m_jingtie', 'm_xuantie'] },
  '黑煞教长老': { r: 'interrupt', g: '阴煞缠身蓄势可断 —— 前摇里集火打断，别被缠住',
    b: { c: 'interrupt', l: '断煞脱身', n: 1, st: 40, mat: ['m_xuesha', 1] }, loot: ['m_xuesha', 'm_shihui'] },
  '妙鹤真人': { r: 'swift', g: '鹤羽一振遁影留形 —— 别追残影，现形那两秒往死里打',
    b: { c: 'clean', l: '衣不染尘', pct: 0.6, st: 55, mat: ['m_banyao', 1] }, loot: ['m_yaodan', 'm_banyao'] },
  '银翅夜叉': { r: 'swift', g: '银翅一展就遁走 —— 停追，等它现形，破绽一轮不到两秒',
    b: { c: 'parry', l: '折翼双锋', n: 2, st: 90, mat: ['m_gengjing', 1] }, loot: ['m_gengjing', 'm_xuanbing'] },
  '敖啸老祖': { r: 'interrupt', g: '银月啸天前摇可断 —— 蓄势时集火断啸，别让扑月压上来',
    b: { c: 'noHit', l: '狼口不沾', st: 95, mat: ['m_gangyin', 1] }, loot: ['m_gangyin', 'm_xuanbing'] },
  '冰凤': { r: 'thorns', g: '寒气反噬 —— 泛橙时停手，等冰壳散了再砸',
    b: { c: 'clean', l: '寒羽不侵', pct: 0.55, st: 100, mat: ['m_xuanbing', 1] }, loot: ['m_xuanbing', 'm_hanhuo'] },
  '至阳上人': { r: 'wardregen', g: '至阳火罩回充极快 —— 一口气破罩，趁六秒易伤压到底',
    b: { c: 'break', l: '连破阳关', n: 2, st: 110, mat: ['m_gengjing', 1] }, loot: ['m_gengjing', 'm_yusui'] },
  '银光仙子': { r: 'interrupt', g: '银光落柱可断 —— 前摇集火断柱，银针雨里别站定',
    b: { c: 'interrupt', l: '铃响柱折', n: 1, st: 120, mat: ['m_zhenlinglin', 1] }, loot: ['m_zhenlinglin', 'm_yaodan'] },
  '第一魔尊': { r: 'rage', g: '魔焰越烧越狂 —— 三十息后每十一息叠档，赶在叠满前斩了',
    b: { c: 'fast', l: '先声斩魔', sec: 38, st: 130, mat: ['m_yimojin', 1] }, loot: ['m_yimojin', 'm_zhenlingxue'] },
  '宝花圣祖': { r: 'interrupt', g: '怜花指蓄势可断 —— 前摇里集火断指，别让花雨落满',
    b: { c: 'interrupt', l: '折花一指', n: 1, st: 140, mat: ['m_zhenlingxue', 1] }, loot: ['m_zhenlingxue', 'm_yimojin'] },
  '元魇圣祖·化身': { r: 'swift', g: '魇影重重遁形 —— 别在魇域里追，现形那两秒一口吃下',
    b: { c: 'clean', l: '魇梦不侵', pct: 0.5, st: 145, mat: ['m_yimojin', 1] }, loot: ['m_yimojin', 'm_yaodan'] },
  '五光族·奕姓大乘': { r: 'armor', g: '五色神光护体只吃六成 —— 破罩弹反露破绽，再一路压上',
    b: { c: 'parry', l: '神光不沾', n: 2, st: 150, mat: ['m_zhenlinglin', 1] }, loot: ['m_zhenlingxue', 'm_zhenlinglin'] },
  '不灭天尊': { r: 'wardregen', g: '不灭金身回罩快 —— 破罩后六秒半易伤，一口气压灭',
    b: { c: 'break', l: '金身两破', n: 2, st: 160, mat: ['m_zhenlingxue', 1] }, loot: ['m_zhenlingxue', 'm_zhenlinglin'] },
  '佛骨王': { r: 'armor', g: '佛骨金身只吃六成四 —— 破罩弹反骨爪露破绽再敲',
    b: { c: 'parry', l: '骨爪回弹', n: 2, st: 165, mat: ['m_zhenlingxue', 1] }, loot: ['m_zhenlingxue', 'm_xuantianteng'] },
  '高瘦男子': { r: 'interrupt', g: '冷焰火柱可断 —— 前摇短，反应要快，断了只剩寒焰',
    b: { c: 'interrupt', l: '焰熄书还', n: 1, st: 170, mat: ['m_xianyuanshi', 1] }, loot: ['m_xianyuanshi', 'm_xuanhuang'] },
  '黑天魔祖': { r: 'thorns', g: '黑天魔焰反噬 —— 泛橙就停手，黑天吞噬别被吸进去',
    b: { c: 'clean', l: '不堕黑天', pct: 0.5, st: 175, mat: ['m_xianyuanshi', 1] }, loot: ['m_xianyuanshi', 'm_shijian'] },
  '柳自在': { r: 'swift', g: '天狐幻影落到你身前 —— 别扑空，现形就弹幻光',
    b: { c: 'parry', l: '幻光不沾', n: 2, st: 180, mat: ['m_xianyuanshi', 1] }, loot: ['m_xianyuanshi', 'm_shijian'] },
  '紫杉': { r: 'interrupt', g: '紫气东来可断 —— 断他紫气，紫电就贯不出那一线',
    b: { c: 'fast', l: '紫气先破', sec: 36, st: 185, mat: ['m_xianyuanshi', 1] }, loot: ['m_xianyuanshi', 'm_shijian'] },
  '朱颜': { r: 'standard', g: '朱砂符阵连环 —— 看符起手，穿符隙，别踩爆点',
    b: { c: 'parry', l: '符箓回弹', n: 2, st: 190, mat: ['m_xianyuanshi', 1] }, loot: ['m_xianyuanshi', 'm_shijian'] },

  // ============ outroBoss · 收场追袭 ============
  '鬼灵门少主·王蝉·血云追袭': { r: 'rage', g: '血云追命越压越凶 —— 别回头硬拼，弹黑光、躲血云速战',
    b: { c: 'clean', l: '血云散尽', pct: 0.5, st: 70, mat: ['m_xuesha', 1] }, loot: ['m_xuesha', 'm_xueyu'] },

  // ============ chaseBoss · 追兵强敌（逃亡图定时现身） ============
  '仲神师·化身甲': { r: 'swift', g: '化身甲遁光挪位 —— 追不得，现形再走位，逃命要紧',
    b: { c: 'parry', l: '一挡仲神', n: 1, st: 80, mat: ['m_hantie', 1] }, loot: ['m_xueyu', 'm_lingmo'] },
  '仲神师·化身乙': { r: 'interrupt', g: '化身乙青芒蓄势可断 —— 逃命时顺手一断，别缠斗',
    b: { c: 'interrupt', l: '断芒脱身', n: 1, st: 80, mat: ['m_yusui', 1] }, loot: ['m_hantie', 'm_xueyu'] },
  '突兀人·上阶仙师': { r: 'armor', g: '仙师护身法体只吃六成五 —— 破罩弹反再动手，别恋战',
    b: { c: 'parry', l: '一弹退仙师', n: 1, st: 85, mat: ['m_hanhuo', 1] }, loot: ['m_xueyu', 'm_hanhuo'] },
  '呼大仙师': { r: 'rage', g: '呼大一追就红眼 —— 越拖越凶，能甩就甩，别回头纠缠',
    b: { c: 'clean', l: '全身而退', pct: 0.5, st: 85, mat: ['m_yusui', 1] }, loot: ['m_hanhuo', 'm_yusui'] },

  // ============ coBoss · 同场强敌（与主将同场，精英位） ============
  '蛮胡子': { r: 'armor', g: '金鳞护体只吃六成 —— 破罩或弹反金鳞横扫露破绽再砸',
    b: { c: 'parry', l: '金鳞不乱', n: 2, st: 60, mat: ['m_lingru', 1] }, loot: ['m_yanghun', 'm_lingru'] },
  '九级裂风兽·风希': { r: 'swift', g: '风火翅一展就遁空 —— 别追，落地现形那两秒才是窗口',
    b: { c: 'clean', l: '风止焰收', pct: 0.5, st: 55, mat: ['m_jinlei', 1] }, loot: ['m_yaodan', 'm_jinlei'] },
  '元婴老道': { r: 'wardregen', g: '元婴护体缓缓回罩 —— 破罩后趁六秒易伤一口气压过去',
    b: { c: 'break', l: '破罩见婴', n: 1, st: 55, mat: ['m_yanghun', 1] }, loot: ['m_yaodan', 'm_yanghun'] },
  '古魔·分魂甲': { r: 'interrupt', g: '分魂甲魔威镇压可断 —— 蓄势时集火，别让镇压落满',
    b: { c: 'interrupt', l: '断威镇魂', n: 1, st: 65, mat: ['m_gangyin', 1] }, loot: ['m_gangyin', 'm_gengjing'] },
  '古魔·分魂乙': { r: 'thorns', g: '分魂乙血光反噬 —— 泛橙停手，别在光里硬打',
    b: { c: 'clean', l: '分魂不侵', pct: 0.55, st: 65, mat: ['m_gengjing', 1] }, loot: ['m_lingzhu', 'm_huodan'] },
  '米尊者': { r: 'wardregen', g: '乌盾护体回罩 —— 破盾后六秒半易伤，一口气打穿',
    b: { c: 'break', l: '连破乌盾', n: 2, st: 110, mat: ['m_yimojin', 1] }, loot: ['m_yimojin', 'm_yaodan'] },
  '蓝尊者': { r: 'swift', g: '蓝电肉翼一振就换位 —— 追不得，现形那一下再压上',
    b: { c: 'parry', l: '弹散十三道', n: 2, st: 110, mat: ['m_zhenlingxue', 1] }, loot: ['m_yaodan', 'm_zhenlingxue'] },
  '涅槃圣祖·化身': { r: 'rage', g: '化身越烧越旺 —— 二十八息后叠档，别被拖进涅槃火里',
    b: { c: 'fast', l: '四十息涅槃', sec: 40, st: 120, mat: ['m_yimojin', 1] }, loot: ['m_yimojin', 'm_zhenlingxue'] },
  '灵王·分魂': { r: 'interrupt', g: '灵王分魂青芒蓄势可断 —— 断他贯射，驱傀别理',
    b: { c: 'interrupt', l: '断芒定魂', n: 1, st: 125, mat: ['m_zhenlingxue', 1] }, loot: ['m_yimojin', 'm_yaodan'] },
  '九元观护法': { r: 'armor', g: '护法金身只吃六成六 —— 破罩弹反贯射露破绽再打',
    b: { c: 'parry', l: '弹退护法', n: 1, st: 140, mat: ['m_xuantianteng', 1] }, loot: ['m_zhenlingxue', 'm_xuantianteng'] },
  '火须子': { r: 'thorns', g: '火须燎身反噬 —— 泛橙时退开，别让火须扫回来',
    b: { c: 'clean', l: '须火不沾', pct: 0.5, st: 160, mat: ['m_zhenlingxue', 1] }, loot: ['m_zhenlingxue', 'm_xuantianteng'] },
  '太乙玉仙': { r: 'wardregen', g: '太乙玉仙灵罩回充 —— 破罩六秒集中火力，别分心傀儡',
    b: { c: 'break', l: '破罩见玉', n: 1, st: 170, mat: ['m_xianyuanshi', 1] }, loot: ['m_xianyuanshi', 'm_shijian'] },
  '九尾青狐·真灵': { r: 'swift', g: '九尾青狐腾挪最快 —— 别追尾影，现形再压',
    b: { c: 'clean', l: '狐影不沾', pct: 0.55, st: 170, mat: ['m_shijian', 1] }, loot: ['m_xianyuanshi', 'm_shijian'] },
  '阴栝': { r: 'thorns', g: '阴栝阴气反噬 —— 泛橙收手，青芒贯射错轴躲',
    b: { c: 'clean', l: '阴气不沾', pct: 0.5, st: 180, mat: ['m_xianyuanshi', 1] }, loot: ['m_xianyuanshi', 'm_shijian'] },
  '幽络': { r: 'swift', g: '幽络遁光飘忽 —— 现形就是机会，别跟着残影跑',
    b: { c: 'parry', l: '弹尽幽光', n: 2, st: 180, mat: ['m_shijian', 1] }, loot: ['m_xianyuanshi', 'm_shijian'] },
  '天阴五子·虎': { r: 'rage', g: '虎子越打越凶 —— 趁他狂性没叠起来先按下去',
    b: { c: 'fast', l: '伏虎', sec: 40, st: 180, mat: ['m_xianyuanshi', 1] }, loot: ['m_xianyuanshi', 'm_shijian'] },
  '天阴五子·鹿': { r: 'swift', g: '鹿子滑不留手 —— 现形一瞬才抓得住',
    b: { c: 'parry', l: '弹鹿', n: 1, st: 180, mat: ['m_shijian', 1] }, loot: ['m_xianyuanshi', 'm_shijian'] },
  '天阴五子·熊': { r: 'armor', g: '熊子皮糙护体 —— 破罩露破绽才砸得动',
    b: { c: 'break', l: '破熊甲', n: 1, st: 180, mat: ['m_xianyuanshi', 1] }, loot: ['m_xianyuanshi', 'm_shijian'] },
  '天阴五子·猿': { r: 'thorns', g: '猿子反手带焰 —— 泛橙就收手，等散再打',
    b: { c: 'clean', l: '猿影不沾', pct: 0.5, st: 180, mat: ['m_shijian', 1] }, loot: ['m_xianyuanshi', 'm_shijian'] },
  '天阴五子·鹰': { r: 'standard', g: '鹰子最灵也最脆 —— 看招弹反，弹两次就落',
    b: { c: 'parry', l: '弹落鹰羽', n: 2, st: 180, mat: ['m_xianyuanshi', 1] }, loot: ['m_xianyuanshi', 'm_shijian'] },
  '太岁残灵·石穿空': { r: 'swift', g: '残灵借遁光游走 —— 别追影，现形才打',
    b: { c: 'clean', l: '残灵不侵', pct: 0.5, st: 180, mat: ['m_xianyuanshi', 1] }, loot: ['m_xianyuanshi', 'm_shijian'] },
  '赤融道祖': { r: 'rage', g: '道祖火性越烧越烈 —— 速战，别让狂性叠满四档',
    b: { c: 'fast', l: '火未及身', sec: 36, st: 185, mat: ['m_xianyuanshi', 1] }, loot: ['m_xianyuanshi', 'm_shijian'] },
  '镇阵大罗·左': { r: 'armor', g: '镇阵左位护阵硬抗 —— 破罩弹反露破绽再拆',
    b: { c: 'break', l: '左阵见缝', n: 1, st: 190, mat: ['m_xianyuanshi', 1] }, loot: ['m_xianyuanshi', 'm_shijian'] },
  '镇阵大罗·右': { r: 'interrupt', g: '镇阵右位青芒可断 —— 断他贯射，阵眼就松',
    b: { c: 'interrupt', l: '右阵断芒', n: 1, st: 190, mat: ['m_shijian', 1] }, loot: ['m_xianyuanshi', 'm_shijian'] },
};
