// 兒歌：上面一隻大小熊，下面兩排歌（每格一張圖，沒有字）。點一格，小熊念出歌名，然後旋律響起來——
// 小熊每一拍壓一下身體、左右歪頭，每小節第一拍跳一下；每一個音從牠旁邊冒出一個音符往上飄，
// 音越高冒得越高，看得出旋律在上上下下。
//
// 只有旋律（木琴音色），沒有人聲也沒有歌詞。一首播完就停，不會自動接下一首；
// 播放中再點同一首不會從頭來（小孩連點的話歌會永遠唱不完），只給反應；點另一首就換歌。
//
// 跟拍子靠的是聲音實際播到的位置（VoiceService.songTime），不是自己數時間。
// 對應 Unity 的 SongScreen ＋ Builder 的 CreateSongScreen / CreateSongTile。
import * as ui from '../../../core/ui.js';
import * as rt from '../../../core/runtime.js';
import * as assets from '../../../core/assets.js';
import { Strings } from '../../../core/strings.js';
import { VoiceService } from '../../../core/audio.js';
import { Prompts } from '../../../core/data.js';
import { SongBook } from '../songbook.js';
import { createMascot, Pose } from '../../../core/mascot.js';

const NOTE_COLORS = [0xFF9F68, 0xA58CFF, 0xFF9EC4, 0xFFB347];
const NOTE_POOL = 10;
const TITLE_PAUSE = 0.25;   // 歌名念完後停多久才開始旋律
const NOTE_LIFE = 1.2;      // 一個音符飄多久
const NOTE_RISE = 0.16;     // 往上飄多高（畫面高的比例）
const NOTE_SIZE = 0.11;     // 多大（畫面高的比例）
// 音符離畫面中線多遠、最低的音冒在多高、最高的音再高多少。全部是畫面高的比例：
// 小熊的大小是跟著畫面高走的，離中線的距離用寬去算的話，寬螢幕上音符會離牠很遠
const NOTE_SPREAD = 0.25;
const NOTE_BASE_Y = 0.62;
const NOTE_PITCH_SPAN = 0.18;
const CATCH_UP = 0.25;      // 畫面卡了一下之後，晚超過這麼多秒的音符與拍子就不補了，免得一次噴一堆

const IDLE = 0, INTRO = 1, PLAYING = 2;

export function create(parent, app) {
    const screen = ui.screen('SongScreen', parent);
    const songs = SongBook.all;
    for (const error of SongBook.validate()) console.error('[BabyApp] ' + error);

    // 這頁的小熊是在台上跳舞的，被拖走音符就不在牠旁邊了
    const mascot = createMascot(screen, [0.5, 0.5], [0, 0], 190, { draggable: false, maxSize: 1024 });
    ui.anchor(mascot, [0.30, 0.50], [0.70, 0.98]);
    mascot.onTapped(onMascotTapped);

    // 音符都在這層；它自己沒有圖、音符也不吃點擊，所以不會擋到下面的東西
    const field = ui.child('Field', screen);
    ui.stretch(field);
    const notePath = assets.art('songs', 'song_note');
    const notes = [];
    for (let i = 0; i < NOTE_POOL; i++) {
        const note = ui.image('Note' + i, field, notePath, { preserveAspect: true, maxSize: 256 });
        ui.size(note, 80, 80);
        note.setEnabled(false);
        // 每一格的年齡（< 0 = 沒在用）、冒出來的位置（錨點）、大小倍率
        notes.push({ node: note, age: -1, x: 0.5, y: 0.5, big: 1 });
    }

    // 歌排兩排，每排自己置中：九首就是上面五首、下面四首
    const strip = ui.child('SongRows', screen);
    ui.anchor(strip, [0.03, 0.03], [0.97, 0.49]);
    ui.centeredRows(strip, 2, 24, 70, 300);

    const tiles = songs.map((song, index) => {
        const { root } = ui.tile('Song_' + song.id, strip, 300, 300, song.tile);
        root.setRaycast(true);
        ui.addPulse(root);
        const icon = ui.image('Icon', root, assets.art('songs', 'song_' + song.id), { preserveAspect: true, maxSize: 512 });
        const withMin = [0.18, 0.30], withMax = [0.82, 0.90];
        ui.anchor(icon, withMin, withMax);
        const key = 'song_' + song.id;
        // 兩排之後格子真的變小了，字級上限要跟著小；英文歌名是好幾個字，下限放低才縮得進去
        const { label, group } = ui.tileLabel(root, Strings.get(key), 30);
        ui.fitText(label, 10);
        ui.localize(label, key);
        ui.labelToggle(root, group, icon, withMin, withMax, [0.14, 0.14], [0.86, 0.86]);
        root.onTap(() => onSongTapped(index));
        return root;
    });

    const { button: home } = ui.homeButton(screen);
    home.onTriggered(() => app.goHome());

    let state = IDLE;
    let current = -1;
    let nextNote = 0, nextBeat = 0;
    let startedAt = 0;
    let intro = null;
    let nextSlot = 0, side = 1, colorIndex = 0;

    const titlePath = index => Prompts.named('song_' + songs[index].id);

    function stopAll() {
        if (intro) screen.stop(intro);
        intro = null;
        VoiceService.stopSong();
        VoiceService.stopVoice();
        state = IDLE;
        current = -1;
        hideNotes();
        mascot.stopDance();
    }

    // ---------- 點 ----------

    function onSongTapped(index) {
        VoiceService.playTap();
        tiles[index].pulse.play();

        // 正在念這首的歌名或正在播這首：不從頭來，只給反應
        if (current === index && state !== IDLE) {
            mascot.jump();
            for (let i = 0; i < 3; i++) emitNote(Math.random(), false);
            return;
        }

        stopAll();
        current = index;
        state = INTRO;
        mascot.react(Pose.Happy, 1.0);
        emitNote(0.3, false);
        emitNote(0.7, false);
        intro = screen.start(introRoutine(index));
    }

    function* introRoutine(index) {
        const melody = assets.song(songs[index].id);
        // 念歌名的這段時間順便把旋律抓下來，念完就能馬上響
        VoiceService.preload(melody);
        VoiceService.playSequence(titlePath(index));
        yield;
        // 語音關著的話這裡馬上回來，直接開始旋律
        yield* VoiceService.waitForSpeech(TITLE_PAUSE);

        VoiceService.playSong(melody);
        state = PLAYING;
        nextNote = 0;
        nextBeat = 0;
        startedAt = rt.time.now;
        intro = null;
    }

    function onMascotTapped() {
        mascot.react(Pose.Happy, 0.8);
        if (state !== PLAYING) return;
        emitNote(Math.random(), false);
        emitNote(Math.random(), false);
    }

    // ---------- 跟著旋律 ----------

    screen.onUpdate(dt => {
        animateNotes(dt);
        if (state !== PLAYING) return;

        const song = songs[current];
        // 剛按下播放的那一瞬間還不算在播，所以留半秒再判斷「播完了」
        if (!song || (!VoiceService.isSongPlaying && rt.time.now - startedAt > 0.5)) {
            onSongEnded();
            return;
        }

        const t = VoiceService.songTime;
        // 旋律檔還在下載：時間停在 0，先不要把第一拍、第一個音用掉
        if (t <= 0) return;

        while (nextNote < song.notes.length && song.notes[nextNote].time <= t) {
            const note = song.notes[nextNote++];
            if (note.midi < 0 || t - note.time > CATCH_UP) continue;
            const span = Math.max(1, song.maxMidi - song.minMidi);
            emitNote((note.midi - song.minMidi) / span, note.beats >= 2);
        }

        while (nextBeat < song.totalBeats && song.beatTime(nextBeat) <= t) {
            const beat = nextBeat++;
            if (t - song.beatTime(beat) > CATCH_UP) continue;
            mascot.bop();
            // 每一拍都續一下開心臉；每小節第一拍跳一下
            mascot.react(Pose.Happy, song.beatSeconds * 1.5, beat % song.beatsPerBar === 0);
            tiles[current].pulse.play();
        }
    });

    function onSongEnded() {
        state = IDLE;
        current = -1;
        VoiceService.stopSong();
        mascot.stopDance();
        mascot.react(Pose.Happy, 1.2);
        // 還在飄的音符讓它自己飄完
    }

    // ---------- 音符 ----------

    /** 冒一個音符。pitch 0～1：越高冒在越上面。左右輪流冒。 */
    function emitNote(pitch, big) {
        const slot = notes[nextSlot];
        nextSlot = (nextSlot + 1) % notes.length; // 滿了就重用最舊的那個

        side = -side;
        // 水平距離用畫面的高當單位，再換成錨點（寬的比例）
        const aspect = field.w > 1 ? field.h / field.w : 0.5625;
        slot.x = 0.5 + side * (NOTE_SPREAD + Math.random() * 0.06) * aspect;
        slot.y = NOTE_BASE_Y + NOTE_PITCH_SPAN * rt.clamp01(pitch);
        slot.big = big ? 1.2 : 1;
        slot.age = 0;
        slot.node.setColor(NOTE_COLORS[colorIndex++ % NOTE_COLORS.length]);
        slot.node.setEnabled(true);
        placeNote(slot);
    }

    function animateNotes(dt) {
        for (const slot of notes) {
            if (slot.age < 0) continue;
            slot.age += dt;
            if (slot.age >= NOTE_LIFE) {
                slot.age = -1;
                slot.node.setEnabled(false);
                continue;
            }
            placeNote(slot);
        }
    }

    // 位置全部用錨點百分比，畫面多大都在同一個相對位置
    function placeNote(slot) {
        const age = slot.age;
        const p = rt.clamp01(age / NOTE_LIFE);
        const rise = 1 - (1 - p) * (1 - p);
        const x = slot.x + 0.015 * Math.sin(age * 6);
        const y = slot.y + NOTE_RISE * rise;
        const side = field.h * NOTE_SIZE * slot.big;
        const node = slot.node;
        node.setAnchors(x, y, x, y);
        node.setPos(0, 0);
        node.setSizeDelta(side, side);
        node.setScale(rt.clamp01(age / 0.12));
        node.setGAlpha(rt.clamp01((NOTE_LIFE - age) / 0.5));
    }

    function hideNotes() {
        for (const slot of notes) {
            slot.age = -1;
            slot.node.setEnabled(false);
        }
    }

    // 切到別的 App 或別的分頁：歌停掉，回來是待機，不要在背景繼續唱
    document.addEventListener('visibilitychange', () => {
        if (document.hidden && screen.activeInHierarchy) stopAll();
    });

    screen.onEnable(() => {
        state = IDLE;
        current = -1;
        intro = null;
        VoiceService.preload(Prompts.comeOn, ...songs.map((_, i) => titlePath(i)));
        screen.start(function* () {
            yield 0.3;
            // 小孩一進來就點歌的話不要講，免得「來玩吧」蓋過歌名
            if (state === IDLE) VoiceService.playSequence(Prompts.comeOn);
        });
    });
    screen.onDisable(() => {
        screen.stopAll();
        stopAll();
        // Pulse 停在半途的話縮放會留著，下次進來格子就是歪的
        for (const tile of tiles) tile.pulse.resetScale();
    });

    return screen;
}
