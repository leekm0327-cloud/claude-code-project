"""솔티 카라멜 휘낭시에 사진을 만듭니다: python3 fsc.py ../fpl.webp ../fsc.webp
같은 틀로 구운 플레인 휘낭시에의 실제 사진에서 윤곽, 그림자, 겉면의 결을 가져오고,
진열된 솔티 카라멜처럼 갈라진 데 없이 진한 갈색으로 졸아든 반짝이는 겉면으로 바꿉니다. 실물 사진이 생기면 바꿔 주세요. 소금이 세로 한 줄인 것은 매장에서 알려 준 모습입니다."""
import sys, numpy as np, cv2
from PIL import Image
rng = np.random.default_rng(11); G = lambda a, s: cv2.GaussianBlur(a, (0, 0), s)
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
# 굵은 소금을 가운데에 세로 한 줄로 얹습니다. 알갱이마다 면의 밝기가 다르고 빛 반대쪽으로 작은 그림자가 집니다.
K = 4; sw, sh = W * K, H * K; salt = np.zeros((sh, sw, 3), np.float32); cov = np.zeros((sh, sw), np.float32)
wave = np.interp(np.linspace(0, 1, h), np.linspace(0, 1, 9), rng.normal(0, 2.6, 9))
for _ in range(330):
    b = rng.uniform(.085, .915); py = y + b * h; px = x + w / 2 + wave[int(b * h)] + rng.normal(0, 6.8) * (1.9 if rng.random() < .1 else 1)
    r = float(np.clip(rng.lognormal(.80, .40), 1.0, 4.8)); a = np.sort(rng.uniform(0, 2 * np.pi, 6)) if r < 1.6 else np.arange(4) * np.pi / 2 + rng.uniform(0, 1.6) + rng.normal(0, .16, 4)
    rad = r * rng.uniform(.78, 1.12, len(a)); pts = np.stack([px + np.cos(a) * rad, py + np.sin(a) * rad * rng.uniform(.72, 1)], 1) * K
    cv2.fillPoly(cov, [pts.astype(np.int32)], 1.0); mid = pts.mean(0) + rng.normal(0, r * .8, 2); tone = rng.uniform(.74, 1)
    for q in range(len(pts)):  # 면마다 다른 밝기
        n = (pts[q] + pts[(q + 1) % len(pts)]) / 2 - mid; n /= np.linalg.norm(n) + 1e-6; v1 = np.clip(tone * (.86 + .3 * (n @ [.78, -.62])), .3, 1)
        cv2.fillPoly(salt, [np.array([mid, pts[q], pts[(q + 1) % len(pts)]]).astype(np.int32)], (float(v1), float(v1 * .955), float(v1 * .885)))
down = lambda a: cv2.resize(a, (W, H), interpolation=cv2.INTER_AREA)
c1 = G(down(cov), .5); s1 = G(down(salt), .5); shade = G(np.roll(c1, (2, -2), (0, 1)), 1.3)
col = col * (1 - .62 * np.clip(shade * 1.3, 0, 1))[..., None]; col = col * (1 - .93 * c1[..., None]) + s1 * .93
rim = np.clip(1 - dist / 5, 0, 1); col *= (1 - .45 * rim)[..., None]
base = cv2.inpaint((im * 255).astype(np.uint8), cv2.dilate(m, np.ones((3, 3))), 3, cv2.INPAINT_TELEA).astype(np.float32) / 255
base = np.where((cv2.dilate(m, np.ones((5, 5))) > 0)[..., None], np.minimum(base, .13), im)
out = base * (1 - soft[..., None]) + np.clip(col, 0, 1) * soft[..., None]
out = np.clip(out + rng.normal(0, .006, out.shape), 0, 1); Image.fromarray((out * 255).round().astype(np.uint8)).save(sys.argv[2], quality=92)
