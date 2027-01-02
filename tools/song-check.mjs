// 曲譜查證：把 songdata.js 的每一首跟 tools/songs/<id>.txt（另一個人打的第二份）逐音比，順便跑曲譜的檢查。純 Node，不連網、不寫檔。
//   node tools/song-check.mjs
// 每一首都印「一樣」（或列在曲子 differences 裡的已知差異）、沒有 ✗ 才算好；有 ✗ 時結束碼是 1。規則都在 web/src/modules/grade34/music/songs.js，這裡只負責讀檔和印。
import fs from 'node:fs';
import { SONGS, SONG_CHECKED } from '../web/src/modules/grade34/music/songdata.js';
import { checkSongs } from '../web/src/modules/grade34/music/songs.js';

const sheetOf = id => {
    const file = new URL('./songs/' + id + '.txt', import.meta.url);
    return fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null;
};
const result = checkSongs(SONGS, SONG_CHECKED, sheetOf);
result.lines.forEach(line => console.log(line));
console.log(result.summary);
process.exit(result.ok ? 0 : 1);
