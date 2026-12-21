// ============================================================================
// 出处补丁：把「没有任何获取途径」的道具，按原著挂回它该出现的地方
// ----------------------------------------------------------------------------
// 为什么要单独一个文件：这些道具散落在 items/maps/late*/enemies 里定义，
// 但要动的是「谁给、谁掉」，集中在这里一眼能看全，也方便以后审。
// 只在启动时改数据，不改任何逻辑。
// ============================================================================
(function () {
  const M = (id) => (window.MAPS || []).find(x => x.id === id);
  const E = (id) => (window.ENEMY_TYPES || {})[id];

  // 给某张图追加奖励（只加一次，重复调用不会叠加）
  function addTo(mapId, opts) {
    const m = M(mapId);
    if (!m) return;
    m.reward = m.reward || {};
    const rw = m.reward;
    if (opts.items) {
      rw.items = rw.items || [];
      for (const id of opts.items) if (rw.items.indexOf(id) < 0) rw.items.push(id);
    }
    if (opts.mats) {
      rw.mats = rw.mats || [];
      for (const [id, n] of opts.mats) if (!rw.mats.some(x => x[0] === id)) rw.mats.push([id, n]);
    }
    if (opts.eggs) {
      rw.eggs = rw.eggs || [];
      for (const id of opts.eggs) if (rw.eggs.indexOf(id) < 0) rw.eggs.push(id);
    }
  }
  // 给某种怪追加掉落材料
  function addDrop(mobId, ids) {
    const e = E(mobId);
    if (!e) return;
    e.mats = e.mats || [];
    for (const id of ids) if (e.mats.indexOf(id) < 0) e.mats.push(id);
  }
  // 给某座坊市上架（仅在原货单里没有时追加）
  function addShop(mapId, ids) {
    const m = M(mapId);
    if (!m || !m.shop) return;
    for (const id of ids) if (m.shop.indexOf(id) < 0) m.shop.push(id);
  }

  // ---------- 一、灵草：跟着「哪座山长什么草」走 ----------
  // 黄枫谷药园：韩立当药童伺弄的那片药圃，灵芝、赤精芝都是园里的常物
  addDrop('bandit', ['m_lingzhi']);
  addDrop('ghoul', ['m_chijing']);
  addTo('yaoyuan', { mats: [['m_lingzhi', 3]] });
  // 巨蟒：鳞下那枚晶核
  addTo('yaoyuan', { items: [], mats: [['m_chongjing', 1]] });
  // 地火之屋：地肺之火边上长的火灵草
  addTo('jingu', { mats: [['m_huoling', 2]] });
  // 海猿岛：霓裳草是海岛上采的灵草（原著韩立在海岛采药）
  addTo('haian', { mats: [['m_nishang', 2]] });
  addDrop('haishou', ['m_nishang']);
  // 虚天殿：九曲灵参在殿里（玄谷拿它换韩立出手）
  addTo('xutian', { items: [], mats: [['m_jiuqu', 1]] });
  // 玛瑙角：炼九曲灵参丹的另一味主药，跟着九曲灵参一起在虚天殿一路
  addTo('xutian', { mats: [['m_manaojiao', 2]] });
  addDrop('guixiu', ['m_manaojiao']);
  // 灵渺园：上古修士的灵草园，灵烛果（造化丹的主药）就长在这里
  addTo('lingmiao', { mats: [['m_lingzhu', 2], ['m_lingzhi', 2]] });
  // 昆吾山：阴芝马、养魂木
  addTo('kunwu', { mats: [['m_yinzhi', 1], ['m_yanghun', 1]] });
  // 星宫：元磁神山的核心
  addTo('xinggong', { items: [], mats: [['m_yuanci', 1]] });

  // 上架的货得有价钱（坊市按 SHOP_STOCK 报价，缺价就上不了柜）
  window.SHOP_STOCK.push(
    { id: 'a_bu',        price: 40,   cat: 'qi' },   // 粗布道袍
    { id: 'a_lupi',      price: 120,  cat: 'qi' },   // 兽皮软甲
    { id: 't_xuanyu',    price: 260,  cat: 'qi' },   // 玄玉珠
    { id: 'bag_ling2',   price: 1800, cat: 'qi' },   // 特制灵兽袋
    { id: 'ring_ling',   price: 2600, cat: 'qi' },   // 灵兽环
    { id: 'm_siling',    price: 40,   cat: 'cai' },  // 饲灵丸
    // 丹药价：按原著里那几句实打实的数来算——
    // 一块中阶灵石换一百块低阶（原著明写的公认兑率），韩立当年身上是「两块中阶加近百块低阶」；
    // 昊元丹「每一颗都价值数千灵石」；降尘丹抵一颗丹再加一千灵石；千年灵药起拍五百。
    // 另：坊市卖成丹一定比自家开炉贵 —— 否则丹炉就白摆了。
    { id: 'lingzhi',     price: 30,   cat: 'dan' },  // 辟谷丹（几株百年草药换一瓶）
    { id: 'huanglong',   price: 400,  cat: 'dan' },  // 黄龙丹
    { id: 'jinsui',      price: 800,  cat: 'dan' },  // 金髓丸
    { id: 'peiyuan',     price: 130,  cat: 'dan' }   // 养精丹
  );

  // ---------- 二、灵兽：卵跟着「哪里孵出来的」走 ----------
  // 云翅鸟：墨大夫养来盯人的，七玄门后山就能掏到
  addTo('houshan', { items: ['egg_yunchi'] });
  // 墨蛟：血色禁地那口潭里的卵
  addTo('xuese', { items: ['egg_mojiao'] });

  // ---------- 三、器物：该谁给就谁给 ----------
  // 旧木牌：七玄门记名弟子的牌子，山门开局就有
  addTo('qixuan', { items: ['t_mupai'] });
  // 玄玉珠、粗布道袍、兽皮软甲：太南小会就能置办的散修行头（Lv1~13，炼气档）
  addShop('tainan', ['a_bu', 'a_lupi', 't_xuanyu']);
  // 灵兽袋 / 灵兽环：乱星海大城才有这种养兽的家什
  addShop('tianxing', ['bag_ling2', 'ring_ling']);
  // 饲灵丸：喂灵宠的，两座坊市都卖
  addShop('tainan', ['m_siling']);
  addShop('tianxing', ['m_siling']);
  // 丹药：原著里这两座坊市摆得出来的成丹。
  // （筑基丹不在此列 —— 原著「在外界找不到一颗」，只能自家开炉）
  addShop('tainan', ['huanglong', 'jinsui', 'peiyuan', 'lingzhi']);
  addShop('tianxing', ['huanglong', 'jinsui', 'peiyuan']);

  // ---------- 三·五、丹方：谁给的方子，就在哪里得到 ----------
  // 没有丹方，炉子不认这味药（筑基丹/养精丹/黄龙丹/金髓丸 四张）
  addTo('houshan', { items: ['f_peiyuan'] });    // 墨大夫药书里的一页
  addTo('tainan',  { items: ['f_huanglong'] });  // 散修出手的玉简
  addTo('yaoyuan', { items: ['f_zhuji'] });      // 百药园抄的筑基丹方
  addTo('tianxing', { items: ['f_jinsui'] });    // 乱星海市面的金髓丸方

  // ---------- 三·六、结丹期五门新功法：按原著出处发 ----------
  addTo('luoyun',  { items: ['sk_jianfen'] });   // 青元剑诀门内，落云宗补全第三层
  // X 版：越皇灰白玉简里记的是黑煞教一干人的功法（V3C330：小王子黑煞修罗功、四大血侍煞妖诀、越皇血炼神光），
  // 血灵钻也是黑煞教一路（V3C326）—— 原著「筑基期就是他们功法的最高层次」，就该在越国京城 heisha（lv38 筑基初期）到手；
  // 此前整批压在星宫之战（lv104）才发，等于把原著的顺序压平。minLv 同步 38（人界图法诀门槛不得高于到达境界）。
  addTo('heisha', { items: ['sk_shayao', 'sk_xueling'] });
  addTo('dajin',   { items: ['sk_mingwang'] });  // 大晋佛宗，佛门炼体
  addTo('waihai',  { items: ['sk_jifeng'] });    // 外星海妖修的身法

  // ---------- 三·七、结丹/元婴各门：按原著所在发放 ----------
  addTo('heisha', { items: ['sk_xuelian'] });   // 越皇血炼神光（V3C330），同出越皇玉简
  addTo('xinggong', { items: ['sk_tiandu', 'sk_tuotian'] });  // 极阴/蛮胡子一脉魔功（元婴级），留待星宫之战战利品
  // 大庚剑阵（V5C759）：青元剑诀剑阵，须以庚精炼过的青竹蜂云剑才布得出 —— 庚精是在天南交易会上换的，
  // 剑阵也是元婴期才成阵。原挂落云宗（lv80，尚在结丹后期）到手学不动，改摆天南交易会（lv82 元婴）货架。
  // 淬骨诀（V7C1255–1256《力压二妖》）：金蛟王储物袋所得，时韩立元婴后期（V7C1257 才进阶化神）——
  // 金蛟王与风希是乱星海妖修，落在同一段的「乱星海·星宫之战」（lv110）。原挂外星海 lv76 早了两阶。
  addTo('liudao',   { items: ['sk_cuigu'] });
  addTo('yinluo',   { items: ['sk_xueying'] });   // 阴罗宗一带的血影遁

  // ---------- 三·八、化神两门：大衍诀出极西，化身出玄阴经 ----------
  addTo('jixi',     { items: ['sk_shishen'] });   // 极西之地千竹教，大衍诀一脉
  addTo('xinggong', { items: ['sk_huashen'] });   // 玄阴经分神之法

  // ---------- 三·九、化神余下诸门 ----------
  // 青蟠剑阵：原著 V9C1526 才提「需要提炼过的飞剑才能布」，V10C1755 韩立**合体期**才真正炼成。
  // 它不能挂在人界的落云宗（lv80）—— 那里最多补全青元剑诀第三层（剑影分光术）。
  // 改成进阶合体那一关（天渊城·heti_guan）才给法诀，minLv 200 与原著同阶。
  addTo('heti_guan', { items: ['sk_jzhen'] });
  addTo('xinggong', { items: ['sk_jinshen'] });  // 禁神术：天星双圣严禁外传的元婴级秘术（V4C406）
  addTo('heisha', { items: ['sk_heisha', 'sk_shadan'] });  // 黑煞修罗功/煞丹术：越皇玉简所载（V3C330）
  addTo('kunwu',    { items: ['sk_lihun'] });
  // 梦引术（V5C657）：玄阴经秘功，元婴期才使得动（minLv 82）；阴冥之地 lv80 尚在结丹后期，学到手运不了功。
  // 改挂苍坤上人洞府（lv84，魔道散修洞府，与玄阴经一路）。
  addTo('cangkun',  { items: ['sk_mengyin'] });
  addTo('yinluo',   { items: ['sk_huanxing'] });
  // 梵圣真魔功：原著 V8C1351《百脉炼宝诀》与百脉炼宝诀同一段（灵界金阙玉书），
  // 人界大晋佛宗那一路是金刚诀，不是这一门。改挂灵地·金阙玉书。
  addTo('lingdi',   { items: ['sk_fansheng'] });

  // ---------- 三·十、Y 版补遗：人界四门法诀书的出处 ----------
  // 天眼术（V1C67）：长春功所附五法之一，墨大夫密室里的口诀页，韩立入门即学
  addTo('mishi',    { items: ['sk_tianyan'] });
  // 护体剑盾（V3C216–217）：青元剑诀中三层神通，筑基期在越国得到残本时默记练成
  addTo('guchuan',  { items: ['sk_hutijian'] });
  // 阴魔斩（V4C573）：玄阴经上挑出来修炼的秘术，与苍坤上人洞府同属魔道一路
  addTo('cangkun',  { items: ['sk_yinmo'] });
  // 玄牡化婴大法（V5C657/671）：辛如音所留玉简，元婴期所得，与昆吾山一线同行
  addTo('kunwu',    { items: ['sk_xuanmu'] });

  // ---------- 五、破境药材：一局地图的保底产量 ----------
  // 为什么单开这一块：破境丹的成算本来就低（原著口径——宗师炼拿手的那味也只有一半，
  // 筑基丹这里定到一成），若还靠普通怪 1/5 的零散掉率凑料，一炉的料得刷好几遍图，
  // 玩着就只剩耗时间。所以给「产药图」挂一份配额：一次通关按难度匀出 3 / 5 / 8 套丹料，
  // 边打边落，Boss 倒时把剩下的补齐 —— 打完这一趟，料就够开 3~8 炉。
  // 只挂在原著写明产它的图上；原著没写产的地方，这颗药哪儿也不掉。
  //   rec  : 引用哪张丹方（用量与配方同源，配方改了这里自动跟着改）
  //   only : 只产这张方子里的某几味（一味药分两地出的场合）
  //   sets : [凡境, 险境, 死境] 各给几套
  //   why  : 原著依据，写在这儿是为了以后改的时候知道当初凭什么这么挂
  window.ALCH_ZONES = [
    // 后山采药 —— 韩立替药庐采药，人参、黄精是后山常物
    { map: 'houshan', rec: 'r_peiyuan', sets: [3, 5, 8],
      why: '原著开篇韩立在后山采药换灵石，人参、黄精皆为山中所产' },
    // 百药园·旧园 —— 马师伯留下的东南角几畦：子夜花镇心魔、望月草安神（定灵丹辅药）；
    // 白鹤芝凉血、化龙草固本（造化丹辅药）。原著：园里三十一种辅药材俱全，只缺三味主药。
    // 旧园通关后已成洞府（人住进园里），产点随两片园区一并归到西北角绿液区；
    // 长期采收走草庐的「药圃」页签（见 CAVES.huangfeng.garden）。
    { map: 'yaopu', rec: 'r_dianling', only: ['m_ziyehua', 'm_wangyuecao'], sets: [3, 5, 8],
      why: '百药园一节：子夜花、黄球草、白鹤芝、望月草皆为园中旧物；定灵丹又名安魂丹，取此二味镇心安神' },
    { map: 'yaopu', rec: 'r_zaohua', only: ['m_baihezhi', 'm_hualongcao'], sets: [3, 5, 8],
      why: '白鹤芝凉血解毒、化龙草为园中最老的百余年老药，正合造化丹固本之用' },
    // 百药园·绿液区 —— 韩立埋瓶催熟的那一角，滴过绿液的高年份药只在这里出
    { map: 'yaopu', rec: 'r_huanglong', sets: [3, 5, 8],
      why: '黄龙草、苦莲花、忘忧果正是原著中韩立滴过绿液、当场笑出声的那三味' },
    { map: 'yaopu', rec: 'r_jinsui', sets: [2, 3, 5],
      why: '忘忧果定神、三乌草可反复滴液叠出千年老药——韩立就是拿它试出掌天瓶的底' },
    // 筑基丹辅药三十一味：三味有名的 + 廿八味归一包。原著「只是要求年份长久一些，
    // 要有数百年的火候罢了」—— 园里最老的化龙草才百余年，只有滴过绿液这一角够数
    { map: 'yaopu', rec: 'r_zhuji', only: ['m_qianjiehua', 'm_heishaocao', 'm_jinjingshen', 'm_fuyaobao'], sets: [3, 5, 8],
      why: '原著明列这三味为筑基丹辅药（三十一种辅药材），余下廿八味收作辅药包；绿液养着，年份才够数百年' },
    { map: 'yaopu', rec: 'r_zhuji', only: ['m_yusuizhi', 'm_zihua', 'm_tianling'], sets: [1, 2, 3],
      why: '血色禁地带回的三株主药苗，绿液温养、低概率结鲜果——能摘，但产量远不及禁地' },
    // 血色禁地 / 血池 —— 筑基丹三主药只长在禁地里，五年一开
    { map: 'xuese', rec: 'r_zhuji', only: ['m_yusuizhi', 'm_zihua', 'm_tianling'], sets: [3, 5, 8],
      why: '原著：玉髓芝、紫猴花、天灵果「药园内一株都没有」，主药只产于血色禁地' },
    { map: 'xuechi', rec: 'r_zhuji', only: ['m_yusuizhi', 'm_zihua', 'm_tianling'], sets: [3, 5, 8],
      why: '血池同在血色禁地之内，池边石缝里长玉髓芝' },
    // 坠魔谷 —— 火蟾古兽只此一只。原著里它腹里那枚内丹是用来化解封魂印毒咒的外物（第727章），
    // 三焰扇正拿它当扇骨的火引。原先把天火液挂在这儿是错的：天火液是天都街买的成品（第376章）。
    { map: 'zhuimo', rec: 'r_sanyan', only: ['m_huodan'], sets: [1, 2, 3],
      why: '第 727 章：火蟾古兽栖于坠魔谷，取的是它腹里那枚内丹' },
    // 虚天殿 —— 九曲灵参、养魂木、玛瑙角都在殿中
    { map: 'xutian', rec: 'r_jiuqu', sets: [3, 5, 8],
      why: '第 433 章：九曲灵参即在虚天殿中，会幻化成鸟兽自行逃走' },
    { map: 'xutian', rec: 'r_dianling', only: ['m_yanghun', 'm_lingzhi'], sets: [3, 5, 8],
      why: '第 497 章「灵乳与养魂木」：殿中藏有养魂木（子夜花、望月草两味辅药回百药园旧园采）' },
    // 阴冥之地 / 昆吾山 / 镇魔塔 —— 阴气重处才有养魂木（定灵丹的备选产地）
    { map: 'yinming', rec: 'r_dianling', only: ['m_yanghun', 'm_lingzhi'], sets: [2, 4, 6], why: '阴冥之地聚阴，产养魂木' },
    { map: 'kunwu', rec: 'r_dianling', only: ['m_yanghun', 'm_lingzhi'], sets: [2, 4, 6], why: '昆吾山产阴芝马与养魂木' },
    { map: 'zhenmo', rec: 'r_dianling', only: ['m_yanghun', 'm_lingzhi'], sets: [2, 4, 6], why: '镇魔塔封魔之地，养魂木出于此' },
    // 外星海 / 六连殿 / 凝翠岛 —— 伴妖草只长在八级妖兽身畔（九曲灵参丹的辅药）
    { map: 'waihai', rec: 'r_jiuqu', only: ['m_banyao'], sets: [5, 8, 12],
      why: '第 516 章：伴妖草须生在八级妖兽身畔，外星海猎妖方得' },
    { map: 'liulian', rec: 'r_jiuqu', only: ['m_banyao'], sets: [5, 8, 12],
      why: '同上，六连殿出海捕妖' },
    { map: 'ningcui', rec: 'r_jiuqu', only: ['m_banyao'], sets: [5, 8, 12],
      why: '同上，凝翠岛杀妖取丹' },
    // 外星海 / 阴罗宗 —— 魔元丹的两味：妖丹出海取，血煞珠在魔宗血池
    { map: 'waihai', rec: 'r_moyuan', only: ['m_yaodan'], sets: [4, 6, 9],
      why: '妖丹出自海兽，外星海为原著猎妖之所' },
    { map: 'yinluo', rec: 'r_moyuan', only: ['m_xuesha'], sets: [4, 6, 9],
      why: '阴罗宗以血煞炼法，血煞珠出于魔宗' },
    { map: 'jingu', rec: 'r_moyuan', only: ['m_xuesha'], sets: [4, 6, 9],
      why: '金鼓原为魔道战场，血煞凝结成珠' }
  ];

  // ---------- 四、功法：原著里「谁传给韩立」的，就该在哪张图学 ----------
  // 长春功：墨大夫在密室里硬塞给他的（不是坊市货）
  addTo('mishi', { items: ['sk_changchun'] });
  // 三转重元功：青元剑诀第六层之后散功重修那门辅助功法，随剑诀一起得到
  addTo('jingu', { items: ['sanzhong'] });
  // 五子同心魔：昆吾山收的乾老魔魔功
  addTo('kunwu', { items: ['sk_wuzi'] });
  // 破界符：镇魔塔里玲珑留下的破界符
  addTo('zhenmo', { items: ['sk_pojie'] });

  // ---------- 五、护体法宝：原著里「谁的、在哪场打下来的」，就挂在哪张图 ----------
  // 护体槽（slot:'guard'）装的是弹反载体，不进随机池（noDrop + unique）——
  // 原著里这些法宝件件有旧主，是打下来的，不是山里捡的。全部走「首通奖励」一次到手。
  // 老档的补发在 game.js 顶部的 gift_guardAll 段（按 save.cleared 现查这张表）。
  // 精钢环：黄枫谷下山岔道，陆师兄的风刃把这环切得粉碎（第 189 章前后）
  addTo('luxiong', { items: ['g_jg_huan'] });
  // 白磷盾：墨蛟那一身白磷炼的，禁地出来筑基后才用得上（第 268 章「白蜘蛛」）
  addTo('xuese', { items: ['g_bl_dun'] });
  // 遮天钟：宣乐掺了铜精的那口钟，血色禁地里罩身困敌（第 269 章「血色」）
  addTo('xuechi', { items: ['g_zt_zhong'] });
  // 黄罗伞：封岳视若性命的顶级防御法器，人没了伞留下（第 189 章「雷灭」）
  addTo('yanjia', { items: ['g_hl_san'] });
  // 青凝镜：掩月双娇的旧物，赤脚大汉夺了去，最后落在韩立手里（第 202 章「灭口」）
  addTo('shiku', { items: ['g_qn_jing'] });
  // 狼首玉如意：红黄护罩，乱星海所得，结丹期护身之宝（第四卷 499 章「狼形器灵」）
  addTo('tianxing', { items: ['g_lsy_ruyi'] });
  // 元罡盾：韩立本体亲炼、给大衍傀儡配的盾（第六卷 971 章「雷火弓」）
  addTo('jiezi', { items: ['g_yg_dun'] });
  // 金刚罩：老和尚舍利炼化的佛门至宝，大晋佛宗一线（第六卷 900 余章）
  addTo('dajin', { items: ['g_jg_zhao'] });
  // 弥天镯：七叔交给弟子护身的通天灵宝仿制品，昆吾殿一行（第六卷 1005 章）
  addTo('kunwu', { items: ['g_mt_zhuo'] });

  // ---------- 六、其余槽位的原著缺口（20261118H 核查后补） ----------
  // 青蛟旗：陆师兄威力最大的一件法器，人倒在岔道，旗留给了韩立
  addTo('luxiong', { items: ['qingjiao'] });
  // 踏云靴：封岳的宝贝靴子（第 189 章），人没了靴子还在
  addTo('yanjia', { items: ['t_tayun'] });
  // 金光砖符宝：万宝楼货架上的崭新符宝（第 163 章「锦盒之宝」那一趟）。
  // 每张坊市都有自己的货单（m.shop），不往单子里写就一件都卖不出去；
  // 价 560 写在 maps.js 的 SHOP_STOCK 里 —— 比玄铁重剑便宜一档，是炼气期摸得到的第一件符宝。
  addShop('tainan', ['fb_jinguang']);
})();
