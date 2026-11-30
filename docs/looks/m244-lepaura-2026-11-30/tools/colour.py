"""M244 sheet 34: the DISPLAY colour of each form's body (COLOR_0 taken linear -> sRGB), mean hue / sat / value over the coat."""
import sys, json, struct, numpy as np, colorsys
def body_cols(path):
    b = open(path, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; J = json.loads(b[20:20 + n]); B = b[20 + n + 8:]
    mi = [m['name'] for m in J['meshes']].index('body'); a = J['accessors'][J['meshes'][mi]['primitives'][0]['attributes']['COLOR_0']]; v = J['bufferViews'][a['bufferView']]
    c = np.frombuffer(B, np.uint8, a['count'] * 4, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, 4)[:, :3] / 255.
    return np.where(c <= .0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - .055)
for p in sys.argv[1:]:
    d = body_cols(p); coat = d[(d[:, 2] > d[:, 1] + .05) & (d[:, 2] >= d[:, 0])]; m = coat.mean(0)   # the coat: violet / indigo verts (not gold, pink, white)
    h2, s2, v2 = colorsys.rgb_to_hsv(*m)
    print(p.split('/')[-1], '#%02x%02x%02x' % tuple((m * 255).astype(int)), 'hue', round(h2 * 360), 'sat', round(s2, 2), 'val', round(v2, 2), 'coat share', round(len(coat) / len(d), 2))
