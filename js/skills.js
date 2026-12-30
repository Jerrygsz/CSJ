// 功法（可升级技能）定义 —— 按《凡人修仙传》人界五境排列，每门都带"怎么用"的属性
//
// type 决定这门功法在战斗里怎么走（落实「该近战就近战、该远程就远程」）：
//   passive    常驻被动：学会即在身上运着，不占装配槽（回血/移速/爆发概率一类）
//   ranged     远程定向弹道（飞剑、剑气、血煞）—— 瞄准最近之敌打出去
//   ranged_aoe 远程群攻（火球 / 中心爆发 / 扇形喷射 / 落雷）
//   aura       近身领域：环绕护体 或 踏地领域（贴身才生效，真近战）
//
// atk   = 进攻参数（只有 ranged / ranged_aoe / aura 用得上）
//   kind      beam 定向多段 | homing 追踪 | spread 扇形 | burst 中心爆发 | thunder 离剑雷弧 | orbit 环绕 | field 领域
//   base/perLv      伤害 = base + perLv × 层数
//   cd              间隔秒数；cdBase/cdPerLv/cdMin 用于随层数缩短的间隔
//   countBase/countPerLv 弹数 / 落雷数；pierceBase/piercePerLv 穿透
//   range      锁敌范围；home 是否追踪；life 弹寿命；spread 扇形张角
//   rad        环绕轨道半径；radBase/radPerLv 爆发/领域半径
//   slow       领域减速比例（0~1）；cdHit 领域/环绕每次命中同一敌人的间隔
// effect= 被动加成（只有 passive 用得上，按「层数」累加）
//   spd atkSpd pickup regen xpMul dmg crit maxhp armor herb
//
// minLv: 入门最低境界等级 —— 境界不到，连门都入不了
// 层数上限另受境界封顶（realmSkillCap）：炼气 3、筑基 4、结丹 5、元婴 6、化神 7、炼虚/合体 8、大乘/渡劫 9、真仙 10、金仙 11、太乙 12、大罗 13
// 学过 ≠ 身上在用：ipher actives 要装到身上才起效；passive 学会即常驻。
// 大境界一破，身上的旧功法自动卸下，只留一门主力。

window.SKILLS = [
  // ============ 炼气期：七玄门根基 → 太南小会 → 血色禁地 → 天星城 ============
  { id: 'sword', name: '驱物术', icon: '💫', max: 6, minLv: 1, main: true, type: 'ranged',
    atk: { kind: 'beam', base: 8, perLv: 3, cd: 0.85, countBase: 1, countPerLv: 0.34, pierceBase: 3, piercePerLv: 1 / 3, range: 360, home: false, life: 1.4, vfx: 'qingmang' },
    desc: '以神念御物，一道剑光直取最近的敌人；同一缕神念也顺手把四周的灵物摄来，修得越深，神念所及越广。与火弹术、定神符、御风诀、天眼术同属长春功所附五门基础法术（V1C67），韩立起步就靠它' },
  { id: 'fire', name: '火弹术', icon: '☄️', max: 5, minLv: 5, type: 'ranged_aoe',
    atk: { kind: 'beam', base: 14, perLv: 6, cd: 1.5, countBase: 1, countPerLv: 0.5, range: 520, home: false, life: 1.5, pierceBase: 1, vfx: 'fire' },
    desc: '长春功所附五门基础法术之一（V1C67）：弹出一团红火球，以法力催射出去，几乎无物不燃。韩立最早会的攻击手段，还试过只施法一半、把小火球握在掌心当兵器使（V1C75）' },
  { id: 'orb', name: '金光罩', icon: '🌟', max: 5, minLv: 8, type: 'aura',
    atk: { kind: 'orbit', base: 6, perLv: 3, rad: 36, countBase: 0, countPerLv: 1, cdHit: 0.4, vfx: 'gold' },
    desc: '金光上人一张黄符拍在身上所化的护体金光：寸许金芒厚如盔甲，罩得风雨不透（V1C88）。韩立观其符光后依样习得，金罩绕身，近身者也要挨一记' },
  { id: 'nova', name: '定神符', icon: '🪬', max: 5, minLv: 12, type: 'ranged_aoe',
    // 原著 V1C54/57：黄符往额头一贴，人便浑身发软、「无法动弹分毫」—— 所以带定身（stun），不是纯伤害
    atk: { kind: 'burst', base: 10, perLv: 5, cdBase: 4.5, cdPerLv: 0.3, cdMin: 2.5, radBase: 80, radPerLv: 10, range: 9999, vfx: 'gold', stun: 0.4 },
    desc: '定神符一抖，金色符光炸开，近身者被符光罩住、身形一滞（V1C54/57：符贴额头，人便浑身发软、无法动弹分毫）。须黄纸朱砂绘成法符才能施展，长春功所附五门基础法术之一' },
  { id: 'frost', name: '冰冻术', icon: '❄️', max: 5, minLv: 20, type: 'aura',
    atk: { kind: 'field', base: 2, perLv: 1, radBase: 60, radPerLv: 8, slow: 0.45, cdHit: 0.5, vfx: 'ice' },
    desc: '太南小会所得八门法术之一（V2C138–139）：地域性法术，法力所及、有水之处尽凝成冰，踏入者行动迟滞' },
  { id: 'changchun', name: '长春功', icon: '🌿', max: 6, minLv: 1, type: 'passive',
    effect: { regen: 0.5, xpMul: 0.05 },
    desc: '墨大夫传授的引气吐纳根基（V1C30），韩立炼气期的根本功法。缓缓回血，修为略进' },
  { id: 'swift', name: '罗烟步', icon: '💨', max: 5, minLv: 1, type: 'passive',
    effect: { spd: 0.09 },
    desc: '墨大夫遗下的《眨眼剑谱》所载秘技（V1C40–43）：见缝插针，短距离内以体力换极速，狭小处最奇妙；不耗法力，步法如烟' },
  { id: 'haste', name: '御风诀', icon: '🌬️', max: 5, minLv: 15, type: 'passive',
    effect: { spd: 0.08 },
    desc: '长春功所附五门基础法术之一（V1C67）：御风而行，法力不竭则身不停，长途赶路最省力。韩立起步就靠它' },

  // ============ 筑基期：地火之屋 → 乱星海 ============
  { id: 'qingyuan', name: '青元剑诀', icon: '🎋', max: 7, minLv: 36, type: 'passive',
    effect: { dmg: 0.05, atkSpd: 0.02 },
    desc: '青元子所创的剑道功法，原为玄剑门镇派绝学，黄枫谷仅存残本九层（V3C217）；韩立筑基后期补全。御剑更利、出手更疾，是刻在他一辈子里的剑法' },
  { id: 'dayan', name: '大衍诀', icon: '🧠', max: 7, minLv: 36, type: 'passive',
    effect: { xpMul: 0.05, crit: 0.015 },
    desc: '千竹教开派祖师所创（V3C232）：专强神识、修分神之术，正本前四层。神识大增，出手更狠' },

  // ============ 结丹期：乱星海 → 虚天殿 ============
  { id: 'jianfen', name: '剑影分光术', icon: '🗡️', max: 6, minLv: 56, type: 'ranged',
    enlighten: true, prereq: 'qingyuan',   // 原著：青元剑诀后三层大成的神通（V3C217），可由青元剑诀顿悟进阶
    // V3C217：初成只幻出一道剑影、威力约本体十分之一；第七层起每升一层多一道，九层三道、威力三分之一。
    // 本作六层封顶折算：一层一道 → 六层三道；单道 1 层≈本体 1/6、满层≈本体 1/3（本体=驱物术 8+3×层）
    // 同出同归：出手节拍贴住本体（cd 0.85），别让一门「与本体同出」的剑影慢半拍
    atk: { kind: 'beam', base: 0.6, perLv: 1.34, cd: 1.0, countBase: 1, countPerLv: 0.34, range: 460, spread: 0.26, pierceBase: 2, life: 1.3, vfx: 'swordarray' },
    desc: '青元剑诀后三层大成的神通（V3C217）：借飞剑剑光另幻出一道剑影，与本体同出同归；剑影初成只有本体十分之一威能，修到九层才有三分之一，第七层起每升一层多炼一道' },
  { id: 'shayao', name: '煞妖诀', icon: '🦇', max: 6, minLv: 38, type: 'aura',
    atk: { kind: 'orbit', base: 8, perLv: 4, rad: 42, countBase: 1, countPerLv: 1, cdHit: 0.45, vfx: 'shasha' },
    desc: '黑煞教四大血侍所修的魔功（V3C330），与玄阴经一脉相通：炼煞气为攻杀，煞气绕身，触者即伤；修得越深，绕身煞团越密' },
  { id: 'xueling', name: '血灵钻', icon: '💢', max: 6, minLv: 38, type: 'ranged',
    atk: { kind: 'beam', base: 26, perLv: 10, cd: 2.4, countBase: 1, countPerLv: 0.34, range: 520, pierceBase: 3, life: 1.2, vfx: 'drill' },
    desc: '把体内真元慢慢凝练压缩数十倍、暗藏体内，出其不意时一次性打出（V3C326）；离体凝成血色尖锥，专破护体灵光' },
  // 原著 V6C914–915《明王诀》：大晋佛宗冯家先祖的玉简，韩立元婴期才得、参研数年。
  { id: 'mingwang', name: '明王诀', icon: '🧘', max: 5, minLv: 82, type: 'passive',
    effect: { armor: 0.05, maxhp: 60 },
    desc: '大晋佛宗冯家先祖玉简所载的佛门护法功法（V6C915）：借煞气淬身、化煞不伤神。痛是真痛，扛过去肉身就是一重法宝' },
  // 原著 V5C605《血影遁》：乱星海兽皮书上的妖族身法（结丹后期得书，取 76 作首现下限）；
  // 修成则要等风雷翅到手、明王诀修到第三层，由天澜圣兽分身改成适合人族修炼的法诀（V7C1195）。
  { id: 'jifeng', name: '疾风九变', icon: '🌪️', max: 5, minLv: 76, type: 'passive',
    effect: { spd: 0.07, atkSpd: 0.04 },
    desc: '兽皮书所载的妖族禽修身法（V5C605/V7C1195）：身法九转、动如风，本须天生双翅与妖躯；韩立以明王诀炼体、借风雷翅才改修成功' },
  // 原著 V7C1195 改修前提（明王诀第三层 + 风雷翅）写在 desc 里；minLv 仍取首现 76（兽皮书到手即入册）
  { id: 'xuelian', name: '血炼神光', icon: '🩸', max: 6, minLv: 38, type: 'ranged',
    atk: { kind: 'beam', base: 18, perLv: 7, cd: 1.8, countBase: 1, countPerLv: 0.34, range: 480, pierceBase: 2, life: 1.3, leech: 0.35, vfx: 'blood' },
    desc: '越皇所修的血道魔功（V3C330），与玄阴经一脉相通；韩立令曲魂修之：一道血光打出去，沾者精血被夺，三成五化回己身' },
  // 原著 V6C861《重返落云》：大衍神君改制三十一种材料，韩立**元婴后期**才炼成 —— 结丹期学不到。
  { id: 'sanyan', name: '三焰扇', icon: '🪭', max: 6, minLv: 82, type: 'ranged_aoe',
    atk: { kind: 'spread', base: 11, perLv: 4, cd: 2.6, countBase: 3, countPerLv: 0.5, range: 480, home: false, life: 1.2, spread: 0.5, pierceBase: 1, vfx: 'fan' },
    desc: '大晋所得七焰扇炼制玉简，大衍神君把八十一种材料减为三十一种仿成此扇（V6C822/861）：扇面金银红三色，一扇扇出三色火凤（V6C991）' },
  { id: 'fenglei', name: '风雷翅', icon: '🪽', max: 6, minLv: 56, type: 'passive',
    effect: { spd: 0.12 },
    desc: '风希所炼的通灵之翅（V4C545），韩立趁其未成夺走：背生双翼，闪转腾挪都快人一线' },
  // 原著 V9C1737《戎族》：梵圣金身的金光神通，要到炼虚之后才由金身显出 —— 结丹期不该有。
  { id: 'tongbao', name: '洞漩金光', icon: '🕳️', max: 6, minLv: 150, type: 'aura',
    atk: { kind: 'field', base: 14, perLv: 6, radBase: 70, radPerLv: 10, slow: 0.6, cdHit: 0.45, vfx: 'gold' },
    desc: '梵圣金身的大神通（V9C1738/V9C1739）：一颗头颅低喝一声，金光卷成漩涡，合体修士被吸住也难逃；金身全力施为，连空间光阵都挡不住' },

  // ============ 元婴期：天南 → 坠魔谷 → 大晋 ============
  { id: 'dageng', name: '大庚剑阵', icon: '⚔️', max: 7, minLv: 82, type: 'ranged',
    atk: { kind: 'beam', base: 20, perLv: 8, cd: 2.2, countBase: 4, countPerLv: 0.34, range: 560, spread: 0.3, pierceBase: 3, life: 1.5, vfx: 'swordarray' },
    desc: '青元剑诀的剑阵神通（V5C759）：以庚精淬炼青竹蜂云剑，剑阵一成，漫天剑光齐出，元婴期的主杀招' },
  { id: 'tiandu', name: '天都尸火', icon: '🔥', max: 7, minLv: 82, type: 'ranged_aoe',
    atk: { kind: 'burst', base: 22, perLv: 9, cdBase: 5.0, cdPerLv: 0.3, cdMin: 3.0, radBase: 110, radPerLv: 12, range: 9999, vfx: 'corpsefire' },
    desc: '极阴祖师所修的魔道尸火（V4C406/519）：一团漆黑如墨的火球脱手化作乌虹，中者腾地烧成黑焰、形神俱灭；须以玄阴大法为基础、元婴期以上方能修习' },
  // 原著 V7C1255《力压二妖》：金蛟王身上夺来，韩立化神之后才炼（元婴期拿不到）。
  { id: 'cuigu', name: '淬骨诀', icon: '🦴', max: 5, minLv: 110, type: 'passive',
    effect: { maxhp: 130, regen: 0.6 },
    desc: '金蛟王储物袋中所得的法诀（V7C1256）：把浑身骨骼当法宝一般培炼，肉身随之强横；配龙鳞果同修，进境一日千里（V7C1263）' },
  { id: 'tuotian', name: '托天魔功', icon: '🗿', max: 5, minLv: 86, type: 'passive',
    effect: { armor: 0.08, maxhp: 50 },
    desc: '蛮胡子所修的魔道炼体功法（V4C457）：浑身生出铜钱大的金色鳞片、金光如球，硬抗寻常法宝，狭窄处最占便宜' },
  // 原著 V5C605《血影遁》：与疾风九变同得自那块兽皮书（同一段「两种密术」），结丹期带修 —— 与疾风九变同阶
  { id: 'xueying', name: '血影遁', icon: '🌫️', max: 5, minLv: 76, type: 'passive',
    effect: { spd: 0.12, armor: 0.03 },
    desc: '兽皮书上所载的妖族秘术（V5C605）：燃精血、借双翅之力一遁百里；无翅之人强行施展连身形都稳不住' },
  { id: 'dayan2', name: '大衍诀·后三层', icon: '🔮', max: 7, minLv: 82, type: 'passive',
    effect: { xpMul: 0.06, crit: 0.02 },
    desc: '大衍神君补全的后半部（V6C945）。神识通天，看一眼就能想明白对方下一招往哪去' },
  // 原著 V4C424《妖蛇》：结丹期青竹蜂云剑上已控着辟邪神雷 —— 得剑即能催，不必等到元婴
  { id: 'leishen', name: '辟邪神雷', icon: '🌩️', max: 7, minLv: 56, type: 'ranged_aoe',
    atk: { kind: 'thunder', base: 14, perLv: 6, cd: 2.4, countBase: 1, countPerLv: 0.34, range: 560, vfx: 'thunder' },
    desc: '青竹蜂云剑以万年金雷竹炼成，剑身自蕴淡金色雷弧（V4C426/444）；一催剑诀，雷弧离剑而出，专克魔道鬼物——魔道见此雷，先矮三分' },
  { id: 'qinxian', name: '惊神刺', icon: '🪡', max: 7, minLv: 82, type: 'ranged_aoe',
    // V6C947 / V7C1234：中者「脑中剧痛、神念下意识缩回体内」—— 带硬直，且强于简化的失神刺（0.65）
    atk: { kind: 'burst', base: 26, perLv: 9, cdBase: 4.2, cdPerLv: 0.25, cdMin: 2.6, radBase: 120, radPerLv: 16, range: 9999, vfx: 'soul', stun: 0.75 },
    desc: '大衍诀的神识杀招（V6C947/V7C1233）：一道神念凝成尖刺直扎识海，中者脑中剧痛、神念失控，远近皆受余波' },
  { id: 'shishen', name: '失神刺', icon: '🔱', max: 7, minLv: 82, type: 'ranged',
    enlighten: true, prereq: 'qinxian',   // 原著：参照惊神刺自创的简化版，可由惊神刺顿悟进阶
    // countPerLv 恒 0：一击之后自己也头晕，「再无力补第二下」（V6C1046）—— 层数只涨伤害，不发第二枚
    atk: { kind: 'homing', base: 9, perLv: 4, cd: 2.6, countBase: 1, countPerLv: 0, range: 520, pierce: 1, life: 2.2, vfx: 'soul', stun: 0.65 },
    desc: '参照惊神刺自创的简化版（V6C1046）：一缕神念扎进识海，人不伤，神先懵。一击之后自己也头晕，再无力补第二下' },
  { id: 'huashen', name: '身外化身', icon: '👥', max: 5, minLv: 82, type: 'passive',
    effect: { dmg: 0.04 }, avatar: true,
    desc: '得自越皇灰白玉简的分神秘术（V4C373）：割一缕分神寄于躯体，养出一具化身替你出手；筑基之后方可修' },
  // 原著 V9C1526（炼虚初已提及青蟠剑阵）/ V10C1755《念剑诀》：韩立炼虚期便「早就可以修炼」青元剑诀最后一种剑阵，
  // 只是他当时还觉得威能不足（合体期出手见过的威能比它大），才把念剑诀的领悟融了进去。不是合体才能布。
  { id: 'jzhen', name: '青蟠剑阵', icon: '🐍', max: 7, minLv: 150, type: 'aura',
    atk: { kind: 'orbit', base: 12, perLv: 5, rad: 78, countBase: 4, countPerLv: 0.5, cdHit: 0.35, vfx: 'swordarray' },
    desc: '青元剑诀最后一种剑阵（V10C1755）：以重炼过的飞剑布阵，飞剑绕身、此起彼伏，进圈的就挨剑；韩立炼虚期已能布下，又把念剑诀的一点领悟融了进去' },
  { id: 'heisha', name: '黑煞修罗功', icon: '👹', max: 7, minLv: 38, type: 'ranged_aoe',
    atk: { kind: 'burst', base: 20, perLv: 8, cdBase: 4.8, cdPerLv: 0.3, cdMin: 2.8, radBase: 100, radPerLv: 11, range: 9999, vfx: 'shasha' },
    desc: '黑煞教小王子的魔功（V3C299/330）：修炼须入血牢，急功求进便会惹来反噬——发作起来，连教中长辈也只叫他先停功、巩固根基' },
  { id: 'jinshen', name: '禁神术', icon: '🔒', max: 7, minLv: 82, type: 'ranged',
    atk: { kind: 'homing', base: 10, perLv: 4, cd: 3.2, countBase: 1, countPerLv: 0.2, range: 520, life: 2.4, vfx: 'seal', stun: 1.15 },
    desc: '天星双圣严禁外传的秘术（V4C406/V5C644）：一道禁制扣在神识上，锁神不伤身；人还站着，念头动不了' },
  { id: 'lihun', name: '离魂术', icon: '👁️', max: 6, minLv: 82, type: 'ranged',
    atk: { kind: 'homing', base: 11, perLv: 5, cd: 2.2, countBase: 2, countPerLv: 0.34, range: 480, life: 2.0, vfx: 'soul', stun: 0.45 },
    desc: '玄阴经所载的阴术（V5C793）：把对方神魂一点一点往外勾散，人还站着，神已钝了' },
  { id: 'mengyin', name: '梦引术', icon: '💤', max: 6, minLv: 82, type: 'ranged',
    atk: { kind: 'homing', base: 7, perLv: 3, cd: 2.0, countBase: 1, countPerLv: 0.34, range: 500, life: 2.2, vfx: 'dream', stun: 0.55 },
    desc: '玄阴经所载的秘功（V5C657）：施术时脸上青气一闪，一缕引梦之气渡过去，把对方这一段记忆封印、篡改' },
  // 原著 V4C534《援手灭妖》：结丹中期闭关时「刻意修炼玄阴经秘术之一换形诀」—— 结丹期就该会
  { id: 'huanxing', name: '换形诀', icon: '🎭', max: 5, minLv: 56, type: 'passive',
    effect: { armor: 0.05, spd: 0.08 },
    desc: '玄阴经秘术（V4C534）：拉长缩短身体各部、改变肌肤颜色，顶级的改头换面之术；只是术一施开，一身法力只动得七成' },
  // 原著 V8C1351《百脉炼宝诀》：佛魔同源的炼体法，灵界才见（人界大晋佛宗只有金刚诀一脉）。
  { id: 'fansheng', name: '梵圣真魔功', icon: '🕉️', max: 6, minLv: 132, type: 'passive',
    enlighten: true, prereq: 'mingwang',  // 原著：明王诀走到尽头的模样，可由明王诀顿悟进阶
    effect: { armor: 0.06, maxhp: 110, dmg: 0.03 },
    desc: '明王诀、托天魔功、百脉炼宝诀三部合称（V8C1351）：佛魔同体、法体双修，肉身与法力一起压进骨头里' },
  { id: 'shadan', name: '煞丹术', icon: '🔴', max: 5, minLv: 38, type: 'passive',
    effect: { dmg: 0.07, maxhp: 60 },
    desc: '玄阴经里以煞凝丹的秘术（V3C330）：正路走不通时，拿一身煞气硬压出一颗丹来，只有三成把握' },
  { id: 'yuanci', name: '元磁神光', icon: '🧲', max: 7, minLv: 102, type: 'aura',
    atk: { kind: 'field', base: 10, perLv: 8, radBase: 90, radPerLv: 14, slow: 0.62, cdHit: 0.4, vfx: 'magnet' },
    desc: '凌玉灵以元磁神光口诀与元磁山相换（V7C1210）：借元磁山修炼，大成后神光转为灰色，专克五行之宝、五行之术（V7C1263）' },
  { id: 'wuzi', name: '五子同心魔', icon: '🖐️', max: 7, minLv: 82, type: 'passive',
    effect: { crit: 0.05, dmg: 0.05 },
    desc: '阴罗宗乾老魔的五具化身魔子（V6C1002），从乾老魔储物袋中所得黑色玉简上的无名魔经载其修炼之法（V6C1078）：五魔同心，各具元婴初期修为，联手可敌元婴后期' },
  { id: 'xuanyin', name: '玄阴经', icon: '📕', max: 6, minLv: 56, type: 'passive',
    effect: { dmg: 0.06, armor: 0.04 },
    desc: '乱星海顶级魔道功法（V4C519）：玄阴大法一脉的根本，换形诀、梦引术、离魂术等秘术皆载于此经。出手更狠、护体更厚' },

  // ============ 化神期：人界之巅，只待飞升 ============
  { id: 'pojie', name: '破界符', icon: '🌀', max: 7, minLv: 82, type: 'passive',
    effect: { xpMul: 0.05, pickup: 0.25 },
    desc: '玲珑临行所赠的破界符（V6C1120）：能破开空间障壁，黄光一闪、困境自解；握着它，才知道什么叫界外还有界' },

  // ============ Y 版补遗：原著有、此前漏做的人界四门 ============
  // 天眼术 V1C67（长春功五法之一，韩立在七玄门就学会；V1C96/V3C259 又写它能以眼神震慑、迷魂）
  { id: 'tianyan', name: '天眼术', icon: '👁️', max: 5, minLv: 7, type: 'passive',
    effect: { crit: 0.02, xpMul: 0.04 },
    desc: '长春功所附五门基础法术之一（V1C67）：往双目上一施，便能看见修士身上的法力灵光，对方深浅一眼可辨；法力相差悬殊时，一望之下还能震得对方心神失守（V1C96/V3C259）。看得清，出手才准' },
  // 护体剑盾 V3C216–217（青元剑诀中三层神通，筑基期韩立默记练成；V4C438 以飞剑剑气布于盾上）
  { id: 'hutijian', name: '护体剑盾', icon: '🛡️', max: 6, minLv: 42, type: 'aura',
    atk: { kind: 'orbit', base: 10, perLv: 4, rad: 44, countBase: 0, countPerLv: 1, cdHit: 0.45, vfx: 'swordshield' },
    desc: '青元剑诀中三层修成的神通（V3C216–217）：飞剑不必放出，剑气先在身周凝成一面剑盾，防御力堪比初级中阶防御法术，更带剑芒反击——谁敢碰这层盾，剑盾便自行放出一道剑芒（V4C438）' },
  // 阴魔斩 V4C573（玄阴经秘术，元婴期韩立挑来修炼；V5C703/V5C743 黑气漆黑、表面刺目血光）
  { id: 'yinmo', name: '阴魔斩', icon: '🌑', max: 6, minLv: 82, type: 'ranged',
    atk: { kind: 'beam', base: 55, perLv: 20, cd: 3.6, countBase: 1, countPerLv: 0, range: 520, pierceBase: 2, life: 1.4, vfx: 'nether' },
    desc: '玄阴经上挑出来修炼的秘术（V4C573）：与血灵钻异曲同工，把体内一部分精元炼成威力奇大的存在，临阵才一次性放出，无坚不摧；炼到至深可划破空间。韩立也只凝炼了一小片，用一次少一次' },
  // 玄牡化婴大法 V5C657《玄牡化婴大法》/V5C671（辛如音所留玉简）；V7C1186 韩立已在催动其中秘术
  { id: 'xuanmu', name: '玄牡化婴大法', icon: '👶', max: 5, minLv: 82, type: 'passive',
    effect: { maxhp: 90, regen: 0.7 },
    desc: '辛如音临终所留玉简上记的魔道秘功（V5C657/671）：与一气化三清相类的分神养婴之术，可借一缕分神另育第二元婴；韩立参悟多年，直到灵界才真正修成（V7C1186）' }
];

// ---------- 属性（P1-2 神通克制） ----------
// 为什么单列一张表，而不是往每门功法的 atk 里塞一个 attr：
// ① 这张表一眼能读完「哪门克哪路」，改平衡时不用在两百行里翻；
// ② 没登记的功法就是无属性（不吃加成也不吃亏）—— 将来加新功法忘了登记，不会算错。
// 只给**原著有明说**的功法挂属性。克制倍率表在 game.js 的 COUNTER。
window.SKILL_ATTR = {
  // 剑：驱物术、青元剑诀一路的飞剑，对修士最利
  sword: 'jian', jianfen: 'jian', dageng: 'jian', jzhen: 'jian',
  // 火 / 冰：火弹术、三焰扇属火；冰冻术是太南小会八法之一，属冰
  fire: 'huo', sanyan: 'huo', frost: 'bing',
  // 金光罩 / 洞漩金光 / 元磁神光：护体类神通，压得住阴物
  orb: 'guang', tongbao: 'guang', yuanci: 'guang',
  // 符：定神符一抖，金色符光炸开
  nova: 'fu',
  // 阴 / 煞：玄阴经一脉。天都尸火焚的是魂，故归阴
  shayao: 'sha', heisha: 'sha', tiandu: 'yin',
  // 血：血炼神光夺精血，对人最利
  xuelian: 'xue',
  // 血灵钻：原著「专破护体灵光」—— 除了血属性，另给一道破罩加成（wardK）
  xueling: { attr: 'xue', wardK: 2.5 },
  // 神识：惊神刺一脉，克灵体
  qinxian: 'shen', shishen: 'shen', jinshen: 'shen', lihun: 'shen', mengyin: 'shen',
  // 辟邪神雷：韩立专修克制魔功的神雷。雷对魔/煞/阴/血 1.5 倍，是这套系统的头一条
  leishen: 'lei',
  // Y 版补遗：护体剑盾是青元剑诀一脉的剑气凝盾，归剑；阴魔斩是玄阴经秘术，归阴
  hutijian: 'jian', yinmo: 'yin'
};
(function stampSkillAttr() {
  const T = window.SKILL_ATTR || {};
  for (const s of window.SKILLS) {
    const v = T[s.id];
    if (!v) continue;
    const attr = typeof v === 'string' ? v : v.attr;
    s.attr = attr;
    if (s.atk) {
      s.atk.attr = attr;
      if (typeof v === 'object' && v.wardK) s.atk.wardK = v.wardK;
    }
  }
})();

// 境界封顶：一门功法能练到第几层，看人在哪一层
window.realmSkillCap = function (lv) {
  if (lv >= 580) return 13;  // 大罗（仙界篇）
  if (lv >= 520) return 12;  // 太乙（仙界篇）
  if (lv >= 460) return 11;  // 金仙（仙界篇）
  if (lv >= 420) return 10;  // 真仙
  if (lv >= 330) return 9;   // 渡劫
  if (lv >= 260) return 9;   // 大乘
  if (lv >= 200) return 8;   // 合体
  if (lv >= 150) return 8;   // 炼虚
  if (lv >= 112) return 7;   // 化神
  if (lv >= 82) return 6;    // 元婴
  if (lv >= 56) return 5;    // 结丹
  if (lv >= 36) return 4;    // 筑基
  return 3;                  // 炼气
};
window.skillCapById = function (id, lv) {
  const s = window.SKILLS.find(x => x.id === id);
  if (!s) return 0;
  return Math.min(s.max, window.realmSkillCap(lv));
};

// 身上能同时运几门「进攻型」功法：境界越高，能同时运转的越多
// 被动功法不占槽，学会即在身上运转
window.skillSlots = function (lv) {
  if (lv >= 580) return 11;  // 大罗（仙界篇）
  if (lv >= 520) return 10;  // 太乙（仙界篇）
  if (lv >= 460) return 9;   // 金仙（仙界篇）
  if (lv >= 330) return 8;   // 渡劫
  if (lv >= 260) return 7;   // 大乘
  if (lv >= 200) return 7;   // 合体
  if (lv >= 150) return 6;   // 炼虚
  if (lv >= 112) return 5;   // 化神
  if (lv >= 82) return 4;    // 元婴
  if (lv >= 56) return 3;    // 结丹
  if (lv >= 36) return 2;    // 筑基
  return 1;                  // 炼气：只运得动一门
};
window.skillById = function (id) { return window.SKILLS.find(x => x.id === id) || null; };window.isPassiveSkill = function (id) {
  const s = window.skillById(id);
  return !!(s && s.type === 'passive');
};

// ---------- 射程模型：100px → 内切屏幕的椭圆 ----------
// 旧做法是每门功法写死 range 360~640，全部超过屏幕半宽 240 —— 等于一直在打屏幕外的目标。
// 现在改成一条曲线：起步横半轴 100，满进度正好内切屏幕四边，任何方向都不出屏。
//
// 为什么是椭圆不是圆：视口 480×864，玩家居中，横向只剩 240、纵向有 432。
// 用圆（上限 240）会让屏幕上下边缘 432px 处的怪「看得见打不着」，纵向白白浪费一半。
// 椭圆形状恒定，只缩放一个参数，纵半轴 = 横半轴 × (H/W)，所以换设备比例也不会变形。
window.rangeModel = {
  A0: 100,                                    // 起步横半轴（用户定的 100px）
  BANDS: [36, 56, 82, 112, 200, 260, 460],    // 进入下一大境界的最低等级
  MAX_IDX: 7,
  realmIdx(lv) {                              // 0 炼气 … 7 金仙
    let i = 0;
    for (const b of this.BANDS) { if (lv >= b) i++; else break; }
    return i;
  },
  // 进度 t：境界占大头，功法层数在境界之上再补最多 45%。
  // 为什么功法不能独占：功法 max 只有 5~7 层，一局却跨 8 个大境界。
  // 让层数单独决定进度，炼气期把驱物术练满就顶到全屏，后面七个境界没有成长可给了。
  t(lv, max, realmIdx) {
    const r = Math.min(this.MAX_IDX, Math.max(0, realmIdx || 0));
    const baseR = Math.pow(r / this.MAX_IDX, 0.6);   // 指数 0.6：前期涨得快，别让前期太苦
    const sk = Math.min(1, Math.max(0, (lv || 0) / Math.max(1, max || 6)));
    return Math.min(1, baseR + (1 - baseR) * sk * 0.45);
  },
  // 返回椭圆两轴。hw/hh 是屏幕半宽/半高，也是硬上限 —— 屏幕装不下的不硬塞。
  // k 是射程类被动的乘数（祭炼/顿悟），作用在进度上而不是像素上；
  // 进度已经到 1 时它自然归零，收益递减到 0 —— 这是「不超出屏幕」的必然代价。
  axes(lv, max, realmIdx, hw, hh, k) {
    const W2 = hw || 240, H2 = hh || 432;
    let t = this.t(lv, max, realmIdx) * (k || 1);
    t = Math.min(1, Math.max(0, t));
    const ax = Math.min(W2, this.A0 + (W2 - this.A0) * Math.pow(t, 0.75));
    return { ax, ay: Math.min(H2, ax * (H2 / W2)) };
  }
};

// 进攻参数换算：数值由「层数」决定，练熟练层是真能变强的
window.skillAtk = {
  dmg(a, lv) { return (a.base || 0) + (a.perLv || 0) * lv; },
  count(a, lv) { return Math.max(1, Math.floor((a.countBase == null ? 1 : a.countBase) + (a.countPerLv || 0) * lv)); },
  pierce(a, lv) { return Math.max(1, Math.floor((a.pierceBase == null ? 1 : a.pierceBase) + (a.piercePerLv || 0) * lv)); },
  rad(a, lv) { return a.rad != null ? a.rad : ((a.radBase || 60) + (a.radPerLv || 0) * lv); },
  cd(a, lv) {
    if (a.cdBase != null) return Math.max(a.cdMin == null ? 0.3 : a.cdMin, a.cdBase - (a.cdPerLv || 0) * lv);
    return a.cd || 1;
  }
};
