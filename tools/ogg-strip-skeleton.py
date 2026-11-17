# 把 Ogg 檔裡不是 Vorbis 的邏輯串流（例如 Skeleton 軌）整條拿掉，只留 Vorbis 那一條。
# Ogg 是一頁一頁的容器，每頁標著自己屬於哪條串流（serial）；整頁照抄就好，不用重算檢查碼。
#   python ogg_strip_skeleton.py 來源.ogg 輸出.ogg
import struct, sys

for stream in (sys.stdout, sys.stderr):
    if hasattr(stream, "reconfigure"):
        stream.reconfigure(encoding="utf-8")

src, dst = sys.argv[1], sys.argv[2]
data = open(src, "rb").read()

pages = []   # (serial, header_type, 整頁的 bytes, 這頁的資料)
pos = 0
while pos < len(data):
    if data[pos:pos + 4] != b"OggS":
        sys.exit("第 %d 個位元組不是 Ogg 頁的開頭，檔案可能壞了" % pos)
    header_type = data[pos + 5]
    serial = struct.unpack_from("<I", data, pos + 14)[0]
    nsegs = data[pos + 26]
    seg_table = data[pos + 27:pos + 27 + nsegs]
    body_len = sum(seg_table)
    end = pos + 27 + nsegs + body_len
    pages.append((serial, header_type, data[pos:end], data[pos + 27 + nsegs:end]))
    pos = end

kinds = {}
for serial, header_type, _, body in pages:
    if header_type & 0x02:   # 一條串流的第一頁
        if body[:7] == b"\x01vorbis":
            kinds[serial] = "vorbis"
        elif body[:8] == b"fishead\x00":
            kinds[serial] = "skeleton"
        elif body[:8] == b"OpusHead":
            kinds[serial] = "opus"
        else:
            kinds[serial] = "unknown(%r)" % body[:8]

counts = {}
for serial, _, _, _ in pages:
    counts[serial] = counts.get(serial, 0) + 1
for serial, kind in kinds.items():
    print("串流 %08x：%s，%d 頁" % (serial, kind, counts.get(serial, 0)))

vorbis = [s for s, k in kinds.items() if k == "vorbis"]
if len(vorbis) != 1:
    sys.exit("預期剛好一條 Vorbis 串流，實際 %d 條，不處理" % len(vorbis))

kept = [raw for serial, _, raw, _ in pages if serial == vorbis[0]]
with open(dst, "wb") as f:
    for raw in kept:
        f.write(raw)
print("留下 %d 頁，%d bytes -> %s" % (len(kept), sum(len(r) for r in kept), dst))
