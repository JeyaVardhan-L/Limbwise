"""Write the website's data: the dog's walk recorded in MuJoCo and the list of print files.

Run from the repository root: python tools/export_web.py   (needs mujoco and numpy)
"""
from __future__ import annotations

import json
import re
import struct
import sys
from pathlib import Path

import mujoco
import numpy as np

ROOT = Path(__file__).resolve().parent.parent
DOG, OUT = ROOT / "dog", ROOT / "assets" / "data"
sys.path.insert(0, str(DOG / "walk"))
from controller import JOINTS, Controller  # noqa: E402


def walk():
    m = mujoco.MjModel.from_xml_path(str(DOG / "walk" / "robot.xml"))
    d = mujoco.MjData(m)
    mujoco.mj_resetDataKeyframe(m, d, 0)
    geoms = [g for g in range(m.ngeom) if m.geom_type[g] == mujoco.mjtGeom.mjGEOM_MESH]
    parts = []
    for g in geoms:
        mid = m.geom_dataid[g]
        name = m.mesh(mid).name
        rgba = m.mat_rgba[m.geom_matid[g]] if m.geom_matid[g] >= 0 else m.geom_rgba[g]
        parts.append({"mesh": f"dog/mesh/{name}.stl", "name": name,
                      "tone": "accent" if rgba[0] > .6 and rgba[2] < .4 else "light" if rgba[:3].mean() > .28 else "dark"})

    def pose(g, origin):
        mid = m.geom_dataid[g]
        quat, inverse, geom_quat, shift = np.zeros(4), np.zeros(4), np.zeros(4), np.zeros(3)
        mujoco.mju_mat2Quat(geom_quat, d.geom_xmat[g])
        mujoco.mju_negQuat(inverse, m.mesh_quat[mid])
        mujoco.mju_mulQuat(quat, geom_quat, inverse)
        mujoco.mju_rotVecQuat(shift, m.mesh_pos[mid], quat)
        pos = (d.geom_xpos[g] - shift - origin) * 1000
        return [round(float(v), 1) for v in pos] + [round(float(v), 4) for v in (*quat[1:], quat[0])]

    def frame():
        mujoco.mj_forward(m, d)
        origin = np.array([d.qpos[0], d.qpos[1], 0])
        return [v for g in geoms for v in pose(g, origin)]

    stand = frame()
    control = Controller(m)
    steps = int(round(.02 / m.opt.timestep))
    frames, angles, start_x = [], [], 0.0
    period = 1 / 2.55882
    warm, length = 2.0, 6 * period
    k = 0
    while k * .02 < warm + length:
        d.ctrl[:] = control.act(m, d)
        mujoco.mj_step(m, d, steps)
        t = k * .02
        if t >= warm:
            if not frames:
                start_x = d.qpos[0]
            frames.append(frame())
            angles.append([round(float(np.degrees(d.joint(j).qpos[0]))) for j in JOINTS])
        k += 1
    speed = (d.qpos[0] - start_x) / length
    return {"fps": 50, "parts": parts, "stand": stand, "frames": frames, "angles": angles,
            "mm_s": round(float(speed) * 1000)}


def prints():
    items = []
    pattern = re.compile(r"(.+)_(\d+)x_(black|graphite|accent)_(PLA|TPU)_(\d+)walls_(\d+)\.stl")
    for path in sorted((DOG / "print").glob("*.stl")):
        name, count, colour, plastic, walls, infill = pattern.fullmatch(path.name).groups()
        raw = path.read_bytes()
        n = struct.unpack("<I", raw[80:84])[0]
        tri = np.frombuffer(raw[84:84 + n * 50], dtype=[("n", "<f4", 3), ("v", "<f4", (3, 3)), ("x", "<u2")])
        v = tri["v"].reshape(-1, 3)
        items.append({"file": f"dog/print/{path.name}", "name": name.replace("_", " "), "count": int(count),
                      "colour": colour, "plastic": plastic, "walls": int(walls), "infill": int(infill),
                      "size": [round(float(s)) for s in v.max(0) - v.min(0)]})
    return {"parts": items}


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for name, value in (("walk", walk()), ("prints", prints())):
        (OUT / f"{name}.json").write_text(json.dumps(value, separators=(",", ":")), encoding="utf-8")
        print(name, {k: (len(v) if isinstance(v, list) else v) for k, v in value.items()})


if __name__ == "__main__":
    main()
