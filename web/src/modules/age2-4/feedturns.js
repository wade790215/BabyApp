// 餵小熊的「兩個人輪流」（2027-01-02，親子一起玩）：右邊兩個圓頭像，上面是小孩、下面是家人；輪到誰誰的比較大、亮著。
// 餵一口就換人，輪到家人的時候念「爸爸！」。**沒有人擋著**：不是自己的那一口餵了也算，小熊照樣吃——只是告訴他們現在輪到誰。
// 家的下面那顆長按的鈕開關（記在這台裝置；預設關）。點家人的頭像換成下一個人：有家人照片就用照片，沒有就用畫的臉。什麼都不計數。
import { Texture } from '../../../vendor/pixi.min.mjs';
import * as ui from '../../core/ui.js';
import * as rt from '../../core/runtime.js';
import * as assets from '../../core/assets.js';
import { prefs } from '../../core/settings.js';
import { VoiceService } from '../../core/audio.js';
import { FamilyLibrary } from '../../core/family.js';

const KEY = 'babyapp.feed.turns', WHO_KEY = 'babyapp.feed.with';
const BUTTON = { pos: [-100, -275], size: 124 };
const KID_AT = [-100, -440], ADULT_AT = [-100, -610], FACE = 140;
const SMALL = 0.72, DIM = 0.5;

// 畫的臉：頭髮顏色、長髮、眼鏡、底色
const FACES = {
    kid:            { hair: '#6b4a34', back: '#ffe08a' },
    family_dad:     { hair: '#3f3a3a', back: '#a9d8f5' },
    family_mom:     { hair: '#5b3a2a', long: true, back: '#ffc4d4' },
    family_grandpa: { hair: '#c9c9cf', glasses: true, back: '#bfe5cf' },
    family_grandma: { hair: '#d6d2d8', long: true, glasses: true, back: '#dccdf3' }
};

function drawFace(o) {
    const S = 256, el = document.createElement('canvas');
    el.width = el.height = S;
    const c = el.getContext('2d');
    const dot = (x, y, r, color, ry = r) => { c.fillStyle = color; c.beginPath(); c.ellipse(x, y, r, ry, 0, 0, Math.PI * 2); c.fill(); };
    dot(128, 128, 128, o.back);
    c.save();
    c.beginPath(); c.arc(128, 128, 128, 0, Math.PI * 2); c.clip();
    if (o.long) { dot(128, 122, 88, o.hair); c.fillStyle = o.hair; c.fillRect(40, 122, 176, 92); } else dot(128, 112, 80, o.hair);
    dot(128, 142, 68, '#ffdcbc', 64);
    c.fillStyle = o.hair;
    c.beginPath(); c.ellipse(128, 92, 66, 30, 0, Math.PI, Math.PI * 2); c.ellipse(128, 92, 66, 12, 0, 0, Math.PI); c.fill();
    dot(104, 140, 8, '#3b3b55'); dot(152, 140, 8, '#3b3b55');
    dot(86, 162, 12, '#ffb3a6', 8); dot(170, 162, 12, '#ffb3a6', 8);
    c.strokeStyle = '#3b3b55'; c.lineCap = 'round'; c.lineWidth = 6;
    c.beginPath(); c.arc(128, 158, 18, 0.2 * Math.PI, 0.8 * Math.PI); c.stroke();
    if (o.glasses) {
        c.lineWidth = 5;
        c.beginPath(); c.arc(104, 140, 20, 0, Math.PI * 2); c.stroke();
        c.beginPath(); c.arc(152, 140, 20, 0, Math.PI * 2); c.stroke();
        c.beginPath(); c.moveTo(124, 138); c.lineTo(132, 138); c.stroke();
    }
    c.restore();
    return Texture.from(el, true);
}

/** 照片置中裁成圓的。 */
function roundPhoto(texture) {
    const source = texture.source.resource, w = source.naturalWidth || source.width, h = source.naturalHeight || source.height;
    const S = 256, k = Math.max(S / w, S / h), el = document.createElement('canvas');
    el.width = el.height = S;
    const c = el.getContext('2d');
    c.beginPath(); c.arc(S / 2, S / 2, S / 2, 0, Math.PI * 2); c.clip();
    c.drawImage(source, (S - w * k) / 2, (S - h * k) * 0.4, w * k, h * k);      // 直的照片臉通常偏上
    return Texture.from(el, true);
}

export function createTurns(screen) {
    const { button } = ui.holdButton('TurnsButton', screen, null, 0xFFFFFF, [1, 1], BUTTON.pos, BUTTON.size);
    // 鈕面：一大一小兩個人（關著是灰的）
    const people = [[0.37, 0.14, 0.54], [0.67, 0.1, 0.46]].map(([x, r, y], i) => {
        const head = ui.circle('Head' + i, button, ui.Colors.Ink), body = ui.rounded('Body' + i, button, ui.Colors.Ink, 1, 12);
        ui.anchor(head, [x - r * 0.75, y], [x + r * 0.75, y + r * 1.5]);
        ui.anchor(body, [x - r, 0.24], [x + r, y - 0.03]);
        return [head, body];
    });

    const textures = {};
    const faceOf = id => textures[id] || (textures[id] = drawFace(FACES[id]));
    const badge = (name, at) => {
        const node = ui.circle(name, screen, ui.Colors.Frame);
        ui.place(node, [1, 1], [1, 1], at, [FACE, FACE]);
        ui.addShadow(node);
        const picture = ui.image('Face', node, null);
        ui.inset(picture, 9);
        node.picture = picture;
        return node;
    };
    const kid = badge('TurnKid', KID_AT), adult = badge('TurnAdult', ADULT_AT);
    kid.picture.setTexture(faceOf('kid'));

    let on = false, turn = 0, who = null, clock = 0, photo = null;

    /** 可以一起玩的人：有照片的家人；一張都沒有就是爸爸、媽媽、阿公、阿嬤。 */
    const persons = () => {
        const all = FamilyLibrary.ids.map((id, i) => ({ id, i })), real = all.filter(p => FamilyLibrary.isPlayable(p.i));
        return real.length ? real : all.slice(0, FamilyLibrary.FIXED_SLOTS);
    };
    const voiceOf = p => FamilyLibrary.voice(p.i) || FamilyLibrary.fallbackVoice(p.i);

    function setWho(p) {
        who = p;
        const path = FamilyLibrary.isPlayable(p.i) ? FamilyLibrary.photo(p.i) : null;
        adult.picture.setTexture(FACES[p.id] ? faceOf(p.id) : faceOf('family_dad'));
        if (path) {
            assets.texture(path, 512).then(tex => {
                if (!tex || who !== p) return;
                if (photo) photo.destroy(true);
                photo = roundPhoto(tex);
                adult.picture.setTexture(photo);
            });
        }
    }
    function show() {
        for (const parts of people) for (const n of parts) n.setColor(on ? ui.Colors.Ink : 0xC9CBD6);
        kid.setActive(on);
        adult.setActive(on);
    }
    button.onTriggered(() => {
        on = !on;
        turn = 0;
        prefs.set(KEY, on ? '1' : '0');
        VoiceService.playPage();
        show();
    });
    adult.setRaycast(true);
    adult.onTap(() => {
        const list = persons(), next = list[(list.findIndex(p => p.id === who.id) + 1) % list.length];
        setWho(next);
        prefs.set(WHO_KEY, next.id);
        VoiceService.playSequence(voiceOf(next));
    });
    screen.onUpdate(() => {
        if (!on) return;
        clock += rt.time.dt;
        [kid, adult].forEach((node, i) => {
            const mine = i === turn, goal = mine ? 1 + 0.05 * Math.sin(clock * 4) : SMALL;
            const k = Math.min(1, rt.time.dt * 10);
            node.setScale(node.scaleX + (goal - node.scaleX) * k);
            node.alpha += ((mine ? 1 : DIM) - node.alpha) * k;
        });
    });

    return {
        get on() { return on; },
        get turn() { return turn === 0 ? 'kid' : who.id; },
        get nodes() { return { button, kid, adult }; },
        /** 進畫面的時候：讀上次的設定，從小孩開始。 */
        open() {
            on = prefs.getString(KEY, '0') === '1';
            turn = 0;
            const list = persons(), saved = prefs.getString(WHO_KEY, '');
            setWho(list.find(p => p.id === saved) || list[0]);
            VoiceService.preload(voiceOf(who));
            show();
        },
        /** 餵了一口：換人。回傳接著要念的（輪到家人＝那個人的稱呼；輪到小孩、沒開＝不念）。 */
        next() {
            if (!on) return null;
            turn = 1 - turn;
            return turn === 1 ? voiceOf(who) : null;
        }
    };
}
