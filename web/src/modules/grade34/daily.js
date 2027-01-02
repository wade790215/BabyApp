// 「今天島上的事」有狀態的那一半：算出今天的三件、記哪幾件做過、接回遊戲的「任務」、瓶中信和盆栽排到哪。
// 規則（挑哪三件）在 today.js；這支接存檔（save.js）和內容（finds、story、letters）。不 import games.js 和 theme.js（會繞一圈），
// 遊戲的名字和關卡表由 index.js 開機時用 Daily.setup 塞進來。
import { Save } from './save.js';
import { dayKey, validDay, pickTasks, pickFrom, bottleIndex } from './today.js';
import { findById, findFor, quizFinds, progressLine, factVisible } from './finds.js';
import { STORIES, storyDone, justRevealed } from './story.js';
import { MEET_AT, metKey, friendToday, whereWord, memories, pickMemory } from './friends.js';
import { parseMap, cellOfSpot } from './campgrid.js';
import { CAMP_MAP } from './campmap.js';
import { LETTERS, LETTERS_CHECKED, PLANT } from './letters.js';
import { giftOnRecord, growAll, giftNote, plantsOf, flowerById, STAGES } from './garden.js';

const query = typeof location !== 'undefined' ? new URLSearchParams(location.search) : { has: () => false, get: () => null };
let games = [];               // [{ id, title, levels: [{ title, items? }] }]
let pretend = validDay(query.get('day')) ? query.get('day') : '';
let wordsReady = () => false;
// 可以用「只出兩題、不記星星」的遊戲（那幾支畫面的 open 收 { level, short }）；其他的訪客是陪牠玩一整關
const SHORT_GAMES = ['scale', 'cubes', 'measure'];

let hooked = false;
let campMap = null, turns = 0;      // turns：這次開著點了朋友幾下（只在記憶體，換下一句用）

/**
 * 過一關（Save.record 存完之後）：送一包種子（每天最多 PACKS_PER_DAY 包、袋子滿了不送）、營地還沒開花的花長一階，結果放在 rec.gift 給過關面板寫。
 * 只有真的過關（stars > 0）才算：沒過關、訪客的短任務（不叫 Save.record）都不送、不長；重玩同一關照樣送、照樣長（每天的上限已經擋住一天刷很多包）。
 * 「今天」跟每天的事同一個算法（Daily.key，網址 ?day= 也一樣）。花長大不受每天的上限管。
 */
function onRecord(rec) {
    if (!rec || !(rec.stars > 0)) return;
    const gift = giftOnRecord(Save.garden(), Save.deviceId(), Daily.key);
    const grown = growAll(gift.garden);
    if (gift.seed > 0 || grown.grew > 0) Save.setGarden(grown.garden);
    rec.gift = { seed: gift.seed, full: gift.full, grew: grown.grew };
}

const game = id => games.find(g => g.id === id) || null;
const stars = (g, l) => Save.stars(g, l);
const count = id => { const g = game(id); return g ? g.levels.length : 0; };
/** 真的連續過了幾關（?unlock 時 Save.cleared 會回 99，這裡自己數，故事和訪客才不會全開）。 */
function cleared(id) {
    let n = 0;
    const max = count(id);
    while (n < max && stars(id, n) > 0) n++;
    return n;
}

export const Daily = {
    /** 草稿也顯示（還沒有大人看過的事實）：網址加 ?draft 或 ?debug。 */
    draft: query.has('draft') || query.has('debug'),
    mission: null,            // 現在出門去做的那一件：{ kind, game, level0, short }

    setup(list, options) {
        games = list;
        if (options && options.hasWords) wordsReady = options.hasWords;
        if (!hooked) { hooked = true; Save.onRecord(onRecord); }
    },
    get key() { return pretend || dayKey(new Date()); },
    /** 假裝今天是別天（除錯；'' 是回到真的今天）。 */
    pretend(day) { pretend = validDay(day) ? day : ''; return this.key; },
    cleared,
    gameTitle: id => (game(id) ? game(id).title : id),
    levelTitle: (id, level0) => { const g = game(id); return g && g.levels[level0] ? g.levels[level0].title : ''; },
    levelCount: count,

    // ----- 今天的三件 -----
    context() {
        const day = this.key;
        const open = [], under = [];
        for (const g of games) {
            const n = cleared(g.id);
            if (n < g.levels.length) open.push({ game: g.id, level0: n, title: g.levels[n].title, gameTitle: g.title });
            for (let i = 0; i < g.levels.length; i++) {
                const s = stars(g.id, i);
                if (s > 0 && s < 3) under.push({ game: g.id, level0: i, title: g.levels[i].title, stars: s });
            }
        }
        // 推薦的一關：優先挑已經開始玩的島（有過關的），沒有就隨便一座
        const started = open.filter(o => o.level0 > 0);
        const speakGame = game('speak'), speakDone = cleared('speak');
        let speak = null;
        if (speakGame && speakDone > 0) {
            const level0 = pickFrom(Array.from({ length: speakDone }, (_, i) => i), day + '|speaklevel');
            const items = speakGame.levels[level0].items || [];
            const item = pickFrom(items, day + '|speakline');
            if (item) speak = { level0, en: item.en || item[0], title: speakGame.levels[level0].title };
        }
        const friend = this.friend();
        const quizzes = quizFinds(stars, this.draft);
        const quiz = pickFrom(quizzes, day + '|quiz');
        return {
            next: pickFrom(started.length ? started : open, day + '|next'),
            again: pickFrom(under, day + '|again'),
            visitor: friend && { game: friend.game, name: STORIES[friend.game].who.name },
            speak,
            quizId: quiz ? quiz.id : '',
            hasWords: !!wordsReady(),
            plant: Save.queue('care_plant') < PLANT.length - 1 || 'care' in Save.day(day),
            bottle: Save.queue('bottle') < LETTERS.length || 'bottle' in Save.day(day)
        };
    },
    /** 今天的三件：[{ kind, group, title, say, param, done }]。 */
    tasks() {
        const done = Save.day(this.key);
        return pickTasks(this.key, this.context()).map(t => Object.assign(t, { done: t.kind in done }));
    },
    has(kind) { return this.tasks().some(t => t.kind === kind); },
    done(kind) { return kind in Save.day(this.key); },
    note(kind, param) { Save.noteDay(this.key, kind, param); },

    /**
     * 開始做一件事。回 { show: [畫面, 參數] }（要換畫面的）或 { panel: 名字, ... }（在營地開一個面板的）。
     * 要出門的會記成任務，過關面板出來時對得上就打勾。
     */
    begin(task) {
        this.mission = null;
        if (task.kind === 'next' || task.kind === 'again') {
            const parts = String(task.param).split(':'), level0 = Number(parts[1]) | 0;
            this.mission = { kind: task.kind, game: parts[0], level0 };
            return { show: [parts[0], level0] };
        }
        if (task.kind === 'visitor') {
            const id = task.param, n = Math.max(1, cleared(id));
            if (!storyDone(count(id), cleared(id))) {       // 故事還沒揭完：陪牠去下一關找線索
                this.mission = { kind: 'visitor', game: id, level0: cleared(id) };
                return { show: [id, cleared(id)] };
            }
            const level0 = pickFrom(Array.from({ length: n }, (_, i) => i), this.key + '|visit');
            const short = SHORT_GAMES.indexOf(id) >= 0;
            this.mission = { kind: 'visitor', game: id, level0, short };
            return { show: [id, short ? { level: level0, short: 2 } : level0] };
        }
        if (task.kind === 'speak1') {
            const level0 = Number(task.param) | 0;
            this.mission = { kind: 'speak1', game: 'speak', level0 };
            return { show: ['speak', level0] };
        }
        if (task.kind === 'words') { this.mission = { kind: 'words' }; return { show: ['words'] }; }
        return { panel: task.kind, param: task.param };
    },
    /** 過關面板出來時叫：這次的結果對不對得上任務。對得上就打勾、回 true（面板的「地圖」鈕會變成「回營地」）。 */
    finish(game, level0) {
        const m = this.mission;
        if (!m || (m.game && m.game !== game) || (m.game && !m.short && m.level0 !== level0)) return false;
        this.note(m.kind, m.game ? m.game + ':' + m.level0 : '');
        this.mission = null;
        return true;
    },

    /** 過關面板要多寫的那幾行。rec 是 Save.record 回的（沒有就 null）。回 { lines, find, fog }。 */
    resultNotes(rec) {
        const out = { lines: [], find: null, fog: false };
        if (!rec) return out;
        const line = progressLine(rec);
        if (line) out.lines.push(line);
        if (rec.first) {
            const find = findFor(rec.game, rec.level);
            if (find) { out.find = find; out.lines.push((find.kind === 'wear' ? '更衣室多了「' : '帶回了「') + find.name + '」'); }
            const n = count(rec.game);
            if (n && rec.level < n && justRevealed(n, rec.level, Math.max(rec.level + 1, cleared(rec.game)))) { out.fog = true; out.lines.push('島上的霧散開了一點'); }
            if (STORIES[rec.game] && cleared(rec.game) >= MEET_AT && !this.met(rec.game)) out.lines.push('有新朋友要來營地找你');
        }
        const flower = giftNote(rec.gift);      // 種子、花長大了、種子袋滿了：合成一行（最多 14 個字），沒事就沒有這一行
        if (flower) out.lines.push(flower);
        return out;
    },

    // ----- 瓶中信 -----
    /** 今天的信：{ index, letter, read（今天讀過了）, showFact }；沒有信了回 null。 */
    bottle() {
        const today = Save.day(this.key).bottle, index = bottleIndex(Save.queue('bottle'), today);
        const letter = LETTERS[index];
        return letter ? { index, letter, read: today !== undefined, showFact: !!LETTERS_CHECKED || this.draft } : null;
    },
    readBottle() {
        const b = this.bottle();
        if (!b || b.read) return;
        Save.noteDay(this.key, 'bottle', String(b.index));
        Save.setQueue('bottle', b.index + 1);
    },

    // ----- 盆栽 -----
    /** { stage, info, watered（今天澆過了）, grown（長到底了）, showFact } */
    plant() {
        const stage = Math.min(PLANT.length - 1, Save.queue('care_plant'));
        return { stage, info: PLANT[stage], watered: this.done('care'), grown: stage >= PLANT.length - 1, showFact: !!LETTERS_CHECKED || this.draft };
    },
    /** 澆水：今天還沒澆、還沒長到底，就長一階。回新的樣子。 */
    water() {
        const p = this.plant();
        if (!p.watered && !p.grown) {
            Save.noteDay(this.key, 'care', String(p.stage + 1));
            Save.setQueue('care_plant', p.stage + 1);
        }
        return this.plant();
    },

    // ----- 訪客 -----
    met: id => Save.queue(metKey(id)) > 0,
    /** 今天在營地的朋友：{ game, first（還沒認識）} 或 null。規則在 friends.js。 */
    friend() {
        const islands = games.filter(g => STORIES[g.id]).map(g => ({ game: g.id, cleared: cleared(g.id) }));
        return friendToday(islands, this.met, Save.day(this.key), this.key);
    },
    /** 今天有訪客的話：{ game, who, first, task }。不用等告示板剛好挑到牠。 */
    visitor() {
        const f = this.friend();
        return f ? { game: f.game, who: STORIES[f.game].who, first: f.first, task: { kind: 'visitor', param: f.game } } : null;
    },
    /** 存檔裡真的有的事，給朋友說「我有看到」。 */
    friendFacts(id) {
        const world = Save.world(), latest = { ground: null, hut: null };
        for (const item of Object.keys(world.camp)) {
            const spot = world.camp[item], where = Save.where(item), find = findById(item);
            if (find && where in latest && spot.at > 0 && (!latest[where] || spot.at > latest[where].spot.at)) latest[where] = { spot, find };
        }
        const out = {};
        if (latest.ground) {
            campMap = campMap || parseMap(CAMP_MAP);
            const cell = cellOfSpot(campMap, latest.ground.spot.u, latest.ground.spot.v);
            out.deco = { name: latest.ground.find.name, where: whereWord(campMap, cell.c, cell.r) };
        }
        if (latest.hut) out.indoor = latest.hut.find.name;
        const open = plantsOf(Save.garden()).filter(p => p.g >= STAGES - 1)[0], flower = open && flowerById(open.k);
        if (flower) out.flower = flower.name;
        const n = cleared(id);
        if (n > 0) out.level = this.levelTitle(id, n - 1);
        return out;
    },
    /** 跟朋友說話（3D、2D 共用）：回泡泡要的 { title, text, caption, task }；第一次見面順便記下來認識了。沒有朋友回 null。 */
    talk() {
        const v = this.visitor();
        if (!v) return null;
        const ended = storyDone(count(v.game), cleared(v.game));
        const out = { title: v.who.name, caption: ended ? '好啊 ›' : '一起去 ›', task: v.task };
        if (v.first) {
            const today = Save.day(this.key), n = Object.keys(today).filter(k => k.startsWith('met_')).length;
            out.text = ended ? v.who.hello : v.who.meet;
            Save.noteDay(this.key, metKey(v.game), String(n + 1));
            Save.setQueue(metKey(v.game), 1);
            return out;
        }
        const memory = pickMemory(memories(this.friendFacts(v.game)), this.key + '|' + v.game, turns++);
        out.text = memory + (ended ? v.who.hello : '要不要跟我去島上找下一個線索？');
        return out;
    },

    findById, factVisible
};
