#!/usr/bin/env python3
"""把挖土機的卡片圖切成兩層給「工地」用：履帶（留在地上不動）與車身＋手臂（點頭的時候只轉這一層）。

    python tools/site-digger-layers.py

讀 Assets/BabyApp/Art/Cards/Construction/construction_excavator.png，寫出
Assets/BabyApp/Art/Site/site_digger_under.png（履帶與轉盤）與 site_digger_upper.png（其餘的），
兩張都跟原圖一樣大，疊起來就是原圖。純 Python，不用裝任何套件。

怎麼切：從履帶上的一個點（SEED）開始，沿著深色一路長出去，長到的就是履帶那一塊；它邊緣的混色也歸給它。
車身底緣（BODY_BOTTOM）以上被履帶佔掉的那幾列補成車身的黃色，轉的時候底下才不會露出一條縫。
換了挖土機的圖要重跑，SEED、BODY_BOTTOM、YELLOW 多半要跟著改（照新圖量）；
Builder 裡上半身的支點（轉盤頂端的正中間）也要重量。
"""
import os
import struct
import sys
import zlib
from collections import deque

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'Assets/BabyApp/Art/Cards/Construction/construction_excavator.png')
OUT_UNDER = os.path.join(ROOT, 'Assets/BabyApp/Art/Site/site_digger_under.png')
OUT_UPPER = os.path.join(ROOT, 'Assets/BabyApp/Art/Site/site_digger_upper.png')

SEED = (435, 780)        # 履帶中間那塊深色上的一點（像素，y 往下）
BODY_BOTTOM = 669        # 車身底緣在第幾列
YELLOW = (247, 204, 7)   # 車身的黃


def read_png(path):
    data = open(path, 'rb').read()
    pos, width, height, colour, idat = 8, 0, 0, 0, b''
    while pos < len(data):
        length = struct.unpack('>I', data[pos:pos + 4])[0]
        kind = data[pos + 4:pos + 8]
        body = data[pos + 8:pos + 8 + length]
        if kind == b'IHDR':
            width, height, depth, colour, _, _, interlace = struct.unpack('>IIBBBBB', body)
            if depth != 8 or interlace != 0 or colour != 6:
                sys.exit('只讀得了 8-bit RGBA、非交錯的 PNG')
        elif kind == b'IDAT':
            idat += body
        pos += 12 + length
    raw = zlib.decompress(idat)
    stride = width * 4 + 1
    rows, prev = [], bytearray(width * 4)
    for y in range(height):
        f = raw[y * stride]
        line = bytearray(raw[y * stride + 1:(y + 1) * stride])
        if f == 1:
            for i in range(4, len(line)):
                line[i] = (line[i] + line[i - 4]) & 255
        elif f == 2:
            for i in range(len(line)):
                line[i] = (line[i] + prev[i]) & 255
        elif f == 3:
            for i in range(len(line)):
                a = line[i - 4] if i >= 4 else 0
                line[i] = (line[i] + ((a + prev[i]) >> 1)) & 255
        elif f == 4:
            for i in range(len(line)):
                a = line[i - 4] if i >= 4 else 0
                b = prev[i]
                c = prev[i - 4] if i >= 4 else 0
                p = a + b - c
                pa, pb, pc = abs(p - a), abs(p - b), abs(p - c)
                line[i] = (line[i] + (a if pa <= pb and pa <= pc else (b if pb <= pc else c))) & 255
        prev = line
        rows.append(line)
    return width, height, rows


def write_png(path, width, height, rows):
    def chunk(kind, body):
        return struct.pack('>I', len(body)) + kind + body + struct.pack('>I', zlib.crc32(kind + body) & 0xffffffff)
    raw = b''.join(b'\x00' + bytes(row) for row in rows)
    with open(path, 'wb') as f:
        f.write(b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', width, height, 8, 6, 0, 0, 0))
                + chunk(b'IDAT', zlib.compress(raw, 9)) + chunk(b'IEND', b''))


def main():
    width, height, rows = read_png(SRC)

    def kind(x, y):
        i = x * 4
        r, g, b, a = rows[y][i], rows[y][i + 1], rows[y][i + 2], rows[y][i + 3]
        if a < 24:
            return 0
        if r > 200 and g > 170 and b < 120 and a > 200:
            return 1      # 車身的黃
        if b > 180 and r < 190:
            return 2      # 窗戶的藍
        if r < 130 and g < 130 and b < 150:
            return 3      # 深色
        return 4          # 邊緣的混色

    if kind(*SEED) != 3:
        sys.exit('SEED %s 不在深色上：圖換過了嗎？照新圖把 SEED 改到履帶上。' % (SEED,))

    under = [bytearray(width) for _ in range(height)]
    under[SEED[1]][SEED[0]] = 1
    queue, edge = deque([SEED]), deque()
    while queue:
        cx, cy = queue.popleft()
        for nx, ny in ((cx + 1, cy), (cx - 1, cy), (cx, cy + 1), (cx, cy - 1)):
            if not (0 <= nx < width and 0 <= ny < height) or under[ny][nx]:
                continue
            k = kind(nx, ny)
            if k == 3:
                under[ny][nx] = 1
                queue.append((nx, ny))
            elif k == 4:
                edge.append((nx, ny, 1))
    while edge:
        cx, cy, depth = edge.popleft()
        if under[cy][cx]:
            continue
        under[cy][cx] = 1
        if depth >= 3:
            continue
        for nx, ny in ((cx + 1, cy), (cx - 1, cy), (cx, cy + 1), (cx, cy - 1)):
            if 0 <= nx < width and 0 <= ny < height and not under[ny][nx] and kind(nx, ny) == 4:
                edge.append((nx, ny, depth + 1))

    lower = [bytearray(width * 4) for _ in range(height)]
    upper = [bytearray(row) for row in rows]
    count, xs = 0, []
    for y in range(height):
        for x in range(width):
            if not under[y][x]:
                continue
            i = x * 4
            lower[y][i:i + 4] = rows[y][i:i + 4]
            count += 1
            xs.append(x)
            if y <= BODY_BOTTOM:
                upper[y][i:i + 4] = bytes((YELLOW[0], YELLOW[1], YELLOW[2], 255))
            elif y == BODY_BOTTOM + 1:
                upper[y][i:i + 4] = bytes((YELLOW[0], YELLOW[1], YELLOW[2], 120))
            else:
                upper[y][i:i + 4] = bytes(4)

    os.makedirs(os.path.dirname(OUT_UNDER), exist_ok=True)
    write_png(OUT_UNDER, width, height, lower)
    write_png(OUT_UPPER, width, height, upper)
    print('under: %d pixels, x %d-%d of %d' % (count, min(xs), max(xs), width))
    print('wrote', os.path.relpath(OUT_UNDER, ROOT), 'and', os.path.relpath(OUT_UPPER, ROOT))


if __name__ == '__main__':
    main()
