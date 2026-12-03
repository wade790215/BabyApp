// 從這台裝置挑一張照片（對應 Unity 的 PhotoPicker）。
// 用的是瀏覽器自己的選檔視窗：平板上會跳出「照片圖庫／拍照／選擇檔案」，不需要任何權限。
// 挑到的照片先縮到長邊 MAX_SIDE、轉成 JPEG 再交出去，所以存起來的每張只有一兩百 KB，
// 原圖不會被留下來，也不會被傳到任何地方。
//
// 選檔視窗一定要在「手指剛點下去」的那個處理函式裡打開，瀏覽器才准；所以 pick() 要直接在點擊裡叫。

const MAX_SIDE = 1024;
const JPEG_QUALITY = 0.85;

let current = null; // 正在等的那一次：{ input, finish }

async function decode(file) {
    // createImageBitmap 會照相片裡記的方向轉正；沒有它（很舊的瀏覽器）就用 <img>，新的瀏覽器也會自己轉
    if (typeof createImageBitmap === 'function') {
        try {
            return await createImageBitmap(file, { imageOrientation: 'from-image' });
        } catch (e) {
            // 落到下面用 <img> 再試一次
        }
    }
    const address = URL.createObjectURL(file);
    try {
        return await new Promise((resolve, reject) => {
            const img = new Image();
            img.onload = () => resolve(img);
            img.onerror = () => reject(new Error('這個檔不是瀏覽器看得懂的圖'));
            img.src = address;
        });
    } finally {
        URL.revokeObjectURL(address);
    }
}

/** 把一張圖（File 或 Blob）縮到長邊 MAX_SIDE、轉成 JPEG。看不懂的檔回 null。 */
export async function shrink(file) {
    let picture;
    try {
        picture = await decode(file);
    } catch (e) {
        console.warn('[BabyApp] 照片打不開：', e && e.message ? e.message : e);
        return null;
    }
    const width = picture.naturalWidth || picture.width, height = picture.naturalHeight || picture.height;
    if (!width || !height) return null;
    const k = Math.min(1, MAX_SIDE / Math.max(width, height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width * k));
    canvas.height = Math.max(1, Math.round(height * k));
    const c2d = canvas.getContext('2d');
    // JPEG 沒有透明：去背的圖先鋪白底，不然透明的地方會變黑
    c2d.fillStyle = '#FFFFFF';
    c2d.fillRect(0, 0, canvas.width, canvas.height);
    c2d.imageSmoothingEnabled = true;
    c2d.imageSmoothingQuality = 'high';
    c2d.drawImage(picture, 0, 0, canvas.width, canvas.height);
    if (picture.close) picture.close();
    return new Promise(resolve => canvas.toBlob(blob => resolve(blob), 'image/jpeg', JPEG_QUALITY));
}

export const PhotoPicker = {
    MAX_SIDE,

    /**
     * 打開選檔視窗。回傳 Promise<Blob|null>：挑了就是縮好的 JPEG；按取消、挑到看不懂的檔是 null。
     * 上一次還沒挑完又叫一次的話，上一次當成取消。
     */
    pick() {
        if (current) current.finish(null);
        return new Promise(resolve => {
            const input = document.createElement('input');
            input.type = 'file';
            input.accept = 'image/*';
            input.style.cssText = 'position:fixed;left:-1000px;top:0;width:1px;height:1px;opacity:0';
            const mine = {
                input,
                finish(result) {
                    if (current !== mine) return;
                    current = null;
                    input.remove();
                    resolve(result);
                }
            };
            current = mine;
            input.addEventListener('change', () => {
                const file = input.files && input.files[0];
                if (!file) {
                    mine.finish(null);
                    return;
                }
                shrink(file).then(blob => mine.finish(blob), () => mine.finish(null));
            });
            // 按了取消：新的瀏覽器會講；舊的不講，就留著等下一次 pick() 把它收掉
            input.addEventListener('cancel', () => mine.finish(null));
            document.body.appendChild(input);
            input.click();
        });
    }
};
