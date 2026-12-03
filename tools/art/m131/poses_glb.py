"""BETA M131 s2: poses.mts's JSON -> glb (vertex colours as stored, linear) for render.py.  python poses_glb.py <dir>"""
import sys, os, json, glob
import numpy as np, trimesh
for p in sorted(glob.glob(os.path.join(sys.argv[1], '*.json'))):
    d = json.load(open(p)); V = np.array(d['pos']).reshape(-1, 3); F = np.array(d['idx']).reshape(-1, 3); C = np.array(d['col']).reshape(-1, 3)
    m = trimesh.Trimesh(V, F, vertex_colors=np.hstack([C, np.full((len(C), 1), 255)]).astype(np.uint8), process=False); m.export(p[:-5] + '.glb'); print(p)
