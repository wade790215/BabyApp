// 營地擺設的互動：哪一件平常自己動、點了做什麼、出什麼聲音。純資料，不 import 任何東西（Node 測得到）。
// 2026-12-26（營地 3D 第二輪 S3a）。只有 3D 營地用；2D 版（camp2d.js）不看這份，擺設點了還是只彈一下。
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
//     沒有互動的三件（野餐籃、香菇、紙箱）只在這張表（不放進 ITEM_ACTS：那張表每一筆都要有 tap）；有互動的兩件兩張表都寫。
//     網址加 ?nomodel 就全部照舊用看板。背包、圖鑑、提示泡泡、2D 版不看這張表，照舊是表情符號。
export const IDLE_KINDS = ['sway', 'swing', 'tick', 'turn', 'whirl', 'bob', 'flutter', 'hover'];
export const TAP_KINDS = ['light', 'ring', 'hop', 'spin', 'settle', 'flip', 'rise', 'loop', 'waggle', 'launch', 'nod'];
export const SFX_NAMES = ['tap', 'page', 'door', 'correct', 'chew', 'bloop'];

export const ITEM_ACTS = {
    'make-13':   { icon: '💡', tap: 'light', sfx: ['tap', 1.8], light: true },
    'route-6':   { icon: '🔦', tap: 'light', sfx: ['tap', 1.8], light: true },
    'glyph-16':  { icon: '🏮', idle: 'swing', tap: 'light', sfx: ['tap', 1.6], light: true, model: 'lantern' },
    'route-12':  { icon: '🔔', tap: 'ring', sfx: ['tap', 2.2, 2, 0.12] },
    'route-21':  { icon: '⏰', idle: 'tick', tap: 'ring', sfx: ['tap', 2.4, 3, 0.12] },
    'sudoku-6':  { icon: '🎹', tap: 'hop', sfx: ['tap', [1, 1.12, 1.26, 1.33, 1.5, 1.68]] },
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
    'scale-3': 'balloon'
};
