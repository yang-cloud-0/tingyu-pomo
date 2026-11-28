# 听雨破墨

横屏水墨风动作 Roguelite，Cocos Creator 3.8.8 + TypeScript，当前版本 0.3.0。网页版在线试玩见作者主页。

## 玩法

- 俯视角自由走位：三段轻击连招、按住蓄力重击、闪避、雨刃、回息等技能，触屏摇杆和键盘都能操作。
- 墨痕远征：听雨碑选遗物 → 断墨桥击败金环巡卫（半血后狂暴）→ 回澜阵内完成封印，支持暂停存档恢复。
- 元素反应：重击打冰冻目标触发碎冰，雨天或冰冻目标吃天雷触发感电；墨潮可清除敌方飞弹；场内会刷出净墨灵泉。
- 心境主题与天气：四套 HUD 配色，昼夜、雨雪、河流结冰随试炼推进。
- AI：自适应难度根据受伤和击杀节奏调整压力；AI 接管是本地战术算法；AI 排位是本机同种子影子竞速，不联网。

## 代码结构

| 文件 | 作用 |
| --- | --- |
| `assets/scripts/GameModel.ts` | 战斗状态机：连招、蓄力、元素反应、灵泉、快照恢复 |
| `assets/scripts/ArenaGame.ts` | Cocos 主组件：角色姿态、残影、镜头震动、导航箭头、向网页控制层广播状态 |
| `assets/scripts/TrialRoute.ts` | 墨痕远征三段路线与遗物 |
| `assets/scripts/Assist.ts` | 自适应难度、AI 接管、多倍速子步模拟 |
| `assets/scripts/World.ts` / `WorldPainter.ts` | 种子地形、天气、昼夜与分块绘制 |
| `assets/scripts/Ranked.ts` / `RankedRival.ts` / `SaveStore.ts` | 段位、AI 对手、双槽位本地存档 |
| `tools/web-controls.js` / `.css` | 浏览器悬浮控制层（HUD、触屏按键、防卡键） |

## 测试

```bat
node <Creator 自带的 typescript>/lib/tsc.js --noEmit -p tsconfig.json
node tests\model.test.cjs && node tests\combat.test.cjs && node tests\world.test.cjs && node tests\systems.test.cjs && node tests\expedition.test.cjs
```

单测共 99 项（29 + 23 + 22 + 24 + 1 个远征流程用例），当前全部通过。`tests/*.py` 是浏览器自动化验收脚本（冒烟、手机横屏、多点触控、三种分辨率控件），截图在 `tests/evidence/`。
