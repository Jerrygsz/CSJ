// 剧情动作 / 道具视觉自检
// 用法：node qa/shot-storykit.mjs   输出 qa/shots/kit-*.png
//
// 三个必要动作：
// 1) 每个镜头开新页面 —— 地图与 Boss 状态会残留，复用页面截出来是上一张图；
// 2) 进图后清场 —— 只看剧情层，不让战斗单位混进画面；
// 3) 定位到某一拍再冻结 —— tick 会走 setTimeout，必须让出事件循环才推得动。
import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';

const req = createRequire('C:/Users/92997/.workbuddy/binaries/node/workspace/');
const { chromium } = req('playwright');

const OUT = 'D:/GitHub/CSJ/qa/shots';
const URL = 'file:///D:/GitHub/CSJ/index.html?test=1';
if (!fs.existsSync(OUT)) fs.mkdirSync(OUT, { recursive: true });

const shots = [
  ['qixuan', '墨大夫手边一只旧药箱', 0.0, 'qixuan-chest'],
  ['houshan', '蹲身认药', 0.55, 'houshan-herb'],
  ['houshan', '张铁在瀑布下顶水', 0.45, 'houshan-waterfall'],
  ['houshan', '沿山路回药庐', 0.5, 'houshan-return'],
  ['chuisui', '四肢抽搐', 0.45, 'chuisui-writhe'],
  ['chuisui', '指间夹起粉红药丸', 0.55, 'chuisui-pill'],
  ['chuisui', '刀架在韩立颈侧', 0.45, 'chuisui-threaten'],
  ['yelang', '金光上人掐诀逞威', 0.45, 'yelang-seal'],
  ['yelang', '厉飞雨一身血污跑回来', 0.35, 'yelang-lifeiyu'],
  ['yelang', '斗篷下的巨汉跟出来', 0.45, 'yelang-quhun'],
  ['yelang', '火弹甩向阵前', 0.40, 'yelang-throw'],
  ['xuesestory', '横剑拦住去路', 0.45, 'xuese-guard'],
  ['xuesestory', '于坤招手引路', 0.45, 'xuese-beckon'],
  ['mishi', '取出四角檀木盒', 0.35, 'mishi-box'],
  ['mishi', '当着他的面吞下', 0.45, 'mishi-swallow'],
  ['mishi', '铁塔般堵在门口', 0.30, 'mishi-quhun'],
  ['mishi', '灯影里浮起一团模糊人影', 0.45, 'mishi-ghost'],
  ['wagang', '盘坐树下拔寒毒', 0.55, 'wagang-meditate'],
  ['wagang', '枯崖山万家万小山', 0.40, 'wagang-meet'],
  ['wagang', '少年掰着手指报家当', 0.40, 'wagang-goods'],
  ['wagang', '白雾让出一条小路', 0.45, 'wagang-mist'],
  ['tainan', '青铜灯盏托着白石', 0.45, 'tainan-lamp'],
  ['tainan', '青颜真人只扫了一眼', 0.55, 'tainan-gaze'],
  ['tainan', '一路回头', 0.45, 'tainan-leave'],
  ['jiayuan', '孙二狗在竹棚下', 0.40, 'jiayuan-sheds'],
  ['jiayuan', '扛大包，脸涨红', 0.45, 'jiayuan-carry'],
  ['jiayuan', '一剑穿喉', 0.45, 'jiayuan-thrust'],
  ['jiayuan', '仰头吞下', 0.45, 'jiayuan-swallow'],
  ['mofu', '贴着墙根，避开暗哨', 0.55, 'mofu-sneak'],
  ['mofu', '隔着窗纸扔进屋', 0.45, 'mofu-throw'],
  // 「严氏坐在椅上」那一拍还在黑场里（前一步是 fade 到全黑，后一步才亮灯），
  // 要拍的是灯亮之后、几位夫人都在屋里的那一刻
  ['mofu', '两只戒指的龙纹严丝合缝', 0.35, 'mofu-wives'],
  ['mofu', '指尖腾起一团火球', 0.55, 'mofu-flame'],
  // 第三场潇湘院：五处场区各自要拍一张，否则「机位没搬过去」这类空场景看不出来
  ['xiaoxiang', '把引魂钟交给孙二狗', 0.45, 'xiao-hostel'],
  ['xiaoxiang', '饭菜和两壶酒', 0.40, 'xiao-tray'],
  ['xiaoxiang', '沈三按住刀囊站起来', 0.50, 'xiao-shensan'],
  ['xiaoxiang', '仰头喝下去', 0.45, 'xiao-taste'],
  ['xiaoxiang', '银子落在他脚边', 0.40, 'xiao-silver'],
  ['xiaoxiang', '像一截影子似的站着', 0.45, 'xiao-eaves'],
  ['xiaoxiang', '钱进笑得直不起腰', 0.45, 'xiao-poison'],
  ['xiaoxiang', '连小金芝与三名陪酒女子也气绝', 0.40, 'xiao-check'],
  // 正堂那一拍别停在 fade 上：「孙二狗坐上主位」是零时长的 actor 步，紧跟着一拍才亮灯，
  // 用零时长步当机位会拍出一张半黑的图 —— 换成灯亮之后那句台词
  ['xiaoxiang', '那位见了男女神仙的家伙', 0.45, 'xiao-hall'],
  ['duba', '这一夜，庄主独自赏月', 0.45, 'duba-moon'],
  ['duba', '白光一闪，满园死寂', 0.35, 'duba-slash'],
  ['duba', '暖阳宝玉在此，当场两讫', 0.40, 'duba-jade'],
  ['yaoyuan', '韩立挑中百药园', 0.45, 'yy-choice'],
  ['yaoyuan', '马师伯嫌他年轻功力差', 0.45, 'yy-mashi'],
  ['yaoyuan', '子夜，瓶口凝出一滴绿液', 0.45, 'yy-bottle'],
  ['huangfeng', '小子，装没看见，走你的路', 0.40, 'hf-robbery'],
  ['huangfeng', '三个人，先动手的没料到', 0.40, 'hf-kill'],
  ['huangfeng', '四灵根，缺金，伪灵根', 0.45, 'hf-stele'],
  ['huangfeng', '七派认令不认人', 0.40, 'hf-order'],
  ['huangfeng', '这枚丹，陆鸣远正等着', 0.45, 'hf-yee'],
  ['huangfeng', '一枚丹，换灵石法器，差事任挑', 0.45, 'hf-deal'],
  ['huangfeng', '等我结丹再说', 0.45, 'hf-end'],
  ['zhangtie', '半塌的石室，阶前一块练功石', 0.45, 'zt-stone'],
  ['zhangtie', '铁牌压在石台上，边角磨得发亮', 0.45, 'zt-token'],
  ['zhangtie', '「这牌子我收着」', 0.45, 'zt-end'],
  ['heixiang', '两张棚子，摆的都是明面上不许摆的', 0.45, 'hx-lane'],
  ['heixiang', '「玄铁三块，寒铁一块」', 0.40, 'hx-ore'],
  ['heixiang', '「筑基之前，谁不是这么过来的」', 0.45, 'hx-end'],
  // 百药园绿液区：马师伯那一场看「人站没站到畦边」，栽苗那几拍看道具与药畦比例，
  // 灵猿那一拍看 boss 精灵在剧情层里压不压得住场面
  ['yaopu', '禁地回来第二日，马师伯等在园里', 0.45, 'yp-mashi'],
  ['yaopu', '「你不但没死，还上交了二十多株灵药」', 0.45, 'yp-face'],
  ['yaopu', '西北角那片土，草木比别处高出一头', 0.45, 'yp-corner'],
  ['yaopu', '取出巴掌大的小瓶', 0.40, 'yp-bottle'],
  ['yaopu', '黄龙草泛紫、苦莲花九瓣、忘忧果皮黑如墨', 0.45, 'yp-grow'],
  ['yaopu', '「灵猿。它知道这底下有什么」', 0.45, 'yp-ape'],
  // 地火之屋：一场看「圆厅里三个人站位与三扇石门」，二场看「圆敦 + 八龙首 + 银丝鼎」的比例，
  // 收场那一拍看火灵压在丹炉上方够不够分量（这块是全段唯一的 boss 级画面）
  ['zhuji', '圆厅三十六间地火间', 0.45, 'zj-hall'],
  ['zhuji', '十九号屋子，门一关就断', 0.45, 'zj-chou'],
  ['zhuji', '石屋里只有地火的紫光', 0.45, 'zj-room'],
  ['zhuji', '八个龙首喷出紫色火苗', 0.45, 'zj-fire'],
  ['zhuji', '地火凝成一头火灵', 0.45, 'zj-ember'],
  ['zhuji', '丹在炉里，炉在我身后', 0.45, 'zj-end'],
  // 燕翎堡：一场看「古松下候接 + 燕家兄妹落地」，二场看「城门挂红 + 城墙垛口」这层主色，
  // 三场看「白色光罩里两个人影」与「罩边站着的韩立」—— 罩太实会糊掉人，太淡又看不出是个罩
  ['yanjia', '李化元把这差事派了下来', 0.45, 'yj-peak'],
  ['yanjia', '两位稍候', 0.45, 'yj-yanyu'],
  // 场二这两拍前面紧跟着两个 fade，零时长 next 会被同步推掉两拍，
  // 所以机位挂在「令牌上的黄光」这一步，落点正好是「堡门 + 城墙」亮起来的那一句
  ['yanjia', '令牌上的黄光扫过虚空', 0.0, 'yj-gate'],
  ['yanjia', '白罩罩着两道人影', 0.45, 'yj-dome'],
  ['yanjia', '五场败了四场', 0.45, 'yj-loss'],
  ['yanjia', '这堡里的人，还当这是场热闹', 0.45, 'yj-end'],
  // 金鼓原：一场看「荒原上的木屋石屋够不够乱 + 金黄大屋认不认得出是交易所」，
  // 二场看「乱石之间两个人互猎的远近关系」，三场看「黑旗压上来 + 断旗 + 黑气」
  // 与收场那一拍「只剩韩立往阵外撤」。六拍全是远景，人物太小就整场读成空场景。
  ['jingu', '越国与车骑国交界，金鼓原', 0.45, 'jg-camp'],
  ['jingu', '营地木屋石屋按门派分片', 0.45, 'jg-hut'],
  ['jingu', '天亮到天黑，原心归筑基修士', 0.45, 'jg-field'],
  ['jingu', '七派阵中忽然让开一道口子', 0.45, 'jg-crack'],
  ['jingu', '传令符在掌心碎掉', 0.30, 'jg-order'],
  ['jingu', '要跑就往灵石矿跑', 0.45, 'jg-end'],
  // 古传送阵：地下没有天空也没有远景，全靠洞窟本身撑，所以每一场的「洞顶 / 地面」都要单独看一张。
  // 一场看「阵台缺的那一角认不认得出 + 钟乳够不够乱」，二场看「破口与斜光落点」，
  // 三场看「五色光幕 + 蓝令牌 + 黄柱冲顶」。人物只有二十来像素高，远景机位一律要看全图。
  ['guchuan', '石台上一座古传送阵，阵纹缺了一角', 0.45, 'gc-array'],
  ['guchuan', '把低阶灵石一块块嵌进阵周', 0.35, 'gc-stone'],
  ['guchuan', '黄芒从阵心冲起，直透洞顶', 0.30, 'gc-beam'],
  ['guchuan', '洞窟顶部被法器整个掀开', 0.45, 'gc-sky'],
  ['guchuan', '银面少主抬手一指', 0.40, 'gc-wangchan'],
  ['guchuan', '手举大挪移令', 0.45, 'gc-token'],
  // 别把机位挂在「黄光大涨」那一拍上：那是个零时长的 zone 步，
  // 截的时候早过去好几拍了（实拍拍到的是收场黑场）。挂在收场前那拍空镜上。
  ['guchuan', '洞窟上空一片死寂', 0.45, 'gc-gone'],
  // 乱星海·魁星岛（ch364~365）。机位 label 必须是 steps[].label 原文，写缩写一律 MISS。
  ['kuixing', '坐在阵边，半天回不过神', 0.45, 'kx-sit'],
  ['kuixing', '阵角砍得稀烂', 0.40, 'kx-cut'],
  ['kuixing', '月光石一亮，屋里四壁空空', 0.40, 'kx-moon'],
  ['kuixing', '一块巨大的山石堵住了圆形的出口', 0.45, 'kx-rock'],
  ['kuixing', '日光与微潮的空气一起涌进来', 0.45, 'kx-day'],
  ['kuixing', '碧蓝的水色，一眼望不到头', 0.45, 'kx-sea'],
  ['kuixing', '岛上没活物，灵气稀薄；修为跌回炼气', 0.40, 'kx-isle'],
  ['kuixing', '没有桅杆，没有船帆；十几条巨鱼拖着它飞驰', 0.45, 'kx-boat'],
  ['kuixing', '老朽王长青', 0.45, 'kx-wang'],
  ['kuixing', '这里是乱星海的西南角', 0.45, 'kx-deck'],
  // 乱星海·海猿岛闭关（ch385~387）。四场一条长带：海岛 / 荒山 / 密室天劫 / 药园噬金虫。
  // 场一要看「海天一线 + 崖顶两个人」，场二要看「洞口 + 隐匿阵 + 血玉蜘蛛守门」，
  // 场三要看「天劫异象 lit 0→1 的乌云银雷 + 五色霞光」，场四要看「花树 + 银球炸成银点」。
  ['haian', '两个月跋涉，终于到了', 0.45, 'hx-arrive'],
  ['haian', '比魁星岛小得多，自由之地', 0.45, 'hx-isle'],
  ['haian', '一个药园，两间密室', 0.45, 'hx-cave'],
  ['haian', '守门', 0.45, 'hx-gate'],
  ['haian', '练青元剑诀第七层', 0.45, 'hx-meditate'],
  ['haian', '银雷乱舞', 0.45, 'hx-trib'],
  ['haian', '霞光散尽', 0.45, 'hx-glow'],
  ['haian', '擅自靠近此山者，杀', 0.45, 'hx-threaten'],
  ['haian', '药园花树下银球', 0.45, 'hx-ball'],
  ['haian', '非但不死还吞火', 0.45, 'hx-split'],
  ['haian', '玉匣装走', 0.45, 'hx-web'],
  // label 故意比目标画面早一两拍：skipStory 推进时会连带跑掉后面几步，
  // 写目标那一拍反而会拍到它的下一拍（fade / cam 过渡）。
  ['guxiu', '金青找上门，古珠藏图样', 0.45, 'gx-meet'],
  ['guxiu', '狂风飞沙，落在石屋前', 0.45, 'gx-house'],
  ['guxiu', '阵后立着封灵柱', 0.45, 'gx-pillar'],
  ['guxiu', '黑洞开着，石阶往下', 0.45, 'gx-hole'],
  ['guxiu', '水池边半躺一具骸骨', 0.45, 'gx-bone'],
  ['guxiu', '走一刻钟，方形大厅', 0.45, 'gx-lotus'],
  ['guxiu', '骸骨一阵模糊，指骨动了一下', 0.45, 'gx-ghost'],
  // 乱星海·虚天殿（ch431~436 + ch458）。五场一条长带：
  // 殿外白玉宫殿 + 金色光罩 / 玉壁通道 / 玉柱大厅群修 / 极阴认蜘蛛 + 石门落下 / 冰火道峡谷。
  // 机位 label 仍按「早一两拍」取，别写目标那一拍本身。
  ['xutian', '虚天殿 · 三百年一开', 0.45, 'xt-palace'],
  ['xutian', '玉壁通道，神识被弹回', 0.45, 'xt-corridor'],
  ['xutian', '三四百丈大厅，数十根玉柱', 0.45, 'xt-hall'],
  ['xutian', '角落里的少年修士', 0.45, 'xt-xuangu'],
  ['xutian', '极阴抬手一指韩立袖口', 0.45, 'xt-jiyin'],
  ['xutian', '第四日，白玉石门轰然落下', 0.45, 'xt-door'],
  ['xutian', '青黑两色的巨山一裂到底', 0.45, 'xt-canyon'],
  // 乱星海·外星海（ch516 + ch542~547）。四条 band 一条长带：
  // 磷火潭礁石滩 / 水底黑石门与珍珠通道 / 珊瑚大厅（玉桌前 · 二妖 · 风雷翅）/ 地火炼器室骨翅。
  // 机位 label 仍按「早一两拍」取，别写目标那一拍本身。
  ['waihai', '银冠、麻鞋、碧绿细眼、角质尖鼻', 0.45, 'wh-meet'],
  ['waihai', '五光十色的通道，嵌满龙眼大的珍珠', 0.45, 'wh-corridor'],
  ['waihai', '金壶白玉杯，酒香灌满大厅', 0.45, 'wh-wine'],
  ['waihai', '就拿道友的性命来抵偿一二吧', 0.45, 'wh-threat'],
  ['waihai', '一个蛟首钢尾，一个龟壳青面', 0.45, 'wh-two'],
  ['waihai', '盘膝坐下', 0.45, 'wh-cell'],
  ['waihai', '一对丈许大小、白骨磷磷的骨翅', 0.45, 'wh-wing'],
  ['waihai', '五道彩光汇成一点，罩了下来', 0.45, 'wh-dome'],
  ['yanyue', '山门沿着灵脉一层层砌上去', 0.45, 'yw-gate'],
  ['yanyue', '他盯着那张脸看了很久，才掐诀', 0.45, 'yw-face'],
  ['yanyue', '她别过头去', 0.45, 'yw-wan'],
  ['yanyue', '第四面阵旗落下', 0.45, 'yw-array'],
  ['yanyue', '少女诡异一笑，没入青石地下', 0.45, 'yw-sister'],
  ['yanyue', '她反手抓向身后', 0.45, 'yw-token'],
  ['yanyue_out', '墙壁、屋顶、青石地面同时浮起一层光幕', 0.45, 'yw-seal'],
  ['yanyue_out', '紫网收紧', 0.45, 'yw-net'],
  ['yanyue_out', '红晕一圈圈荡开，满厅都是迷离的月影', 0.45, 'yw-moon'],
  ['yanyue_out', '一样东西飞进掌心，是一枚乌黑指环', 0.45, 'yw-ring'],
  ['yanyue_out', '掩月宗的钟声，响了十七下', 0.45, 'yw-dawn'],
  // 七玄门收场（yelang_out，ch96~99）：三屏一条带，机位锚点必须落在换屏之后。
  ['yelang_out', '金光上人整个人烧了起来', 0.45, 'yo-body'],
  ['yelang_out', '正面刻着升仙二字', 0.45, 'yo-token'],
  ['yelang_out', '我就此离开，走前做一笔交易', 0.45, 'yo-deal'],
  ['yelang_out', '一片葱绿，哪里还有人影', 0.45, 'yo-farewell'],
  ['yelang_out', '一辆四轮篷车在古道上往东去', 0.45, 'yo-road'],
  ['yelang_out', '院门前贴着两个大红喜字', 0.45, 'yo-village'],
  ['yelang_out', '花红嫁衣的少女', 0.45, 'yo-bride'],
  ['yelang_out', '娘两鬓灰白，爹的腰躬下去了', 0.45, 'yo-parents'],
  ['yelang_out', '把父母至亲的面容刻在心里', 0.45, 'yo-leave'],

  // 黄龙山逃亡（ch746~748）：四屏 —— 山顶雾海 / 荒野 / 山沟 / 山腹石室。
  ['huanglong_out', '黄龙山顶的雾是绿的', 0.45, 'hl-fog'],
  ['huanglong_out', '这不是我们慕兰的元明灯么', 0.45, 'hl-face'],
  ['huanglong_out', '隔着十余丈，虚空一击', 0.45, 'hl-palm'],
  ['huanglong_out', '多出两个一模一样的人', 0.45, 'hl-three'],
  ['huanglong_out', '四天四夜，他不敢落', 0.45, 'hl-chase'],
  ['huanglong_out', '三口精血喷出', 0.45, 'hl-blood'],
  ['huanglong_out', '三团银光赶到', 0.45, 'hl-giveup'],
  ['huanglong_out', '滚圆的山石堆了一沟', 0.45, 'hl-gully'],
  ['huanglong_out', '韩立盘膝坐下', 0.45, 'hl-cave'],
  ['huanglong_out', '青虹起处，人已在数十里外', 0.45, 'hl-out'],

  // 天澜草原重伤（ch879~884）：四屏 —— 草原荒野 / 夜追 / 灌木丛 / 官道车队。
  ['mulan_out', '像撒了一把碎金', 0.45, 'ml-bugs'],
  ['mulan_out', '追它的那个人落了下来', 0.45, 'ml-fashi'],
  ['mulan_out', '一道钻进土里，没了', 0.45, 'ml-yuanying'],
  ['mulan_out', '一个接一个，全是高阶仙师', 0.45, 'ml-chase'],
  ['mulan_out', '一掌落在背心', 0.45, 'ml-strike'],
  ['mulan_out', '只扫到一缕散开的血雾', 0.45, 'ml-blood'],
  ['mulan_out', '五鬼锁神大法', 0.45, 'ml-seal'],
  ['mulan_out', '啊——！', 0.45, 'ml-tumeng'],
  ['mulan_out', '二十五块灵石，是我们能出的极限', 0.45, 'ml-yinglu'],
  ['mulan_out', '一道白芒、一道红光在低空来回掠', 0.45, 'ml-search'],
  ['mulan_out', '车队继续往南，车帘一动没动', 0.45, 'ml-out'],

  // 洞府夜变（ch231~234）：场一卧室 / 场二洞府门口 / 收场大厅。
  ['linxiong', '韩立在石床上盘坐', 0.45, 'lx-bed'],
  ['linxiong', '绿光直扑面门', 0.45, 'lx-soul'],
  ['linxiong', '右手白光一闪，一把攥住', 0.45, 'lx-grip'],
  ['linxiong', '白光与绿光撞在一处', 0.40, 'lx-clash'],
  ['lin_out', '怀里一本没有字的册子', 0.45, 'lx-book'],
  ['lin_out', '「中了蛊毒宗的蛊毒」', 0.45, 'lx-corpse'],
  ['lin_out', '「这洞府太简陋了」', 0.45, 'lx-hall'],
  ['lin_out', '青光大盛，什么都探不到了', 0.45, 'lx-seal'],
  // 筑基收场六条分支：主线的丹房与掌事厅必须都拍到（李化元第一次上台）
  ['zhuji_out', '炉底剩一枚丹，圆得没有一丝纹', 0.45, 'zt-pill'],
  ['zhuji_out', '「《青元剑诀》你拿去」', 0.45, 'zt-master'],
  ['zhuji_out', '往后是内门弟子的名分', 0.45, 'zt-name'],
  ['zhuji_out_ready', '「省了我一番口舌」', 0.45, 'zt-ready'],
  ['zhuji_out_ask', '这一步，现在就走？', 0.45, 'zt-ask'],
  ['zhuji_out_lock_lv', '石门没有开', 0.45, 'zt-locklv'],
  ['zhuji_out_lock', '再来冲这一关', 0.45, 'zt-lock'],
  ['zhuji_out_fail', '火光散尽', 0.42, 'zt-fail'],
  // 黄龙山进图（ch729~732）：大阵外 → 通道 → 出迎 → 大厅 → 雾海外 → 叫阵
  ['huanglong', '方圆数十里全是绿雾', 0.45, 'hl-fog'],
  ['huanglong', '晚辈清虚门冲云子', 0.45, 'hl-meet'],
  ['huanglong', '哦，原来是新进的同道啊', 0.45, 'hl-hall'],
  ['huanglong', '黑压压的法士列在高空', 0.45, 'hl-array'],
  ['huanglong', '在下拜火部大上师窟耀', 0.45, 'hl-drum'],

  // 黑隐山脉进图（ch1530~1535）：山头 → 玄天果实自行飞起 → 绿光 → 血云压顶 → 符文落。
  // 这一段的舞台键是地图 id fengyuan（台词 key 才是 heiyin），实拍按地图走。
  ['fengyuan', '风里有铁腥味', 0.45, 'fy-land'],
  ['fengyuan', '悬在半空的果实', 0.45, 'fy-fruit'],
  // 血云压顶与剑阵亮起在 say 连片区，skipStory 会连跳 7~11 拍，三张机位只能拍到同一帧
  // 「韩立挡在果实前」；砍掉两张，只留 act 拍这一张当压顶画面。
  ['fengyuan', '韩立挡在果实前', 0.45, 'fy-glow'],
  ['fengyuan', '符文压到顶门', 0.45, 'fy-rune'],
  // 黑隐山脉收场（果实化剑 · 空间裂缝）：不在进图流程里，脚本按 _out 结尾手动起。
  // label 一律挑 say / act 拍：say 连片区会让 skipStory 连跳 7~11 拍，停在道具/zone 拍上
  // 只会拍出下一拍的背影（first-pass 就抓到三张差一拍的）。
  ['heiyin_out', '巴掌长的小剑，剑身无光', 0.45, 'fyo-sword'],
  ['heiyin_out', '把小剑拾在掌心', 0.45, 'fyo-hand'],
  ['heiyin_out', '远处的血云还在聚', 0.45, 'fyo-gone'],
  ['heiyin_out', '他一步踏空', 0.45, 'fyo-rift'],

  // 四条旧字段收场（houshan/mishi/yaoyuan/xuese 的地图数据没有 outro，key 由 game.js 兜出）：
  // 都不以 _out 结尾，走 MANUAL_START 手动起；进图用各自那张战斗图当底。
  ['houtro', '韩立收手站稳', 0.45, 'hs-wolf'],
  ['houtro', '人参够数了', 0.45, 'hs-count'],
  ['houtro', '夜里得看看墨大夫在做什么', 0.45, 'hs-gaze'],

  ['moutro', '墨居仁倒下，傀儡也软了', 0.45, 'ms-dead'],
  ['moutro', '张铁，被人连魂魄一起抹了', 0.45, 'ms-mask'],
  ['moutro', '残魂想逃', 0.45, 'ms-ghost'],
  ['moutro', '角落压着一封信', 0.45, 'ms-letter'],
  ['moutro', '把铁奴收进储物袋', 0.45, 'ms-quhun'],

  ['yooutro', '鳞甲裂开，身子松了劲', 0.45, 'yy-dead'],
  ['yooutro', '药园保住了', 0.45, 'yy-safe'],
  ['yooutro', '记下了一份功劳', 0.45, 'yy-credit'],

  ['xsoutro', '灵药被采了个干净', 0.45, 'xs-clear'],
  ['xsoutro', '三味主药，都齐了', 0.45, 'xs-herbs'],
  ['xsoutro', '七派在禁地口点验所得', 0.45, 'xs-check'],
  ['xsoutro', '你叫什么名字', 0.45, 'xs-name'],
  ['xsoutro', '头一回有人在我名字后头加两个字', 0.45, 'xs-disciple'],

  // 炼虚（黑隐山脉洞府）：正剧五张 + 没备齐两张（@lock 走 stepsLock）
  ['lianxu', '他把金雷竹削成剑胚', 0.45, 'lxu-room'],
  ['lianxu', '剑胚插进灵脉里', 0.45, 'lxu-plant'],
  ['lianxu', '阵纹吃住了剑胚', 0.45, 'lxu-sit'],
  ['lianxu', '灵脉全亮', 0.45, 'lxu-burst'],
  ['lianxu', '炼虚。寿元不再是悬在头顶的刀', 0.45, 'lxu-done'],
  ['lianxu@lock', '剑胚立在灵脉口，还没埋下去', 0.45, 'lxuk-stand'],
  ['lianxu@lock', '到天亮，那道关口一丝没松', 0.45, 'lxuk-dark'],

  // 火瑚群岛：进图三张 + 收场两张（huohu_out 不在进图流程里，MANUAL_START 手动起）
  ['huohu', '醒来时躺在礁石上', 0.45, 'hh-wake'],
  ['huohu', '火阳族长老从礁石后转出来', 0.45, 'hh-elder'],
  ['huohu', '海面下浮起一层金光', 0.45, 'hh-glow'],
  ['huohu_out', '这一趟的真正彩头，是那座传送阵', 0.45, 'huo-after'],
  ['huohu_out', '传送阵亮起，光柱直冲天上', 0.45, 'huo-pillar'],

  // 合体（天渊城石壁洞府）：正剧五张 + 没备齐两张
  ['heti_guan', '窗外的城墙，还是旧时的颜色', 0.45, 'hg-room'],  ['heti_guan', '第一层只有一句：神在，则形在', 0.45, 'hg-scroll'],
  ['heti_guan', '三千年一次的大天劫。来', 0.45, 'hg-cloud'],
  ['heti_guan', '第一道雷落下，屋顶掀了', 0.45, 'hg-roof'],
  ['heti_guan', '合体', 0.45, 'hg-done'],
  ['heti_guan@lock', '玉瓶搁在案上，没有开', 0.45, 'hgk-bottle'],
  ['heti_guan@lock', '合体。这一次，先不叫它', 0.45, 'hgk-end'],

  // 太乙（青黑山谷血湖）：正剧三张 + 没备齐两张（@lock 走 stepsLock）
  ['taiyi', '乌黑的血汇成近百里的湖', 0.45, 'ty-lake'],
  ['taiyi', '盘膝坐进莲瓣', 0.45, 'ty-sit'],
  ['taiyi', '莲苞完全绽开', 0.45, 'ty-open'],
  ['taiyi@lock', '白莲合着瓣，一动不动', 0.45, 'tyk-close'],
  ['taiyi@lock', '太乙。再等等', 0.45, 'tyk-end'],

  // 大罗（花枝洞天外的光门）：正剧三张 + 没备齐两张
  ['daluo', '云海被搅成一道龙卷', 0.45, 'dl-cloud'],
  ['daluo', '光门大开', 0.45, 'dl-open'],
  ['daluo', '云龙散了，山门还是那座山门', 0.45, 'dl-apex'],
  ['daluo@lock', '云转不起来，元气散回去', 0.45, 'dlk-cloud'],
  ['daluo@lock', '大罗。这一扇门得自己开', 0.45, 'dlk-end'],

  // 十方万仙阵（龙渊海面 + 三扇天窗）：只留一张看天窗与海水
  ['shifang', '碎镜般的银色光幕，方圆百万里化作绝地', 0.45, 'sf-dome'],

  // 灵石矿收场（ch268~271）：塌方后的钟乳洞，洞底六角传送阵 + 五色骸骨 + 灵兽皮袋两枚卵。
  // 这三样是新补的布景（array / skeleton / pouch），重拍来看「阵摆在哪、骸骨读不读得出人形」。
  ['shiku_out', '阵边五色骸骨，手里捧着令牌', 0.45, 'sk-array'],
  ['shiku_out', '皮袋里装着两枚蜘蛛卵', 0.45, 'sk-egg'],
];

const b = await chromium.launch({ channel: 'chrome' });
const allErrs = [];
// 只拍某几张（改版式时省时间）：ONLY=zt-,hx- node qa/shot-storykit.mjs
const ONLY = (process.env.ONLY || '').split(',').map(s => s.trim()).filter(Boolean);
const picked = ONLY.length ? shots.filter(s => ONLY.some(k => s[3].indexOf(k) === 0)) : shots;
// 剧目 id 与地图 id 不同名时（血色禁地 / 松林小溪 / 墨府小楼），进图要换成能承载它的那张
const ENTER_MAP = { lin_out: 'linxiong', linxiong: 'linxiong', heiyin_out: 'fengyuan', xuesestory: 'xuese', chuisui: 'houshan', wagang: 'tainan', mofu: 'jiayuan', xiaoxiang: 'jiayuan', duba: 'tainan', yaoyuan: 'yaoyuan',
  houtro: 'houshan', moutro: 'mishi', yooutro: 'yaoyuan', xsoutro: 'xuese', huohu_out: 'huohu',
  zhuji_out: 'zhuji', zhuji_out_ready: 'zhuji', zhuji_out_ask: 'zhuji', zhuji_out_lock: 'zhuji', zhuji_out_lock_lv: 'zhuji', zhuji_out_fail: 'zhuji' };
// 收场分支不一定以 _out 结尾（zhuji 那六条是 _out / _out_ready / _out_ask / _out_lock …），
// 不在进图流程里的段要单独列出来，进图之后手动起。
// houtro / moutro / yooutro / xsoutro 同理：它们是旧字段名，永远不进进图流程。
const MANUAL_START = { zhuji_out_ready: 1, zhuji_out_ask: 1, zhuji_out_lock: 1, zhuji_out_lock_lv: 1, zhuji_out_fail: 1,
  houtro: 1, moutro: 1, yooutro: 1, xsoutro: 1, huohu_out: 1 };

for (const [shotId, label, hold, name] of picked) {
  // 「id@lock」= 破境图的「没备齐」那一版：台词与分镜都换成 stepsLock 那套。
  // 同一个 id 两版混拍必须分开记，否则 steps() 永远取正剧，机位全 MISS。
  const at = shotId.indexOf('@');
  const mapId = at < 0 ? shotId : shotId.slice(0, at);
  const useLock = at >= 0 && shotId.slice(at + 1) === 'lock';
  const page = await b.newPage({ viewport: { width: 480, height: 900 }, deviceScaleFactor: 2 });
  page.on('pageerror', e => allErrs.push(name + ' PAGEERR ' + e.message));
  page.on('console', m => { if (m.type() === 'error') allErrs.push(name + ' CONSOLE ' + m.text()); });
  await page.goto(URL, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__FR && !!window.StoryStage, null, { timeout: 25000 });

  await page.evaluate((enterId) => {
    const F = window.__FR;
    F.clearProgress(); F.unlockAll(); F.setLevel(40);
    F.muteStory(true);
    F.enterMap(enterId);
  }, ENTER_MAP[mapId] || mapId.replace(/_out$/, ''));
  await page.waitForTimeout(900);

  const r = await page.evaluate(async ({ mapId, label, hold, manual, useLock }) => {
    window.__KIT_MANUAL__ = !!manual;
    const F = window.__FR, S = window.StoryStage, g = F.G;
    F.skipStory();
    // 清场：剧情层只该看到剧情演员
    if (g) {
      g.enemies.length = 0; g.bullets.length = 0; g.parts.length = 0;
      g.ebullets.length = 0; g.boss = null; g.chaseBoss = null;
    }
    if (S.state().active) S.stop();
    // 剧情图（嘉元城）进图会先弹一层 showLines 对白；脚本后面每拍都在 skipStory，
    // 那一层会被顺手结算掉、盖上整块通关面板 —— 拍之前先把这层掐掉，只留地图当背景。
    if (g) {
      g.dialogLines = null; g.dialogEnd = null; g.dialogId = null;
      if (g.state === 'dialog') g.state = 'play';
    }
    // 坊市图（太南小会）进图会立刻弹商店 overlay，剧情图会弹通关面板，都压在剧情层之上
    const hideThese = ['shop', 'cave', 'victory'];
    for (const hid of hideThese) {
      const e = document.getElementById(hid);
      if (e) e.style.display = 'none';
    }
    S.force = true;
    // 收尾段（xxx_out）不在进图流程里：进图只会播 intro，所以手动起这一段。
    // 剧情层要重开一次，演员才按 outp 段的 zones/actors 重新登场。
    if ((/_out$/.test(mapId) || window.__KIT_MANUAL__) && window.MAP_STORIES[mapId]) {
      if (S.state().active) S.stop();
      S.start(mapId, window.MAP_STORIES[mapId + (useLock ? '_lock' : '')] || window.MAP_STORIES[mapId], function () {}, { lock: useLock });
    }
    // 按「第几拍」定位，不按 label 字面比对：weather / actor / prop 这些零时长步靠
    // setTimeout(0) 一拍拍往下推，一轮事件循环里偶尔能连推两三拍 —— 用 label 相等去等，
    // 被跳过的那一拍（比如「严氏坐在椅上」）就永远等不到，机位随机 MISS。
    const tIdx = S.steps(mapId, useLock).findIndex(s => s.label === label);
    if (tIdx < 0) return { ok: false, why: 'no such label', map: g && g.mapId };
    // 再把 0ms 的 setTimeout 临时改成同步：一串零时长步在 tick 里一次走完。
    // 推进循环里一律 await 都不要 —— 一让出事件循环，raf 的 frame() 也会推一拍，
    // 两个驱动一起推就必然冲过目标那一拍（实测冲两拍）。
    const realST = window.setTimeout;
    window.setTimeout = function (fn, ms) {
      if (!ms) { fn(); return 0; }
      return realST.call(window, fn, ms);
    };
    const yield_ = () => new Promise(res => realST.call(window, res, 0));
    // raf 的 frame() 会看 visibilityState 决定要不要推进；临时把它按成 hidden，
    // 事件循环让出来时 raf 就只画不走步 —— 否则「定位到第 N 拍」之后，
    // 等截图的这几十毫秒里它会自己再跑一两拍（拍出来是下一拍，或者干脆黑场）。
    try {
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    } catch (e) { }
    let hit = -1;
    try {
      if (S.state().active) S.stop();
      S.start(mapId, window.MAP_STORIES[mapId + (useLock ? '_lock' : '')] || window.MAP_STORIES[mapId], () => {}, { lock: useLock });
      for (let i = 0; i < 4000; i++) {
        const st = S.state();
        if (!st.active) break;
        if (st.step - 1 >= tIdx) { hit = i; break; }
        F.skipStory();
        if (g && g.enemies) g.enemies.length = 0;
        S.tick(0.05);
      }
    } finally {
      window.setTimeout = realST;
    }
    if (hit < 0) return { ok: false, map: g && g.mapId, last: S.state() };
    const n = Math.max(0, Math.round(hold / 0.05));
    // hold 里不要 skipStory：say 那一拍被一按就直接结算、跳去下一拍，
    // 想拍「某句台词正在说」的机位就永远拍不到。只 tick，让这一拍自己演完。
    // 但也不能 tick 过头 —— 台词一拍演完会自己往下走，紧跟着的往往是一记
    // 关灯 fade（拍出来是一张黑场 / 半黑的图）。所以一旦「拍号」变了就停手。
    const stepIdx = S.state().step;
    for (let i = 0; i < n; i++) {
      const s2 = S.state();
      // 拍号或台词都变了就停手：台词一拍演完会自己往下走，紧跟着的常常是一记
      // 关灯 fade（只按拍号判，会正好停在 fade 里，拍出一张半黑的图）。
      if (s2.step !== stepIdx || s2.label !== label) break;
      S.tick(0.05); await yield_();
    }
    const st = S.state();
    return { ok: true, map: g && g.mapId, step: st.step + '/' + st.total, label: st.label, want: label, hero: st.hero };
  }, { mapId, label, hold, manual: !!MANUAL_START[mapId], useLock });

  await page.waitForTimeout(60);
  await page.screenshot({ path: path.join(OUT, 'kit-' + name + '.png') });
  // 再裁一张人物近景：道具只有十来像素，全图看不清对位
  const gr = await page.evaluate(() => {
    const r = document.getElementById('game').getBoundingClientRect();
    return { x: r.x, y: r.y, w: r.width, h: r.height };
  });
  const half = 96;
  await page.screenshot({
    path: path.join(OUT, 'kit-' + name + '-zoom.png'),
    clip: { x: gr.x + gr.w / 2 - half, y: gr.y + gr.h / 2 - half, width: half * 2, height: half * 2 }
  });
  console.log((r.ok ? 'OK  ' : 'MISS') + ' ' + name + ' | ' + JSON.stringify(r).slice(0, 180));
  await page.close();
}

console.log('ERRS ' + allErrs.length + (allErrs.length ? ' :: ' + allErrs.slice(0, 4).join(' | ') : ''));
await b.close();
