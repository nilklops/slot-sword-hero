# 台の段階ごとの色違い（銀・金・王）を mount.png から作る。乗っている主人公の髪は塗らない
import sys
from PIL import Image
SRC = [(149,66,25),(185,90,32),(210,116,23),(231,141,27),(248,178,40),(252,210,82)]
TIERS = {
  2: [(62,70,88),(98,108,128),(138,148,168),(176,186,202),(212,220,230),(246,249,253)],
  3: [(176,112,18),(214,152,22),(238,184,34),(252,210,60),(255,234,120),(255,250,200)],
  4: [(110,52,140),(170,96,190),(240,190,50),(255,220,90),(255,244,170),(255,255,240)],
}
SKIN = {(249,196,138),(225,161,108)}
DARK4 = {(96,39,31):(60,30,90),(68,27,27):(44,22,70)}   # 王: 胴の暗い色を紫に（顔まわりは除く）
spike = sys.argv[1]
im = Image.open(spike + '/mount.png').convert('RGBA'); W, H = im.size; px = im.load(); N = W // 320
# コマごとに顔（肌色で上のほう）の位置を出し、その周りは塗らない
heads = []
for i in range(N):
  pts = [(x, y) for y in range(0, 130) for x in range(i*320, i*320+320) if px[x, y][3] and px[x, y][:3] in SKIN]
  if pts:
    top = min(p[1] for p in pts); pts = [p for p in pts if p[1] < top + 26]
    heads.append((sum(p[0] for p in pts)/len(pts), sum(p[1] for p in pts)/len(pts)))
  else: heads.append(None)
def nearHead(i, x, y):
  h = heads[i]
  if not h: return False
  dx, dy = x - h[0], y - (h[1] - 6)
  return dx*dx/(34*34) + dy*dy/(32*32) < 1 or (abs(dx) < 30 and y < h[1])
for t, ramp in TIERS.items():
  m = dict(zip(SRC, ramp)); out = im.copy(); q = out.load()
  for y in range(H):
    for x in range(W):
      p = px[x, y]
      if not p[3]: continue
      c = p[:3]
      if c in m or (t == 4 and c in DARK4):
        i = x // 320
        if nearHead(i, x, y) or (y < heads[i][1] + 40 if heads[i] and c in DARK4 else False): continue
        q[x, y] = (m.get(c) or DARK4[c]) + (p[3],)
  out.save(spike + '/mount_t%d.png' % t, optimize=True)
  print('tier', t, 'ok')
