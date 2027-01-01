// 疊在畫布上面的網頁輸入框（「這週的生字」、同步頁的代碼和匯入）共用：放上去、擋掉開它的那一下、讓開鍵盤。
//
// 開它的那一下：畫布的鈕是手指放開時就算，瀏覽器接著才補一個 click，落在剛冒出來的這一層上——
// 「匯出進度」剛好在「關閉」的位置，所以 iPad 大小一按就開了又馬上關掉。開始那一小段時間的 click 都不算。
//
// iPad 橫著拿的時候鍵盤（加注音的選字列）會蓋掉下半個畫面，而 position: fixed 的東西不會自己讓開，
// 所以照 visualViewport（真的看得到的那一塊）改高度；沒有這個功能的瀏覽器就照整個畫面。
const GUARD = 350;      // 毫秒

export function mountLayer(layer) {
    const born = performance.now();
    layer.addEventListener('click', e => {
        if (performance.now() - born < GUARD) { e.stopPropagation(); e.preventDefault(); }
    }, true);
    document.body.appendChild(layer);
    fitToKeyboard(layer);
}

function fitToKeyboard(layer) {
    const view = window.visualViewport;
    if (!view) return;
    const fit = () => {
        if (!layer.isConnected) {       // 關掉了：順便把監聽拿掉
            view.removeEventListener('resize', fit);
            view.removeEventListener('scroll', fit);
            return;
        }
        layer.style.top = view.offsetTop + 'px';
        layer.style.bottom = 'auto';
        layer.style.height = view.height + 'px';
    };
    view.addEventListener('resize', fit);
    view.addEventListener('scroll', fit);
    fit();
}
