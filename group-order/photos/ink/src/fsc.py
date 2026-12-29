"""솔티 카라멜 휘낭시에 사진을 만듭니다: python3 fsc.py ../fpl.webp ../fsc.webp
같은 틀로 구운 플레인 휘낭시에의 실제 사진에서 윤곽, 그림자, 겉면의 결을 가져오고,
진열된 솔티 카라멜처럼 갈라진 데 없이 진한 갈색으로 졸아든 반짝이는 겉면으로 바꿉니다. 실물 사진이 생기면 바꿔 주세요. 말돈 소금이 세로 한 줄인 것은 매장에서 알려 준 모습입니다."""
import sys, numpy as np, cv2
from PIL import Image
rng = np.random.default_rng(5); G = lambda a, s: cv2.GaussianBlur(a, (0, 0), s)
im = np.asarray(Image.open(sys.argv[1]).convert('RGB')).astype(np.float32) / 255; H, W = im.shape[:2]
lum = im @ np.array([.3, .59, .11], np.float32); warm = im[..., 0] - im[..., 2]
m = (warm > .07).astype(np.uint8); m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((25, 25))); m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((9, 9)))
n, lab, st, _ = cv2.connectedComponentsWithStats(m); k = 1 + st[1:, 4].argmax(); x, y, w, h = st[k, :4]; m = (lab == k).astype(np.float32)
c = max(cv2.findContours(m.astype(np.uint8), 0, 2)[0], key=cv2.contourArea); m = np.zeros((H, W), np.uint8); cv2.drawContours(m, [c], -1, 1, -1); print('box', x, y, w, h)
soft = np.clip(G(m.astype(np.float32), 1.1), 0, 1); dist = cv2.distanceTransform(m, 2, 5)
# 갈라지지 않은 위아래 겉면의 결만 이어 붙입니다.
hp = lum - G(lum, 6); hp /= np.sqrt(G(hp ** 2, 14)) + .01
pad = 12; src = [hp[y + pad:y + 85, x + pad:x + w - pad], hp[y + h - 88:y + h - pad, x + pad:x + w - pad]]
B, O = 54, 18; S = B - O; tex = np.zeros((h + B, w + B), np.float32)
def patch():
    s = src[rng.integers(2)]; a, b = rng.integers(s.shape[0] - B), rng.integers(s.shape[1] - B); p = s[a:a + B, b:b + B]
    return p[:, ::-1] if rng.random() < .5 else p
def cut(e):  # 가장 티가 안 나는 이음매
    d = e.copy()
    for i in range(1, len(d)): d[i] += cv2.erode(d[i - 1][None], np.ones((1, 3)))[0]
    q = np.zeros_like(e); j = d[-1].argmin()
    for i in range(len(d) - 1, -1, -1):
        q[i, j:] = 1
        if i: lo = max(0, j - 1); j = lo + d[i - 1, lo:j + 2].argmin()
    return q
for i in range(0, h + B - B + 1, S):
    for j in range(0, w + B - B + 1, S):
        old = tex[i:i + B, j:j + B]; best = None
        for _ in range(60):
            p = patch(); e = (p - old) ** 2; s = (e[:, :O].sum() if j else 0) + (e[:O].sum() if i else 0)
            if best is None or s < best[0]: best = (s, p, e)
        _, p, e = best; q = np.ones((B, B), np.float32)
        if j: q[:, :O] = np.minimum(q[:, :O], cut(e[:, :O]))
        if i: q[:O] = np.minimum(q[:O], cut(e[:O].T).T)
        tex[i:i + B, j:j + B] = old * (1 - q) + p * q
t = np.zeros((H, W), np.float32); t[y:y + h, x:x + w] = tex[:h, :w]
# 높이: 가운데가 낮게 부푼 모양 + 굽는 동안 생긴 완만한 굴곡 + 겉면의 결
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); u, v = (xx - x - w / 2) / (w / 2), (yy - y - h / 2) / (h / 2)
noise = lambda s: (lambda a: a / a.std())(G(rng.standard_normal((H, W)).astype(np.float32), s))
dome = np.clip(1 - np.abs(u) ** 2.6, 0, 1) * np.clip(1 - np.abs(v) ** 5, 0, 1)
z = 24 * dome + 1.3 * noise(30) + .55 * noise(11) + .16 * t; z = z.astype(np.float32); nz = np.dstack([-cv2.Sobel(z, 5, 1, 0) / 8, -cv2.Sobel(z, 5, 0, 1) / 8, np.ones((H, W), np.float32)]); nz /= np.linalg.norm(nz, axis=2, keepdims=True)
L = np.array([.52, -.42, .74]); L /= np.linalg.norm(L); hv = L + [0, 0, 1]; hv /= np.linalg.norm(hv)
dif = np.clip(nz @ L, 0, 1); spec = np.clip(nz @ hv, 0, 1)
# 색: 가장자리로 갈수록 더 졸아들어 어둡습니다.
edge = np.clip(1 - dist / 26, 0, 1) ** 1.5; bake = np.clip(.40 + .24 * dome - .46 * edge + .085 * noise(24) + .05 * noise(7) + .03 * t, 0, 1)
stops = np.array([[.060, .030, .024], [.155, .070, .046], [.315, .150, .088], [.47, .255, .145]], np.float32)
al = np.dstack([np.interp(bake, [0, .3, .62, 1], stops[:, c]) for c in range(3)])
gloss = np.clip(.6 + .3 * noise(12), .15, 1.2) * (1 - .6 * edge)
# 결의 밝고 어두움은 실제 사진에서 온 것을 그대로 쓰고, 밝은 알갱이만 카라멜처럼 반짝이게 합니다.
grain = np.exp(np.clip(t, -2.6, 2.6) * .27); glint = np.clip(t - 1.25, 0, 2) * np.clip(spec, 0, 1) ** 10
col = al * (.12 + 1.42 * dif ** 1.35 * grain)[..., None] + (gloss * (.15 * spec ** 16 * grain ** 2 + .30 * glint))[..., None] * np.array([1, .87, .76])
col *= 1.16
# 말돈 소금을 가운데에 세로 한 줄로 얹습니다. 납작하고 큰 결정과 깨진 조각을 기울여 쌓아 높이를 만들고, 그 높이에서 빛과 그림자를 계산합니다. 얇은 곳은 바탕이 비칩니다.
K = 5; X0, X1, Y0, Y1 = x + w // 2 - 88, x + w // 2 + 88, y + 10, y + h - 10; sw, sh = (X1 - X0) * K, (Y1 - Y0) * K
gy, gx = np.mgrid[0:sh, 0:sw].astype(np.float32) / K; hgt = np.zeros((sh, sw), np.float32); thick = hgt.copy(); idn = hgt.copy(); edg = hgt.copy()
wave = np.interp(np.linspace(0, 1, h), np.linspace(0, 1, 9), rng.normal(0, 3.4, 9)); wob = [G(rng.standard_normal((sh, sw)).astype(np.float32), s) for s in (4, 11)]; wob = wob[0] / wob[0].std() * .10 + wob[1] / wob[1].std() * .22
def flake(px, py, r, whole):
    px -= X0; py -= Y0; e = r * 1.6 + 1; sl = slice(max(0, int((py - e) * K)), int((py + e) * K)), slice(max(0, int((px - e) * K)), int((px + e) * K))
    dx, dy = gx[sl] - px, gy[sl] - py
    if not dx.size: return
    th = rng.uniform(0, np.pi); c, s_ = np.cos(th), np.sin(th); p = (dx * c + dy * s_) / r; q = (-dx * s_ + dy * c) / (r * rng.uniform(.62, 1))
    p = p + wob[sl] * .35 / max(1, r / 4); d = 1 - np.maximum(np.abs(p), np.abs(q))
    for _ in range(rng.integers(0, 2) if whole else rng.integers(1, 4)):  # 깨져 나간 모서리
        t_ = rng.uniform(0, 2 * np.pi); d = np.minimum(d, rng.uniform(.25, .85) - (p * np.cos(t_) + q * np.sin(t_)) + wob[sl] * .5)
    tx, ty = rng.normal(0, .30, 2); cup = (np.floor(np.clip(1 - np.maximum(np.abs(p), np.abs(q)), 0, 1) * 3.2 + wob[sl] * .5) * .11 * r) if whole else 0
    low = np.percentile(hgt[sl][d > 0], 55) if (d > 0).any() else 0
    zf = low * .8 + r * .20 + tx * dx + ty * dy - cup; ins = (d > 0) & (zf + r * .12 > hgt[sl])
    hgt[sl] = np.where(ins, np.maximum(zf, .15), hgt[sl]); thick[sl] = np.where(ins, np.clip(thick[sl] * .6 + rng.uniform(.50, .85), 0, 1), thick[sl])
    idn[sl] = np.where(ins, rng.uniform(-1, 1), idn[sl]); edg[sl] = np.where(ins, np.exp(-d * r / .35), edg[sl])
# 손으로 집어 뿌린 것처럼: 뭉친 곳과 성긴 곳이 있고, 줄의 폭이 들쭉날쭉하고, 몇 조각은 옆으로 튑니다.
sp_ = np.linspace(0, 1, 200); dens = np.full(200, .30)
for c_ in np.cumsum(rng.uniform(.07, .17, 12)): dens += rng.uniform(.4, 1.5) * np.exp(-((sp_ - c_) / rng.uniform(.018, .05)) ** 2)
wide = np.interp(sp_, np.linspace(0, 1, 11), rng.uniform(.6, 1.7, 11)); cdf = np.cumsum(dens) / dens.sum()
def lay(count, lo, hi, spread, whole, stray):
    for i in range(count):
        b = float(np.interp(rng.random(), cdf, sp_)); k = int(b * 199); off = rng.normal(0, spread) * wide[k]
        if rng.random() < stray: off = rng.choice([-1, 1]) * (6 + rng.exponential(13))
        b = .07 + .86 * b + rng.normal(0, .008); flake(x + w / 2 + wave[int(np.clip(b, 0, .99) * h)] + np.clip(off, -70, 70), y + b * h, lo + (hi - lo) * rng.random() ** 1.5, rng.random() < whole)
lay(170, .7, 2.0, 9.5, 0, .30); lay(95, 2.0, 4.6, 7.5, .2, .14); lay(36, 5.2, 9.4, 5.6, .5, .07); lay(45, 1.4, 3.6, 7.0, 0, .12)
hs = G(hgt, .9); sn = np.dstack([-cv2.Sobel(hs, 5, 1, 0) / 8 * K, -cv2.Sobel(hs, 5, 0, 1) / 8 * K, np.ones_like(hs)]); sn /= np.linalg.norm(sn, axis=2, keepdims=True)
sun = np.zeros_like(hgt); stepL = L[:2] / np.linalg.norm(L[:2]); rise = L[2] / np.linalg.norm(L[:2])  # 빛 쪽으로 걸어가며 가려지는지 봅니다.
for i in range(1, 60):
    di = i * .35; sh_ = cv2.warpAffine(hgt, np.float32([[1, 0, -stepL[0] * di * K], [0, 1, -stepL[1] * di * K]]), (sw, sh)); sun = np.maximum(sun, np.clip((sh_ - hgt - di * rise) * 1.6, 0, 1))
sun = G(sun, 2.2); A = (thick > 0).astype(np.float32); lam = np.clip(sn @ L, 0, 1); sp = np.clip(sn @ hv, 0, 1)
occ = np.clip((G(hgt, 14) - hgt) * .16, 0, .45)
v = (.30 + .62 * lam * (1 - .55 * sun) + .10 * idn + .10 * wob) * (1 - occ) + .30 * edg * (1 - .6 * sun) + .9 * sp ** 60 * (1 - sun)
op = A * np.clip(thick * .86 + .35 * edg + .1 * wob, .35, .97)
down = lambda a: cv2.resize(a.astype(np.float32), (X1 - X0, Y1 - Y0), interpolation=cv2.INTER_AREA); P = slice(Y0, Y1), slice(X0, X1)
bs = down((1 - .72 * sun * (1 - A)) * (1 - G(A, 5) * .22)); vv = np.dstack([v * 1.22, v * 1.19, v * 1.13]) * op[..., None]
col[P] = col[P] * bs[..., None] * (1 - down(op))[..., None] + down(vv)
rim = np.clip(1 - dist / 5, 0, 1); col *= (1 - .45 * rim)[..., None]
base = cv2.inpaint((im * 255).astype(np.uint8), cv2.dilate(m, np.ones((3, 3))), 3, cv2.INPAINT_TELEA).astype(np.float32) / 255
base = np.where((cv2.dilate(m, np.ones((5, 5))) > 0)[..., None], np.minimum(base, .13), im)
out = base * (1 - soft[..., None]) + np.clip(col, 0, 1) * soft[..., None]
out = np.clip(out + rng.normal(0, .006, out.shape), 0, 1); Image.fromarray((out * 255).round().astype(np.uint8)).save(sys.argv[2], quality=92)
