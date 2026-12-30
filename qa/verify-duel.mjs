// 对决节奏回归闸门（第129轮 P1 + 第130轮 P2 小怪红招 + 第131轮 P2余下/P3 + 第132轮 P4 三轮导演 + 第133轮 P4 收尾 + 第134轮 大衍自动应对 + 第135轮 红闪蓝弹黑躲 / 慢动作反应窗 / 连按惩罚与武技硬挡 + 第136轮 转正默认开启 + 第137轮 敌人战斗逻辑与积极性 + 第138轮 小怪不轮换（近战一拥而上 / 远程外围游弋）· ?duel=1 灰度）
//
// 验的东西（与 js/duel.js 数据层配套的 runtime 接线）：
//   招生：Boss / 精英 / 同场强敌生成时挂上四色标记（b.duel.colors 与 kit.skills 同下标）；红牌小怪挂 e.duelRed
//   表现：红 / 黑招前摇 ≥0.8s、红圈 + 屏边泛红 + 右侧「闪」圈、读条清零闪身 CD 一次、招名标「必杀 / 全力」
//   判定：parryResolve 对红 / 黑直接失效；第135轮按影之刃零校正 ——
//         红招唯一解 = 闪身看破（鬼步绕后 + 反击 + 破绽 5.0s + 削罩 36% + 回煞 26 + 引气 2.5% + 锋芒 2.4s + 闪 CD 清零）；
//         蓝招主解 = 点按弹反（反震 ×1.5 + 破绽 3.8s + 削罩 28% + 回煞 30 + 引气 3.5% + 锋芒 2.0s + 鬼步反击 + 清场断招）；
//         蓝长按 = 架势硬挡（免伤 · 煞气 -35% · 硬直 0.30s）；蓝闪 = 纯免伤 0 收益；
//         黑招 = 只能闪（纯免伤 0 收益）；硬防 = 煞气清零 + 破防（点按 1.5s / 长按 2.5s）；
//         失手（红举防 / 空闪 0.80s）= ×2.0 封顶 75% 气血 + 煞气 -30% + 硬直 0.70s；破防受击 ×1.8 且禁弹反 / 禁看破
//   P2：TRASH_RED 名单里的 10 个前摇兵种（cast / dash / charge）读条 0.86s 后落地红招
//       （红弹 26% / 红突进 28% / 红冲撞 30% 气血）；红令牌全场同时只允许 1 个红 / 黑读条 + 全局间隔 3.2–5.0s；
//   P2 余下：连段模板（lead 白 → coda 蓝 / 红，一套一套打）、黑光不排队独立起手、
//       二阶段换牌（第一条白→蓝 / 第一条蓝→红）、弹反蓝削罩 18%、出蓝扣罩 4% / 出黑扣罩 10%、
//       第138轮起小怪不轮换：近战一起压上碰撞（+ 白招突刺），远程（art.t=cast）在 195±45px 环带游弋放远程招
//   P3：白招自动侧身（只认白；红 / 蓝 / 黑永不自动；纯走路不给无敌帧 / 不占闪身 CD；有输入立刻让位）
//   P4：三轮导演（仅 ?duel=1 的 combat 图、单机）：R1 试手 3 小怪 + 1 精英（elites[0]）→ 清场 1.2s →
//       R2 加压 4 小怪 + 1 精英（elites[1]；无则同精英 ×1.15）→ 清场 1.2s → 静场 2s「妖气逼近」→
//       R3 首领（主 Boss：HP ×1.7、普通招 ×0.45；红 / 黑按玩家气血另算）；Boss 战每 8–10s 补 1–2 只小怪（同屏上限 4）；
//       轮次签 #duelRound；回合清场补发经验 + 灵石；extraBoss 续战照旧（标「续战」）；spawnDirector / bossAt 旧时钟让位
//   第133轮（P4 收尾）：逐图三轮血量调平（DUEL.ROUND.tune[id] = { r1, r2, boss } 分别乘 小怪 / 精英 / 主 Boss，实测落在目标带）；
//       coBoss 同场强敌在导演图压到 ≤1 只（zhuimo / xisha）；bsubTick 中段字幕改事件驱动（R1 开打 / R1 清场 / R2 开打 /
//       R2 清场 / 首领开打 / 二阶段，跟导演节拍走，不再 9/30/58/90s 死点）；三关试炼限时线对导演图 ×1.1
//   第134轮（大衍挂机自动应对）：挂着大衍时 —— 红 / 黑落在身上前自动闪身（走看破）；蓝自动点按弹反；收益按 DUEL.NUM.auto.rewardMul = 1/5
//       折算（破绽时长 / 削罩 / 回煞 / 反震 / 引气 / 锋芒 ×0.2；清场荡清、Boss 断招破绽、法宝特效这些一次性大收益自动不触发）；
//       闪身仍吃 2.5s 冷却、弹反仍吃载体 tap 与状态机（冷却 / CD 没好照常吃招）；挂机走位不再绕开红 / 蓝弹（白弹照旧绕开）；手动模式零变化
//   第135轮（按影之刃零校正 · 高风险高收益，?duel=1）：红闪看破 / 蓝弹反 / 黑闪躲，三者失手代价拉大——
//       看破 / 弹反的成功收益与挂机折算全读 DUEL.NUM.counter（红 dodge / 蓝 parry）；挂机红看破 ×1/5 仍不鬼步不反击、蓝自动弹反 ×1/5；
//       黑自动闪身 = 纯免伤 0 收益；失手 ×2.0 封顶 75% 气血 + 煞气 -30% + 硬直 0.70s；破防受击 ×1.8 / 禁弹反 / 禁看破
//   第135轮 135-B（命中前慢动作反应窗）：红 / 蓝 / 黑招式「将要命中主角」前 lead 0.28s（游戏内）→ 全局流速 k=0.40；
//       真实最多 0.75s、冷却 1.5s、同一发攻击实例只触发一次（_slowDone）；挂机 / 联机 / 非战斗态 / 白招不触发；
//       只挂 rAF tickFrame（__FR.tickFrames 不受影响）；#duelSlow 暗角 + 下沿提示条（红 · 只能闪 / 蓝 · 弹反 / 黑 · 全力 · 闪）
//   第135轮 135-C（调平）：连按惩罚（上一次按「护」后 0.40s 内再按 → 本次点按窗口缩成 1/3，按早即掉进架势硬挡 / 失手）；
//       黑光「特定武技可硬挡」（装着护体剑盾 / 不朽金云 → 硬防不再清零煞气，只扣 50%，破防 0.6s / 1.0s；入门金光罩不算）；
//       22 图三轮时长复核仍落在 133 轮目标带（无额外调平改动）；挂机 ×1/5 复核不变
//   第136轮 转正：正式页面默认开启（不带任何后缀即决斗节奏）；?duel=0 回退旧节奏；QA 闸门统一带 ?test=1 —— 除显式 ?duel=1 外按旧节奏基线跑（守住 43 闸）。
//   第137轮 敌人战斗逻辑与积极性（影之刃零）：白招突刺 / Boss·精英压力值 heat / 变招复读。
//   第138轮 小怪不轮换：取消进攻名额与观战轮换 —— 近战一起积极压上碰撞玩家，远程在外围环带游弋放远程招；
//       放招逻辑仍沿用第137轮（红牌红招令牌 + 全局间隔 / 白招突刺 / heat / 复读）。
//   守门：?duel=0 或 ?test=1（未显式 ?duel=1）时全部关掉，旧节奏与在册 43 闸零影响（对照组实机验证）
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import fs from 'node:fs';

const req = createRequire('C:/Users/92997/.workbuddy/binaries/node/workspace/');
const { chromium } = req('playwright');
const here = dirname(fileURLToPath(import.meta.url));
const root = dirname(here);

let pass = 0, fail = 0;
const bad = [];
function ok(cond, msg, extra) {
  if (cond) { pass++; console.log('  ✓ ' + msg); return true; }
  fail++; bad.push(msg + (extra !== undefined ? '  → ' + JSON.stringify(extra) : ''));
  console.log('  ✗ ' + msg + (extra !== undefined ? '  → ' + JSON.stringify(extra) : ''));
  return false;
}
const near = (a, b, eps) => Math.abs(a - b) <= (eps == null ? 0.6 : eps);

const html = fs.readFileSync(join(root, 'index.html'), 'utf8');
const game = fs.readFileSync(join(root, 'js/game.js'), 'utf8');
const css = fs.readFileSync(join(root, 'css/style.css'), 'utf8');

console.log('== 静态守门 ==');
const iDuel = html.indexOf('js/duel.js'),
      iGame = html.indexOf('js/game.js');
ok(iDuel > 0 && iGame > 0 && iDuel < iGame, 'index.html：js/duel.js 在 js/game.js 之前加载', { iDuel, iGame });
ok(/const DUEL_FLAG = !\/\[\?&\]duel=0\/\.test\(location\.search\) && \(\/\[\?&\]duel=1\/\.test\(location\.search\) \|\| !\/\[\?&\]test=1\/\.test\(location\.search\)\);/.test(game),
  '第136轮 转正：DUEL_FLAG 默认开启（正式页面不带后缀即开）——?duel=0 回退 / ?duel=1 强制开 / ?test=1 闸门基线走旧节奏');
ok(/function duelOn\(\) \{ return !!\(DUEL_FLAG && window\.DUEL\); \}/.test(game), 'game.js：duelOn() 作为唯一总闸');
const prFn = (game.match(/function parryResolve\(dmg, skLike, src\)\s*\{[\s\S]*?\n  \}\n/) || [''])[0];
ok(/if \(duelOn\(\) && duelDanger\(duelHitColor\(skLike, src\)\)\) return null;/.test(prFn), 'parryResolve：红 / 黑招直接判不了（不可弹）');
ok(/if \(duelOn\(\) && wasIv && !guarding && \(G\.time - \(G\.dashAt == null \? -99 : G\.dashAt\)\) <= DASH_IV \+ 0\.02\)/.test(game) &&
   /if \(_dcol === 'red' && !\(\(G\.duelBreakT \|\| 0\) > 0\)\) \{ duelKanpo\(src, 'red'\); return; \}/.test(game) &&
   /function duelKanpo\(src, col\)/.test(game),
  '第135轮：闪身无敌帧内只有红招走看破（duelKanpo(src,\'red\')）；蓝闪 / 黑闪纯免伤');
ok(/function duelKanpoStep\(src, backOff\)/.test(game) && /function duelRiposte\(src, C, label\)/.test(game) && /duelKanpoStep\(src, C\.backOff\)/.test(game) && /duelRiposte\(src, C, '看破反击'\)/.test(game),
  '第135轮：鬼步 = 绕后（duelKanpoStep）+ 反击一刀（duelRiposte）');
ok(/const _CJ = \(duelOn\(\) && _dcol === 'blue' && window\.DUEL\.NUM\.counter && window\.DUEL\.NUM\.counter\.blue\)/.test(game) && /_CJ\.counterMul/.test(game) &&
   /\(\(_CJ && _CJ\.wardCut\) \|\| _N\.parry\.wardCut\) \* _ak/.test(game) && /\(_CJ && _CJ\.shaBack\)/.test(game) && /\(_CJ && _CJ\.healPct\)/.test(game) && /_CJ && _CJ\.edgeSec/.test(game),
  '第135轮：蓝招弹反收益读 DUEL.NUM.counter.blue.parry（反震 ×1.5 / 削罩 28% / 破绽 3.8s / 回煞 30 / 引气 3.5% / 锋芒 2.0s）');
ok(/duelRiposte\(pr\.src, _CJ, '反击'\)/.test(game) && /if \(!_auto && _CJ && pr\.src && pr\.src\.hp != null/.test(game),
  '第135轮：蓝招弹反成功 → 鬼步绕后 + 反击一刀（手动；挂机不触发）');
ok(/硬防 · 杀气尽散/.test(game) && /破防 · 全力/.test(game) && /blackBreakSec/.test(game) && /blackHoldBreakSec/.test(game) && /G\.duelBreakT = Math\.max\(G\.duelBreakT \|\| 0, _bs\)/.test(game),
  '第135轮：黑光硬防（完美格挡 1.5s / 长按护 2.5s）→ 煞气清零 + 破防');
ok(/失手 · 红不可挡/.test(game) && /失手 · 吃重/.test(game) && /taken = Math\.min\(taken \* \(MT\.dmgMul \|\| 2\.0\), p\.maxhp \* \(MT\.capPct \|\| 0\.75\)\)/.test(game) &&
   /G\.duelStunT = Math\.max\(G\.duelStunT \|\| 0, MT\.stun \|\| 0\.70\)/.test(game),
  '第135轮：失手（红招举防 / 空闪）→ 伤害 ×2.0 封顶 75% + 煞气 -30% + 硬直 0.70s');
ok(/硬挡 · 煞气 -/.test(game) && /_MT\.holdShaPct \|\| 0\.35/.test(game) && /_MT\.holdStun \|\| 0\.30/.test(game),
  '第135轮：蓝招架势硬挡（长按 / 按早）→ 免伤 + 煞气 -35% + 硬直 0.30s');
ok(/破防期间受击 ×1\.8/.test(game) && /MT\.breakDmgMul \|\| 1\.8/.test(game) && /破防 · 不能弹反/.test(game) && /硬直中/.test(game) &&
   /if \(\(G\.duelStunT \|\| 0\) > 0\) \{ spawnText\(p\.x, p\.y - 34, '硬直中'/.test(game),
  '第135轮：破防状态（受击 ×1.8 / 禁弹反 / 失手硬直禁闪）');
const ueFn = (game.match(/function updateEnemies\(dt\)\s*\{[\s\S]*?\n  \}\n/) || [''])[0];
const ukFn = (game.match(/function updateBossKit\(b, kit, dt\)\s*\{[\s\S]*?\n  \}\n/) || [''])[0];
const sbFn = (game.match(/function duelSeqBegin\(b, st, idx\)\s*\{[\s\S]*?\n  \}\n/) || [''])[0];
const suFn = (game.match(/function duelBossKitUpdate\(b, kit, dt\)\s*\{[\s\S]*?\n  \}\n/) || [''])[0];
ok(/_duelSeq = duelOn\(\) && b\.duel/.test(ukFn) && /if \(_duelSeq\) \{ duelBossKitUpdate\(b, kit, dt\); return; \}/.test(ukFn) && /if \(_duelSeq\) duelSeqAdvance\(b\);/.test(ukFn),
  'P2 余下：updateBossKit 在对决模式切到连段模板状态机（非对决保留旧随机冷却路径）');
ok(/if \(_dred\) tele = Math\.max\(tele, N\.red\.teleMin\);/.test(sbFn) && /else if \(_dblue\) tele = Math\.max\(tele, N\.blue\.teleMin\);/.test(sbFn),
  'P2 余下：红 / 黑招前摇底线 0.8s、蓝招底线 0.55s（duelSeqBegin）');
ok(/if \(_dred\) \{[\s\S]*?G\.dashCd = 0;/.test(sbFn) && /const _tcol = _dred \? \(_dcol === 'black' \? '#b878ff' : '#ff3524'\) : \(_dblue \? '#5ea8ff' : '#ff7a52'\);/.test(sbFn),
  'P2 余下：红 / 黑读条清零闪身 CD；红圈 / 紫黑圈 / 蓝圈三色区分');
ok(/if \(_dred && duelRedBlocked\(\)\) \{ st\.t = 0\.2; return false; \}/.test(sbFn) && /if \(t\.color === 'red' && duelRedBlocked\(\)\) continue;/.test(suFn),
  'P2 余下：红令牌既压红尾套选择，也在末段起手前再验一次（不被别的红招抢令牌）');
ok(/st\.steps = \(pick\.lead \|\| \[\]\)\.concat\(\[pick\.coda\]\);/.test(suFn) && /st\.blackCd = U\.rand\(SQ\.blackCd\.min, SQ\.blackCd\.max\)/.test(suFn),
  'P2 余下：连段模板 = lead + coda；黑光不排队独立起手（blackCd 独立计时）');
ok(/const _p2 = !!\(b\.phase2 && b\.duel\._p2\);/.test(suFn) && /function duelColorsOf\(b\)/.test(game) && /phase2Marks\(out, skills\)/.test(fs.readFileSync(join(root, 'js/duel.js'), 'utf8')),
  'P2 余下：二阶段换牌（b.phase2 → b.duel._p2 的颜色与模板）');
ok(/const _wc = \(\(_CJ && _CJ\.wardCut\) \|\| _N\.parry\.wardCut\) \* _ak;[\s\S]{0,160}duelWardCut\(pr\.src, _wc, _N\.break\.stun\)/.test(game) && /_col === 'black' \? _N\.black\.wardCost : _N\.blue\.wardCost/.test(game),
  'P2 余下：弹反蓝招削罩（第135轮 28%）；敌人出蓝 / 黑自扣罩 4% / 10%');
ok(/function duelRangedOrbit\(e, p, dt\)/.test(game) && /function trashCastWhite\(e, p, dt, PR\)/.test(game) &&
   /const _dRanged = _duelOn && !e\.kit && !e\.coBoss && !e\.elite && isRangedTrash\(e\.type\);/.test(ueFn) &&
   /duelRangedOrbit\(e, p, dt\);/.test(ueFn) && /trashCastWhite\(e, p, dt, PR\);/.test(ueFn),
  '第138轮：小怪分职 —— 近战一起压上（碰撞 + 白招突刺），远程（isRangedTrash）外围环带游弋放招');
ok(!/duelAssignSlots/.test(game) && !/duelSlotConsumed/.test(game) && !/e\._slot\b/.test(game) && !/_duelSlots/.test(game),
  '第138轮：进攻名额轮换彻底移除（无 duelAssignSlots / duelSlotConsumed / _slot）');
ok(/function duelWhiteThreats\(p\)/.test(game) && /function duelSideStep\(p, dt, idleInput\)/.test(game) && /const _sd = duelSideStep\(p, dt, dx === 0 && dy === 0\);/.test(game),
  'P3：白招自动侧身（duelWhiteThreats 只认白 + duelSideStep 接管无输入时的一小步）');
ok(/if \(b\.dcol && b\.dcol !== 'white'\) continue;/.test(game) && /_sideMul > 0 \? _sideMul : 1/.test(game),
  'P3：非白弹幕不进自动侧身列表；侧身是纯移动（不改闪身 / 无敌帧）');
ok(/if \(duelOn\(\) && _col\) \{[\s\S]*?b2\.dcol = _col;/.test(game), 'castBossSkill：红 / 黑招新生的弹幕 / 地面招式 / 持续区打 dcol 标签');
ok(/id="duelDodge"/.test(html) && /id="duelRedEdge"/.test(html), 'index.html：含「闪」圈按钮与屏边泛红层');
ok(/\.duel-dodge\.on \{ display: flex;/.test(css) && /#duelRedEdge\.on \{ opacity: 1;/.test(css), 'style.css：闪圈 / 屏边泛红只在 .on 时出现');
ok(/<script src="js\/duel\.js\?v=/.test(html), 'index.html：duel.js 走版本号缓存（?v=）');

ok(/function duelTrashRedStart\(e\)/.test(game) && /function duelRedBlocked\(\) \{ return !!duelRedTell\(\) \|\| \(G\._duelTrashGapAt \|\| 0\) > G\.time; \}/.test(game),
  'P2：小怪红招起手走 duelTrashRedStart + 红令牌 duelRedBlocked（红圈或全局间隔）');
ok(/window\.DUEL\.trashColor\(type\) === 'red'/.test(game) && /e\.duelRed = true; e\.redPhase = ''; e\.redKind = _at;/.test(game),
  'P2：makeEnemy 只给 TRASH_RED 名单里带前摇（cast / dash / charge）的兵种挂红牌');
ok(/if \(e\.duelRed && e\.redPhase\) \{/.test(ueFn) && /if \(e\.duelRed && !e\.kit\) \{/.test(ueFn) && /trashCastWhite\(e, p, dt, PR\);/.test(ueFn) && /if \(!\(art && art\.t === 'cast' && !e\.duelRed\)\) return;/.test(game),
  'P2：updateEnemies 接入红招状态机 / 冷却起手 / 红牌 cast 小怪不再打白弹');
ok(/if \(!e\._redHit\) \{/.test(ueFn) && /hitPlayer\(e\._dashDmg \|\| e\.dmg, \{ n: \(e\.art && e\.art\.n\) \|\| '', dcol: 'red' \}, e\);/.test(ueFn),
  'P2：红突进 / 红冲撞单次命中（_redHit 防同一次冲刺连击）并带 dcol=red');
ok(/duelRedBlocked\(\)/.test(sbFn) && /duelRedBlocked\(\)/.test(suFn) && /if \(_dred && duelRedBlocked\(\)\) \{ st\.t = 0\.2; return false; \}/.test(sbFn),
  'P2：Boss / 精英红招也受红令牌约束（不与小怪红招叠红）');
ok(/bb\.dcol === 'red' \|\| bb\.dcol === 'black'/.test(game) && /if \(e\.duelRed && e\.redPhase === 'wind'\) \{/.test(game),
  'P2：红招弹体呼吸红晕 + 红牌小怪读条脚下红环');
const duelSrc = fs.readFileSync(join(root, 'js/duel.js'), 'utf8');
ok(/const VERSION = 'duel-20261229L';/.test(duelSrc) && /const TRASH = \{/.test(duelSrc) && /const AUTO = \{/.test(duelSrc) && /const ROUND = \{/.test(duelSrc) && /phase2Marks: phase2Marks/.test(duelSrc),
  'js/duel.js：VERSION = duel-20261229L，含 TRASH 小怪红招 / AUTO 自动侧身 / ROUND 三轮导演 / phase2Marks 换牌参数');
ok(/counter: \{[\s\S]*?riposteAtkMul: 3\.0[\s\S]*?counterMul: 1\.5[\s\S]*?mistime: \{[\s\S]*?dmgMul: 2\.0,[\s\S]*?capPct: 0\.75,[\s\S]*?shaPct: 0\.30,[\s\S]*?stun: 0\.70,/.test(duelSrc) &&
   /out\.violations\.push\('counter:red'\)/.test(duelSrc) && /out\.violations\.push\('counter:blue'\)/.test(duelSrc) && /out\.violations\.push\('mistime'\)/.test(duelSrc),
  '第135轮：DUEL.NUM.counter（红看破 / 蓝弹反 高风险高收益）+ NUM.mistime（×2.0 封顶 75% / 煞气 -30% / 硬直 0.70）+ audit 校验');
ok(/function duelDirectorOn\(m\)/.test(game) && /function duelTick\(dt\)/.test(game) && /function duelDirSpawnRound\(n\)/.test(game) && /function renderDuelRound\(\)/.test(game),
  'P4：三轮导演（duelDirectorOn / duelTick / duelDirSpawnRound / renderDuelRound）');
ok(/const ROUND = \{[\s\S]*?first:  \{ label: '试手', mobs: 3, elite: 0, buffer: 1\.2, stones: 6 \}[\s\S]*?second: \{ label: '加压', mobs: 4, elite: 1, buffer: 1\.2, r2EliteMul: 1\.15, stones: 10 \}[\s\S]*?warn:   \{ label: '首领', sec: 2\.0 \}/.test(duelSrc) &&
   /boss:   \{ label: '首领', addEvery: \{ min: 8\.0, max: 10\.0 \}, addCount: \{ min: 1, max: 2 \}, addCap: 4, addFirst: 6\.0 \}/.test(duelSrc),
  'P4：DUEL.ROUND 数值（R1 3+1 / R2 4+1 / 缓冲 1.2s / 静场 2s / 补怪 8–10s 1–2 只上限 4）');
const sdFn = (game.match(/function spawnDirector\(dt\)\s*\{[\s\S]*?\n  \}\n/) || [''])[0];
ok(/if \(G\.duel && G\.duel\.on\) return;/.test(sdFn), 'P4：spawnDirector 在导演接管时整段让位（不再按时间刷怪 / 定时精英）');
ok(/&& !\(G\.duel && G\.duel\.on\)\) \{/.test(game) && /if \(duelOn\(\)\) duelTick\(dt\);/.test(game) && /G\.duel = null; renderDuelRound\(\);/.test(game),
  'P4：旧 bossAt 出场块让位；update 尾部挂 duelTick；resetRun 清 G.duel 与轮次签');
ok(/function spawnElite\(idx, hpMul, dmgMul, at\)/.test(game) && /const hpK = k \* \(hpMul == null \? 1 : hpMul\);/.test(game) && /const dmgK = k \* \(dmgMul == null \? 1 : dmgMul\);/.test(game),
  'P4：spawnElite 支持倍率 / 落点可选参数（旧调用不传参 = 数值不变）');
const sbfFn = (game.match(/function spawnBossFrom\(cfg, isExtra, role, noSub\)\s*\{[\s\S]*?\n  \}\n/) || [''])[0];
ok(/const _duelDir = duelDirectorOn\(\);/.test(sbfFn) && /_dN \? _dN\.hp\.boss \* duelTuneHp\(3\) : 1/.test(sbfFn) && /_dN \? _dN\.dmg\.boss : 1/.test(sbfFn),
  'P4：R3 首领数值（HP ×1.7 / 普通招 ×0.45 走 DUEL.NUM.hp.boss / dmg.boss）');
ok(/id="duelRound"/.test(html) && /#duelRound\.on \{ display: inline-flex;/.test(css) && /const elDuelRound = document\.getElementById\('duelRound'\);/.test(game),
  'P4：轮次签 #duelRound（顶栏小签 DOM / CSS .on / elDuelRound 引用）');
// —— 第133轮：P4 收尾（逐图调平 / coBoss ≤1 / 字幕事件驱动 / 试炼 par ×1.1）——
ok(/function duelTuneHp\(round\)/.test(game) && /N\.hp\.trash \* tk/.test(game) && /N\.hp\.elite \* duelTuneHp\(n\) \* em/.test(game) && /_dN \? _dN\.hp\.boss \* duelTuneHp\(3\) : 1/.test(sbfFn),
  '第133轮：逐图三轮血量调平接线（duelTuneHp(r1/r2/boss) 分别乘进 小怪 / 精英 / 主 Boss）');
ok(/if \(list && list\.length > 1 && duelDirectorOn\(\)\) list = list\.slice\(0, 1\);/.test(game),
  '第133轮：coBoss 同场强敌在导演图压到 ≤1 只（zhuimo / xisha 各 2 只 → 1 只）');
ok(/function bsubDuelMidWant\(\)/.test(game) && /if \(duelDirectorOn\(\) && G\.duel && G\.duel\.on\) \{[\s\S]*?st\.midN = nm \+ 1;[\s\S]*?battleSub\('mid'\);/.test(game),
  '第133轮：bsubTick 在导演图改事件驱动中段字幕（bsubDuelMidWant 六个节点；旧 9/30/58/90s 只留非导演图）');
const trialsSrc = fs.readFileSync(join(root, 'js/trials.js'), 'utf8');
ok(/window\.duelDirectorOn = duelDirectorOn;/.test(game) && /if \(window\.duelDirectorOn && window\.duelDirectorOn\(m\)\) par = Math\.round\(par \* 1\.1\);/.test(trialsSrc),
  '第133轮：三关试炼限时线对导演图 ×1.1（trials.js 复用 window.duelDirectorOn 同口径）');
ok(/for \(const id in ROUND\.tune\)/.test(duelSrc) && /out\.violations\.push\('tune:' \+ id \+ ':' \+ k\)/.test(duelSrc) && /tune: \{[\s\S]*?houshan: \{ r1: [\d.]+, r2: [\d.]+, boss: [\d.]+ \}/.test(duelSrc),
  '第133轮：DUEL.ROUND.tune 逐图调平表 + audit 校验（倍率 0.15–4，防 0 / 负数 / NaN）');
// —— 第134轮：大衍挂机自动应对（红 / 蓝 / 黑 → 自动闪身看破 / 自动弹反，收益 ×1/5）——
ok(/auto: \{ rewardMul: 0\.2 \}/.test(duelSrc) && /out\.violations\.push\('auto:rewardMul'\)/.test(duelSrc) && /NUM\.auto/.test(duelSrc),
  '第134轮：DUEL.NUM.auto.rewardMul = 0.2（1/5）+ audit 校验（0 < rewardMul ≤ 1）');
ok(/function duelAutoK\(\)/.test(game) && /\(duelOn\(\) && G\.autoOn && A && typeof A\.rewardMul === 'number'/.test(game) &&
   /const _ak = duelAutoK\(\);/.test(game) && /C\.vulnSec \* _ak/.test(game) && /C\.wardCut \* _ak/.test(game) && /C\.shaBack \* _ak/.test(game),
  '第134轮：看破收益按 duelAutoK() 折算（破绽时长 / 削罩 / 回煞 / 引气 / 锋芒 ×1/5）');
ok(/\/\/ 对决 · 大衍自动应对（第134轮 · 仅 duelOn\(\) 且开着挂机）/.test(game) && /G\.parry\.state = 'arming'; G\.parry\.pressT = G\.time; G\.parry\.autoTap = 1;/.test(game) &&
   /if \(\(G\.dashCd \|\| 0\) <= 0 && dashPlayer\(\)\) wasIv = p\.iv > 0;/.test(game),
  '第134轮：hitPlayer 红 / 黑 → 自动闪身（走看破）、蓝 → 自动点按弹反（?duel=1 + 挂机才触发）');
ok(/_ak = _auto \? duelAutoK\(\) : 1/.test(game) && /byDmg, byHp\) \* mul \* _ak \* \(_CJ \? \(_CJ\.counterMul \|\| 1\) : 1\)/.test(game) &&
   /\(\(_CJ && _CJ\.wardCut\) \|\| _N\.parry\.wardCut\) \* _ak/.test(game) && /\(\(_CJ && _CJ\.vulnSec\) \|\| J\.vulnSec\) \* _ak/.test(game) &&
   /\(_CJ && _CJ\.shaBack\) \|\| J\.shaBack \|\| 18/.test(game) && /healPct \* \(1 \+ \(chain - 1\) \* 0\.4\) \* _ak/.test(game) && /_edgeSec \* _ak/.test(game),
  '第134轮：自动弹反数值收益 ×1/5（反震 / 削罩 / 破绽 / 回煞 / 引气 / 锋芒）');
ok(/const blast = auto \? \{ kills: 0, wiped: 0, R: 0 \} : parryBlast\(\);/.test(game) && /if \(!_auto && pr\.src && pr\.src\.plan && pr\.src\.planRule\)/.test(game) && /if \(!_auto && pr\.special\) applyParrySpecial/.test(game),
  '第134轮：自动弹反不触发一次性大收益（清场荡清 / Boss 断招破绽 / 法宝特效只留给手动）');
ok(/function autoDuelThreats\(p\)/.test(game) && /const th = autoDuelThreats\(p\);/.test(game) && /dcol: b\.dcol \|\| ''/.test(game) && /col === 'blue' && canParry\) continue;/.test(game),
  '第134轮：挂机走位放行红 / 蓝 / 黑弹幕（闪身可用时红黑不绕路、能弹反时蓝不绕路），白弹照旧绕开');
// —— 第135轮 135-B：命中前慢动作反应窗（红 / 蓝 / 黑 · k=0.40 · maxReal 0.75s · 冷却 1.5s）——
const audioSrc = fs.readFileSync(join(root, 'js/audio.js'), 'utf8');
ok(/slow: \{ lead: 0\.28, k: 0\.40, maxReal: 0\.75, cd: 1\.5 \}/.test(duelSrc) && /out\.violations\.push\('slow'\)/.test(duelSrc) &&
   /slowHint: '红 · 只能闪'/.test(duelSrc) && /slowHint: '蓝 · 弹反'/.test(duelSrc) && /slowHint: '黑 · 全力 · 闪'/.test(duelSrc),
  '第135轮 135-B：DUEL.NUM.slow（lead 0.28 / k 0.40 / maxReal 0.75 / cd 1.5）+ 三色 slowHint + audit 校验');
ok(/function duelSlowCfg\(\)/.test(game) && /function duelSlowScan\(S\)/.test(game) && /function duelSlowTick\(rawDt\)/.test(game) && /function duelSlowK\(\)/.test(game),
  '第135轮 135-B：duelSlowCfg / duelSlowScan / duelSlowTick / duelSlowK（威胁扫描 → 触发 → 倒计时）');
ok(/const _slowK = duelSlowTick\(rawDt\);/.test(game) && /if \(G\.state === 'play'\) update\(dt \* \(G\.ts \|\| 1\) \* _slowK\);/.test(game) &&
   /tickFrames\(n, dt\) \{\s*const k = n \|\| 1, d = dt \|\| 0\.05;\s*for \(let i = 0; i < k; i\+\+\) \{\s*if \(G\.state === 'play'\) update\(d\);/.test(game),
  '第135轮 135-B：只挂 tickFrame（update(dt × ts × slowK)）；__FR.tickFrames 直接 update(d) 不受慢动作影响');
ok(/if \(s\.hold <= 0 && s\.cd <= 0 && G\.state === 'play' && !G\.autoOn && !G\.coopRole\)/.test(game) && /if \(hit\.inst\) hit\.inst\._slowDone = true;/.test(game) &&
   /s\.hold = Math\.max\(0\.05, S\.maxReal \|\| 0\.75\);/.test(game) && /s\.cd = Math\.max\(s\.hold, S\.cd \|\| 1\.5\);/.test(game),
  '第135轮 135-B：触发闸（play 且非挂机非联机）+ 同一发实例只触发一次（_slowDone）+ 0.75s / 冷却 1.5s');
ok(/b\._slowDone = false;/.test(game) && /e\._slowDone = false;/.test(game) && /if \(inst && inst\._slowDone\) return;/.test(game),
  '第135轮 135-B：每次 Boss 彩色冲撞 / 小怪红突进起手重置 _slowDone（下一次还能触发）');
ok(/e\.redPhase === 'dash' && e\._dashCol/.test(game) && /e\.dashing > 0 && e\._dashCol/.test(game) && /for \(const h of \(G\.hazards \|\| \[\]\)\)/.test(game) && /h\.age \|\| 0\) > 0\.14/.test(game),
  '第135轮 135-B：扫描覆盖 彩色弹幕 / Boss 彩色读条 / 小怪红突进红冲撞与 Boss 彩色冲撞 / 刚生成的彩色地面区');
ok(/id="duelSlow"/.test(html) && /id="duelSlowHint"/.test(html) && /#duelSlow\.on \{ opacity: 1;/.test(css) && /#duelSlowHint/.test(css) && /@keyframes duelSlowRipple/.test(css) && /\[data-col="red"\] #duelSlowHint/.test(css),
  '第135轮 135-B：#duelSlow 暗角 + 向心波纹 + 下沿提示条（红 / 蓝 / 黑三色描边）+ #duelSlowHint');
ok(/slow\(\) \{ if \(gate\('slow', 90\)\) \{ tone\(78, 0\.42, 'sine', 0\.11, 46\);/.test(audioSrc) && /if \(window\.Sfx && Sfx\.slow\) Sfx\.slow\(\);/.test(game),
  '第135轮 135-B：低频闷响 Sfx.slow()（与 warn 高频分开）');
ok(/G\.duelSlow = \{ hold: 0, cd: 0, col: '', k: null, n: 0 \};/.test(game) && /duelSlowReset\(\) \{/.test(game) && /duelSlowForce\(k, sec\) \{/.test(game) && /duelSlowStep\(rawDt\) \{/.test(game),
  '第135轮 135-B：resetRun 复位 G.duelSlow；探针 duelSlow / duelSlowStep / duelSlowForce / duelSlowReset');
// —— 第135轮 135-C：连按惩罚（0.40s 内再按 → 窗口 1/3）+ 黑光「特定武技可硬挡」——
ok(/mash: \{ gap: 0\.40, windowMul: 1 \/ 3 \}/.test(duelSrc) && /blackArts: \{ ids: \['hutijian', 'buxiu'\], shaPct: 0\.50, breakSec: 0\.60, holdBreakSec: 1\.00 \}/.test(duelSrc) &&
   /out\.violations\.push\('mash'\)/.test(duelSrc) && /out\.violations\.push\('blackArts'\)/.test(duelSrc),
  '第135轮 135-C：DUEL.NUM.mash（gap 0.40 / windowMul 1/3）+ NUM.blackArts（护体剑盾 / 不朽金云 · 扣煞 50% · 破防 0.6/1.0s）+ audit 校验');
ok(/function parryTapWin\(c, pr\)/.test(game) && /const _last = G\.parryLastPressT;/.test(game) && /if \(_last != null && \(G\.time - _last\) < _ms\.gap\) _wm = _ms\.windowMul \|\| \(1 \/ 3\);/.test(game) &&
   /pr\.winMul = _wm;/.test(game) && /连按 · 窗口 1\/3/.test(game) && /G\.parryLastPressT = null;/.test(game) && /winMul: 1/.test(game),
  '第135轮 135-C：parryPress 记上一次按「护」时刻（parryLastPressT）→ 0.40s 内再按缩窗 1/3 + 飘字「连按 · 窗口 1/3」；resetRun 复位');
ok(/\(G\.time - pr\.pressT\) >= parryTapWin\(c, pr\)/.test(game) && /const wt = parryTapWin\(c2, G\.parry\);/.test(game) && /const _win = parryTapWin\(_c0, _pr0\);/.test(game),
  '第135轮 135-C：点按窗口统一走 parryTapWin（状态机 arming→hold / 弹反收招 holdT / 黑光硬防窗口三处）');
ok(/const _BA = _N135\.blackArts \|\| null;/.test(game) && /for \(const _aid of _BA\.ids\) if \(\(_psk\[_aid\] \|\| 0\) > 0\) \{ _hasArt = true; break; \}/.test(game) &&
   /G\.sha\.v = Math\.max\(0, G\.sha\.v - G\.sha\.need \* \(_BA\.shaPct != null \? _BA\.shaPct : 0\.5\)\);/.test(game) && /武技 · 硬挡/.test(game),
  '第135轮 135-C：黑光硬防读 blackArts —— 身上装着护体武技（p.skills）→ 煞气只扣 50% + 破防 0.6 / 1.0s + 飘字「武技 · 硬挡」');

// —— 第137轮：敌人战斗逻辑与积极性（影之刃零：名额轮换 / 主攻白招突刺 / 压力值 / 变招复读）——
ok(/const AI = \{/.test(duelSrc) && /ranged: \{/.test(duelSrc) && /ring: 195/.test(duelSrc) && /orbit: 0\.30/.test(duelSrc) &&
   /strike: \{/.test(duelSrc) && /heat: \{/.test(duelSrc) &&
   /out\.violations\.push\('ai'\)/.test(duelSrc) && /AI: AI,/.test(duelSrc) && /const VERSION = 'duel-20261229L';/.test(duelSrc),
  '第137/138轮：DUEL.AI（ranged 远程游弋环带 / strike 白招突刺 / heat 压力值）+ audit 校验 + 版本 duel-20261229L');
ok(/function duelMobStrike\(e, p, dt\)/.test(game) && /e\._atkW = SK\.wind/.test(game) && /突刺/.test(game) && /const _stk = duelMobStrike\(e, p, dt\);/.test(game) &&
   /if \(_duelOn\) \{/.test(ueFn) && /if \(!e\.kit && !e\.ranged && G\.coopRole !== 'client'\) \{/.test(ueFn),
  '第137/138轮：近战小怪主动白招突刺（0.30s 前摇 → 0.16s 突进 → hitPlayer 白招，每只近战都可出手）');
ok(/function duelHeatAdd\(v\)/.test(game) && /function duelHeatK\(\)/.test(game) && /function duelBossCountered\(src\)/.test(game) &&
   /G\.duelHeat = 0;/.test(game) && /const _hk = duelOn\(\) \? duelHeatK\(\) : 1;/.test(game) && /变招复读/.test(game) &&
   /const spd = b\.spd \* mul \* bossPlanSpdMul\(b\) \* \(duelOn\(\) \? duelHeatK\(\) : 1\);/.test(game),
  '第137轮：压力值 heat（-100~100 · 6 类事件 · 3/s 回落）/ k 缩放连段冷却与黑招间隔与压进速度 / 复读 / resetRun 复位');
ok(/duelHeat\(v\) \{/.test(game) && /duelSeqSet\(o\) \{/.test(game) && /heat: \+\(G\.duelHeat \|\| 0\)\.toFixed\(1\)/.test(game),
  '第137轮：探针 duelHeat / duelSeqSet / duel() 带 heat & heatK');

console.log('\n== 真实页面 · ?duel=1 ==');
const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
const pageErrs = [];
page.on('pageerror', e => pageErrs.push(String(e)));
await page.goto('file://' + join(root, 'index.html') + '?test=1&duel=1&duelgate=1');
await page.waitForFunction(() => !!window.__FR && !!window.DUEL, null, { timeout: 15000 });

const A = await page.evaluate(() => {
  const F = window.__FR, G = F.G;
  const out = {};
  function setup() {
    F.clearProgress(); F.setLevel(40); F.unlockAll(); F.muteStory(true); F.setGod(false); if (F.setWeather) F.setWeather(null);
    F.enterMap('mishi', 'easy');
    for (let i = 0; i < 40 && G.state === 'dialog'; i++) F.skipStory();
    if (F.setWeather) F.setWeather(null);
    if (F.setSpawn) F.setSpawn(false);
    G.enemies.length = 0; G.ebullets.length = 0; G.hazards.length = 0; G.tells.length = 0; G.zones.length = 0;
    G.boss = null; G.bossSpawned = false; G.bossActive = false; G.bossWarned = true;
    F.boss();
    const p = G.player; p.maxhp = 100000; p.hp = 100000; p.iv = 0;
    if (G.boss) G.boss.spd = 0;
    return p;
  }
  out.audit = (() => { const a = window.DUEL.audit(); return { ok: a.ok, kits: a.kits, colors: a.colors, violations: a.violations.slice(0, 3) }; })();
  // 1) 招生：Boss 四色标记
  let p = setup();
  const b = G.boss;
  out.marks = b ? { name: b.name, has: !!b.duel, len: b.duel ? b.duel.colors.length : 0, kitLen: b.kit ? b.kit.skills.length : 0,
    colors: b.duel ? b.duel.colors.slice() : null, red: b.duel ? b.duel.red.slice() : null, black: b.duel ? b.duel.black : -2 } : null;
  out.duelState = F.duel();
  // 2) 招生：精英挂 marks
  try {
    F.elite(0);
    const el = G.enemies.find(e => e && e.kit);
    out.elite = el ? { name: el.name, has: !!el.duel, len: el.duel ? el.duel.colors.length : 0, kitLen: el.kit.skills.length } : null;
  } catch (e) { out.elite = { err: String(e && e.message || e) }; }

  // 3) 红招读条表现（P2 余下：连段模式下用 duelSeq 强制起这一段）
  p = setup();
  G.dashCd = 1.5; G.tells.length = 0; G.texts.length = 0;
  const sk0 = G.boss.kit.skills, ri = G.boss.duel.red[0];
  F.duelSeq([ri]);
  G.boss.pending = null;
  F.tickFrames(1, 0.01);
  out.tell = {
    skill: sk0[ri].n, fx: sk0[ri].fx,
    pending: G.boss.pending ? { n: G.boss.pending.sk.n, t: +G.boss.pending.t.toFixed(2) } : null,
    tells: G.tells.map(t => ({ col: t.col || '', name: t.duelName || '', color: t.color, t: +t.t.toFixed(2) })),
    cdAfter: +G.dashCd.toFixed(2),
    texts: G.texts.map(t => t.text || t.s || '').join('|').slice(0, 120),
    err: F.lastError().err
  };
  window.__duelGateMapId = 'mishi';
  return out;
});

ok(A.audit.ok === true && A.audit.kits > 100, 'DUEL.audit() 全表自检通过', A.audit);
ok(A.duelState.on === true, '?duel=1 下 duelOn() = true', A.duelState.on);
ok(A.marks && A.marks.has && A.marks.len === A.marks.kitLen && A.marks.len > 0,
  'Boss 生成即挂四色标记（colors 长度 = 招式数）', A.marks);
ok(A.marks && A.marks.colors && A.marks.colors.indexOf('red') >= 0 && A.marks.colors.indexOf('black') >= 0,
  '墨大夫：红（魔银手）+ 黑（神识夺舍）都在标记里', A.marks && A.marks.colors);
ok(!!A.elite && A.elite.has && A.elite.len === A.elite.kitLen, '精英生成即挂四色标记', A.elite);
ok(A.tell && A.tell.pending && A.tell.pending.n === A.tell.skill && A.tell.pending.t >= 0.79,
  '红招起手：前摇 ≥ 0.8s（墨大夫 · 魔银手）', A.tell && A.tell.pending);
ok(A.tell && A.tell.tells.length === 1 && A.tell.tells[0].col === 'red' && A.tell.tells[0].color === '#ff3524' && A.tell.tells[0].name === A.tell.skill,
  '红招预警圈：标记 col=red / 色 #ff3524 / 带招名', A.tell && A.tell.tells);
ok(A.tell && A.tell.cdAfter === 0, '红招读条清零闪身 CD（原 1.5s → 0）', A.tell && A.tell.cdAfter);
ok(A.tell && /必杀/.test(A.tell.texts) && !A.tell.err, '红招招名标「必杀」且无异常', A.tell && A.tell.texts);

// 等真实主循环跑几帧，让 updateHUD → updateDuelHud 点亮「闪」圈与屏边泛红（轮询等 .on，避免机器忙时 130ms 没跑出一帧）
await page.waitForFunction(() => { const e = document.getElementById('duelDodge'); return !!(e && e.classList.contains('on')); }, null, { timeout: 1200 }).catch(() => {});
await page.waitForTimeout(60);
const dom = await page.evaluate(() => {
  const el = document.getElementById('duelDodge'), ed = document.getElementById('duelRedEdge');
  const r = el ? el.getBoundingClientRect() : null;
  return { on: el ? el.classList.contains('on') : null, cls: el ? el.className : null,
    edge: ed ? ed.classList.contains('on') : null, w: r ? Math.round(r.width) : 0, h: r ? Math.round(r.height) : 0,
    rt: window.__FR.duel().redTell, err: window.__FR.lastError().err };
});
ok(dom.on === true && dom.w > 30 && dom.h > 30, '红招读条中「闪」圈浮出（.on，有实际尺寸）', dom);
ok(dom.edge === true, '红招读条中屏边泛红 .on', dom.edge);
ok(dom.rt && dom.rt.col === 'red' && dom.rt.name === '魔银手', '探针读到进行中的红招读条', dom.rt);

// 点「闪」圈 = 闪身（看破前置动作）
const beforeClick = await page.evaluate(() => { const G = window.__FR.G, p = G.player; return { x: p.x, y: p.y, cd: +G.dashCd.toFixed(2) }; });
await page.locator('#duelDodge').dispatchEvent('pointerdown');
const afterClick = await page.evaluate(() => {
  const F = window.__FR, G = F.G, p = G.player;
  return { moved: +Math.hypot(p.x - 0, p.y - 0).toFixed(0), cd: +G.dashCd.toFixed(2), dashAt: +G.dashAt.toFixed(2), t: +G.time.toFixed(2), err: F.lastError().err };
});
ok(afterClick.cd > 2.0 && Math.abs(afterClick.dashAt - afterClick.t) < 0.15, '点「闪」圈触发 dashPlayer（CD 回到 2.5s，dashAt 记时）', afterClick);
ok(afterClick.err === '', '点闪圈后无异常', afterClick.err);

const B = await page.evaluate(() => {
  const F = window.__FR, G = F.G;
  const out = {};
  function setup() {
    F.clearProgress(); F.setLevel(40); F.unlockAll(); F.muteStory(true); F.setGod(false); if (F.setWeather) F.setWeather(null);
    F.enterMap('mishi', 'easy');
    for (let i = 0; i < 40 && G.state === 'dialog'; i++) F.skipStory();
    if (F.setWeather) F.setWeather(null);
    if (F.setSpawn) F.setSpawn(false);
    G.enemies.length = 0; G.ebullets.length = 0; G.hazards.length = 0; G.tells.length = 0; G.zones.length = 0;
    G.boss = null; G.bossSpawned = false; G.bossActive = false; G.bossWarned = true;
    F.boss();
    const p = G.player; p.maxhp = 100000; p.hp = 100000; p.iv = 0;
    if (G.boss) G.boss.spd = 0;
    return p;
  }
  setup();
  const armor = F.combatNums().armor, shaNeed = (G.sha && G.sha.need) || 120;
  function reset() {
    const p = G.player, b = G.boss;
    p.hp = p.maxhp = 100000; p.iv = 0;
    G.parry.state = 'idle'; G.parry.cd = 0; G.parry.chain = 0; G.parry.chainT = 0; G.parry.vulnT = 0; G.parry.vulnE = null; G.parry.holdT = 0;
    G.parry.winMul = 1; G.parryLastPressT = null;   // 第135轮 135-C：连按窗口 / 上一次按「护」时刻
    G.hitStop = 0; G.duelBreakT = 0; G.duelStunT = 0; G.dashCd = 0; G.dashAt = -99; G.edgeT = 0; G.texts.length = 0;
    if (F.duelHeat) F.duelHeat(0);   // 第137轮：压力值复位
    if (G.sha) G.sha.v = shaNeed;
    if (b) { b.ward = b.wardMax; b.stunT = 0; b.hp = 1e9; }
  }
  // 4) 命中矩阵（第135轮：红闪 · 蓝弹 · 黑躲；高风险高收益）
  setup(); reset(); out.redTap = F.duelHitTest(300, 'red', 'tap');
  setup(); reset(); out.redHold = F.duelHitTest(300, 'red', 'hold');
  setup(); reset(); if (G.sha) G.sha.v = 0; out.redDodge = F.duelHitTest(300, 'red', 'dodge');
  setup(); reset(); out.redNone = F.duelHitTest(300, 'red', 'none');
  setup(); reset(); out.redEarly = F.duelHitTest(300, 'red', 'dodgeEarly');
  setup(); reset(); out.blackHold = F.duelHitTest(300, 'black', 'hold');
  setup(); reset(); out.blackTap = F.duelHitTest(300, 'black', 'tap');
  setup(); reset(); out.blackDodge = F.duelHitTest(300, 'black', 'dodge');
  setup(); reset(); out.blackNone = F.duelHitTest(300, 'black', 'none');
  // 第135轮 135-C：黑光「特定武技可硬挡」（护体剑盾 / 不朽金云在身；入门金光罩不算）
  setup(); reset(); G.player.skills = { hutijian: 3 };
  out.blackArtTap = F.duelHitTest(300, 'black', 'tap');
  setup(); reset(); G.player.skills = { buxiu: 2 };
  out.blackArtHold = F.duelHitTest(300, 'black', 'hold');
  setup(); reset(); G.player.skills = { orb: 4, sword: 2 };
  out.blackOrb = F.duelHitTest(300, 'black', 'tap');
  setup(); reset();
  setup(); reset(); out.blueTap = F.duelHitTest(300, 'blue', 'tap');
  setup(); reset(); out.blueHold = F.duelHitTest(300, 'blue', 'hold');
  setup(); reset(); out.blueDodge = F.duelHitTest(300, 'blue', 'dodge');
  setup(); reset(); out.blueEarly = F.duelHitTest(300, 'blue', 'dodgeEarly');
  setup(); reset(); out.blueNone = F.duelHitTest(300, 'blue', 'none');
  setup(); reset(); F.duelHitTest(300, 'black', 'hold'); out.breakHit = F.duelHitTest(300, 'blue', 'none', true);
  out.armor = armor; out.shaNeed = shaNeed;
  out.wardMax = G.boss ? G.boss.wardMax : 0;

  // 5) 红招真正落地：魔银手（palm）生成的地面招式带 dcol=red，并打进 hitPlayer 走红招结算
  setup();
  {
    const b = G.boss, p = G.player;
    F.duelSeq([b.duel.red[0]]);
    b.pending = null; b.ward = b.wardMax;
    G.parry.state = 'arming'; G.parry.pressT = G.time; G.parry.cd = 0; p.iv = 0;
    G.hazards.length = 0;
    F.tickFrames(1, 0.01);            // 起手：pending
    F.tickFrames(95, 0.01);           // 前摇走完 → palm 落地 + tick 开始
    const hz = G.hazards.filter(h => h.dcol === 'red');
    out.cast = { pending: !!b.pending, hazardRed: hz.length, hazardKind: hz[0] ? hz[0].kind : null,
      hp: Math.round(p.hp), parries: G.stats ? G.stats.parry : -1, err: F.lastError().err };
  }

  // 6) 真实弹幕路径：红弹撞上 arming 的玩家 → 不给弹反、照常掉血
  setup();
  {
    const p = G.player;
    p.maxhp = 100000; p.hp = 100000; p.iv = 0;
    G.parry.state = 'arming'; G.parry.pressT = G.time; G.parry.cd = 0; G.parry.chain = 0;
    const parry0 = G.stats.parry;
    G.ebullets.length = 0;
    G.ebullets.push({ x: p.x, y: p.y, vx: 0, vy: 0, r: 6, dmg: 200, life: 2, dcol: 'red' });
    F.tickFrames(1, 0.01);
    out.redBullet = { taken: +(100000 - p.hp).toFixed(1), parried: G.stats.parry - parry0, err: F.lastError().err };
  }
  return out;
});

ok(near(B.redTap.taken, 600 * (1 - B.armor)) && B.redTap.parried === 0 && B.redTap.chain === 0 && near(B.redTap.stunT, 0.70, 0.01) &&
   near(B.redTap.sha, -0.30 * B.shaNeed, 0.6) && /失手 · 红不可挡/.test(B.redTap.texts),
  '第135轮 红招点按「护」= 挡不住 · 失手：吃 2.0 倍（300→600）+ 煞气 -30% + 硬直 0.70s', B.redTap);
ok(near(B.redHold.taken, 600 * (1 - B.armor)) && B.redHold.parried === 0 && near(B.redHold.stunT, 0.70, 0.01) && /失手 · 红不可挡/.test(B.redHold.texts),
  '第135轮 红招长按「护」同样挡不住（失手 ×2.0，不再吃六成）', B.redHold);
ok(B.redDodge.taken === 0 && near(B.redDodge.vulnT, 5.0, 0.01) && B.redDodge.sha >= 25.5 && near(B.redDodge.ward, B.wardMax * 0.64, 0.6) &&
   near(B.redDodge.edge, 2.4, 0.02) && B.redDodge.dashCd === 0 && /看破/.test(B.redDodge.texts) && /看破反击/.test(B.redDodge.texts),
  '第135轮 红招闪身看破（唯一解）：免伤 + 鬼步绕后 / 反击 + 破绽 5.0s + 削罩 36% + 回煞 26 + 引气 2.5% + 锋芒 2.4s + 闪 CD 清零', B.redDodge);
ok(B.redNone.taken > 250 && B.redNone.stunT === 0 && !/失手/.test(B.redNone.texts) && B.redNone.sha === 0,
  '第135轮 红招漏按只吃原伤（不吃失手 ×2 / 不扣煞气）', B.redNone);
ok(near(B.redEarly.taken, 600 * (1 - B.armor)) && near(B.redEarly.stunT, 0.70, 0.01) && /失手/.test(B.redEarly.texts),
  '第135轮 红招空闪（闪早了）→ 失手 ×2.0 + 硬直 0.70s', B.redEarly);
ok(B.blackHold.taken === 0 && near(B.blackHold.sha, -B.shaNeed, 0.6) && near(B.blackHold.breakT, 2.5, 0.02) && /破防 · 全力/.test(B.blackHold.texts),
  '第135轮 黑招长按「护」= 硬防：免伤但煞气清零 + 破防 2.5s', B.blackHold);
ok(B.blackTap.taken === 0 && near(B.blackTap.sha, -B.shaNeed, 0.6) && near(B.blackTap.breakT, 1.5, 0.02) && /硬防 · 杀气尽散/.test(B.blackTap.texts),
  '第135轮 黑招点按「护」（完美格挡）= 硬防：免伤但煞气清零 + 破防 1.5s', B.blackTap);
ok(B.blackDodge.taken === 0 && B.blackDodge.vulnT === 0 && B.blackDodge.sha === 0 && near(B.blackDodge.ward, B.wardMax, 0.3) &&
   B.blackDodge.edge === 0 && /闪 · 全力/.test(B.blackDodge.texts) && !/看破/.test(B.blackDodge.texts),
  '第135轮 黑招闪身（唯一正解）：纯免伤 · 无看破 / 无削罩 / 无回煞 / 无反击', B.blackDodge);
ok(B.blackNone.taken > 250 && B.blackNone.breakT === 0 && !/硬防|破防/.test(B.blackNone.texts),
  '第135轮 黑招漏按吃原伤（不触发破防）', B.blackNone);
ok(B.blackArtTap.taken === 0 && near(B.blackArtTap.sha, -0.5 * B.shaNeed, 0.8) && near(B.blackArtTap.breakT, 0.6, 0.02) &&
   /武技 · 硬挡/.test(B.blackArtTap.texts) && /破防 0\.6 秒/.test(B.blackArtTap.texts) && !/杀气尽散/.test(B.blackArtTap.texts),
  '第135轮 135-C 黑招 + 护体剑盾：点按硬挡 → 煞气只扣 50% + 破防 0.6s + 「武技 · 硬挡」', B.blackArtTap);
ok(B.blackArtHold.taken === 0 && near(B.blackArtHold.sha, -0.5 * B.shaNeed, 0.8) && near(B.blackArtHold.breakT, 1.0, 0.02) &&
   /武技 · 硬挡/.test(B.blackArtHold.texts) && /破防 1\.0 秒/.test(B.blackArtHold.texts),
  '第135轮 135-C 黑招 + 不朽金云：长按硬挡 → 煞气只扣 50% + 破防 1.0s', B.blackArtHold);
ok(B.blackOrb.taken === 0 && near(B.blackOrb.sha, -B.shaNeed, 0.6) && near(B.blackOrb.breakT, 1.5, 0.02) &&
   /硬防 · 杀气尽散/.test(B.blackOrb.texts) && !/武技 · 硬挡/.test(B.blackOrb.texts),
  '第135轮 135-C：入门金光罩不算「特定武技」→ 仍走原判（煞气清零 + 破防 1.5s）', B.blackOrb);
ok(B.blueTap.parried === 1 && B.blueTap.taken < 5 && near(B.blueTap.vulnT, 3.8, 0.01) && near(B.blueTap.ward, B.wardMax * 0.72, 0.6) &&
   near(B.blueTap.edge, 2.0, 0.02) && /削罩 -28%/.test(B.blueTap.texts) && /反击 /.test(B.blueTap.texts) && /反震 /.test(B.blueTap.texts),
  '第135轮 蓝招弹反（主解）：反震 ×1.5 + 破绽 3.8s + 削罩 28% + 鬼步反击 + 锋芒 2.0s', B.blueTap);
ok(B.blueHold.taken === 0 && near(B.blueHold.sha, -0.35 * B.shaNeed, 0.8) && near(B.blueHold.stunT, 0.30, 0.01) && /硬挡 · 煞气 -35%/.test(B.blueHold.texts),
  '第135轮 蓝招长按「护」= 架势硬挡：免伤但煞气 -35% + 硬直 0.30s（不吃失手 ×2）', B.blueHold);
ok(B.blueDodge.taken === 0 && B.blueDodge.vulnT === 0 && B.blueDodge.sha === 0 && near(B.blueDodge.ward, B.wardMax, 0.3) &&
   /闪 · 蓝/.test(B.blueDodge.texts) && !/看破/.test(B.blueDodge.texts),
  '第135轮 蓝招闪身：纯免伤（无看破 / 无鬼步 / 无破绽 / 不回煞）', B.blueDodge);
ok(near(B.blueEarly.taken, 600 * (1 - B.armor)) && near(B.blueEarly.stunT, 0.70, 0.01) && /失手 · 吃重/.test(B.blueEarly.texts) && B.blueEarly.parried === 0,
  '第135轮 蓝招空闪 → 失手 ×2.0 + 硬直 0.70s', B.blueEarly);
ok(B.blueNone.taken > 250 && B.blueNone.stunT === 0 && !/失手/.test(B.blueNone.texts),
  '第135轮 蓝招漏按吃原伤（不触发失手）', B.blueNone);
ok(near(B.breakHit.taken, 300 * 1.8 * (1 - B.armor), 1) && B.breakHit.parried === 0,
  '第135轮 破防期间受击 ×1.8（300 → 540）', B.breakHit);
ok(B.cast.hazardRed >= 1 && B.cast.hazardKind === 'palm' && B.cast.err === '', '红招真正落地：魔银手地面招式带 dcol=red', B.cast);
ok(B.redBullet.taken > 100 && B.redBullet.parried === 0 && B.redBullet.err === '',
  '真实弹幕路径：红弹撞上弹反态 → 不格开、照常扣血', B.redBullet);

// ================= P2：小怪红招（?duel=1）=================
await page.goto('file://' + join(root, 'index.html') + '?test=1&duel=1&duelgate=2');
await page.waitForFunction(() => !!window.__FR && !!window.DUEL, null, { timeout: 15000 });
const T = await page.evaluate(() => {
  const F = window.__FR, G = F.G, out = {};
  function setup() {
    F.clearProgress(); F.setLevel(40); F.unlockAll(); F.muteStory(true); F.setGod(false);
    if (F.setWeather) F.setWeather(null);
    F.enterMap('mishi', 'easy');
    for (let i = 0; i < 40 && G.state === 'dialog'; i++) F.skipStory();
    if (F.setWeather) F.setWeather(null);
    if (F.setSpawn) F.setSpawn(false);
    G.enemies.length = 0; G.ebullets.length = 0; G.hazards.length = 0; G.tells.length = 0; G.zones.length = 0;
    G.boss = null; G.bossSpawned = true; G.bossActive = false; G.bossWarned = true;
    const p = G.player; p.maxhp = 100000; p.hp = 100000; p.iv = 0;
    G._duelTrashGapAt = 0; G.parry.state = 'idle'; G.parry.cd = 0; G.parry.chain = 0; G.parry.chainT = 0;
    G.parry.vulnT = 0; G.parry.vulnE = null; G.hitStop = 0; G.dashCd = 0;
    return p;
  }
  function mk(type, dx) {
    const n0 = G.enemies.length;
    F.spawnNear(dx, 0, type, false, 50);
    const e = G.enemies[n0];
    if (e) { e.maxhp = e.hp = 1e9; e.spd = 0; }
    return e;
  }
  setup();
  out.armor = F.combatNums().armor || 0;
  const C = window.DUEL.TRASH;
  out.cfg = C ? { version: window.DUEL.VERSION, tele: C.tele, teleMin: C.teleMin, pct: C.pct, gap: C.gap, first: C.first, interval: C.interval } : null;

  // A. cast 型（kui2 灵光炮）：招生 → 读条 0.86s → 红弹 → 命中 26%
  setup();
  {
    const e = mk('kui2', 130);
    const mark = { has: !!e.duelRed, kind: e.redKind, redT: +e.redT.toFixed(2) };
    G.dashCd = 1.8; e.redT = 0; G.tells.length = 0; G.texts.length = 0;
    F.tickFrames(1, 0.01);
    const tell = G.tells[0] || {};
    const probe = F.duel();
    const wind = { phase: e.redPhase, wind: +e.redWind.toFixed(2), dashCd: +G.dashCd.toFixed(2),
      tellN: G.tells.length, col: tell.col, color: tell.color, name: tell.duelName, own: tell.own === e._id,
      redTell: probe.redTell ? probe.redTell.col + ':' + probe.redTell.name : '', redGap: probe.redGap,
      texts: G.texts.map(t => t.text || '').join('|') };
    G.ebullets.length = 0;
    F.tickFrames(90, 0.01);
    const rb = G.ebullets.filter(x => x.dcol === 'red');
    const bullet = { n: rb.length, dmg: rb[0] ? Math.round(rb[0].dmg) : 0, k: rb[0] ? rb[0].k : '',
      c: rb[0] ? rb[0].c : '', phaseAfter: e.redPhase, gap: +(Math.max(0, G._duelTrashGapAt - G.time)).toFixed(2) };
    const hp0 = G.player.hp;
    for (let i = 0; i < 140 && G.player.hp >= hp0; i++) F.tickFrames(1, 0.01);
    out.cast = { mark, wind, bullet, taken: +(hp0 - G.player.hp).toFixed(0),
      takenPct: +((hp0 - G.player.hp) / G.player.maxhp * 100).toFixed(1), err: F.lastError().err };
  }

  // B. 红令牌：两只红牌同帧到点只起一只；Boss 红招在读条期间被压住，间隔过后才放行
  setup();
  {
    const e1 = mk('kui2', 120), e2 = mk('kui2', -120);
    e1.redT = 0; e2.redT = 0; G.tells.length = 0;
    F.tickFrames(1, 0.01);
    const windE = (e1.redPhase === 'wind') ? e1 : e2, idleE = (windE === e1) ? e2 : e1;
    const both = { tells: G.tells.length, winds: G.enemies.filter(e => e.duelRed && e.redPhase === 'wind').length, other: idleE.redPhase };
    idleE._dead = true; F.tickFrames(1, 0.01);
    G.ebullets.length = 0;
    F.boss(); if (G.boss) { G.boss.spd = 0; G.boss.hp = G.boss.maxhp = 1e9; }
    const b = G.boss, ri = b && b.duel ? b.duel.red[0] : -1;
    if (b && ri >= 0) { F.duelSeq([ri]); b.pending = null; }
    F.tickFrames(1, 0.01);
    const during = b ? (b.pending ? b.pending.sk.n : null) : 'no-boss';
    F.tickFrames(95, 0.01);                         // 小怪读条走完并落地
    const gapLeft = Math.max(0, G._duelTrashGapAt - G.time);
    const midBoss = b ? (b.pending ? b.pending.sk.n : null) : 'no-boss';
    F.tickFrames(Math.ceil(gapLeft * 100) + 26, 0.01); // 等全局间隔过去（连段重试节拍 0.2s，多给几帧）
    const after = b ? (b.pending ? b.pending.sk.n : null) : 'no-boss';
    out.token = { both, during, midBoss, after, windKind: windE.art.n, err: F.lastError().err };
  }

  // C. 读条中被击杀：名下红圈同步收掉
  setup();
  {
    const e = mk('assassin', 140); e.redT = 0; G.tells.length = 0;
    F.tickFrames(1, 0.01);
    const before = G.tells.length;
    e._dead = true; F.tickFrames(1, 0.01);
    out.kill = { before, after: G.tells.length, err: F.lastError().err };
  }

  // D. dash 型（assassin 淬毒匕首）：读条 → 红突进 → 只命中一次（28% 气血）
  setup();
  {
    const e = mk('assassin', 170); e.redT = 0; G.tells.length = 0;
    F.tickFrames(1, 0.01);
    const windWind = +e.redWind.toFixed(2);
    F.tickFrames(87, 0.01);
    const atDash = { phase: e.redPhase, col: e._dashCol, dmg: Math.round(e._dashDmg || 0) };
    const hp0 = G.player.hp, x0 = e.x;
    let hitAt = -1;
    for (let i = 0; i < 90 && e.redPhase === 'dash'; i++) {
      F.tickFrames(1, 0.01);
      if (hitAt < 0 && G.player.hp < hp0) hitAt = i;
    }
    const taken1 = hp0 - G.player.hp;
    for (let i = 0; i < 50; i++) F.tickFrames(1, 0.01);
    const takenAll = hp0 - G.player.hp;
    out.dash = { windWind, atDash, taken: +taken1.toFixed(0), takenPct: +(takenAll / G.player.maxhp * 100).toFixed(1),
      hitAt, hitOnce: hitAt >= 0 && Math.abs(takenAll - taken1) < 1, afterPhase: e.redPhase, afterCol: e._dashCol,
      redT: +(e.redT || 0).toFixed(1), x0: Math.round(x0), x1: Math.round(e.x), err: F.lastError().err };
  }

  // E. 看破：闪身无敌帧内吃住红突进 → 免伤 + 破绽 3.5s（挂到该小怪）+ 回煞 12
  setup();
  {
    const e = mk('assassin', 150); e.redT = 0; G.tells.length = 0;
    F.tickFrames(1, 0.01); F.tickFrames(87, 0.01);
    const p = G.player; p.iv = 0.30; G.dashAt = G.time; G.sha.v = 40;
    const hp0 = p.hp, sha0 = G.sha.v;
    for (let i = 0; i < 60 && !e._redHit; i++) F.tickFrames(1, 0.01);
    out.kanpo = { hit: !!e._redHit, taken: +(hp0 - p.hp).toFixed(0), vulnT: +(G.parry.vulnT || 0).toFixed(2),
      vulnOnE: G.parry.vulnE === e, sha: +(G.sha.v - sha0).toFixed(1), err: F.lastError().err };
  }

  // F. charge 型（boar 蛮兽冲撞）+ 长按护：第135轮红招挡不住 = 失手（×2.0 封顶 75% + 煞气 -30% + 硬直 0.70s）
  setup();
  {
    const e = mk('boar', 130); e.redT = 0; G.tells.length = 0;
    F.tickFrames(1, 0.01); F.tickFrames(87, 0.01);
    const p = G.player; p.iv = 0; G.parry.state = 'hold'; G.parry.holdT = 0; G.parry.shaLow = false;
    G.sha.v = G.sha.need * 0.8;
    const hp0 = p.hp, sha0 = G.sha.v;
    for (let i = 0; i < 80 && !e._redHit; i++) F.tickFrames(1, 0.01);
    out.charge = { hit: !!e._redHit, taken: +(hp0 - p.hp).toFixed(0),
      takenPct: +((hp0 - p.hp) / p.maxhp * 100).toFixed(1), shaDrop: +(sha0 - G.sha.v).toFixed(1),
      need: G.sha.need, stun: +(G.duelStunT || 0).toFixed(2),
      texts: G.texts.map(t => t.text || '').join('|'), err: F.lastError().err };
    G.parry.state = 'idle';
  }

  // G. 边界：白牌小怪不沾红；红牌 cast 小怪红招冷却期间不打白弹
  setup();
  {
    const w = mk('wolf', 110);
    F.tickFrames(90, 0.01);
    const white = { hasRed: !!w.duelRed, tells: G.tells.length };
    G.enemies.length = 0; G.ebullets.length = 0; G.tells.length = 0;
    const k = mk('kui2', 220); k.redT = 99; k.castT = 0.01;
    F.tickFrames(60, 0.01);
    out.white = { hasRed: white.hasRed, tells: white.tells, castBullets: G.ebullets.length, err: F.lastError().err };
  }

  // H. 全局间隔：第一只落地后，另一只立即到点也要等 3.2–5.0s 才读条
  setup();
  {
    const e1 = mk('kui2', 140), e2 = mk('kui2', -140);
    e1.redT = 0; e2.redT = 0; G.tells.length = 0;
    F.tickFrames(1, 0.01);
    const first = e1.redPhase === 'wind' ? e1 : e2, second = first === e1 ? e2 : e1;
    first.redT = 0; second.redT = 0;
    F.tickFrames(90, 0.01);
    const gapT = +(Math.max(0, G._duelTrashGapAt - G.time)).toFixed(2);
    second.redT = 0;
    F.tickFrames(1, 0.01);
    const during = second.redPhase;
    F.tickFrames(Math.max(1, Math.ceil((gapT - 0.2) * 100)), 0.01);
    const before = second.redPhase;
    F.tickFrames(40, 0.01);
    out.gap = { gapT, during, before, after: second.redPhase, err: F.lastError().err };
  }
  return out;
});

ok(T.cfg && T.cfg.version === 'duel-20261229L' && T.cfg.tele >= 0.8 && T.cfg.teleMin >= 0.8 && T.cfg.pct.cast > 0.2 && T.cfg.gap.min >= 3,
  'P2：DUEL.TRASH 参数就位（duel-20261229L / 读条 0.86s / 红伤 26–30% / 全局间隔 3.2–5.0s）', T.cfg);
ok(T.cast.mark.has && T.cast.mark.kind === 'cast' && T.cast.mark.redT >= 4 && T.cast.mark.redT <= 9,
  'P2 招生：cast 红牌小怪（kui2 灵光炮）出生即带红牌 + 首招延迟 4.5–8.5s', T.cast.mark);
ok(T.cast.wind.phase === 'wind' && near(T.cast.wind.wind, 0.86, 0.03) && T.cast.wind.tellN === 1 && T.cast.wind.col === 'red' &&
   T.cast.wind.color === '#ff3524' && T.cast.wind.name === '灵光炮' && T.cast.wind.own === true && T.cast.wind.dashCd === 0,
  'P2 读条：站定蓄势 0.86s + 红圈（col=red / #ff3524 / 招名 / 归属读条者）+ 清零闪身 CD', T.cast.wind);
ok(T.cast.wind.redTell === 'red:灵光炮' && /必杀/.test(T.cast.wind.texts) && T.cast.wind.redGap === 0,
  'P2 读条：红招探针读到「灵光炮」、头顶标「必杀」、未落地前不占间隔', T.cast.wind);
ok(T.cast.bullet.n === 1 && T.cast.bullet.dmg === 26000 && T.cast.bullet.k === 'heavy' && T.cast.bullet.c === '#ff5a48' &&
   T.cast.bullet.phaseAfter === '' && T.cast.bullet.gap > 0,
  'P2 落地 · cast：读条走完吐出一枚红弹（heavy / 红 / 26% 气血 / dcol=red），落地后进入全局间隔', T.cast.bullet);
ok(near(T.cast.taken, 26000 * (1 - T.armor), 2) && T.cast.takenPct > 25 && T.cast.takenPct < 27 && !T.cast.err,
  'P2 命中 · cast：红弹不弹反、按 26% 气血结算', T.cast);
ok(T.token.both.tells === 1 && T.token.both.winds === 1 && T.token.both.other === '',
  'P2 红令牌：两只红牌同帧到点，只有一只起手读条（全场同时 1 个红圈）', T.token.both);
ok(T.token.during === null && T.token.midBoss === null,
  'P2 红令牌：小怪读条期间 + 落地后间隔内，Boss 红招都被压住（不叠红）', T.token);
ok(T.token.after === '魔银手' && !T.token.err, 'P2 全局间隔：小怪落地 + 间隔过后，Boss 红招才被放行', T.token);
ok(T.kill.before === 1 && T.kill.after === 0 && !T.kill.err, 'P2 读条中被击杀：名下红圈同步收掉（不留悬空红圈）', T.kill);
ok(T.dash.windWind >= 0.79 && T.dash.atDash.phase === 'dash' && T.dash.atDash.col === 'red' && T.dash.atDash.dmg === 28000,
  'P2 落地 · dash：死士读条后进入红突进（dcol=red / 28% 气血）', T.dash);
ok(near(T.dash.taken, 28000 * (1 - T.armor), 2) && T.dash.hitOnce && T.dash.hitAt >= 0 && T.dash.takenPct > 27 && T.dash.takenPct < 29,
  'P2 命中 · dash：红突进只结算一次（28% 气血），同一次冲刺不连击', T.dash);
ok(T.dash.afterPhase === '' && T.dash.afterCol === '' && T.dash.redT > 0 && !T.dash.err,
  'P2 dash 收招：冲刺结束清红标、回冷却（拦截不再生效）', T.dash);
ok(T.kanpo.hit && T.kanpo.taken === 0 && T.kanpo.vulnOnE && T.kanpo.vulnT > 4.8 && T.kanpo.vulnT <= 5.0 && near(T.kanpo.sha, 26, 0.5) && !T.kanpo.err,
  'P2 看破 · 红突进（第135轮）：闪身无敌帧吃住 = 免伤 + 破绽 5.0s（挂到该小怪）+ 回煞 26', T.kanpo);
ok(T.charge.hit && near(T.charge.takenPct, Math.min(30 * 2.0, 75) * (1 - T.armor), 0.3) &&
   T.charge.shaDrop >= T.charge.need * 0.29 && T.charge.shaDrop <= T.charge.need * 0.31 &&
   T.charge.stun > 0.6 && T.charge.stun <= 0.7 && /失手 · 红不可挡/.test(T.charge.texts) && !T.charge.err,
  'P2 失手 · 红冲撞（第135轮）：长按「护」挡不住 → 吃 2.0 倍（30%×2=60%）+ 煞气 -30% + 硬直 0.70s', T.charge);
ok(T.white.hasRed === false && T.white.tells === 0 && T.white.castBullets === 0 && !T.white.err,
  'P2 边界：白牌小怪不沾红；红牌 cast 小怪红招冷却期间不再打白弹', T.white);
ok(T.gap.gapT >= 3.0 && T.gap.gapT <= 5.05 && T.gap.during === '' && T.gap.before === '' && T.gap.after === 'wind' && !T.gap.err,
  'P2 全局间隔：第一只落地后，另一只到点也要等 3.2–5.0s 间隔过去才读条', T.gap);

ok(pageErrs.length === 0, '?duel=1 页面零未捕获异常', pageErrs.slice(0, 2));
ok((await page.evaluate(() => window.__FR.lastError().err)) === '', '?duel=1 主循环 lastErr 为空');

// ================= P2 余下 + P3（?duel=1）=================
await page.goto('file://' + join(root, 'index.html') + '?test=1&duel=1&duelgate=3');
await page.waitForFunction(() => !!window.__FR && !!window.DUEL, null, { timeout: 15000 });
const M = await page.evaluate(() => {
  const F = window.__FR, G = F.G, out = {};
  function setupBoss() {
    F.clearProgress(); F.setLevel(40); F.unlockAll(); F.muteStory(true); F.setGod(false);
    if (F.setWeather) F.setWeather(null);
    F.enterMap('mishi', 'easy');
    for (let i = 0; i < 40 && G.state === 'dialog'; i++) F.skipStory();
    if (F.setWeather) F.setWeather(null);
    if (F.setSpawn) F.setSpawn(false);
    G.enemies.length = 0; G.ebullets.length = 0; G.hazards.length = 0; G.tells.length = 0; G.zones.length = 0;
    G.boss = null; G.bossSpawned = false; G.bossActive = false; G.bossWarned = true;
    F.boss();
    const pl = G.player; pl.maxhp = 100000; pl.hp = 100000; pl.iv = 0;
    if (G.boss) { G.boss.spd = 0; G.boss.hp = G.boss.maxhp = 1e9; }
    G.parry.state = 'idle'; G.parry.cd = 0; G.hitStop = 0;
    return pl;
  }
  function arena() {
    F.clearProgress(); F.setLevel(40); F.unlockAll(); F.muteStory(true); F.setGod(false);
    if (F.setWeather) F.setWeather(null);
    F.enterMap('mishi', 'easy');
    for (let i = 0; i < 40 && G.state === 'dialog'; i++) F.skipStory();
    if (F.setWeather) F.setWeather(null);
    if (F.setSpawn) F.setSpawn(false);
    G.enemies.length = 0; G.ebullets.length = 0; G.hazards.length = 0; G.tells.length = 0; G.zones.length = 0;
    G.boss = null; G.bossSpawned = true; G.bossActive = false; G.bossWarned = true;
    const pl = G.player; pl.maxhp = 100000; pl.hp = 100000; pl.iv = 0; pl.rootT = 0; pl.slowT = 0;
    G.parry.state = 'idle'; G.parry.cd = 0; G.hitStop = 0; G.dashCd = 0; G.dashAt = -99; G._duelTrashGapAt = 0;
    pl._sideT = 0; pl._sideDir = null; pl._sideReadyAt = 0; pl._sideEvalAt = 0;
    return pl;
  }
  const DM = window.DUEL;
  out.cfg = { v: DM.VERSION, auto: DM.AUTO ? DM.AUTO.dodge : null, blue: DM.NUM.blue, black: DM.NUM.black,
    ranged: DM.AI ? DM.AI.ranged : null, hoverR: DM.TOKENS.hoverR, stepGap: DM.SEQ.stepGap, blackCd: DM.SEQ.blackCd, parryCut: DM.NUM.parry.wardCut };

  // C1：连段模板 lead → coda（白 → 红）
  setupBoss();
  {
    const b = G.boss, sk = b.kit.skills, dm = b.duel;
    const t0 = dm.templates[0];
    const steps = (t0.lead || []).concat([t0.coda]);
    F.duelSeq(steps);
    F.tickFrames(1, 0.01);
    const p1 = b.pending ? { n: b.pending.sk.n, tele: +b.pending.t.toFixed(2), col: dm.colors[sk.indexOf(b.pending.sk)] } : null;
    F.tickFrames(Math.ceil((p1 ? p1.tele : 0) * 100) + 2, 0.01);
    const mid = { i: b._seq.i, pending: b.pending ? b.pending.sk.n : null, t: +b._seq.t.toFixed(2), cast: G.hazards.length + G.ebullets.length + G.zones.length };
    // 逐帧等 coda 前摇亮起：起手那一帧就读 pending.t（不被后续帧扣减），能按 0.80s 原值断言
    for (let _n = 0, _lim = Math.ceil((mid.t + 0.03) * 100) + 6; _n < _lim && !b.pending; _n++) F.tickFrames(1, 0.01);
    const c = b.pending;
    const tell = G.tells[G.tells.length - 1] || {};
    const p2 = c ? { n: c.sk.n, tele: +c.t.toFixed(2), tellCol: tell.col || '', tellColor: tell.color || '' } : null;
    const tele2 = c ? c.t : 0;
    F.tickFrames(Math.ceil((tele2 + 0.04) * 100), 0.01);
    out.combo = { tpl: t0.id, tplColor: t0.color, steps, want1: sk[steps[0]].n, want2: sk[steps[steps.length - 1]].n, p1, mid, p2,
      done: { seq: F.duel().boss.seq, pending: b.pending ? b.pending.sk.n : null, hazards: G.hazards.map(h => h.kind + ':' + (h.dcol || '')),
        cd: +b._seq.cd.toFixed(2), err: F.lastError().err } };
  }

  // C2：自然选套（来自模板；红令牌被占时跳过红尾套）
  setupBoss();
  {
    const b = G.boss;
    F.duelSeq(null);
    const st = b._seq;
    st.cd = 0; st.blackCd = 999; st.lastId = ''; st.steps = []; st.i = 0; st.t = 0; st.wind = false;
    F.tickFrames(2, 0.01);
    const cols = b.duel.colors;
    const st1 = (st.steps || []).slice();
    const n1 = { id: st.id, steps: st1, i: st.i, codaCol: st1.length ? cols[st1[st1.length - 1]] : '',
      leadWhite: st1.slice(0, -1).every(i => cols[i] === 'white') };
    G.tells.push({ x: b.x, y: b.y, r: 60, t: 5, dur: 5, color: '#ff3524', col: 'red', duelName: '测试红招' });
    st.cd = 0; st.lastId = ''; st.steps = []; st.i = 0; st.t = 0; st.wind = false;
    b.pending = null;
    F.tickFrames(2, 0.01);
    const st2 = (st.steps || []).slice();
    const n2 = { id: st.id, steps: st2, i: st.i, codaCol: st2.length ? cols[st2[st2.length - 1]] : '', leadWhite: st2.slice(0, -1).every(i => cols[i] === 'white') };
    out.natural = { n1, n2, blockedName: (G.tells.find(t => t.col === 'red') || {}).duelName || '', err: F.lastError().err };
  }

  // C3：二阶段换牌（截断进行中的连段；原本的蓝招变红：前摇 0.8 + 红圈）
  setupBoss();
  {
    const b = G.boss, sk = b.kit.skills;
    const bi = b.duel.blue[0];
    F.duelSeq([bi]); F.tickFrames(1, 0.01);
    const before = { n: sk[bi].n, tele: b.pending ? +b.pending.t.toFixed(2) : -1, tellCol: (G.tells[G.tells.length - 1] || {}).col || '', col: b.duel.colors[bi] };
    setupBoss();
    const b2 = G.boss;
    const tpl = b2.duel.templates[0];
    const cs = (tpl.lead || []).concat([tpl.coda]);
    F.duelSeq(cs); F.tickFrames(1, 0.01);
    const hadPending = !!b2.pending;
    const p2plan = b2.duel.p2;
    F.phase2(); b2.phaseT = 0; G.hitStop = 0;
    F.tickFrames(1, 0.01);
    const cut = { hadPending, stepsAfter: (b2._seq.steps || []).length, p2: F.duel().boss.p2 };
    F.duelSeq([bi]); b2.pending = null; b2.stunT = 0; G.tells.length = 0; G.hitStop = 0;
    F.tickFrames(1, 0.01);
    const tell2 = G.tells[G.tells.length - 1] || {};
    const after = { n: b2.pending ? b2.pending.sk.n : null, tele: b2.pending ? +b2.pending.t.toFixed(2) : -1, tellCol: tell2.col || '', tellColor: tell2.color || '',
      eff: F.duel().boss.eff.slice(), p2c: F.duel().boss.p2Colors.slice(), c1: b2.duel.colors.slice(), p2: F.duel().boss.p2 };
    const exp = b2.duel.colors.slice();
    for (const i of p2plan.whiteToBlue) if (exp[i] === 'white') exp[i] = 'blue';
    for (const i of p2plan.blueToRed) if (exp[i] === 'blue') exp[i] = 'red';
    after.mapOk = exp.join(',') === after.p2c.join(',');
    out.swap = { bi, before, cut, after, p2plan, err: F.lastError().err };
  }

  // C4：弹反蓝招额外削罩 28%（第135轮 · counter.blue.parry.wardCut）
  setupBoss();
  {
    const b = G.boss; b.ward = b.wardMax; G.texts.length = 0;
    const r = F.duelHitTest(300, 'blue', 'tap');
    out.blueParry = { parried: r.parried, taken: r.taken, ward: r.ward, want: +(b.wardMax * 0.72).toFixed(1), max: +b.wardMax.toFixed(1),
      texts: G.texts.map(t => t.text || '').join('|') };
  }

  // C5：出蓝扣罩 4%（蓝圈 + 「重招」）/ 黑光独立起手（紫黑圈）扣罩 10%
  // 读条期间主角普攻会按 damageEnemy 正常规则削罩；这里把 Boss 挪到射程外并逐帧清主角弹幕，只量「出招自扣」
  setupBoss();
  {
    const b = G.boss, sk = b.kit.skills, pl = G.player;
    const bi = b.duel.blue.find(i => sk[i].fx === 'fan') != null ? b.duel.blue.find(i => sk[i].fx === 'fan') : b.duel.blue[0];
    b.ward = b.wardMax; G.tells.length = 0; G.texts.length = 0; G.ebullets.length = 0; G.hazards.length = 0; G.zones.length = 0;
    b.x = pl.x + 2600; b.y = pl.y; G.bullets.length = 0;
    F.duelSeq([bi]); F.tickFrames(1, 0.01);
    const tell = G.tells[G.tells.length - 1] || {};
    const blueWind = { n: sk[bi].n, tele: b.pending ? +b.pending.t.toFixed(2) : -1, tellCol: tell.col || '', tellColor: tell.color || '', texts: G.texts.map(t => t.text || '').join('|') };
    for (let k = 0, n = Math.ceil((blueWind.tele + 0.04) * 100); k < n; k++) { F.tickFrames(1, 0.01); G.bullets.length = 0; }
    const blueCast = { wardFrac: +(b.ward / b.wardMax).toFixed(3) };
    setupBoss();
    const b2 = G.boss, blk = b2.duel.black, pl2 = G.player;
    b2.ward = b2.wardMax; G.tells.length = 0; G.texts.length = 0;
    b2.x = pl2.x + 2600; b2.y = pl2.y; G.bullets.length = 0;
    F.duelSeq([blk]); F.tickFrames(1, 0.01);
    const t2 = G.tells[G.tells.length - 1] || {};
    const blackWind = { n: b2.pending ? b2.pending.sk.n : null, tele: b2.pending ? +b2.pending.t.toFixed(2) : -1, tellCol: t2.col || '', tellColor: t2.color || '' };
    for (let k = 0, n = Math.ceil((blackWind.tele + 0.04) * 100); k < n; k++) { F.tickFrames(1, 0.01); G.bullets.length = 0; }
    const blackCast = { wardFrac: +(b2.ward / b2.wardMax).toFixed(3) };
    out.wardCost = { blueWind, blueCast, blackWind, blackCast, err: F.lastError().err };
  }

  // C6：第138轮 小怪不轮换 —— 近战一起压上贴身，远程在外围环带游弋（放招见 R9）
  {
    const pl = arena();
    const melee = [], shooters = [];
    for (let i = 0; i < 6; i++) { F.spawnNear(Math.cos(i * 1.05) * 110, Math.sin(i * 1.05) * 110, 'wolf', false, 50); melee.push(G.enemies[G.enemies.length - 1]); }
    for (let i = 0; i < 3; i++) { F.spawnNear(Math.cos(i * 2.1) * 130, Math.sin(i * 2.1) * 130, 'kui2', false, 50); shooters.push(G.enemies[G.enemies.length - 1]); }
    for (const e of G.enemies) { e.maxhp = e.hp = 1e9; e.spd = 60; e.dmg = 0; if (e.duelRed) e.redT = 99; }
    F.tickFrames(1, 0.01);
    const s1 = { n: G.enemies.length, slots: G.enemies.filter(e => e._slot).length };
    F.tickFrames(150, 0.01);
    const distTo = (e) => Math.round(Math.hypot(e.x - pl.x, e.y - pl.y));
    const md = melee.map(distTo), rd = shooters.map(distTo);
    const s1d = { meleeMax: Math.max.apply(null, md), meleeMin: Math.min.apply(null, md), rangedMin: Math.min.apply(null, rd),
      rangedMax: Math.max.apply(null, rd), slots: G.enemies.filter(e => e._slot).length, rangedTrash: F.duel().rangedTrash };
    F.elite(0);
    F.tickFrames(1, 0.01);
    const s2 = { slots: G.enemies.filter(e => e._slot).length, hasKit: G.enemies.some(e => e && e.kit) };
    out.slots = { s1, s1d, s2, err: F.lastError().err };
  }

  // C7：白招自动侧身（只认白；纯走路不给无敌帧 / 不占闪身 CD；长按护让位）
  function sideTest(mkBul) {
    const pl = arena();
    const x0 = pl.x, y0 = pl.y, dAt = G.dashAt;
    G.ebullets.push(mkBul(pl));
    F.tickFrames(60, 0.01);
    return { moved: +Math.hypot(pl.x - x0, pl.y - y0).toFixed(1), dx: +(pl.x - x0).toFixed(1), dy: +(pl.y - y0).toFixed(1),
      iv: +pl.iv.toFixed(2), dashAtSame: G.dashAt === dAt, dashCd: +G.dashCd.toFixed(2), readyAt: +(pl._sideReadyAt || 0).toFixed(2),
      t: +G.time.toFixed(2), hp: Math.round(pl.hp), err: F.lastError().err };
  }
  out.sideW = sideTest(pl => ({ x: pl.x + 72, y: pl.y, vx: -110, vy: 0, r: 8, dmg: 1, life: 3 }));
  out.sideR = sideTest(pl => ({ x: pl.x + 72, y: pl.y, vx: -110, vy: 0, r: 8, dmg: 1, life: 3, dcol: 'red' }));
  out.sideB = sideTest(pl => ({ x: pl.x + 72, y: pl.y, vx: -110, vy: 0, r: 8, dmg: 1, life: 3, dcol: 'blue' }));
  {
    const pl = arena(); G.parry.state = 'hold'; G.parry.holdT = 0;
    const x0 = pl.x, y0 = pl.y;
    G.ebullets.push({ x: pl.x + 72, y: pl.y, vx: -110, vy: 0, r: 8, dmg: 0, life: 3 });
    F.tickFrames(40, 0.01);
    out.sideHold = { moved: +Math.hypot(pl.x - x0, pl.y - y0).toFixed(1) };
  }
  return out;
});

ok(M.cfg.v === 'duel-20261229L' && M.cfg.auto && M.cfg.auto.dist >= 46 && M.cfg.auto.dist <= 60 && M.cfg.auto.cd >= 1.3 &&
   M.cfg.ranged && M.cfg.ranged.ring === 195 && M.cfg.ranged.band === 45 && M.cfg.ranged.orbit === 0.3 && M.cfg.hoverR >= 170,
  'P2 余下 / P3 参数就位（duel-20261229L：侧身 52px / CD 1.4s / 远程游弋环 195±45 / 外圈 180px）', M.cfg);
ok(M.combo && M.combo.p1 && M.combo.p1.n === M.combo.want1 && M.combo.p1.col === 'white',
  '连段模板：第一段是 lead 白招（按前摇起手）', M.combo && M.combo.p1);
ok(M.combo && M.combo.mid.i === 1 && M.combo.mid.pending === null && M.combo.mid.t > 0.1 && M.combo.mid.t <= 0.5,
  '连段模板：lead 落地后进段间停顿（stepGap 0.32–0.50s），不立刻接末段', M.combo && M.combo.mid);
ok(M.combo && M.combo.p2 && M.combo.p2.n === M.combo.want2 && M.combo.p2.tellCol === 'red' && M.combo.p2.tellColor === '#ff3524' && M.combo.p2.tele >= 0.78,
  '连段模板：停顿过后起 coda 红招（红圈 + 前摇 ≥0.8s）', M.combo && M.combo.p2);
ok(M.combo && M.combo.done.seq.steps.length === 0 && M.combo.done.pending === null && M.combo.done.hazards.indexOf('palm:red') >= 0 &&
   M.combo.done.cd > 1.4 && M.combo.done.err === '',
  '连段模板：红招落地（地面招式带 dcol=red）→ 一套收尾进后摇冷却', M.combo && M.combo.done);
ok(M.natural && M.natural.n1.id && M.natural.n1.steps.length >= 1 && M.natural.n1.leadWhite && (M.natural.n1.codaCol === 'red' || M.natural.n1.codaCol === 'blue'),
  '自然选套：从模板池选出合法连段（lead 全是白招，末段红 / 蓝）', M.natural && M.natural.n1);
ok(M.natural && M.natural.n2.codaCol === 'blue' && M.natural.n2.id !== 'K' && M.natural.n2.leadWhite,
  '红令牌被占（测试红圈在读）时只选蓝尾套，不硬起红尾', M.natural && M.natural.n2);
ok(M.swap && M.swap.before.col === 'blue' && M.swap.before.tellCol === 'blue' && M.swap.before.tele <= 0.58,
  '换牌前：毒砂撒手为蓝招（蓝圈 + 前摇 0.55s）', M.swap && M.swap.before);
ok(M.swap && M.swap.cut.hadPending && M.swap.cut.stepsAfter === 0 && M.swap.cut.p2 === true,
  '二阶段换牌：phase2 生效时截断进行中的连段（按新牌重选）', M.swap && M.swap.cut);
ok(M.swap && M.swap.after.n === '毒砂撒手' && M.swap.after.eff[M.swap.bi] === 'red' && M.swap.after.tele >= 0.78 &&
   M.swap.after.tellCol === 'red' && M.swap.after.tellColor === '#ff3524' && M.swap.after.mapOk && M.swap.p2plan.whiteToBlue.length === 1 && M.swap.p2plan.blueToRed.length === 1,
  '二阶段换牌：原蓝招升红（红圈 + 前摇 ≥0.8s）；第一条白→蓝、第一条蓝→红', M.swap && M.swap.after);
ok(M.blueParry && M.blueParry.parried === 1 && M.blueParry.taken < 5 && Math.abs(M.blueParry.ward - M.blueParry.want) <= 0.6 && /削罩 -28%/.test(M.blueParry.texts),
  '弹反蓝招（第135轮）：额外削罩 28%（罩 ×0.72）+ 飘字「削罩 -28%」', M.blueParry);
ok(M.wardCost && M.wardCost.blueWind.tellCol === 'blue' && M.wardCost.blueWind.tellColor === '#5ea8ff' && M.wardCost.blueWind.tele >= 0.53 &&
   /重招/.test(M.wardCost.blueWind.texts),
  '蓝招前摇：蓝圈 #5ea8ff + 招名标「重招」+ 前摇底线 0.55s', M.wardCost && M.wardCost.blueWind);
ok(M.wardCost && near(M.wardCost.blueCast.wardFrac, 0.96, 0.005) && M.wardCost.blueWind.n === '毒砂撒手',
  '出蓝扣罩：Boss 出蓝招自扣 4% 罩', M.wardCost && M.wardCost.blueCast);
ok(M.wardCost && M.wardCost.blackWind.n === '神识夺舍' && M.wardCost.blackWind.tellCol === 'black' && M.wardCost.blackWind.tellColor === '#b878ff' &&
   M.wardCost.blackWind.tele >= 0.78 && near(M.wardCost.blackCast.wardFrac, 0.90, 0.005) && M.wardCost.err === '',
  '黑光独立起手：紫黑圈 #b878ff（前摇 ≥0.8s）+ 出黑自扣 10% 罩', M.wardCost);
ok(M.slots && M.slots.s1.n === 9 && M.slots.s1.slots === 0 && M.slots.s1d.slots === 0 && M.slots.s1d.rangedTrash === 3 &&
   M.slots.s1d.meleeMax <= 60 && M.slots.s1d.meleeMin >= 0,
  '第138轮 小怪不轮换：9 只小怪同场无进攻名额，6 只近战 1.5s 内一起压到贴身（≤60px）', M.slots && M.slots.s1d);
ok(M.slots && M.slots.s1d.rangedMin >= 150 && M.slots.s1d.rangedMax <= 250,
  '第138轮 远程小怪外围游弋：3 只 cast 小怪留在 150–250px 环带（不贴身）', M.slots && M.slots.s1d);
ok(M.slots && M.slots.s2.slots === 0 && M.slots.s2.hasKit && M.slots.err === '',
  '第138轮 有精英在场也不缩名额：照旧近战压上 / 远程游弋', M.slots && M.slots.s2);
ok(M.sideW && M.sideW.moved >= 20 && M.sideW.moved <= 80 && M.sideW.iv === 0 && M.sideW.dashAtSame && M.sideW.dashCd === 0 &&
   M.sideW.readyAt > 0 && M.sideW.hp === 100000 && M.sideW.err === '',
  'P3 自动侧身：白弹逼近 → 无输入自动侧移 46–60px 躲开（纯走路：无敌帧 0 / 不占闪身 CD / 不掉血）', M.sideW);
ok(M.sideR && M.sideR.moved <= 0.5 && M.sideR.readyAt === 0, 'P3 红弹永不自动侧身（留给闪身看破）', M.sideR);
ok(M.sideB && M.sideB.moved <= 0.5 && M.sideB.readyAt === 0, 'P3 蓝弹永不自动侧身（留给点按弹反）', M.sideB);
ok(M.sideHold && M.sideHold.moved <= 0.5, 'P3 长按护体时不自动侧身（让位给玩家当前动作）', M.sideHold);

// P3：玩家有输入时让位（按住 W 上移的同时右侧一颗白弹逼近 → 只按输入走，不触发自动侧身）
const K0 = await page.evaluate(() => {
  const F = window.__FR, G = F.G;
  F.clearProgress(); F.setLevel(40); F.unlockAll(); F.muteStory(true); F.setGod(false);
  if (F.setWeather) F.setWeather(null);
  F.enterMap('mishi', 'easy');
  for (let i = 0; i < 40 && G.state === 'dialog'; i++) F.skipStory();
  if (F.setWeather) F.setWeather(null);
  if (F.setSpawn) F.setSpawn(false);
  G.enemies.length = 0; G.ebullets.length = 0; G.hazards.length = 0; G.tells.length = 0; G.zones.length = 0;
  G.boss = null; G.bossSpawned = true; G.bossActive = false; G.bossWarned = true;
  const pl = G.player; pl.maxhp = 100000; pl.hp = 100000; pl.iv = 0; pl.rootT = 0; pl.slowT = 0;
  G.parry.state = 'idle'; G.parry.cd = 0; G.hitStop = 0; G.dashCd = 0; G.dashAt = -99; G._duelTrashGapAt = 0;
  pl._sideT = 0; pl._sideDir = null; pl._sideReadyAt = 0; pl._sideEvalAt = 0;
  G.ebullets.push({ x: pl.x + 72, y: pl.y, vx: -110, vy: 0, r: 8, dmg: 0, life: 3 });
  window.__kx = pl.x; window.__ky = pl.y;
  return { x: pl.x, y: pl.y };
});
await page.keyboard.down('w');
const K1 = await page.evaluate(() => {
  const F = window.__FR, G = F.G, pl = G.player;
  F.tickFrames(25, 0.01);
  return { dx: +(pl.x - window.__kx).toFixed(1), dy: +(pl.y - window.__ky).toFixed(1), sideT: +(pl._sideT || 0).toFixed(2), readyAt: +(pl._sideReadyAt || 0).toFixed(2), err: F.lastError().err };
});
await page.keyboard.up('w');
ok(Math.abs(K1.dx) <= 0.5 && K1.dy < -5 && K1.sideT === 0 && K1.readyAt === 0 && K1.err === '',
  'P3 玩家有输入（按住 W）时自动侧身让位：只按输入走，不触发侧身', K1);
ok(pageErrs.length === 0, '?duel=1 第 2 页零未捕获异常', pageErrs.slice(0, 2));


// ================= P4：三轮导演（?duel=1 · combat 图）=================
console.log('\n== P4 三轮导演（?duel=1 · combat 图）==');
const page3 = await browser.newPage({ viewport: { width: 390, height: 844 } });
const page3Errs = [];
page3.on('pageerror', e => page3Errs.push(String(e)));
await page3.goto('file://' + join(root, 'index.html') + '?test=1&duel=1&duelgate=4');
await page3.waitForFunction(() => !!window.__FR && !!window.DUEL, null, { timeout: 15000 });
const Q = await page3.evaluate(() => {
  const F = window.__FR, G = F.G, out = {};
  out.tune = window.DUEL.ROUND.tune;
  const dir = () => F.duel().dir, tag = () => F.duel().roundTag;
  const wait = (pred, maxF, dt) => { let n = 0; while (n < maxF && !pred()) { F.tickFrames(1, dt || 0.05); n++; } return n; };
  const setup = (id) => {
    F.clearProgress(); F.setLevel(40); F.unlockAll(); F.muteStory(true); F.setGod(true);
    if (F.setWeather) F.setWeather(null);
    F.enterMap(id, 'easy');
    for (let i = 0; i < 40 && G.state === 'dialog'; i++) F.skipStory();
    if (F.setWeather) F.setWeather(null);
  };
  // —— ningcui：2 精英的 combat 图（无 intro / extra / coBoss）——
  setup('ningcui');
  out.enter = { state: G.state, dir: dir(), tag: tag() };
  F.tickFrames(2, 0.02);
  const r1 = G.enemies.slice();
  const r1Ids = r1.map(e => e._id);
  const m1 = r1.find(e => e.duelMob), e1 = r1.find(e => e.elite);
  out.r1 = { dir: dir(), tag: tag(), n: r1.length, mobs: r1.filter(e => e.duelMob).length, elites: r1.filter(e => e.elite).length,
    eliteName: e1 && e1.name, types: r1.filter(e => e.duelMob).map(e => e.type), bossSpawned: G.bossSpawned };
  // 基准小怪（spawnNear 不带导演倍率）：血量 ×3.5 / 伤害 ×0.45
  F.spawnNear(240, 0, m1.type, false, 0);
  const bm = G.enemies[G.enemies.length - 1];
  out.r1.mobHpK = +(m1.maxhp / bm.maxhp).toFixed(3); out.r1.mobDmgK = +(m1.dmg / bm.dmg).toFixed(3);
  G.enemies.pop();
  // 基准精英（F.elite(0) 不带导演倍率）：血量 ×2.2 / 伤害 ×0.45
  F.elite(0);
  const be = G.enemies[G.enemies.length - 1];
  out.r1.eliteHpK = +(e1.maxhp / be.maxhp).toFixed(3); out.r1.eliteDmgK = +(e1.dmg / be.dmg).toFixed(3);
  G.enemies.pop();
  // 不补怪：1.3s 内场上没有新 id 的怪（旧 spawnDirector 已被导演屏蔽；导演 R1 只放一次）
  F.tickFrames(26, 0.05);
  out.noRespawn = { fresh: G.enemies.filter(e => r1Ids.indexOf(e._id) < 0).length, n: G.enemies.length, add: G.enemies.filter(e => e._duelAdd).length, phase: dir() && dir().phase };
  // 清场 R1 → 1.2s → R2
  G.enemies.length = 0;
  const n1 = wait(() => dir() && dir().phase === 'gap1', 60);
  out.gap1 = { n: n1, dir: dir(), tag: tag() };
  const n2 = wait(() => dir() && dir().phase === 'r2', 60);
  const r2 = G.enemies.slice();
  out.r2 = { n: n2, dir: dir(), tag: tag(), total: r2.length, mobs: r2.filter(e => e.duelMob).length,
    elites: r2.filter(e => e.elite).map(e => e.name), types: r2.filter(e => e.duelMob).map(e => e.type), bossSpawned: G.bossSpawned, bossActive: G.bossActive };
  // 清场 R2 → gap2 → warn（2s 静场）→ Boss
  G.enemies.length = 0;
  wait(() => dir() && dir().phase === 'gap2', 60);
  const nw = wait(() => dir() && dir().phase === 'warn', 60);
  out.warn = { n: nw, dir: dir(), tag: tag(), bossSpawned: G.bossSpawned, bossActive: G.bossActive, st: G.duel.lastText };
  const nb = wait(() => dir() && dir().phase === 'boss', 80);
  out.boss = { n: nb, dir: dir(), tag: tag(), name: G.boss && G.boss.name, hp: G.boss && Math.round(G.boss.maxhp),
    dmg: G.boss && +G.boss.dmg.toFixed(3), bossActive: G.bossActive, bossSpawned: G.bossSpawned, en: G.enemies.length, addT: +(G.duel.addT || 0).toFixed(1) };
  if (G.boss) { G.boss.hp = G.boss.maxhp = 1e9; G.boss.spd = 0; }   // 防玩家自动输出在测量途中把 Boss 打死
  // 补怪：Boss 出场后 6s 起，每 8–10s 补 1–2 只（带 _duelAdd）
  const na = wait(() => G.enemies.some(e => e && e._duelAdd), 300);
  const adds = G.enemies.filter(e => e && e._duelAdd);
  out.add = { n: na, dt: +(na * 0.05).toFixed(2), count: adds.length, types: adds.map(e => e.type), nextT: +(G.duel.addT || 0).toFixed(2), cap: G.duel.addCap };
  // 上限：场上凑满 4 只（普通怪）→ addT 归零也不补（把上限顶住）
  G.enemies.length = 0;
  for (let i = 0; i < 4; i++) F.spawnNear(200 + i * 6, 0, 'haishou', false, 0);
  G.duel.addT = 0;
  F.tickFrames(1, 0.05);
  out.addCap = { total: G.enemies.length, adds: G.enemies.filter(e => e._duelAdd).length, nextT: +(G.duel.addT || 0).toFixed(2) };
  G.enemies.length = 0;
  // extraBoss 续战：planRole 变 extra 时轮次签改「续战」
  if (G.boss) G.boss.planRole = 'extra';
  F.tickFrames(1, 0.02);
  out.extra = { tag: G.duel.tag, text: tag().text, title: tag().title };
  // Boss 倒 → done（轮次签隐藏）
  G.bossActive = false; G.bossSpawned = true; G.vacuumT = 0;
  F.tickFrames(1, 0.02);
  out.done = { dir: dir(), tag: tag() };
  // —— xuechi：只有 1 个精英 → R2 同精英强化 ×1.15 ——
  setup('xuechi');
  F.tickFrames(2, 0.02);
  const x1 = G.enemies.find(e => e.elite);
  const x1Name = x1 && x1.name, x1Hp = x1 && x1.maxhp;
  G.enemies.length = 0;
  wait(() => dir() && dir().phase === 'gap1', 60);
  wait(() => dir() && dir().phase === 'r2', 60);
  const x2 = G.enemies.find(e => e.elite);
  out.xuechi = { r1: x1Name, r2: x2 && x2.name, hpK: x2 && x1 ? +(x2.maxhp / x1Hp).toFixed(3) : 0, total: G.enemies.length, mobs: G.enemies.filter(e => e.duelMob).length };
  out.err = F.lastError().err;
  return out;
});
// 第133轮：P4 的倍率断言改成「基准 × DUEL.ROUND.tune[图]」（调平后 ningcui 等图不再是裸 3.5 / 2.2 / 1.7）
const QT = (id, k) => { const t = Q.tune && Q.tune[id]; return t && typeof t[k] === 'number' ? t[k] : 1; };
ok(Q.enter.dir === null && Q.r1 && Q.r1.dir && Q.r1.dir.phase === 'r1' && Q.r1.tag.on === true && /第1轮\/3/.test(Q.r1.tag.text) && /试手/.test(Q.r1.tag.text),
  'P4 进场：首帧懒建导演 → R1 试手，轮次签亮「第1轮/3 · 试手」', Q.r1 && Q.r1.tag);
ok(Q.r1 && Q.r1.n === 4 && Q.r1.mobs === 3 && Q.r1.elites === 1 && Q.r1.eliteName === '六级妖兽' && Q.r1.bossSpawned === false,
  'P4 R1 试手：3 小怪（最多 2 种）+ 1 精英（elites[0] = 六级妖兽），Boss 尚未出场', Q.r1 && { n: Q.r1.n, types: Q.r1.types, elite: Q.r1.eliteName });
ok(Q.r1 && near(Q.r1.mobHpK, 3.5 * QT('ningcui', 'r1'), 0.03) && near(Q.r1.mobDmgK, 0.45, 0.01), 'P4 小怪数值：血量 ×3.5×tune.r1 / 伤害 ×0.45（血厚·普攻磨血）', Q.r1 && { hpK: Q.r1.mobHpK, exp: 3.5 * QT('ningcui', 'r1'), dmgK: Q.r1.mobDmgK });
ok(Q.r1 && near(Q.r1.eliteHpK, 2.2 * QT('ningcui', 'r1'), 0.04) && near(Q.r1.eliteDmgK, 0.45, 0.01), 'P4 精英数值：血量 ×2.2×tune.r1 / 伤害 ×0.45', Q.r1 && { hpK: Q.r1.eliteHpK, exp: 2.2 * QT('ningcui', 'r1'), dmgK: Q.r1.eliteDmgK });
ok(Q.noRespawn && Q.noRespawn.fresh === 0 && Q.noRespawn.n <= 4 && Q.noRespawn.add === 0, 'P4 不补怪：R1 场上 1.3s 内没有新怪（旧 spawnDirector 让位）', Q.noRespawn);
ok(Q.gap1 && Q.gap1.dir && Q.gap1.dir.phase === 'gap1' && Q.gap1.n >= 20 && Q.gap1.n <= 30,
  'P4 清场缓冲：R1 全灭后等 1.2s（24 帧 @0.05s）才进下一段', Q.gap1 && { n: Q.gap1.n, dir: Q.gap1.dir });
ok(Q.r2 && Q.r2.dir && Q.r2.dir.phase === 'r2' && Q.r2.tag.on === true && /第2轮\/3/.test(Q.r2.tag.text) && /加压/.test(Q.r2.tag.text) &&
   Q.r2.total === 5 && Q.r2.mobs === 4 && Q.r2.elites.length === 1 && Q.r2.elites[0] === '妖蟒' && Q.r2.bossSpawned === false,
  'P4 R2 加压：4 小怪 + 1 精英（elites[1] = 妖蟒），轮次签「第2轮/3 · 加压」，Boss 未出', Q.r2 && { d: Q.r2.dir, tag: Q.r2.tag && Q.r2.tag.text, elites: Q.r2.elites, total: Q.r2.total });
ok(Q.warn && Q.warn.dir && Q.warn.dir.phase === 'warn' && Q.warn.tag.on === true && /第3轮\/3/.test(Q.warn.tag.text) && /首领/.test(Q.warn.tag.text) &&
   /妖气逼近 · 七级妖兽 将至/.test(Q.warn.st) && Q.warn.bossSpawned === false && Q.warn.bossActive === false,
  'P4 静场：R2 清场后 1.2s 进「妖气逼近 · 七级妖兽 将至」2s 静场（轮次签切「第3轮/3 · 首领」，Boss 未现身）', Q.warn && { d: Q.warn.dir, tag: Q.warn.tag && Q.warn.tag.text, st: Q.warn.st });
ok(Q.boss && Q.boss.dir && Q.boss.dir.phase === 'boss' && Q.boss.n >= 38 && Q.boss.n <= 44 && Q.boss.tag.on === true && /第3轮\/3/.test(Q.boss.tag.text) &&
   Q.boss.name === '七级妖兽' && Q.boss.bossActive === true && Q.boss.bossSpawned === true,
  'P4 R3 首领：静场 2s（40 帧）到点后主 Boss 七级妖兽现身，轮次签「第3轮/3 · 首领」', Q.boss && { d: Q.boss.dir, name: Q.boss.name, n: Q.boss.n });
ok(Q.add && Q.add.dt >= 5.9 && Q.add.dt <= 6.6 && Q.add.count >= 1 && Q.add.count <= 2 && Q.add.nextT >= 7.9 && Q.add.nextT <= 10.1 && Q.add.cap === 4 &&
   Q.add.types.every(t => ['haishou', 'yuyao'].indexOf(t) >= 0),
  'P4 Boss 战补怪：出场 6s 后第一波 1–2 只（取自本图小怪），下一次 8–10s 后', Q.add);
ok(Q.addCap && Q.addCap.total === 4 && Q.addCap.adds === 0 && Q.addCap.nextT >= 7.9 && Q.addCap.nextT <= 10.1,
  'P4 补怪上限：场上满 4 只时到点也不补（addT 重置为 8–10s）', Q.addCap);
ok(Q.extra && Q.extra.tag === 'extra' && /续战/.test(Q.extra.text) && /七级妖兽/.test(Q.extra.text),
  'P4 extraBoss 续战：planRole=extra 时轮次签改「续战 · 七级妖兽」', Q.extra);
ok(Q.done && Q.done.dir && Q.done.dir.phase === 'done' && Q.done.tag.on === false,
  'P4 收尾：Boss 倒后导演 done，轮次签收起', Q.done && { d: Q.done.dir, tag: Q.done.tag });
ok(Q.xuechi && Q.xuechi.r1 === '守池尸魈' && Q.xuechi.r2 === '守池尸魈' && near(Q.xuechi.hpK, 1.15 * QT('xuechi', 'r2') / QT('xuechi', 'r1'), 0.03) && Q.xuechi.total === 5 && Q.xuechi.mobs === 4,
  'P4 单精英图（xuechi）：R1 elites[0] → R2 同精英强化 ×1.15（× tune.r2/tune.r1；仍 4 小怪 + 1 精英）', Q.xuechi);
ok(page3Errs.length === 0 && Q.err === '', '?duel=1 第 3 页（P4 导演）零未捕获异常', { page3Errs: page3Errs.slice(0, 2), err: Q.err });


console.log('\n== 第133轮 P4 收尾（逐图调平 / coBoss ≤1 / 字幕事件驱动 / 试炼 par ×1.1）==');
const page5 = await browser.newPage({ viewport: { width: 390, height: 844 } });
const page5Errs = [];
page5.on('pageerror', e => page5Errs.push(String(e)));
await page5.goto('file://' + join(root, 'index.html') + '?test=1&duel=1&duelgate=5');
await page5.waitForFunction(() => !!window.__FR && !!window.DUEL, null, { timeout: 15000 });
const R5 = await page5.evaluate(() => {
  const F = window.__FR, G = F.G, out = {};
  const dir = () => F.duel().dir;
  const wait = (pred, maxF, dt) => { let n = 0; while (n < maxF && !pred()) { F.tickFrames(1, dt || 0.05); n++; } return n; };
  const setup = (id, lv) => {
    F.clearProgress(); F.setLevel(lv); F.unlockAll(); F.muteStory(true); F.setGod(true);
    if (F.setWeather) F.setWeather(null);
    F.enterMap(id, 'easy');
    for (let i = 0; i < 40 && G.state === 'dialog'; i++) F.skipStory();
    if (F.setWeather) F.setWeather(null);
    if (G.player) { G.player.next = 1e12; G.player.xp = 0; }   // 冻经验：回合奖励不打断导演状态机
  };
  const tune = window.DUEL.ROUND.tune;

  // —— A. 逐图调平接线：ningcui 的 r1 / r2 / boss 倍率分别乘进 小怪 / 精英 / 主 Boss 血量 ——
  setup('ningcui', 52);
  F.tickFrames(2, 0.02);
  const tn = tune.ningcui || {};
  const m1 = G.enemies.find(e => e.duelMob), e1 = G.enemies.find(e => e.elite);
  F.spawnNear(240, 0, m1.type, false, 0);
  const bm = G.enemies[G.enemies.length - 1]; G.enemies.pop();
  F.elite(0);
  const be = G.enemies[G.enemies.length - 1]; G.enemies.pop();
  out.A = { r1: tn.r1 || 1, r2: tn.r2 || 1, boss: tn.boss || 1,
    mobK1: +(m1.maxhp / bm.maxhp).toFixed(3), eliteK1: +(e1.maxhp / be.maxhp).toFixed(3) };
  G.enemies.length = 0;
  wait(() => dir() && dir().phase === 'gap1', 60);
  wait(() => dir() && dir().phase === 'r2', 60);
  const m2 = G.enemies.find(e => e.duelMob), e2 = G.enemies.find(e => e.elite);
  F.spawnNear(240, 0, m2.type, false, 0);
  const bm2 = G.enemies[G.enemies.length - 1]; G.enemies.pop();
  F.elite(1);
  const be2 = G.enemies[G.enemies.length - 1]; G.enemies.pop();
  out.A.mobK2 = +(m2.maxhp / bm2.maxhp).toFixed(3); out.A.eliteK2 = +(e2.maxhp / be2.maxhp).toFixed(3);
  // 首领：同图同级，boss 倍率先置 1 量一次基准，再换回真值量一次
  const t0 = tune.ningcui;
  tune.ningcui = Object.assign({}, t0, { boss: 1 });
  G.enemies.length = 0;
  G.duel.phase = 'warn'; G.duel.t = 0; G.duel.warnSec = 0.05; G.duel.tag = 'warn';
  wait(() => dir() && dir().phase === 'boss', 20);
  const hpBase = G.boss ? G.boss.maxhp : 0;
  tune.ningcui = t0;
  setup('ningcui', 52);
  F.tickFrames(2, 0.02);
  G.enemies.length = 0;
  G.duel.phase = 'warn'; G.duel.t = 0; G.duel.warnSec = 0.05; G.duel.tag = 'warn';
  wait(() => dir() && dir().phase === 'boss', 20);
  const hpTuned = G.boss ? G.boss.maxhp : 0;
  out.A.bossHP = { base: Math.round(hpBase), tuned: Math.round(hpTuned), k: hpBase ? +(hpTuned / hpBase).toFixed(3) : 0 };
  if (G.boss) { G.boss.hp = G.boss.maxhp = 1e9; G.boss.spd = 0; }

  // —— B. coBoss ≤1：zhuimo / xisha 各 2 只同场强敌 → 导演图只留 1 只 ——
  out.B = {};
  for (const [id, lv] of [['zhuimo', 90], ['xisha', 460]]) {
    setup(id, lv);
    F.tickFrames(2, 0.02);
    G.enemies.length = 0;
    G.duel.phase = 'warn'; G.duel.t = 0; G.duel.warnSec = 0.05; G.duel.tag = 'warn';
    wait(() => dir() && dir().phase === 'boss', 20);
    const co = G.enemies.filter(e => e && e.coBoss && !e._dead);
    out.B[id] = { coN: co.length, names: co.map(e => e.name), boss: G.boss && G.boss.name };
    if (G.boss) { G.boss.hp = G.boss.maxhp = 1e9; G.boss.spd = 0; }
  }

  // —— C. 字幕事件驱动（ningcui）：R1 开打 3s 就出第一条 mid（早于旧 9s 死点），六个节点依次补齐 ——
  setup('ningcui', 52);
  const seq = [];
  const snap = (tag) => { const b = F.bsub(); seq.push({ tag, t: +G.time.toFixed(2), ev: b.cur && b.cur.ev, midN: G.bsub.midN, phase: dir() && dir().phase }); };
  F.tickFrames(2, 0.02); snap('start');
  F.tickFrames(30, 0.05); snap('t1.5');
  F.tickFrames(40, 0.05); snap('t3.5');
  G.enemies.length = 0;
  wait(() => dir() && dir().phase === 'gap1', 60); F.tickFrames(40, 0.05); snap('gap1+2');
  wait(() => dir() && dir().phase === 'r2', 60); F.tickFrames(50, 0.05); snap('r2+2.5');
  G.enemies.length = 0;
  wait(() => dir() && dir().phase === 'gap2', 80);
  wait(() => dir() && dir().phase === 'warn', 60); F.tickFrames(50, 0.05); snap('gap2+2.5');
  wait(() => dir() && dir().phase === 'boss', 60); snap('bossStart');
  if (G.boss) { G.boss.hp = G.boss.maxhp = 1e9; G.boss.spd = 0; }
  const tickPick = (n, dt) => { for (let i = 0; i < n; i++) { F.tickFrames(1, dt); if (G.state === 'levelup') F.autoPick(); } };   // 长驻 Boss 战会触发煞气顿悟面板，顺手自动选卡回 play
  tickPick(130, 0.05); snap('boss+6.5');
  if (G.boss) G.boss.phase2 = true;
  tickPick(170, 0.05); snap('p2+6.5');
  out.C = seq;

  // —— D. 三关试炼限时线对导演图 ×1.1 ——
  const mm = (id) => window.MAPS.find(x => x.id === id);
  out.D = { ningcui: window.trialParTimeOf(mm('ningcui')), yanwu: window.trialParTimeOf(mm('yanwu')), mishi: window.trialParTimeOf(mm('mishi')),
    dirMap: window.duelDirectorOn(mm('ningcui')), bossMap: window.duelDirectorOn(mm('mishi')) };
  out.err = F.lastError().err;
  return out;
});
const R5T = (id, k) => { const t = R5.tune && R5.tune[id]; return t && typeof t[k] === 'number' ? t[k] : 1; };
ok(R5.A && Math.abs(R5.A.mobK1 - 3.5 * R5.A.r1) <= 0.03 && Math.abs(R5.A.eliteK1 - 2.2 * R5.A.r1) <= 0.04,
  '第133轮 调平 R1：小怪 / 精英血量 = 基准 × 3.5 / 2.2 × tune.r1（ningcui ×' + R5.A.r1 + '）', R5.A);
ok(R5.A && Math.abs(R5.A.mobK2 - 3.5 * R5.A.r2) <= 0.03 && Math.abs(R5.A.eliteK2 - 2.2 * R5.A.r2) <= 0.04,
  '第133轮 调平 R2：小怪 / 精英血量 = 基准 × 3.5 / 2.2 × tune.r2（ningcui ×' + R5.A.r2 + '）', R5.A);
ok(R5.A && R5.A.bossHP.k > 0 && Math.abs(R5.A.bossHP.k - R5.A.boss) <= 0.01 && R5.A.boss !== 1,
  '第133轮 调平 R3 首领：主 Boss 血量随 tune.boss 缩放（ningcui ×' + R5.A.boss + '）', R5.A.bossHP);
ok(R5.B && R5.B.zhuimo && R5.B.zhuimo.coN === 1 && R5.B.zhuimo.names[0] === '古魔·分魂甲' && R5.B.zhuimo.boss === '古魔主魂' &&
   R5.B.xisha && R5.B.xisha.coN === 1 && R5.B.xisha.names[0] === '阴栝' && R5.B.xisha.boss === '鬼木',
  '第133轮 coBoss ≤1：zhuimo / xisha 首领登场只带 1 只同场强敌（古魔·分魂甲 / 阴栝）', R5.B);
const _c = (tag) => (R5.C || []).find(x => x.tag === tag) || {};
ok(_c('start').ev === 'open' && _c('start').midN === 1 && _c('t1.5').midN === 1 && _c('t3.5').midN === 2 && _c('t3.5').ev === 'mid' && _c('t3.5').t < 5,
  '第133轮 字幕事件驱动：R1 开打 3s 就出第一条中段（旧时钟要等 9s）', R5.C && R5.C.slice(0, 4));
ok(_c('gap1+2').midN >= 3 && _c('r2+2.5').midN >= 4 && _c('gap2+2.5').midN >= 5 && _c('boss+6.5').midN >= 6 && _c('p2+6.5').midN === 7,
  '第133轮 字幕事件驱动：R1 清场 / R2 开打 / R2 清场·静场 / 首领开打 / 二阶段依次补到 6 条', (R5.C || []).slice(-4));
ok(R5.D && R5.D.dirMap === true && R5.D.bossMap === false && R5.D.ningcui === 121 && R5.D.yanwu === 75 && R5.D.mishi === 70,
  '第133轮 试炼限时线：导演图 ×1.1（ningcui 110→121 / yanwu 68→75），非导演图 mishi 仍 70', R5.D);
ok(page5Errs.length === 0 && R5.err === '', '?duel=1 第 5 页（P4 收尾）零未捕获异常', { page5Errs: page5Errs.slice(0, 2), err: R5.err });


console.log('\n== 第134/135轮 大衍挂机自动应对（红看破 / 蓝弹反 / 黑纯闪 · 收益 ×1/5）==');
const page6 = await browser.newPage({ viewport: { width: 390, height: 844 } });
const page6Errs = [];
page6.on('pageerror', e => page6Errs.push(String(e)));
await page6.goto('file://' + join(root, 'index.html') + '?test=1&duel=1&duelgate=6');
await page6.waitForFunction(() => !!window.__FR && !!window.DUEL, null, { timeout: 15000 });
const R6 = await page6.evaluate(() => {
  const F = window.__FR, G = F.G, out = {};
  out.num = window.DUEL.NUM.auto ? window.DUEL.NUM.auto.rewardMul : null;
  function setup() {
    F.clearProgress(); F.setLevel(40); F.unlockAll(); F.muteStory(true); F.setGod(false); if (F.setWeather) F.setWeather(null);
    F.enterMap('mishi', 'easy');
    for (let i = 0; i < 40 && G.state === 'dialog'; i++) F.skipStory();
    if (F.setWeather) F.setWeather(null);
    if (F.setSpawn) F.setSpawn(false);
    G.enemies.length = 0; G.ebullets.length = 0; G.hazards.length = 0; G.tells.length = 0; G.zones.length = 0;
    G.boss = null; G.bossSpawned = false; G.bossActive = false; G.bossWarned = true;
    F.boss();
    const p = G.player; p.maxhp = 100000; p.hp = 50000; p.iv = 0;
    if (G.boss) { G.boss.spd = 0; G.boss.hp = G.boss.maxhp; G.boss.ward = G.boss.wardMax; }
    return p;
  }
  function clean() {
    const p = G.player, b = G.boss;
    p.iv = 0; p.hp = 50000; p.maxhp = 100000;
    G.parry.state = 'idle'; G.parry.cd = 0; G.parry.chain = 0; G.parry.chainT = 0; G.parry.vulnT = 0; G.parry.vulnE = null; G.parry.holdT = 0; G.parry.autoTap = 0;
    G.parry.winMul = 1; G.parryLastPressT = null;
    G.dashCd = 0; G.dashAt = -99; G.edgeT = 0; G.hitStop = 0; G.texts.length = 0; G.tells.length = 0; G.flash = 0; G.shake = 0;
    if (G.sha) G.sha.v = 0;
    if (b) { b.ward = b.wardMax; b.stunT = 0; b.hp = b.maxhp; b.phaseT = 0; b.plan = null; b.planTicks = null; }   // 去掉 Boss 战法带来的额外乘区，只量弹反本身
  }
  // 跑一次 hitPlayer：mode = tap / dodge / none；auto = 大衍挂机 开 / 关
  function run(mode, col, auto, pre) {
    setup(); clean();
    out.wardMax = G.boss ? +G.boss.wardMax.toFixed(1) : 0;
    F.autoMode(auto);
    if (pre) pre();
    G.texts.length = 0;
    const b = G.boss, bh0 = b.hp;
    const rnd = Math.random; Math.random = () => 0.999;   // 关暴击，量干净的 1/5
    let r;
    try { r = F.duelHitTest(300, col, mode); } finally { Math.random = rnd; }
    r.dhp = Math.round(bh0 - b.hp);
    r.autoOn = G.autoOn;
    r.iv = +(G.player.iv || 0).toFixed(2);
    return r;
  }
  // A. 手动基准（未开挂机，原规则不变）
  out.mRed = run('dodge', 'red', false);
  out.mBlack = run('dodge', 'black', false);
  out.mBlue = run('tap', 'blue', false);
  // B. 大衍挂机自动应对
  out.aRed = run('none', 'red', true);
  out.aBlack = run('none', 'black', true);
  out.aBlue = run('none', 'blue', true);
  // C. 资源没备好就照常吃招：闪身冷却中 / 弹反状态不对 / 没佩护体法宝
  out.aRedCd = run('none', 'red', true, () => { G.dashCd = 1.5; });
  out.aBlueCd = run('none', 'blue', true, () => { G.parry.state = 'cd'; G.parry.cd = 0.8; });
  out.aBlueNoGear = run('none', 'blue', true, () => { F.parryEquip(''); });
  F.parryEquip('g_xt_ftd');
  F.autoMode(false);
  // D. 端到端：弹幕飞向挂机主角（挂机不再绕开红 / 蓝弹 → 命中瞬间自动应对）
  function e2e(col) {
    setup(); clean();
    G.boss = null; G.bossActive = false; G.bossSpawned = false; G.enemies.length = 0;
    F.autoMode(true);
    const p = G.player; p.x = 0; p.y = 0; p.dir = 1;
    const parry0 = G.stats.parry;
    G.ebullets.length = 0; G.texts.length = 0;
    G.ebullets.push({ x: 60, y: 0, vx: -200, vy: 0, r: 8, dmg: 300, life: 3, dcol: col });
    let n = 0, moved0 = 0;
    const x0 = p.x, y0 = p.y;
    for (; n < 70; n++) {
      F.tickFrames(1, 0.01);
      if (n === 8) moved0 = +Math.hypot(p.x - x0, p.y - y0).toFixed(1);   // 命中前有没有被走路绕开
      if (p.hp < 50000 || G.dashAt > 0 || G.stats.parry > parry0) break;
    }
    return { n, moved0, hp: Math.round(p.hp), dashAt: +G.dashAt.toFixed(2), dashCd: +G.dashCd.toFixed(2), parried: G.stats.parry - parry0,
      eb: G.ebullets.length, texts: (G.texts || []).map(t => t.text || '').join('|') };
  }
  out.eRed = e2e('red');
  out.eBlue = e2e('blue');
  // 白弹仍走原来的「挂机侧身绕开」（不闪身、不弹反）
  {
    setup(); clean();
    G.boss = null; G.bossActive = false; G.bossSpawned = false; G.enemies.length = 0;
    F.autoMode(true);
    const p = G.player; p.x = 0; p.y = 0;
    G.ebullets.length = 0;
    G.ebullets.push({ x: 60, y: 0, vx: -200, vy: 0, r: 8, dmg: 1, life: 3 });
    const x0 = p.x, y0 = p.y;
    F.tickFrames(8, 0.01);
    out.eWhite = { moved: +Math.hypot(p.x - x0, p.y - y0).toFixed(1), dashCd: +G.dashCd.toFixed(2), iv: +p.iv.toFixed(2) };
  }
  F.autoMode(false);
  out.autoK = { off: F.duel().autoK };
  F.autoMode(true); out.autoK.on = F.duel().autoK; F.autoMode(false);
  out.err = F.lastError().err;
  return out;
});
const R6W = R6.wardMax || 0;
ok(R6.num === 0.2 && R6.autoK && R6.autoK.off === 1 && R6.autoK.on === 0.2,
  '第134轮 收益系数：DUEL.NUM.auto.rewardMul = 0.2；手动 autoK = 1 / 大衍挂机 autoK = 0.2', R6.autoK);
ok(R6.mRed.taken <= 0 && near(R6.mRed.vulnT, 5.0, 0.05) && near(R6.mRed.ward, R6W * 0.64, 0.3) && R6.mRed.sha >= 25.5 && near(R6.mRed.edge, 2.4, 0.01) &&
   near(R6.mRed.dashCd, 0, 0.01) && R6.mRed.dhp > 0 && /看破反击/.test(R6.mRed.texts) && /引气 \+2500/.test(R6.mRed.texts) &&
   /看破/.test(R6.mRed.texts) && !/自动/.test(R6.mRed.texts),
  '第135轮 手动基准 · 红招看破：破绽 5.0s · 削罩 36% · 回煞 26 · 锋芒 2.4s · 引气 2.5% · 闪 CD 清零 + 鬼步反击', R6.mRed);
ok(R6.mBlack.taken === 0 && R6.mBlack.vulnT === 0 && R6.mBlack.sha === 0 && near(R6.mBlack.ward, R6W, 0.3) && R6.mBlack.dhp === 0 &&
   near(R6.mBlack.edge, 0, 0.01) && /闪 · 全力/.test(R6.mBlack.texts) && !/看破/.test(R6.mBlack.texts),
  '第135轮 手动基准 · 黑招闪身：纯免伤 0 收益（无看破 / 无削罩 / 无回煞 / 无反击）→「闪 · 全力」', R6.mBlack);
ok(R6.mBlue.parried === 1 && R6.mBlue.dhp > 0 && near(R6.mBlue.vulnT, 3.8, 0.01) && near(R6.mBlue.ward, R6W * 0.72, 0.3) && near(R6.mBlue.edge, 2.0, 0.01) &&
   /削罩 -28%/.test(R6.mBlue.texts) && /引气 \+3500/.test(R6.mBlue.texts) && /煞气 \+30/.test(R6.mBlue.texts) && /破 · /.test(R6.mBlue.texts) && /反击 /.test(R6.mBlue.texts),
  '第135轮 手动基准 · 蓝招弹反：削罩 28% · 破绽 3.8s · 反震 ×1.5 · 回煞 30 · 引气 3.5% · 锋芒 2.0s + 鬼步反击 + 破招', R6.mBlue);
ok(R6.aRed.taken <= 0 && near(R6.aRed.vulnT, 1.0, 0.02) && near(R6.aRed.ward, R6W * 0.928, 0.3) && near(R6.aRed.sha, 5.2, 0.02) && near(R6.aRed.edge, 0.48, 0.01) &&
   near(R6.aRed.dashCd, 2.5, 0.05) && near(R6.aRed.iv, 0.3, 0.01) && /自动 · 看破/.test(R6.aRed.texts) && /破绽 1\.0 秒/.test(R6.aRed.texts) && /引气 \+500/.test(R6.aRed.texts) &&
   R6.aRed.dhp === 0 && !/反击/.test(R6.aRed.texts),
  '第135轮 自动红招：挂机自动闪身看破，收益 ×1/5（破绽 1.0s · 削罩 7.2% · 回煞 5.2 · 锋芒 0.48s · 引气 0.5%；不鬼步不反击，仍吃闪身 CD 2.5s）', R6.aRed);
ok(R6.aBlack.taken === 0 && R6.aBlack.vulnT === 0 && R6.aBlack.sha === 0 && near(R6.aBlack.ward, R6W, 0.3) && R6.aBlack.dhp === 0 &&
   /闪 · 全力/.test(R6.aBlack.texts) && !/看破/.test(R6.aBlack.texts),
  '第135轮 自动黑招：自动闪身纯免伤 0 收益（无看破 · 无削罩 · 无回煞 · 无反击）', R6.aBlack);
ok(R6.aBlue.parried === 1 && near(R6.aBlue.vulnT, 0.76, 0.01) && near(R6.aBlue.ward, R6W * 0.944, 0.3) && near(R6.aBlue.edge, 0.4, 0.01) && R6.aBlue.st === 'idle' &&
   /自动 · 格开/.test(R6.aBlue.texts) && /削罩 -6%/.test(R6.aBlue.texts) && /引气 \+700/.test(R6.aBlue.texts) && /煞气 \+6/.test(R6.aBlue.texts) &&
   !/破 · /.test(R6.aBlue.texts) && !/反击/.test(R6.aBlue.texts),
  '第135轮 自动蓝招：挂机自动弹反，收益 ×1/5（削罩 5.6% · 破绽 0.76s · 引气 0.7% · 回煞 6；不鬼步不反击、不喊破招、弹反完回 idle）', R6.aBlue);
{
  const numOf = s => { const m = String(s).match(/反震 ([0-9.]+)(万|亿)?/); if (!m) return 0; return parseFloat(m[1]) * (m[2] === '亿' ? 1e8 : (m[2] === '万' ? 1e4 : 1)); };
  const mv = numOf(R6.mBlue.texts), av = numOf(R6.aBlue.texts);
  ok(mv > 0 && av > 0 && Math.abs(av - mv * 0.2) <= Math.max(2, mv * 0.03) && R6.mBlue.dhp > mv,
    '第135轮 自动反震 = 手动反震 ×1/5（同图同 Boss · 关暴击 · 无战法干扰；手动另计鬼步反击，不计入比值）', { manual: mv, auto: av, ratio: +(av / mv).toFixed(3) });
}
ok(R6.aRedCd.taken > 250 && R6.aRedCd.vulnT === 0 && R6.aRedCd.sha === 0 && near(R6.aRedCd.ward, R6W, 0.3) && !/看破/.test(R6.aRedCd.texts) &&
   R6.aBlueCd.taken > 250 && R6.aBlueCd.parried === 0 && near(R6.aBlueCd.ward, R6W, 0.3) &&
   R6.aBlueNoGear.taken > 250 && R6.aBlueNoGear.parried === 0,
  '第134轮 资源没好照常吃招：闪身冷却中红招不闪、弹反 CD 中蓝招不弹、未佩护体法宝不弹（无看破 / 无削罩）', { redCd: R6.aRedCd, blueCd: R6.aBlueCd, noGear: R6.aBlueNoGear });
ok(R6.eRed.moved0 === 0 && R6.eRed.hp >= 50000 && R6.eRed.dashAt > 0 && near(R6.eRed.dashCd, 2.5, 0.05) && R6.eRed.eb === 0 && /自动 · 看破/.test(R6.eRed.texts) &&
   R6.eBlue.moved0 === 0 && R6.eBlue.hp >= 50000 && R6.eBlue.parried === 1 && R6.eBlue.eb === 0 && /自动 · 格开/.test(R6.eBlue.texts) && /引气 \+700/.test(R6.eBlue.texts),
  '第134/135轮 端到端：挂机不再绕开红 / 蓝弹（命中前原地不动）→ 命中瞬间自动闪身看破 / 自动弹反，免伤（蓝回气 0.7% = +700）', { red: R6.eRed, blue: R6.eBlue });
ok(R6.eWhite.moved > 2 && R6.eWhite.dashCd === 0 && R6.eWhite.iv === 0,
  '第134轮 对照：白弹仍走挂机原侧身（纯走路让开，不闪身、不弹反）', R6.eWhite);
ok(page6Errs.length === 0 && R6.err === '', '?duel=1 第 6 页（大衍自动应对）零未捕获异常', { page6Errs: page6Errs.slice(0, 2), err: R6.err });

console.log('\n== 第135轮 135-B 命中前慢动作反应窗（红 / 蓝 / 黑 · k=0.40 · 0.75s · 冷却 1.5s）==');
const page7 = await browser.newPage({ viewport: { width: 390, height: 844 } });
const page7Errs = [];
page7.on('pageerror', e => page7Errs.push(String(e)));
await page7.goto('file://' + join(root, 'index.html') + '?test=1&duel=1&duelgate=7');
await page7.waitForFunction(() => !!window.__FR && !!window.DUEL, null, { timeout: 15000 });
const R7 = await page7.evaluate(() => {
  const F = window.__FR, G = F.G, out = {};
  out.cfg = Object.assign({}, window.DUEL.NUM.slow);
  F.clearProgress(); F.setLevel(40); F.unlockAll(); F.muteStory(true); F.setGod(false); if (F.setWeather) F.setWeather(null);
  F.enterMap('mishi', 'easy');
  for (let i = 0; i < 40 && G.state === 'dialog'; i++) F.skipStory();
  if (F.setWeather) F.setWeather(null);
  if (F.setSpawn) F.setSpawn(false);
  G.enemies.length = 0; G.ebullets.length = 0; G.hazards.length = 0; G.tells.length = 0; G.zones.length = 0;
  G.boss = null; G.bossSpawned = false; G.bossActive = false; G.bossWarned = true;
  F.boss();
  const p = G.player; p.maxhp = 100000; p.hp = 100000; p.iv = 0;
  if (G.boss) { G.boss.spd = 0; G.boss.hp = G.boss.maxhp; }
  out.state = G.state;
  const eb0 = () => { G.ebullets.length = 0; G.hazards.length = 0; G.tells.length = 0; G.enemies.length = 0; if (G.boss) G.boss.pending = null; };
  const reset = () => { eb0(); F.duelSlowReset(); };
  const mkBullet = (col, dist, ang, spd, r) => {
    const a = ang == null ? Math.PI : ang;
    const x0 = p.x - Math.cos(a) * dist, y0 = p.y - Math.sin(a) * dist;
    const b = { x: x0, y: y0, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, r: r || 10, dmg: 10, life: 4, dcol: col };
    G.ebullets.push(b); return b;
  };
  out.base = F.duelSlow();
  reset(); out.idle = F.duelSlowStep(0.016);

  // 1) 红弹 ETA ≈ 0.24s（速度 300 · 距离 90 · r 10 · p.r 9）
  reset(); mkBullet('red', 90, null, 300, 10);
  out.redTrig = F.duelSlowStep(0.016);
  for (let i = 0; i < 14; i++) F.duelSlowStep(0.05);   // 0.70s → hold 0.05
  out.capMid = F.duelSlow();
  out.capEnd = F.duelSlowStep(0.05);                    // 0.75s → hold 0
  for (let i = 0; i < 20; i++) F.duelSlowStep(0.05);   // 冷却走完
  out.redSame = F.duelSlow();

  // 2) 冷却期内的新弹不触发；冷却过后才触发
  reset(); mkBullet('red', 90, null, 300, 10);
  F.duelSlowStep(0.016);
  for (let i = 0; i < 16; i++) F.duelSlowStep(0.05);
  G.ebullets.length = 0; mkBullet('blue', 90, null, 300, 10);
  out.cdBlocked = F.duelSlowStep(0.016);
  for (let i = 0; i < 16; i++) F.duelSlowStep(0.05);
  out.cdAfter = F.duelSlowStep(0.016);

  // 3) 三色提示条
  reset(); mkBullet('blue', 90, null, 300, 10); out.blueTrig = F.duelSlowStep(0.016);
  reset(); mkBullet('black', 90, null, 300, 10); out.blackTrig = F.duelSlowStep(0.016);

  // 4) 白弹 / 擦边 / 太远 不触发
  reset(); mkBullet('white', 90, null, 300, 10); out.whiteTrig = F.duelSlowStep(0.016);
  reset(); mkBullet('red', 200, 0.6, 300, 10); out.missTrig = F.duelSlowStep(0.016);
  reset(); mkBullet('red', 160, null, 300, 10); out.farTrig = F.duelSlowStep(0.016);

  // 5) Boss 彩色读条（红 / 蓝 / 黑 pending 剩余 ≤ 0.28s）
  const b = G.boss;
  out.bossCols = b.duel ? b.duel.colors.slice() : null;
  const idx = { red: -1, blue: -1, black: -1 };
  if (b.duel) { idx.red = b.duel.colors.indexOf('red'); idx.blue = b.duel.colors.indexOf('blue'); idx.black = b.duel.colors.indexOf('black'); }
  out.idx = idx;
  if (idx.red >= 0) { reset(); b.pending = { sk: b.kit.skills[idx.red], t: 0.2, tgt: null, dmg: 0 }; out.pendRed = F.duelSlowStep(0.016); b.pending = null; }
  if (idx.blue >= 0) { reset(); b.pending = { sk: b.kit.skills[idx.blue], t: 0.25, tgt: null, dmg: 0 }; out.pendBlue = F.duelSlowStep(0.016); b.pending = null; }
  if (idx.black >= 0) { reset(); b.pending = { sk: b.kit.skills[idx.black], t: 0.25, tgt: null, dmg: 0 }; out.pendBlack = F.duelSlowStep(0.016); b.pending = null; }

  // 6) 小怪红突进（redPhase=dash · 速度 570 · 距离 140 → ETA ≈ 0.21s）
  reset();
  G.enemies.push({ _dead: false, duelRed: true, redPhase: 'dash', redKind: 'dash', _dashCol: 'red', redAng: Math.PI, x: p.x + 140, y: p.y, r: 10, spd: 60, hp: 100, maxhp: 100 });
  out.dashTrig = F.duelSlowStep(0.016);

  // 7) 彩色地面区刚生成且主角在内
  reset();
  G.hazards.push({ kind: 'zone', x: p.x, y: p.y, r: 80, age: 0.02, t: 1.5, dmg: 10, dcol: 'blue' });
  out.hazTrig = F.duelSlowStep(0.016);

  // 8) 挂机 / 联机 / 非战斗态不触发
  reset(); mkBullet('red', 90, null, 300, 10);
  F.autoMode(true); out.autoTrig = F.duelSlowStep(0.016); F.autoMode(false);
  reset(); mkBullet('red', 90, null, 300, 10);
  G.coopRole = 'host'; out.coopTrig = F.duelSlowStep(0.016); G.coopRole = null;
  reset(); mkBullet('red', 90, null, 300, 10);
  { const st0 = G.state; G.state = 'dialog'; out.dialogTrig = F.duelSlowStep(0.016); G.state = st0; }

  // 9) 强设 + __FR.tickFrames 不受慢动作影响（update(d) 原速）
  reset();
  out.force = F.duelSlowForce(0.25, 0.5);
  const t0 = G.time; F.tickFrames(10, 0.05); out.tfDelta = +(G.time - t0).toFixed(3);
  out.forceStep = F.duelSlowStep(0.016);
  F.duelSlowReset();
  out.afterReset = F.duelSlow();

  out.err = F.lastError().err;
  return out;
});
ok(R7.cfg && R7.cfg.lead === 0.28 && R7.cfg.k === 0.4 && R7.cfg.maxReal === 0.75 && R7.cfg.cd === 1.5,
  '第135轮 135-B：DUEL.NUM.slow = lead 0.28s / k 0.40 / maxReal 0.75s / cd 1.5s', R7.cfg);
ok(R7.base && R7.base.on === true && R7.base.cur === 1 && R7.base.ui === false && R7.idle.cur === 1 && R7.idle.stepK === 1 && R7.idle.n === 0,
  '第135轮 135-B 无威胁：流速倍率 1 · 不触发 · 提示层不亮', { base: R7.base, idle: R7.idle });
ok(R7.redTrig.cur === 0.4 && R7.redTrig.stepK === 0.4 && R7.redTrig.n === 1 && R7.redTrig.col === 'red' && R7.redTrig.ui === true &&
   R7.redTrig.dcol === 'red' && R7.redTrig.hint === '红 · 只能闪' && near(R7.redTrig.hold, 0.75, 0.01) && near(R7.redTrig.cd, 1.5, 0.02),
  '第135轮 135-B 红弹 ETA 0.24s：触发 → k=0.40 · hold 0.75s · cd 1.5s · 提示条「红 · 只能闪」+ .on', R7.redTrig);
ok(R7.capMid.cur === 0.4 && R7.capMid.ui === true && R7.capEnd.cur === 1 && R7.capEnd.ui === false && R7.capEnd.hold === 0 && R7.capEnd.hint === '',
  '第135轮 135-B 时长：真实 0.70s 仍慢（0.40）· 0.75s 到点退出（cur 1 · 提示层收起）', { mid: R7.capMid, end: R7.capEnd });
ok(R7.redSame.n === 1 && R7.redSame.cur === 1 && R7.redSame.cd === 0 && R7.redSame.ui === false,
  '第135轮 135-B 同一发实例只触发一次：冷却走完整发旧弹不再触发（n 仍 1）', R7.redSame);
ok(R7.cdBlocked.cur === 1 && R7.cdBlocked.n === 1 && R7.cdBlocked.cd > 0 && R7.cdAfter.cur === 0.4 && R7.cdAfter.n === 2 &&
   R7.cdAfter.col === 'blue' && R7.cdAfter.hint === '蓝 · 弹反',
  '第135轮 135-B 冷却 1.5s：冷却中的新弹不触发；冷却过后同一发触发（n 1→2 · 蓝提示条）', { blocked: R7.cdBlocked, after: R7.cdAfter });
ok(R7.blueTrig.cur === 0.4 && R7.blueTrig.col === 'blue' && R7.blueTrig.hint === '蓝 · 弹反' && R7.blueTrig.ui === true &&
   R7.blackTrig.cur === 0.4 && R7.blackTrig.col === 'black' && R7.blackTrig.hint === '黑 · 全力 · 闪' && R7.blackTrig.ui === true,
  '第135轮 135-B 蓝 / 黑弹：同样触发 · 提示条「蓝 · 弹反」/「黑 · 全力 · 闪」', { blue: R7.blueTrig, black: R7.blackTrig });
ok(R7.whiteTrig.cur === 1 && R7.whiteTrig.n === 0 && R7.whiteTrig.ui === false &&
   R7.missTrig.cur === 1 && R7.missTrig.n === 0 && R7.farTrig.cur === 1 && R7.farTrig.n === 0,
  '第135轮 135-B 不触发：白弹 / 擦边飞过 / 还差 0.5s+ 的远弹', { white: R7.whiteTrig, miss: R7.missTrig, far: R7.farTrig });
ok(R7.idx.red >= 0 && R7.pendRed && R7.pendRed.cur === 0.4 && R7.pendRed.col === 'red' && R7.pendRed.hint === '红 · 只能闪' &&
   R7.pendBlue && R7.pendBlue.cur === 0.4 && R7.pendBlue.col === 'blue' &&
   (R7.idx.black < 0 || (R7.pendBlack && R7.pendBlack.cur === 0.4 && R7.pendBlack.col === 'black')),
  '第135轮 135-B Boss 彩色读条：剩余 ≤ 0.28s 触发（红 / 蓝 / 黑 pending 读同色）', { cols: R7.bossCols, pendRed: R7.pendRed, pendBlue: R7.pendBlue, pendBlack: R7.pendBlack });
ok(R7.dashTrig.cur === 0.4 && R7.dashTrig.col === 'red' && R7.dashTrig.hint === '红 · 只能闪' &&
   R7.hazTrig.cur === 0.4 && R7.hazTrig.col === 'blue' && R7.hazTrig.hint === '蓝 · 弹反',
  '第135轮 135-B 小怪红突进（ETA ≈ 0.21s）与刚生成的彩色地面区（人在圈内）→ 触发', { dash: R7.dashTrig, haz: R7.hazTrig });
ok(R7.autoTrig.cur === 1 && R7.autoTrig.n === 0 && R7.coopTrig.cur === 1 && R7.coopTrig.n === 0 && R7.dialogTrig.cur === 1 && R7.dialogTrig.n === 0,
  '第135轮 135-B 不触发：挂机（autoOn）/ 联机（coopRole）/ 非战斗态（state≠play）', { auto: R7.autoTrig, coop: R7.coopTrig, dialog: R7.dialogTrig });
ok(R7.force.cur === 0.25 && R7.force.ui === true && R7.force.hint === '红 · 只能闪' && R7.forceStep.cur === 0.25 && R7.forceStep.stepK === 0.25 &&
   R7.tfDelta === 0.5 && R7.afterReset.cur === 1 && R7.afterReset.n === 0 && R7.afterReset.ui === false,
  '第135轮 135-B 强设 0.25×/0.5s：cur 0.25 · 提示亮；__FR.tickFrames(10×0.05) 仍推进 0.5s（不走慢动作）；复位归零', { force: R7.force, step: R7.forceStep, tfDelta: R7.tfDelta, reset: R7.afterReset });
ok(page7Errs.length === 0 && R7.err === '' && R7.state === 'play', '?duel=1 第 7 页（慢动作反应窗）零未捕获异常', { page7Errs: page7Errs.slice(0, 2), err: R7.err, state: R7.state });

console.log('\n== 第135轮 135-C 连按惩罚（0.40s 内再按「护」→ 点按窗口 1/3）+ 调平复核 ==');
const page8 = await browser.newPage({ viewport: { width: 390, height: 844 } });
const page8Errs = [];
page8.on('pageerror', e => page8Errs.push(String(e)));
await page8.goto('file://' + join(root, 'index.html') + '?test=1&duel=1&duelgate=8');
await page8.waitForFunction(() => !!window.__FR && !!window.DUEL, null, { timeout: 15000 });
const R8 = await page8.evaluate(() => {
  const F = window.__FR, G = F.G, out = {};
  out.cfg = Object.assign({}, window.DUEL.NUM.mash);
  const BA = window.DUEL.NUM.blackArts;
  out.arts = BA ? { ids: BA.ids.slice(), shaPct: BA.shaPct, breakSec: BA.breakSec, holdBreakSec: BA.holdBreakSec } : null;
  out.paceTune = Object.keys(window.DUEL.ROUND.tune || {}).length;
  F.clearProgress(); F.setLevel(40); F.unlockAll(); F.muteStory(true); F.setGod(false);
  if (F.setWeather) F.setWeather(null);
  F.enterMap('mishi', 'easy');
  for (let i = 0; i < 40 && G.state === 'dialog'; i++) F.skipStory();
  if (F.setWeather) F.setWeather(null);
  if (F.setSpawn) F.setSpawn(false);
  G.enemies.length = 0; G.ebullets.length = 0; G.hazards.length = 0; G.tells.length = 0; G.zones.length = 0;
  G.boss = null; G.bossSpawned = false; G.bossActive = false; G.bossWarned = true;
  F.boss();
  const p = G.player; p.maxhp = 100000; p.hp = 100000; p.iv = 0;
  p.next = 1e12; p.xp = 0;   // 冻经验：防顿悟弹窗把 G.state 打成 levelup（tickFrames 只推 play）
  if (G.boss) { G.boss.spd = 0; G.boss.hp = 1e9; }
  out.state = G.state;
  const pr = G.parry;
  const rset = () => {
    pr.state = 'idle'; pr.cd = 0; pr.pressT = 0; pr.holdT = 0; pr.shaLow = false; pr.autoTap = 0; pr.winMul = 1;
    pr.chain = 0; pr.chainT = 0; pr.vulnT = 0; pr.vulnE = null;
    G.parryLastPressT = null; G.time = 10; G.texts.length = 0; G.duelStunT = 0; G.duelBreakT = 0; p.iv = 0.01;
    if (F.duelHeat) F.duelHeat(0);
    p.hp = p.maxhp = 100000;
    if (G.sha) { G.sha.v = (G.sha.need || 120); G.sha.pending = 0; G.sha.cool = 9999; }   // 压住煞气顿悟（tickFrames 里不让弹选卡打断）
  };
  out.base = F.parryWin().base;

  // 1) 首次按：满窗、无飘字
  rset();
  F.parryPress();
  out.first = F.parryWin(); out.firstTexts = G.texts.map(t => t.text || '').join('|');
  F.parryRelease();

  // 2) 0.20s 内再按：缩成 1/3 + 飘字
  G.time += 0.20;
  F.parryPress();
  out.second = F.parryWin(); out.secondTexts = G.texts.map(t => t.text || '').join('|');

  // 3) 缩窗后推 0.10s（> 1/3 窗、< 满窗）→ 已转 hold（掉进架势）
  const w3 = F.parryWin();
  F.tickFrames(2, 0.05);
  out.shrunk = { before: w3, after: F.parryWin() };

  // 4) 对照：隔 0.50s 再按恢复满窗；0.10s 后仍 arming
  rset(); F.parryPress(); F.parryRelease(); G.time += 0.50; F.parryPress();
  const w4 = F.parryWin();
  F.tickFrames(2, 0.05);
  out.fresh = { before: w4, after: F.parryWin() };

  // 5) 连按 3 次（每 0.10s）：1 → 1/3 → 1/3
  rset();
  out.seq = [];
  for (let i = 0; i < 3; i++) { F.parryPress(); out.seq.push(F.parryWin().winMul); F.parryRelease(); G.time += 0.10; }

  // 6) 连按缩窗后 0.10s 撞上蓝招（正常 0.28s 窗本该弹反）→ 已成 hold = 架势硬挡（拿不到弹反收益）
  rset();
  F.parryPress(); F.parryRelease(); G.time += 0.20; F.parryPress();
  F.tickFrames(2, 0.05);
  const rM = F.duelHitTest(300, 'blue', 'hold');
  out.mashBlue = { st: F.parryWin().state, taken: rM.taken, parried: rM.parried, stun: rM.stunT, sha: rM.sha, texts: rM.texts };

  // 7) 对照：不连按、0.10s 后被蓝打中 → 正常弹反（破绽 + 削罩 + 反击）
  rset();
  F.parryPress();
  const rN = F.duelHitTest(300, 'blue', 'tap');
  out.freshBlue = { win: F.parryWin().win, taken: rN.taken, parried: rN.parried, texts: rN.texts };

  // 8) 复位：重进地图（resetRun）清掉上一次按「护」时刻与 winMul
  F.parryPress();
  out.lastSet = F.parryWin().last != null;
  F.parryRelease();
  F.enterMap('mishi', 'easy');
  out.afterReset = { last: G.parryLastPressT == null ? null : G.parryLastPressT, winMul: G.parry ? G.parry.winMul : null };

  out.err = F.lastError().err;
  return out;
});
ok(R8.cfg && R8.cfg.gap === 0.40 && near(R8.cfg.windowMul, 1 / 3, 0.001),
  '第135轮 135-C：DUEL.NUM.mash = gap 0.40s / windowMul 1/3', R8.cfg);
ok(R8.arts && R8.arts.ids.join(',') === 'hutijian,buxiu' && R8.arts.shaPct === 0.5 && R8.arts.breakSec === 0.6 && R8.arts.holdBreakSec === 1.0,
  '第135轮 135-C：DUEL.NUM.blackArts = 护体剑盾 / 不朽金云 · 煞气 -50% · 破防 0.6 / 1.0s', R8.arts);
ok(R8.paceTune === 22, '第135轮 135-C：22 图三轮调平表在全（本轮复核后未改倍率）', R8.paceTune);
ok(R8.first.winMul === 1 && R8.first.win === R8.base && R8.first.state === 'arming' && R8.firstTexts === '',
  '第135轮 135-C 首次按「护」：满窗（= 载体窗口）· 无连按飘字', R8.first);
ok(near(R8.second.winMul, 1 / 3, 0.002) && near(R8.second.win, R8.base / 3, 0.003) && R8.second.state === 'arming' &&
   /连按 · 窗口 1\/3/.test(R8.secondTexts),
  '第135轮 135-C 0.20s 内再按：窗口缩成 1/3 + 飘字「连按 · 窗口 1/3」', R8.second);
ok(R8.shrunk.before.state === 'arming' && R8.shrunk.after.state === 'hold' && near(R8.shrunk.after.t - R8.shrunk.before.t, 0.10, 0.011),
  '第135轮 135-C 缩窗生效：再推 0.10s（> 1/3 窗、< 满窗）arming 已转 hold', R8.shrunk);
ok(R8.fresh.before.winMul === 1 && R8.fresh.before.win === R8.base && R8.fresh.after.state === 'arming',
  '第135轮 135-C 对照：隔 0.50s 再按恢复满窗，0.10s 后仍 arming', R8.fresh);
ok(R8.seq.length === 3 && R8.seq[0] === 1 && near(R8.seq[1], 1 / 3, 0.002) && near(R8.seq[2], 1 / 3, 0.002),
  '第135轮 135-C 连按 3 次（每 0.10s）：窗口 1 → 1/3 → 1/3', R8.seq);
ok(R8.mashBlue.taken === 0 && R8.mashBlue.parried === 0 && near(R8.mashBlue.stun, 0.30, 0.01) &&
   /硬挡 · 煞气 -35%/.test(R8.mashBlue.texts) && !/反击 /.test(R8.mashBlue.texts) && R8.mashBlue.st === 'hold',
  '第135轮 135-C 连按后撞上蓝招：掉进架势硬挡（免伤 · 煞气 -35% · 硬直 0.30s），拿不到弹反收益', R8.mashBlue);
ok(R8.freshBlue.taken === 0 && R8.freshBlue.parried === 1 && /反击 /.test(R8.freshBlue.texts) && /破绽/.test(R8.freshBlue.texts),
  '第135轮 135-C 对照：不连按、同是 0.10s 后被蓝打中 → 正常弹反（破绽 + 反击）', R8.freshBlue);
ok(R8.lastSet === true && R8.afterReset.last === null && R8.afterReset.winMul === 1,
  '第135轮 135-C 复位：resetRun 清 parryLastPressT 与 winMul', R8.afterReset);
ok(page8Errs.length === 0 && R8.err === '' && R8.state === 'play',
  '?duel=1 第 8 页（连按惩罚）零未捕获异常', { page8Errs: page8Errs.slice(0, 2), err: R8.err });

// ================= 第137轮 敌人战斗逻辑与积极性（白招突刺 / 压力值 / 变招复读）+ 第138轮 小怪不轮换 =================
console.log('\n== 第137/138轮 敌人战斗逻辑与积极性（不轮换 · 近战压上 / 远程游弋 / 压力值 / 复读）==');
const page9 = await browser.newPage({ viewport: { width: 390, height: 844 } });
const page9Errs = [];
page9.on('pageerror', e => page9Errs.push(String(e)));
await page9.goto('file://' + join(root, 'index.html') + '?test=1&duel=1&duelgate=9');
await page9.waitForFunction(() => !!window.__FR && !!window.DUEL, null, { timeout: 15000 });
const R9 = await page9.evaluate(() => {
  const F = window.__FR, G = F.G, out = {};
  const enter = () => {
    F.clearProgress(); F.setLevel(40); F.unlockAll(); F.muteStory(true); F.setGod(false);
    if (F.setWeather) F.setWeather(null);
    F.enterMap('mishi', 'easy');
    for (let i = 0; i < 40 && G.state === 'dialog'; i++) F.skipStory();
    if (F.setWeather) F.setWeather(null);
    if (F.setSpawn) F.setSpawn(false);
    G.enemies.length = 0; G.ebullets.length = 0; G.hazards.length = 0; G.tells.length = 0; G.zones.length = 0;
    // 关掉三轮导演的自动推进（phase done）：本页自己摆怪 / 自己控 Boss
    G.duel = { on: true, phase: 'done', tag: '', round: 3, t: 0, emptyT: 0, rewardXp: 0, lastText: '' };
    const p = G.player; p.maxhp = 100000; p.hp = 100000; p.iv = 0; p.next = 1e12; p.xp = 0;
    if (G.sha) { G.sha.v = G.sha.need || 120; G.sha.pending = 0; G.sha.cool = 9999; }
    return p;
  };
  let p = enter();
  G.boss = null; G.bossSpawned = false; G.bossActive = false; G.bossWarned = true;
  F.boss();
  const b = G.boss;
  if (b) { b.spd = 60; b.hp = b.maxhp = 1e9; }
  out.state = G.state;
  const AI = window.DUEL.AI;
  out.ai = { rRing: AI.ranged.ring, rBand: AI.ranged.band, rOrbit: AI.ranged.orbit, rKite: AI.ranged.kite, rMinSpd: AI.ranged.minSpd,
    stCdMin: AI.strike.cd.min, stCdMax: AI.strike.cd.max, wind: AI.strike.wind, lunge: AI.strike.lunge, speed: AI.strike.speed,
    reach: AI.strike.reach, backoff: AI.strike.backoff, hMin: AI.heat.min, hMax: AI.heat.max, decay: AI.heat.decay,
    ev: Object.assign({}, AI.heat.ev), k: AI.heat.k, rChance: AI.heat.repeat.chance, rCdMul: AI.heat.repeat.cdMul };
  out.auditOk = window.DUEL.audit().ok;

  const rset = () => {
    p.hp = p.maxhp = 100000; p.iv = 0;
    G.parry.state = 'idle'; G.parry.cd = 0; G.parry.chain = 0; G.parry.chainT = 0; G.parry.vulnT = 0; G.parry.vulnE = null;
    G.parry.holdT = 0; G.parry.winMul = 1; G.parryLastPressT = null;
    G.duelBreakT = 0; G.duelStunT = 0; G.hitStop = 0; G.dashCd = 0; G.dashAt = -99; G.edgeT = 0;
    G.texts.length = 0; F.duelHeat(0);
    if (G.sha) { G.sha.v = G.sha.need || 120; G.sha.pending = 0; G.sha.cool = 9999; }
    if (b) { b.ward = b.wardMax; b.stunT = 0; b.hp = b.maxhp; }
  };

  // 1) 压力值事件（影之刃零解包权重：看破 -8 / 弹反 -12 / 普通闪避 -5 / 普通防御 +2 / 受击 +30 / 破防 +40）
  const ev = {};
  rset(); F.duelHitTest(300, 'red', 'dodge'); ev.kanpo = F.duelHeat().heat;
  rset(); F.duelHitTest(300, 'blue', 'tap'); ev.parry = F.duelHeat().heat;
  rset(); F.duelHitTest(300, 'blue', 'dodge'); ev.dodgeBlue = F.duelHeat().heat;
  rset(); F.duelHitTest(300, 'black', 'dodge'); ev.dodgeBlack = F.duelHeat().heat;
  rset(); F.duelHitTest(300, 'blue', 'hold'); ev.guardBlue = F.duelHeat().heat;
  rset(); F.duelHitTest(300, 'black', 'hold'); ev.guardBlack = F.duelHeat().heat;
  rset(); F.duelHitTest(300, 'red', 'none'); ev.hurtRed = F.duelHeat().heat;
  rset(); F.duelHitTest(300, 'red', 'tap'); ev.hurtTap = F.duelHeat().heat;
  rset(); F.duelHeat(95); F.duelHitTest(300, 'red', 'none'); ev.clampHi = F.duelHeat().heat;
  rset(); F.duelHeat(-95); F.duelHitTest(300, 'blue', 'tap'); ev.clampLo = F.duelHeat().heat;
  out.ev = ev;
  F.duelHeat(100); out.k100 = F.duelHeat().k;
  F.duelHeat(0); out.k0 = F.duelHeat().k;
  F.duelHeat(-100); out.km100 = F.duelHeat().k;

  // 2) 压力值随时间回落（3/s）
  rset(); F.duelHeat(60);
  if (b) {
    b.cds = {}; (b.kit.skills || []).forEach((s, i) => { b.cds[i] = 9999; }); b.pending = null; b.x = p.x + 4000; b.y = p.y;
    F.duelSeqSet({ cd: 9999, blackCd: 9999, steps: [] });
  }
  G.ebullets.length = 0; G.hazards.length = 0; G.tells.length = 0;
  F.tickFrames(50, 0.1);
  out.decay = { from: 60, to: F.duelHeat().heat, k: F.duelHeat().k, state: G.state };

  // 3) 压力值 → 自然选套 cdAfter / 黑招间隔 / 压进速度（k = 1 + 0.25×heat/100，封顶 0.75 ~ 1.25）
  const _rnd = Math.random; Math.random = () => 0.999;
  const resetSeq = (o) => { G.tells.length = 0; G.ebullets.length = 0; G.hazards.length = 0; b.pending = null; F.duelSeqSet(Object.assign({ steps: [], cd: 0, blackCd: 99, lastId: '', repeatAt: 0, t: 0 }, o || {})); };
  F.duelHeat(0); resetSeq(); F.tickFrames(1, 0.01);
  const nat0 = F.duelSeqSet();
  F.duelHeat(100); resetSeq(); F.tickFrames(1, 0.01);
  const nat100 = F.duelSeqSet();
  F.duelHeat(0); resetSeq({ blackCd: 0, cd: 0 }); F.tickFrames(1, 0.01);
  const blk0 = F.duelSeqSet();
  F.duelHeat(100); resetSeq({ blackCd: 0, cd: 0 }); F.tickFrames(1, 0.01);
  const blk100 = F.duelSeqSet();
  const spdTest = (heat) => {
    F.duelHeat(heat); resetSeq({ cd: 99, blackCd: 99 }); G.tells.length = 0;
    b.x = p.x + 500; b.y = p.y; b.pending = null;
    const x0 = b.x; F.tickFrames(5, 0.02); return +(x0 - b.x).toFixed(2);
  };
  const sp0 = spdTest(0), sp100 = spdTest(100), spm100 = spdTest(-100);
  Math.random = _rnd;
  out.scale = { nat0: nat0.cdAfter, nat100: nat100.cdAfter, natRatio: +(nat100.cdAfter / nat0.cdAfter).toFixed(3),
    blk0: blk0.blackCd, blk100: blk100.blackCd, blkRatio: +(blk100.blackCd / blk0.blackCd).toFixed(3),
    sp0: sp0, sp100: sp100, spm100: spm100, spRatio: +(sp100 / sp0).toFixed(3), spLow: +(spm100 / sp0).toFixed(3) };

  // 4) 变招复读：被成功应对后，下一套冷却 ×0.55、允许同模板复读（1 秒内只触发一次）
  rset();
  const R = AI.heat.repeat, oldCh = R.chance; R.chance = 1;
  F.duelSeqSet({ steps: [], cd: 2.0, blackCd: 99, repeatAt: 0 });
  F.duelHitTest(300, 'blue', 'tap');
  const rep1 = F.duelSeqSet(); const repTxt = G.texts.map(t => t.text || '').join('|');
  F.duelSeqSet({ cd: 2.0 });
  F.duelHitTest(300, 'blue', 'tap');
  const rep2 = F.duelSeqSet();
  R.chance = oldCh;
  out.repeat = { cd1: rep1.cd, lastId1: rep1.lastId, txt: /变招复读/.test(repTxt), cd2: rep2.cd, state: G.state };

  // 5) 第138轮：小怪不轮换 —— 3 只近战一起积极压上（无进攻名额，全部贴身）
  p = enter();
  G.boss = null; G.bossActive = false; G.bossSpawned = true;
  const mk = (dx, dy, type, spd, dmg) => {
    F.spawnNear(dx, dy, type, false, 50);
    const e = G.enemies[G.enemies.length - 1];
    e.maxhp = e.hp = 1e9; e.spd = spd == null ? 0 : spd; e.dmg = dmg == null ? 0 : dmg; if (e.duelRed) e.redT = 999;
    return e;
  };
  // 单帧循环并清掉主角法宝给怪挂的硬直（法宝自动开火会 stun，干扰小怪走位 / 突刺时序的测量）
  const tickClear = (n, dt, list) => { for (let i = 0; i < n; i++) { for (const e of list) if (e && e.stunT > 0) e.stunT = 0; F.tickFrames(1, dt); } };
  const mts = [mk(260, 0, 'wolf', 80), mk(-260, 0, 'wolf', 80), mk(0, -260, 'wolf', 80)];
  const mt0 = mts.map(e => Math.round(Math.hypot(e.x - p.x, e.y - p.y)));
  tickClear(1, 0.01, mts);
  const s0 = { slots: G.enemies.filter(e => e._slot).length, rangedTrash: F.duel().rangedTrash };
  tickClear(300, 0.01, mts);   // 3s
  const mt1 = mts.map(e => Math.round(Math.hypot(e.x - p.x, e.y - p.y)));
  const s1 = { slots: G.enemies.filter(e => e._slot).length };
  out.zerg = { d0: mt0, d1: mt1, s0: s0, s1: s1, err: F.lastError().err };

  // 6) 远程小怪（非红牌 cast：冷焰宗执事 lh_baishi）在外围环带游弋 + 远程白招造成伤害
  G.enemies.length = 0; G.ebullets.length = 0; G.tells.length = 0; G.texts.length = 0;
  p.hp = p.maxhp = 100000; p.iv = 0;
  const rs = [mk(70, 0, 'lh_baishi', 60, 5000), mk(-70, 0, 'lh_baishi', 60, 5000)];
  const rd0 = rs.map(e => Math.round(Math.hypot(e.x - p.x, e.y - p.y)));
  rs.forEach(e => { e.castT = 9999; });   // 先不发射，单测退到环带
  tickClear(300, 0.01, rs);   // 3s
  const rd1 = rs.map(e => Math.round(Math.hypot(e.x - p.x, e.y - p.y)));
  const noContact = Math.round(p.hp) === 100000;
  const r1 = rs[0]; G.ebullets.length = 0; G.tells.length = 0; p.rootT = 99; r1.castT = 0.02;   // 定身：让白招自动侧身让位，测站桩吃白弹
  const hp0 = p.hp; let shot = null, shotsN = 0;
  for (let i = 0; i < 300 && p.hp >= hp0; i++) {
    tickClear(1, 0.01, rs);
    if (!shot && G.ebullets.length) { shot = G.ebullets[0]; shotsN = G.ebullets.length; }
  }
  out.ranged = { d0: rd0, d1: rd1, noContact: noContact, taken: Math.round(hp0 - p.hp), shots: shotsN,
    dcol: shot ? (shot.dcol || '') : 'none', err: F.lastError().err };

  // 7) 白招突刺（第137轮逻辑，第138轮起每只近战都可出手）：0.30s 站定前摇 → 0.16s 突进 → 命中 500 白招
  G.enemies.length = 0; G.tells.length = 0; G.texts.length = 0; G.ebullets.length = 0;
  p.hp = p.maxhp = 100000; p.iv = 0;
  p.rootT = 0;
  const e1 = mk(70, 0, 'wolf', 0, 500); e1._atkT = 0;
  tickClear(1, 0.01, [e1]);
  const wind = { w: +(e1._atkW || 0).toFixed(2), hp: Math.round(p.hp), txt: /突刺/.test(G.texts.map(t => t.text || '').join('|')) };
  tickClear(45, 0.01, [e1]);
  const hit = { w: +(e1._atkW || 0).toFixed(2), taken: 100000 - Math.round(p.hp), atkT: +(e1._atkT || 0).toFixed(2), slotKey: e1._slot !== undefined };
  out.strike = { wind: wind, hit: hit };

  // 8) 复位：resetRun 清掉压力值
  F.duelHeat(55);
  p = enter();
  out.resetHeat = F.duelHeat().heat;
  out.stateEnd = G.state;
  out.err = F.lastError().err;
  return out;
});
ok(R9.ai && R9.ai.rRing === 195 && R9.ai.rBand === 45 && R9.ai.rOrbit === 0.30 && R9.ai.rKite === 1.15 && R9.ai.rMinSpd === 48 &&
   R9.ai.wind === 0.30 && R9.ai.lunge === 0.16 && R9.ai.speed === 520 && R9.ai.reach === 92 && R9.ai.backoff === 0.55 &&
   R9.ai.hMin === -100 && R9.ai.hMax === 100 && R9.ai.decay === 3 && R9.ai.k === 0.25 && R9.ai.rChance === 0.35 && R9.ai.rCdMul === 0.55 &&
   R9.auditOk === true,
  '第137/138轮：DUEL.AI 参数就位（远程环带 195±45 · 绕速 0.30 · 后撤 ×1.15 · 保底 48 / 突刺 0.30s·0.16s·520 / 压力 -100~100 · 3/s / k 0.25 / 复读 0.35·0.55）+ audit 通过', R9.ai);
ok(R9.ev.kanpo === -8 && R9.ev.parry === -12 && R9.ev.dodgeBlue === -5 && R9.ev.dodgeBlack === -5 &&
   R9.ev.guardBlue === 2 && R9.ev.guardBlack === 42 && R9.ev.hurtRed === 30 && R9.ev.hurtTap === 30 &&
   R9.ev.clampHi === 100 && R9.ev.clampLo === -100,
  '第137轮 压力值事件：看破 -8 / 弹反 -12 / 闪蓝·闪黑 -5 / 蓝架势硬挡 +2 / 黑硬防 +2+40 / 受击 +30 / 失手照常 +30 / 封顶 ±100', R9.ev);
ok(R9.k100 === 1.25 && R9.k0 === 1 && R9.km100 === 0.75 && R9.decay.to === 45 && R9.decay.state === 'play',
  '第137轮 压力值：k 随 heat 线性 0.75~1.25；每秒回落 3（60 → 5s 后 45）', { k100: R9.k100, k0: R9.k0, km100: R9.km100, decay: R9.decay });
ok(R9.scale && R9.scale.nat0 > 0 && near(R9.scale.natRatio, 0.8, 0.012) && R9.scale.blk0 > 0 && near(R9.scale.blkRatio, 0.8, 0.012) &&
   R9.scale.sp0 > 0 && near(R9.scale.spRatio, 1.25, 0.03) && near(R9.scale.spLow, 0.75, 0.03),
  '第137轮 压力值驱动积极性：heat 100 时自然选套冷却 ×0.8、黑招间隔 ×0.8、Boss 压进速度 ×1.25（heat -100 → ×0.75）', R9.scale);
ok(R9.repeat && near(R9.repeat.cd1, 1.1, 0.02) && R9.repeat.lastId1 === '' && R9.repeat.txt === true && R9.repeat.cd2 === 2,
  '第137轮 变招复读：被弹反成功 → 下一套冷却 2.0→1.1（×0.55）+「变招复读」+ 允许同模板；1 秒内不连复读', R9.repeat);
ok(R9.zerg && R9.zerg.s0.slots === 0 && R9.zerg.s1.slots === 0 && R9.zerg.s0.rangedTrash === 0 &&
   R9.zerg.d0.every(v => v >= 250) && R9.zerg.d1.every((v, i) => v <= 100 && v <= R9.zerg.d0[i] - 160),
  '第138轮 小怪不轮换：3 只近战无进攻名额，3s 内从 260px 一起压到贴身（≤100px）', R9.zerg);
ok(R9.ranged && R9.ranged.d0.every(v => v <= 80) && R9.ranged.d1.every(v => v >= 150 && v <= 250) && R9.ranged.noContact === true &&
   R9.ranged.taken > 0 && R9.ranged.shots >= 1 && R9.ranged.dcol === '',
  '第138轮 远程小怪：从 70px 退到 150–250px 环带游弋（不贴身碰撞）；白招远程命中造成伤害（dcol 空 = 白招）', R9.ranged);
ok(R9.strike && R9.strike.wind.w === 0.3 && R9.strike.wind.hp === 100000 && R9.strike.wind.txt === true &&
   R9.strike.hit.w === 0 && R9.strike.hit.taken === 500 && R9.strike.hit.atkT >= 1.8 && R9.strike.hit.atkT <= 3.0 && R9.strike.hit.slotKey === false,
  '第137/138轮 近战白招突刺：0.30s 前摇站定（出「突刺」白字、不伤人）→ 突进命中 500（白招）→ 回冷却（无占槽/让位字段）', R9.strike);
ok(R9.resetHeat === 0 && R9.stateEnd === 'play', '第137轮 复位：resetRun 清压力值（heat → 0）', { resetHeat: R9.resetHeat, stateEnd: R9.stateEnd });
ok(page9Errs.length === 0 && R9.err === '' && R9.state === 'play',
  '?duel=1 第 9 页（敌人战斗逻辑与积极性）零未捕获异常', { page9Errs: page9Errs.slice(0, 2), err: R9.err, state: R9.state });

// ================= 第136轮 转正：正式页面默认开启（不带任何后缀）=================
console.log('\n== 第136轮 转正：正式页面默认开启（不带后缀）==');
const pageDef = await browser.newPage({ viewport: { width: 390, height: 844 } });
const pageDefErrs = [];
pageDef.on('pageerror', e => pageDefErrs.push(String(e)));
await pageDef.goto('file://' + join(root, 'index.html'));
await pageDef.waitForFunction(() => !!window.__FR && !!window.DUEL, null, { timeout: 15000 });
const DEF = await pageDef.evaluate(() => {
  const F = window.__FR, G = F.G, out = {};
  F.clearProgress(); F.setLevel(40); F.unlockAll(); F.muteStory(true); F.setGod(false);
  if (F.setWeather) F.setWeather(null);
  F.enterMap('mishi', 'easy');
  for (let i = 0; i < 40 && G.state === 'dialog'; i++) F.skipStory();
  if (F.setWeather) F.setWeather(null);
  if (F.setSpawn) F.setSpawn(false);
  G.enemies.length = 0; G.ebullets.length = 0; G.hazards.length = 0; G.tells.length = 0; G.zones.length = 0;
  G.boss = null; G.bossSpawned = false; G.bossActive = false; G.bossWarned = true;
  F.boss();
  out.search = location.search || '';
  out.on = F.duel().on;
  out.bossColors = (G.boss && G.boss.duel && G.boss.duel.colors) ? G.boss.duel.colors.length : 0;
  const p = G.player; p.maxhp = 100000; p.hp = 100000; p.iv = 0;
  if (G.boss) { G.boss.spd = 0; G.boss.hp = 1e9; }
  if (G.sha) G.sha.v = 0;
  const r = F.duelHitTest(300, 'red', 'dodge');
  out.dodge = { taken: r.taken, vulnT: r.vulnT, dashCd: r.dashCd, texts: r.texts };
  // 慢动作反应窗：红弹 ETA ≈ 0.24s → k 0.40
  G.ebullets.length = 0; G.hazards.length = 0; G.tells.length = 0;
  F.duelSlowReset();
  G.ebullets.push({ x: p.x + 90, y: p.y, vx: -300, vy: 0, r: 10, dmg: 10, life: 4, dcol: 'red' });
  out.slow = F.duelSlowStep(0.016);
  F.duelSlowReset();
  out.err = F.lastError().err;
  return out;
});
ok(DEF.search === '' && DEF.on === true && DEF.bossColors > 0 && DEF.err === '',
  '第136轮 转正：不带任何后缀打开正式页面 → duelOn() = true，Boss 照挂四色标记', DEF);
ok(DEF.dodge && DEF.dodge.taken === 0 && near(DEF.dodge.vulnT, 5.0, 0.01) && DEF.dodge.dashCd === 0 && /看破/.test(DEF.dodge.texts),
  '第136轮 转正：默认页面直接生效 135-A（红招闪身看破 · 破绽 5.0s · 闪 CD 清零）', DEF.dodge);
ok(DEF.slow && DEF.slow.cur === 0.4 && DEF.slow.n === 1 && DEF.slow.col === 'red' && DEF.slow.ui === true && DEF.slow.hint === '红 · 只能闪',
  '第136轮 转正：默认页面直接生效 135-B（红弹 ETA 0.24s → 慢动作 k=0.40 · 提示条「红 · 只能闪」）', DEF.slow);
ok(pageDefErrs.length === 0, '第136轮 转正：默认页面零未捕获异常', pageDefErrs.slice(0, 2));

// 回退开关：?duel=0 关回旧节奏
const pageBack = await browser.newPage({ viewport: { width: 390, height: 844 } });
const pageBackErrs = [];
pageBack.on('pageerror', e => pageBackErrs.push(String(e)));
await pageBack.goto('file://' + join(root, 'index.html') + '?duel=0');
await pageBack.waitForFunction(() => !!window.__FR && !!window.DUEL, null, { timeout: 15000 });
const BKOFF = await pageBack.evaluate(() => {
  const F = window.__FR, G = F.G, out = {};
  F.clearProgress(); F.setLevel(40); F.unlockAll(); F.muteStory(true); F.setGod(false);
  if (F.setWeather) F.setWeather(null);
  F.enterMap('mishi', 'easy');
  for (let i = 0; i < 40 && G.state === 'dialog'; i++) F.skipStory();
  if (F.setWeather) F.setWeather(null);
  if (F.setSpawn) F.setSpawn(false);
  G.enemies.length = 0; G.ebullets.length = 0; G.hazards.length = 0; G.tells.length = 0; G.zones.length = 0;
  G.boss = null; G.bossSpawned = false; G.bossActive = false; G.bossWarned = true;
  F.boss();
  out.on = F.duel().on;
  out.bossColors = (G.boss && G.boss.duel && G.boss.duel.colors) ? G.boss.duel.colors.length : 0;
  const p = G.player; p.maxhp = 100000; p.hp = 100000; p.iv = 0;
  if (G.boss) { G.boss.spd = 0; G.boss.hp = 1e9; }
  const r = F.duelHitTest(300, 'red', 'none');
  out.taken = r.taken; out.vulnT = r.vulnT;
  G.ebullets.length = 0; G.hazards.length = 0; G.tells.length = 0;
  F.duelSlowReset();
  G.ebullets.push({ x: p.x + 90, y: p.y, vx: -300, vy: 0, r: 10, dmg: 10, life: 4, dcol: 'red' });
  out.slow = F.duelSlowStep(0.016);
  F.duelSlowReset();
  out.err = F.lastError().err;
  return out;
});
ok(BKOFF.on === false && BKOFF.bossColors === 0 && BKOFF.taken > 250 && BKOFF.vulnT === 0 && BKOFF.slow.cur === 1 && BKOFF.slow.n === 0 && BKOFF.err === '',
  '第136轮 回退开关：?duel=0 → duelOn() = false（Boss 不挂标 / 红招照旧挨打不看破 / 不触发慢动作）', BKOFF);
ok(pageBackErrs.length === 0, '第136轮 回退开关：?duel=0 页面零未捕获异常', pageBackErrs.slice(0, 2));

console.log('\n== 对照组 · 不带 ?duel=1（旧节奏零影响）==');
const page2 = await browser.newPage({ viewport: { width: 390, height: 844 } });
const page2Errs = [];
page2.on('pageerror', e => page2Errs.push(String(e)));
await page2.goto('file://' + join(root, 'index.html') + '?test=1&duelgate=0');
await page2.waitForFunction(() => !!window.__FR && !!window.DUEL, null, { timeout: 15000 });
const C = await page2.evaluate(() => {
  const F = window.__FR, G = F.G, out = {};
  F.clearProgress(); F.setLevel(40); F.unlockAll(); F.muteStory(true); F.setGod(false);
  if (F.setWeather) F.setWeather(null);
  F.enterMap('mishi', 'easy');
  for (let i = 0; i < 40 && G.state === 'dialog'; i++) F.skipStory();
  if (F.setWeather) F.setWeather(null);
  if (F.setSpawn) F.setSpawn(false);
  G.enemies.length = 0; G.ebullets.length = 0; G.hazards.length = 0; G.tells.length = 0; G.zones.length = 0;
  G.boss = null; G.bossSpawned = false; G.bossActive = false; G.bossWarned = true;
  F.boss();
  const p = G.player; p.maxhp = 100000; p.hp = 100000; p.iv = 0;
  if (G.boss) G.boss.spd = 0;
  out.on = F.duel().on;
  out.bossDuel = !!(G.boss && G.boss.duel);
  out.btn = document.getElementById('duelDodge') ? document.getElementById('duelDodge').classList.contains('on') : null;
  // 同样一颗带 dcol:red 的弹，旧节奏下仍然照常弹反
  G.parry.state = 'arming'; G.parry.pressT = G.time; G.parry.cd = 0; G.parry.chain = 0;
  const parry0 = G.stats.parry;
  G.ebullets.push({ x: p.x, y: p.y, vx: 0, vy: 0, r: 6, dmg: 200, life: 2, dcol: 'red' });
  F.tickFrames(1, 0.01);
  out.parried = G.stats.parry - parry0;
  out.taken = +(100000 - p.hp).toFixed(1);
  out.err = F.lastError().err;
  // 无 ?duel=1：红牌兵种不挂红、不读条
  G.enemies.length = 0; G.tells.length = 0; G.ebullets.length = 0;
  F.spawnNear(140, 0, 'kui2', false, 50);
  const kz = G.enemies[G.enemies.length - 1];
  if (kz) { kz.redT = 0; kz.maxhp = kz.hp = 1e9; kz.spd = 0; }
  F.tickFrames(120, 0.01);
  out.trashRed = !!(kz && kz.duelRed);
  out.trashWind = !!(kz && kz.redPhase);
  out.trashErr = F.lastError().err;
  return out;
});
ok(C.on === false, '无 ?duel=1：duelOn() = false', C.on);
ok(C.bossDuel === false && C.btn === false, '无 ?duel=1：Boss 不挂标记、「闪」圈不亮', C);
ok(C.parried === 1 && C.taken < 5, '无 ?duel=1：红标记弹仍走旧弹反（格开成功、不掉血）', C);
ok(C.trashRed === false && C.trashWind === false && !C.trashErr, '无 ?duel=1：红牌兵种不挂红招、不读条', C);
// 对照组 P4：无 ?duel=1 的 combat 图（ningcui）不走三轮导演；同时取一份无倍率 Boss 基准做数值对照
const C2 = await page2.evaluate(() => {
  const F = window.__FR, G = F.G;
  F.clearProgress(); F.setLevel(40); F.unlockAll(); F.muteStory(true); F.setGod(false);
  if (F.setWeather) F.setWeather(null);
  F.enterMap('ningcui', 'easy');
  for (let i = 0; i < 40 && G.state === 'dialog'; i++) F.skipStory();
  if (F.setWeather) F.setWeather(null);
  if (F.setSpawn) F.setSpawn(false);
  G.enemies.length = 0; G.boss = null; G.bossSpawned = false; G.bossActive = false;
  F.tickFrames(5, 0.02);
  const noDir = { state: G.state, dir: F.duel().dir, on: F.duel().on, tagOn: F.duel().roundTag ? F.duel().roundTag.on : null, en: G.enemies.length, bossSpawned: G.bossSpawned };
  F.boss();
  noDir.ref = { name: G.boss && G.boss.name, hp: G.boss && Math.round(G.boss.maxhp), dmg: G.boss && +G.boss.dmg.toFixed(3) };
  noDir.err = F.lastError().err;
  return noDir;
});
ok(C2.dir === null && C2.on === false && C2.tagOn === false && C2.en === 0 && C2.bossSpawned === false && C2.ref && C2.ref.name === '七级妖兽' && C2.err === '',
  '对照组：无 ?duel=1 的 combat 图不走三轮导演（G.duel 空、无 R1 怪、轮次签隐藏、Boss 仍由旧 bossAt 时钟出场）', C2);
const hpK = Q.boss.hp / C2.ref.hp, dmgK = Q.boss.dmg / C2.ref.dmg;
const bossTune = QT('ningcui', 'boss');
ok(Math.abs(hpK - 1.7 * bossTune) <= 0.02 && Math.abs(dmgK - 0.45) <= 0.006,
  'P4 首领数值：HP ×1.7×tune.boss / 普通招 ×0.45（与无 ?duel=1 同图同等级 Boss 基准对照）', { hpK: +hpK.toFixed(3), exp: +(1.7 * bossTune).toFixed(3), dmgK: +dmgK.toFixed(3), duel: Q.boss, ref: C2.ref });
ok(page2Errs.length === 0 && C.err === '', '对照组页面零异常', { page2Errs, err: C.err });
// 对照组 第133轮：无 ?duel=1 时 —— 试炼限时线旧口径 / coBoss 仍 2 只 / 字幕仍按 9s 时钟
const C3 = await page2.evaluate(() => {
  const F = window.__FR, G = F.G, out = {};
  const mm = (id) => window.MAPS.find(x => x.id === id);
  out.par = { ningcui: window.trialParTimeOf(mm('ningcui')), yanwu: window.trialParTimeOf(mm('yanwu')), mishi: window.trialParTimeOf(mm('mishi')) };
  out.dirMap = window.duelDirectorOn ? window.duelDirectorOn(mm('ningcui')) : null;
  F.clearProgress(); F.setLevel(90); F.unlockAll(); F.muteStory(true); F.setGod(true);
  if (F.setWeather) F.setWeather(null);
  F.enterMap('zhuimo', 'easy');
  for (let i = 0; i < 40 && G.state === 'dialog'; i++) F.skipStory();
  if (F.setWeather) F.setWeather(null);
  G.enemies.length = 0; G.boss = null; G.bossSpawned = false; G.bossActive = false;
  F.boss();
  const co = G.enemies.filter(e => e && e.coBoss);
  out.co = { coN: co.length, names: co.map(e => e.name), boss: G.boss && G.boss.name };
  // 字幕：旧节奏仍在 9s 才出第一条 mid
  F.clearProgress(); F.setLevel(40); F.unlockAll(); F.muteStory(true); F.setGod(true);
  if (F.setWeather) F.setWeather(null);
  F.enterMap('ningcui', 'easy');
  for (let i = 0; i < 40 && G.state === 'dialog'; i++) F.skipStory();
  if (F.setWeather) F.setWeather(null);
  G.player.next = 1e12; G.player.xp = 0;
  F.tickFrames(2, 0.05);
  F.tickFrames(68, 0.05);            // 约 3.4s
  out.bsub3 = { midN: G.bsub.midN, ev: F.bsub().cur && F.bsub().cur.ev, t: +G.time.toFixed(2) };
  F.tickFrames(120, 0.05);           // 约 9.4s
  out.bsub9 = { midN: G.bsub.midN, ev: F.bsub().cur && F.bsub().cur.ev, t: +G.time.toFixed(2) };
  out.err = F.lastError().err;
  return out;
});
ok(C3.par && C3.par.ningcui === 110 && C3.par.yanwu === 68 && C3.par.mishi === 70 && C3.dirMap === false,
  '对照组 第133轮：无 ?duel=1 试炼限时线旧口径（ningcui 110 / yanwu 68 / mishi 70）', C3.par);
ok(C3.co && C3.co.coN === 2 && C3.co.names.join('/') === '古魔·分魂甲/古魔·分魂乙',
  '对照组 第133轮：无 ?duel=1 的 zhuimo 同场强敌仍是 2 只（coBoss ≤1 只在导演图生效）', C3.co);
ok(C3.bsub3 && C3.bsub3.midN === 1 && C3.bsub9 && C3.bsub9.midN === 2 && C3.bsub9.ev === 'mid',
  '对照组 第133轮：无 ?duel=1 中段字幕仍按 9s 时钟（3.4s 无 mid，9.4s 才出第 1 条）', { t3: C3.bsub3, t9: C3.bsub9 });
ok(C3.err === '', '对照组 第133轮 页面零异常', C3.err);

// 对照组 第134轮：无 ?duel=1 —— 挂机不会自动闪身 / 自动弹反（旧节奏：照常吃招）
const C4 = await page2.evaluate(() => {
  const F = window.__FR, G = F.G, out = {};
  function run(mode, col) {
    F.clearProgress(); F.setLevel(40); F.unlockAll(); F.muteStory(true); F.setGod(false); if (F.setWeather) F.setWeather(null);
    F.enterMap('mishi', 'easy');
    for (let i = 0; i < 40 && G.state === 'dialog'; i++) F.skipStory();
    if (F.setWeather) F.setWeather(null);
    if (F.setSpawn) F.setSpawn(false);
    G.enemies.length = 0; G.ebullets.length = 0; G.hazards.length = 0; G.tells.length = 0; G.zones.length = 0;
    G.boss = null; G.bossSpawned = false; G.bossActive = false; G.bossWarned = true;
    F.boss();
    const p = G.player; p.maxhp = 100000; p.hp = 50000; p.iv = 0;
    if (G.boss) { G.boss.spd = 0; G.boss.hp = G.boss.maxhp; G.boss.ward = G.boss.wardMax; }
    G.parry.state = 'idle'; G.parry.cd = 0; G.parry.chain = 0; G.parry.chainT = 0; G.parry.vulnT = 0; G.parry.vulnE = null;
    G.dashCd = 0; G.dashAt = -99; G.edgeT = 0; G.hitStop = 0; G.texts.length = 0;
    F.autoMode(true);
    const r = F.duelHitTest(300, col, mode);
    r.autoOn = G.autoOn; r.autoK = F.duel().autoK; r.dashCd = +(G.dashCd || 0).toFixed(2);
    F.autoMode(false);
    return r;
  }
  out.red = run('none', 'red');
  out.blue = run('none', 'blue');
  out.err = F.lastError().err;
  return out;
});
ok(C4.red && C4.red.taken > 250 && C4.red.parried === 0 && C4.red.dashCd === 0 && C4.red.vulnT === 0 && C4.red.autoK === 1 && C4.red.autoOn === true &&
   C4.blue && C4.blue.taken > 250 && C4.blue.parried === 0 && C4.blue.autoK === 1,
  '对照组 第134轮：无 ?duel=1 时挂机不自动应对红 / 蓝（照常吃招，autoK = 1）', C4);
ok(C4.err === '', '对照组 第134轮 页面零异常', C4.err);

// 对照组 第135轮 135-B：无 ?duel=1 —— 不启用慢动作（即使红弹将命中）
const C5 = await page2.evaluate(() => {
  const F = window.__FR, G = F.G, out = {};
  out.on = F.duel().on;
  const p = G.player;
  if (p) G.ebullets.push({ x: p.x - 60, y: p.y, vx: 300, vy: 0, r: 10, dmg: 1, life: 2, dcol: 'red' });
  out.slow = F.duelSlowStep(0.016);
  out.err = F.lastError().err;
  return out;
});
ok(C5.on === false && C5.slow.cur === 1 && C5.slow.k === null && C5.slow.n === 0 && C5.slow.ui === false && C5.err === '',
  '对照组 第135轮 135-B：无 ?duel=1 不启用慢动作（k null · cur 1 · 提示层不亮）', C5);

// 对照组 第135轮 135-C：无 ?duel=1 —— 连按不缩窗；装着护体武技也不触发黑光硬防（旧节奏零影响）
const C6 = await page2.evaluate(() => {
  const F = window.__FR, G = F.G, out = {};
  const pr = G.parry, p = G.player;
  pr.state = 'idle'; pr.cd = 0; pr.pressT = 0; pr.holdT = 0; pr.winMul = 1; G.parryLastPressT = null;
  pr.chain = 0; pr.chainT = 0; pr.vulnT = 0; pr.vulnE = null;
  G.time = 10; G.texts.length = 0; G.duelStunT = 0; G.duelBreakT = 0; p.iv = 0.01; p.hp = p.maxhp = 100000;
  if (G.sha) G.sha.v = G.sha.need;
  out.base = F.parryWin().base;
  F.parryPress(); out.first = F.parryWin(); F.parryRelease();
  G.time += 0.2; F.parryPress(); out.second = F.parryWin();
  out.texts = G.texts.map(t => t.text || '').join('|');
  F.parryRelease();
  p.skills = { hutijian: 3 };
  pr.state = 'idle'; pr.cd = 0; pr.winMul = 1; pr.holdT = 0; G.texts.length = 0; G.duelBreakT = 0; G.duelStunT = 0;
  const r = F.duelHitTest(300, 'black', 'hold');
  out.black = { taken: r.taken, breakT: r.breakT, sha: r.sha, texts: r.texts };
  p.skills = {};
  out.err = F.lastError().err;
  return out;
});
ok(C6.base > 0 && C6.first.winMul === 1 && C6.second.winMul === 1 && near(C6.second.win, C6.base, 0.001) && !/连按/.test(C6.texts),
  '对照组 第135轮 135-C：无 ?duel=1 连按不缩窗（0.20s 内再按仍满窗 · 无飘字）', { base: C6.base, first: C6.first, second: C6.second, texts: C6.texts });
ok(C6.black.taken > 0 && C6.black.breakT === 0 && !/破防|武技/.test(C6.black.texts),
  '对照组 第135轮 135-C：无 ?duel=1 不触发黑光硬防 / 武技硬挡（仍走旧弹反口径，无破防）', C6.black);
ok(C6.err === '', '对照组 第135轮 135-C 页面零异常', C6.err);


await browser.close();
console.log('\n  结果: ' + pass + ' 通过 / ' + fail + ' 失败');
if (fail) { console.log('  失败项:\n   - ' + bad.join('\n   - ')); process.exit(1); }
console.log('对决节奏 P1+P2 回归：' + pass + ' 通过，0 失败');
