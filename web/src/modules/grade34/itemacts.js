// 營地擺設的互動：哪一件平常自己動、點了做什麼、出什麼聲音。純資料，不 import 任何東西（Node 測得到）。
// 2026-12-26（營地 3D 第二輪 S3a）。ITEM_ACTS、ITEM_MODELS 只有 3D 營地用（2D 版的擺設點了還是只彈一下）；ITEM_PLAYS 兩版都看。
// 互動的狀態（燈亮不亮、沙漏翻到哪一面）只放在記憶體：不進存檔，重開就回到亮著、正放。
//
//   ITEM_ACTS[發現的 id] = { icon, idle, tap, sfx, light, land, model }
//     icon   那一件的表情符號（拿來對帳：測試會比對 findById(id).icon，以後關卡順序被改動就抓得到）
//     idle   平常自己動（沒寫＝不動；佈置模式一律不動）：IDLE_KINDS
//     tap    點了（隊員走到之後）做什麼：TAP_KINDS；'light'＝亮↔暗
//     sfx    點了出的聲音：[木頭聲的名字, 音高]，之後可以接 [名字, 音高, 響幾聲, 每聲隔幾秒]；音高也可以是一串數字（每點一次換下一個）
//     light  true＝這一件是燈：亮著的時候背後有一圈暖光，暗的時候整個變暗
//     land   做完落地時另外響的聲音（只有火箭）
//     model  立體模型的名字（camp3d/models3d.js 的 MODEL_KINDS；S3b）；跟下面 ITEM_MODELS 同一個名字（測試會對）
//   聲音名字只能用 core/audio.js 的六個木頭聲：tap、page、door、correct、chew、bloop。
//
//   ITEM_MODELS[發現的 id] = 模型的名字（2026-12-27，S3b）：這幾件在 3D 營地裡畫成立體小模型、不畫表情符號看板。
//     沒有 tap 的五件（野餐籃、香菇、紙箱、直立鋼琴、單簧管）只在這張表（不放進 ITEM_ACTS：那張表每一筆都要有 tap）；有互動的兩件兩張表都寫。
//     網址加 ?nomodel 就全部照舊用看板。背包、圖鑑、提示泡泡、2D 版不看這張表，照舊是表情符號。
//
//   ITEM_PLAYS[發現的 id] = 演奏畫面的名字（index.js 的 MODULE.screens；2026-12-30，營地樂器 S5）：隊員走到之後彈一下、翻頁聲、
//     nav.show(畫面, { from: id })，不冒常識那一句。3D、2D、小屋裡都一樣；佈置模式照舊是搬。這裡有的不要再寫 ITEM_ACTS（不會執行到）。
export const IDLE_KINDS = ['sway', 'swing', 'tick', 'turn', 'whirl', 'bob', 'flutter', 'hover'];
export const TAP_KINDS = ['light', 'ring', 'hop', 'spin', 'settle', 'flip', 'rise', 'loop', 'waggle', 'launch', 'nod'];
export const SFX_NAMES = ['tap', 'page', 'door', 'correct', 'chew', 'bloop'];

export const ITEM_ACTS = {
    'make-13':   { icon: '💡', tap: 'light', sfx: ['tap', 1.8], light: true },
    'route-6':   { icon: '🔦', tap: 'light', sfx: ['tap', 1.8], light: true },
    'glyph-16':  { icon: '🏮', idle: 'swing', tap: 'light', sfx: ['tap', 1.6], light: true, model: 'lantern' },
    'route-12':  { icon: '🔔', tap: 'ring', sfx: ['tap', 2.2, 2, 0.12] },
    'route-21':  { icon: '⏰', idle: 'tick', tap: 'ring', sfx: ['tap', 2.4, 3, 0.12] },
    'route-5':   { icon: '⚙️', idle: 'turn', tap: 'spin', sfx: ['door', 1.4] },
    'speak-10':  { icon: '🌀', idle: 'whirl', tap: 'spin', sfx: ['bloop', 0.8] },
    'route-1':   { icon: '🧭', tap: 'settle', sfx: ['tap', 1.3] },
    'measure-9': { icon: '⏳', tap: 'flip', sfx: ['page', 1] },
    'scale-3':   { icon: '🎈', idle: 'bob', tap: 'rise', sfx: ['bloop', 1.4], model: 'balloon' },
    'glyph-12':  { icon: '🦋', idle: 'flutter', tap: 'loop', sfx: ['bloop', 1.6] },
    'route-27':  { icon: '🐝', idle: 'hover', tap: 'waggle', sfx: ['bloop', 1.8] },
    'make-18':   { icon: '🚀', tap: 'launch', sfx: ['bloop', 0.6], land: ['bloop', 0.9] },
    'camp-flower': { icon: '🌼', idle: 'sway', tap: 'nod', sfx: ['tap', 1.5] }
};

export const ITEM_MODELS = {
    'camp-basket': 'basket',
    'glyph-3': 'mushroom',
    'cubes-2': 'box',
    'glyph-16': 'lantern',
    'scale-3': 'balloon',
    'camp-piano': 'piano',
    'camp-clarinet': 'clarinet'
};

export const ITEM_PLAYS = {
    'camp-piano': 'piano',
    'camp-clarinet': 'clarinet',
    'sudoku-6': 'piano'          // 過關帶回來的「鋼琴」🎹：跟直立鋼琴開同一個畫面
};
