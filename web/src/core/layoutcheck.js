// 給 ?debug 用的版面檢查（2026-12-23 從找一找抽出來，配對、數數也用）：
// 傳 [[名字, Node], …]，回每樣東西在螢幕上的框和 problems（出界、互相壓到；allowed 裡的那幾對本來就疊在一起，不算）。
/** 版面檢查：每樣東西在螢幕上的框 [左, 上, 右, 下]（螢幕的比例），會出界或互相壓到的列在 problems。 */
export function layoutCheck(app, named, allowed) {
    const W = app.pixi.screen.width, H = app.pixi.screen.height;
    const box = node => {
        const a = node.toWorld(-node.w / 2, node.h / 2), b = node.toWorld(node.w / 2, -node.h / 2);
        return [Math.min(a.x, b.x) / W, Math.min(a.y, b.y) / H, Math.max(a.x, b.x) / W, Math.max(a.y, b.y) / H].map(n => +n.toFixed(3));
    };
    const out = { problems: [] };
    const boxes = named.map(([name, node]) => [name, box(node)]);
    for (const [name, b] of boxes) {
        out[name] = b;
        if (b[0] < -0.001 || b[1] < -0.001 || b[2] > 1.001 || b[3] > 1.001) out.problems.push(name + ' 出界');
    }
    const ok = (a, b) => (allowed || []).some(([x, y]) => (a === x && b === y) || (a === y && b === x));
    for (let i = 0; i < boxes.length; i++) {
        for (let j = i + 1; j < boxes.length; j++) {
            const a = boxes[i][1], b = boxes[j][1];
            if (ok(boxes[i][0], boxes[j][0])) continue;
            if (a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]) out.problems.push(boxes[i][0] + ' 壓到 ' + boxes[j][0]);
        }
    }
    return out;
}
