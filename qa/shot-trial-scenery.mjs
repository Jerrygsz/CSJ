// 一次性探针：教学战（qixuan.trial）战斗背板实拍 —— 战斗沿用剧情布景
// 用法：node qa/shot-trial-scenery.mjs  输出 qa/shots/trial-*.png
import { createRequire } from 'node:module';
const req = createRequire('C:/Users/92997/.workbuddy/binaries/node/workspace/');
const { chromium } = req('playwright');

const b = await chromium.launch({ channel: 'chrome' });
const page = await b.newPage({ viewport: { width: 480, height: 900 }, deviceScaleFactor: 2 });
const errs = [];
page.on('pageerror', e => errs.push('PAGEERR ' + e.message));
page.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text()); });
await page.goto('file:///D:/GitHub/CSJ/index.html?test=1', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__FR && !!window.StoryStage, null, { timeout: 25000 });

const info = await page.evaluate(async () => {
  const F = window.__FR, S = window.StoryStage, g = F.G;
  F.clearProgress(); F.unlockAll(); F.muteStory(true);
  F.enterMap('qixuan');
  await new Promise(r => setTimeout(r, 900));
  F.skipStory();
  // 等教学战挂上
  for (let i = 0; i < 40; i++) {
    if (g.trial && g.state === 'play') break;
    F.skipStory();
    await new Promise(r => setTimeout(r, 120));
  }
  return {
    trial: !!g.trial, state: g.state, enemies: g.enemies.length,
    mapId: g.mapId, cam: g.cam ? { x: Math.round(g.cam.x), y: Math.round(g.cam.y) } : null,
    player: g.player ? { x: Math.round(g.player.x), y: Math.round(g.player.y) } : null
  };
});
await page.waitForTimeout(1200);
await page.screenshot({ path: 'qa/shots/trial-scenery.png' });
console.log('INFO', JSON.stringify(info));
console.log('ERRS', errs.length, errs.slice(0, 3).join(' | '));
await b.close();
