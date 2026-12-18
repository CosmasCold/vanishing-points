"""Production build: VORON VP-T04 Signal Timing Calibrator.

Run:
  blender.exe --background --factory-startup --python build_calibrator.py

Outputs (in tools/signal_timing_calibrator/):
  signal_timing_calibrator_master.blend
  signal_timing_calibrator.glb
  signal_timing_calibrator.fbx
  t04_manifest.json
"""
from __future__ import annotations

import json
import math
import os
import sys
from collections import defaultdict
from math import pi, radians

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import bpy
from mathutils import Matrix, Vector

import t04_common as C
from t04_common import (W, D, H, Z0, Z1, ZC, YF, YR, PANEL_FACE_Y, PANEL_W, PANEL_H,
                        PANEL_X0, PANEL_Z0)

OUT_BLEND = os.path.join(C.BASE, "signal_timing_calibrator_master.blend")
OUT_GLB = os.path.join(C.BASE, "signal_timing_calibrator.glb")
OUT_FBX = os.path.join(C.BASE, "signal_timing_calibrator.fbx")
OUT_JSON = os.path.join(C.BASE, "t04_manifest.json")

YP = PANEL_FACE_Y  # front panel face
CONN_Z = C.CONN_Z * 0.001
PANEL_TOP = PANEL_Z0 + PANEL_H

RX_FRONT = Matrix.Rotation(pi / 2, 4, "X")     # local +Z -> -Y (toward viewer)
RX_BACK = Matrix.Rotation(-pi / 2, 4, "X")     # local +Z -> +Y
RY_POS = Matrix.Rotation(pi / 2, 4, "Y")       # local +Z -> +X
RY_NEG = Matrix.Rotation(-pi / 2, 4, "Y")      # local +Z -> -X


def fm(x, z, y0=YP, depth=0.0):
    """Front-facing placement matrix (local +Z toward viewer, -Y)."""
    return Matrix.Translation((x, y0, z)) @ RX_FRONT


def rm(x, z, y0=YR):
    """Rear-facing placement matrix (local +Z toward +Y)."""
    return Matrix.Translation((x, y0, z)) @ RX_BACK


def socket_screw(parts, m, name, x, z, y_plane, r=0.0028, front=True, col=None):
    mat = fm if front else rm
    parts["fasteners"].append(C.make_cylinder(
        name + "_head", r, 0.0014, m["steel"], col, mat(x, z, y_plane), segs=24, bevel=0.00035))
    parts["fasteners"].append(C.make_fluted_knob(
        name + "_hex", r * 0.52, 0.0005, m["black_anod"], col, flutes=6, depth_frac=0.90,
        top_chamfer=0.00005, matrix=mat(x, z, y_plane - 0.0014 if front else y_plane + 0.0014)))


def build():
    scene, root = C.reset_scene()
    col = {n: C.make_collection(root, n) for n in
           ("Enclosure", "Rubber", "FaceFrame", "FrontPanel", "Display", "Controls",
            "Connectors", "Handle", "Rear", "Labels")}
    m = C.build_materials()
    parts = defaultdict(list)
    interactive = []

    # =====================================================================
    # 1. ENCLOSURE
    # =====================================================================
    body = C.make_rounded_box("T04_Body", (W, D, H), 0.0135, m["powder"], col["Enclosure"],
                              Matrix.Translation((0, 0, ZC)), segs=5, uv_scale=2.0,
                              angle_deg=42.0)
    parts["enclosure"].append(body)

    # mid-depth gasket seam (recessed black line around the clamshell)
    seam = C.make_rounded_box("T04_GasketSeam", (W + 0.0012, 0.0024, H + 0.0012), 0.0140,
                              m["rubber"], col["Enclosure"], Matrix.Translation((0, -0.004, ZC)),
                              segs=5, uv_scale=2.0, angle_deg=42.0)
    parts["enclosure"].append(seam)

    # four rubber feet under the body
    for sx in (-1, 1):
        for sy in (-1, 1):
            parts["rubber"].append(C.make_cylinder(
                f"T04_Foot_{sx}_{sy}", 0.018, 0.014, m["rubber"], col["Rubber"],
                Matrix.Translation((sx * 0.120, sy * 0.043, 0.0)), segs=32, bevel=0.0025))
            parts["fasteners"].append(C.make_cylinder(
                f"T04_FootWasher_{sx}_{sy}", 0.0205, 0.0016, m["steel"], col["Rubber"],
                Matrix.Translation((sx * 0.120, sy * 0.043, 0.0118)), segs=32, bevel=0.0004))

    # eight moulded rubber corner bumpers (wrap corners, 2.5 mm proud)
    for sx in (-1, 1):
        for sy in (-1, 1):
            for sz, cz in ((1, Z1 - 0.012), (-1, Z0 + 0.013)):
                cx = sx * (W / 2 - 0.001)
                cy = sy * (D / 2 - 0.001)
                parts["rubber"].append(C.make_rounded_box(
                    f"T04_Bumper_{sx}_{sy}_{sz}", (0.036, 0.036, 0.046), 0.0105, m["rubber"],
                    col["Rubber"], Matrix.Translation((cx, cy, cz)), segs=4, uv_scale=3.0))
                # moulded centre rib band
                parts["rubber"].append(C.make_rounded_box(
                    f"T04_BumperRib_{sx}_{sy}_{sz}", (0.0375, 0.0375, 0.010), 0.0035, m["rubber"],
                    col["Rubber"], Matrix.Translation((cx, cy, cz)), segs=2, uv_scale=3.0))

    # rubber side grip pads with ribs
    for sx in (-1, 1):
        gx = sx * (W / 2 + 0.0012)
        parts["rubber"].append(C.make_rounded_box(
            f"T04_SideGrip_{sx}", (0.0055, 0.058, 0.104), 0.0024, m["rubber"], col["Rubber"],
            Matrix.Translation((gx, 0.010, ZC - 0.018)), segs=2, uv_scale=4.0))
        for k in range(3):
            parts["rubber"].append(C.make_rounded_box(
                f"T04_SideGripRib_{sx}_{k}", (0.0028, 0.006, 0.088), 0.0012, m["rubber"],
                col["Rubber"], Matrix.Translation((gx + sx * 0.0032, 0.010 + (k - 1) * 0.017,
                                                   ZC - 0.018)), segs=2, uv_scale=5.0))

    # =====================================================================
    # 2. FACE FRAME + PRINTED FRONT PANEL
    # =====================================================================
    frame = C.make_box("T04_FaceFrame", (W, 0.0075, H), m["machined"], col["FaceFrame"],
                       Matrix.Translation((0, YF - 0.00375, ZC)), uv_scale=8.0)
    cutter = C.make_box("_frame_cut", (PANEL_W + 0.0008, 0.03, PANEL_H + 0.0008), None,
                        col["FaceFrame"],
                        Matrix.Translation((0, YF - 0.004, PANEL_Z0 + PANEL_H / 2)))
    C.boolean_cut(frame, cutter)
    C.add_bevel(frame, 0.0018, 2, angle_deg=38.0)
    parts["face"].append(frame)

    # small inner chamfer trim around the panel opening
    trim = C.make_box("T04_PanelTrim", (PANEL_W + 0.004, 0.002, PANEL_H + 0.004), m["machined_dark"],
                      col["FaceFrame"],
                      Matrix.Translation((0, YP + 0.0010, PANEL_Z0 + PANEL_H / 2)), uv_scale=8.0)
    cut2 = C.make_box("_trim_cut", (PANEL_W - 0.0004, 0.03, PANEL_H - 0.0004), None,
                      col["FaceFrame"], Matrix.Translation((0, YP + 0.0010, PANEL_Z0 + PANEL_H / 2)))
    C.boolean_cut(trim, cut2)
    parts["face"].append(trim)

    panel = C.make_box("T04_FrontPanel", (PANEL_W - 0.0004, 0.004, PANEL_H - 0.0004), m["panel"],
                       col["FrontPanel"],
                       Matrix.Translation((0, YP + 0.002, PANEL_Z0 + PANEL_H / 2)), bevel=0.0006,
                       segs=1, uv_scale=1.0)
    C.planar_uv_box(panel, PANEL_X0, PANEL_X0 + PANEL_W, PANEL_Z0, PANEL_Z0 + PANEL_H, YP)
    parts["panel"].append(panel)

    # face frame screws (top and bottom borders)
    for x in (-0.130, 0.130):
        for z in (PANEL_Z0 - 0.006, PANEL_TOP + 0.008):
            socket_screw(parts, m, f"T04_FrameScrew_{x}_{z}", x, z, YF - 0.0075, r=0.0024,
                         col=col["FaceFrame"])

    # =====================================================================
    # 3. LCD MODULE
    # =====================================================================
    lx, lz = C.mm(*C.LCD_C)
    bezel = C.make_box("T04_LCD_Bezel", (0.178, 0.009, 0.090), m["machined_dark"], col["Display"],
                       Matrix.Translation((lx, YP - 0.0045, lz)), uv_scale=8.0)
    bcut = C.make_box("_lcd_cut", (0.164, 0.03, 0.076), None, col["Display"],
                      Matrix.Translation((lx, YP - 0.0045, lz)))
    C.boolean_cut(bezel, bcut)
    C.add_bevel(bezel, 0.0013, 2, angle_deg=38.0)
    parts["display"].append(bezel)
    # inner mask frame (black polymer) around active area
    mask = C.make_box("T04_LCD_Mask", (0.166, 0.0020, 0.078), m["polymer"], col["Display"],
                      Matrix.Translation((lx, YP - 0.0032, lz)))
    mcut = C.make_box("_mask_cut", (0.1585, 0.02, 0.0705), None, col["Display"],
                      Matrix.Translation((lx, YP - 0.0032, lz)))
    C.boolean_cut(mask, mcut)
    parts["display"].append(mask)
    # active LCD (emissive artwork) - separate interactive mesh
    screen = C.make_box("vp_t04_screen", (0.158, 0.0015, 0.070), m["lcd"], col["Display"],
                        None, bevel=0.0, segs=1, uv_scale=1.0)
    me = screen.data
    uv = me.uv_layers[0]
    for p in me.polygons:
        for li in p.loop_indices:
            co = me.vertices[me.loops[li].vertex_index].co
            uv.data[li].uv = ((co.x + 0.079) / 0.158, (co.z + 0.035) / 0.070)
    screen.matrix_world = Matrix.Translation((lx, YP - 0.0026, lz))
    interactive.append(screen)
    # cover glass - separate interactive mesh
    glass = C.make_box("vp_t04_screen_glass", (0.160, 0.0012, 0.072), m["glass"], col["Display"],
                       None, bevel=0.0003, segs=1, uv_scale=1.0)
    glass.matrix_world = Matrix.Translation((lx, YP - 0.0041, lz))
    interactive.append(glass)
    # four recessed bezel screws
    for sx in (-1, 1):
        for sz in (-1, 1):
            socket_screw(parts, m, f"T04_BezelScrew_{sx}_{sz}", lx + sx * 0.083,
                         lz + sz * 0.039, YP - 0.009, r=0.0022, col=col["Display"])

    # =====================================================================
    # 4. SELECTOR, KEYS, ENCODER, POWER KEY, LEDs
    # =====================================================================
    kx, kz = C.mm(*C.KNOB)
    parts["controls"].append(C.make_cylinder(
        "T04_Sel_Skirt", 0.0275, 0.0035, m["machined"], col["Controls"], fm(kx, kz), segs=64,
        bevel=0.0007))
    parts["controls"].append(C.make_cylinder(
        "T04_Sel_SkirtRecess", 0.0245, 0.0005, m["machined_dark"], col["Controls"],
        fm(kx, kz, YP - 0.0035, 0.0005), segs=56))
    # MODE knob (interactive, pivoted about its own axis)
    knob_parts = []
    knob_parts.append(C.make_fluted_knob(
        "vp_t04_mode_knob_fluted", 0.022, 0.019, m["black_anod"], col["Controls"], flutes=28,
        depth_frac=0.958, top_chamfer=0.0014, matrix=Matrix.Translation((0, 0, 0.0035))))
    knob_parts.append(C.make_cylinder(
        "vp_t04_mode_knob_cap", 0.0158, 0.0022, m["machined"], col["Controls"],
        Matrix.Translation((0, 0, 0.0225)), segs=48, bevel=0.0007))
    knob_parts.append(C.make_box(
        "vp_t04_mode_knob_pointer", (0.0018, 0.0115, 0.0006), m["white_ink"], col["Controls"],
        Matrix.Translation((0, 0.0075, 0.02495)), bevel=0.0, segs=1, uv_scale=10.0))
    mode_knob = C.join_objects(knob_parts, "vp_t04_mode_knob", col["Controls"])
    mode_knob.matrix_world = fm(kx, kz)
    interactive.append(mode_knob)
    parts["controls"].append(C.make_cylinder(
        "T04_Sel_Screw", 0.0030, 0.0008, m["steel"], col["Controls"],
        fm(kx, kz, YP - 0.0247, 0.0008), segs=24, bevel=0.0002))

    key_specs = (
        (C.KEY_COLS[0], C.KEY_ROWS[0], "MEASURE", m["green_key"]),
        (C.KEY_COLS[1], C.KEY_ROWS[0], "SYNC", m["blue_key"]),
        (C.KEY_COLS[0], C.KEY_ROWS[1], "HOLD", m["amber_key"]),
        (C.KEY_COLS[1], C.KEY_ROWS[1], "STORE", m["polymer"]),
    )
    for kx_mm, kz_mm, lab, mat in key_specs:
        x, z = C.mm(kx_mm, kz_mm)
        kb = C.make_box(f"T04_KeyBezel_{lab}", (0.036, 0.0038, 0.028), m["machined_dark"],
                        col["Controls"], Matrix.Translation((x, YP - 0.0019, z)), uv_scale=10.0)
        kcut = C.make_box("_kcut", (0.0310, 0.02, 0.0230), None, col["Controls"],
                          Matrix.Translation((x, YP - 0.0019, z)))
        C.boolean_cut(kb, kcut)
        C.add_bevel(kb, 0.0007, 2, angle_deg=40.0)
        parts["controls"].append(kb)
        parts["controls"].append(C.make_rounded_box(
            f"T04_Key_{lab}", (0.030, 0.0090, 0.022), 0.0042, mat, col["Controls"],
            Matrix.Translation((x, YP - 0.0038 - 0.0045, z)), segs=3, uv_scale=10.0, angle_deg=22.0))
        parts["labels"].append(C.add_text(
            f"T04_KeyText_{lab}", lab, 0.0033, m["white_ink"], col["Controls"],
            (x, YP - 0.0129, z), normal=(0, -1, 0), up=(0, 0, 1), extrude=0.00014, spacing=1.04))

    ex, ez = C.mm(*C.ENC)
    parts["controls"].append(C.make_cylinder(
        "T04_Enc_Skirt", 0.0165, 0.0030, m["machined"], col["Controls"], fm(ex, ez), segs=48,
        bevel=0.0006))
    parts["controls"].append(C.make_fluted_knob(
        "T04_Enc_Knob", 0.0115, 0.015, m["black_anod"], col["Controls"], flutes=20, depth_frac=0.95,
        top_chamfer=0.0011, matrix=fm(ex, ez, YP - 0.0030, 0.015)))
    parts["controls"].append(C.make_cylinder(
        "T04_Enc_Cap", 0.0082, 0.0016, m["machined"], col["Controls"],
        fm(ex, ez, YP - 0.0180, 0.0016), segs=36, bevel=0.0005))
    parts["controls"].append(C.make_box(
        "T04_Enc_Pointer", (0.0013, 0.0004, 0.0062), m["white_ink"], col["Controls"],
        Matrix.Translation((ex, YP - 0.0198, ez + 0.0035))))
    parts["controls"].append(C.make_cylinder(
        "T04_Enc_Screw", 0.0020, 0.0005, m["steel"], col["Controls"],
        fm(ex, ez, YP - 0.0197, 0.0005), segs=20))

    pxr, pzr = C.mm(*C.PWR)
    parts["controls"].append(C.make_cylinder(
        "T04_Pwr_Ring", 0.0108, 0.0028, m["machined"], col["Controls"], fm(pxr, pzr), segs=40,
        bevel=0.0005))
    parts["controls"].append(C.make_cylinder(
        "T04_Pwr_Button", 0.0082, 0.0065, m["green_key"], col["Controls"],
        fm(pxr, pzr, YP - 0.0028, 0.0065), segs=36, bevel=0.0016))

    led_mats = (m["led_green"], m["led_green"], m["led_amber"], m["led_green"], m["led_dark"])
    for i, (lxm, lm) in enumerate(zip(C.LEDS, led_mats)):
        x, z = C.mm(lxm, C.LED_Z)
        parts["controls"].append(C.make_cylinder(
            f"T04_LEDRing_{lxm}", 0.0036, 0.0013, m["machined"], col["Controls"], fm(x, z),
            segs=28, bevel=0.0003))
        led = C.make_sphere(f"vp_t04_led_{i}", 0.0021, lm, col["Controls"], None,
                            segs=20, rings=10)
        led.matrix_world = Matrix.Translation((x, YP - 0.0016, z)) @ Matrix.Diagonal((1.0, 0.55, 1.0, 1.0))
        interactive.append(led)

    # =====================================================================
    # 5. CONNECTORS
    # =====================================================================
    def add_bnc(x_mm, tag):
        x = x_mm * 0.001
        c = col["Connectors"]
        parts["connectors"].append(C.make_cylinder(
            f"T04_BNC_{tag}_Flange", 0.0125, 0.0020, m["steel"], c, fm(x, CONN_Z), segs=40,
            bevel=0.00045))
        parts["connectors"].append(C.make_fluted_knob(
            f"T04_BNC_{tag}_HexNut", 0.0118, 0.0032, m["steel"], c, flutes=6, depth_frac=1.0,
            top_chamfer=0.0004, matrix=fm(x, CONN_Z, YP - 0.0020, 0.0032)))
        parts["connectors"].append(C.make_cylinder(
            f"T04_BNC_{tag}_Barrel", 0.0084, 0.0145, m["steel"], c, fm(x, CONN_Z, YP - 0.0052),
            segs=40, bevel=0.0004))
        # bayonet lugs
        for sz in (-1, 1):
            parts["connectors"].append(C.make_cylinder(
                f"T04_BNC_{tag}_Lug_{sz}", 0.0017, 0.0040, m["steel"], c,
                Matrix.Translation((x, YP - 0.0115, CONN_Z + sz * 0.0082)) @
                (Matrix.Rotation(-pi / 2, 4, "X") if sz > 0 else RX_FRONT),
                segs=16, bevel=0.0003))
        # knurled coupling sleeve (ring)
        parts["connectors"].append(C.make_ring(
            f"T04_BNC_{tag}_Sleeve", 0.0112, 0.0086, 0.0068, m["machined"], c,
            fm(x, CONN_Z, YP - 0.0135), segs=48, bevel=0.0004))
        # PTFE dielectric + gold centre pin
        parts["connectors"].append(C.make_cylinder(
            f"T04_BNC_{tag}_Dielectric", 0.0063, 0.0015, m["ptfe"], c,
            fm(x, CONN_Z, YP - 0.0195), segs=32, bevel=0.00025))
        parts["connectors"].append(C.make_cylinder(
            f"T04_BNC_{tag}_Pin", 0.0015, 0.0058, m["brass"], c, fm(x, CONN_Z, YP - 0.0195),
            segs=20, bevel=0.0003))

    add_bnc(-112.0, "A")
    add_bnc(-64.0, "B")

    for x_mm, tag, ring_mat in ((-28.0, "REF", m["red"]), (-8.0, "TRIG", m["black_anod"]),
                                (12.0, "GND", m["yellow"])):
        x = x_mm * 0.001
        c = col["Connectors"]
        parts["connectors"].append(C.make_cylinder(
            f"T04_Jack_{tag}_Collar", 0.0078, 0.0024, ring_mat, c, fm(x, CONN_Z), segs=32,
            bevel=0.0006))
        # 4 mm banana socket: nickel barrel with a real recessed bore
        parts["connectors"].append(C.make_ring(
            f"T04_Jack_{tag}_Socket", 0.0047, 0.0027, 0.0105, m["steel"], c,
            fm(x, CONN_Z, YP - 0.0024), segs=32, bevel=0.0004))
        parts["connectors"].append(C.make_cylinder(
            f"T04_Jack_{tag}_BoreBottom", 0.00275, 0.0008, m["black_anod"], c,
            fm(x, CONN_Z, YP - 0.0118, 0.0008), segs=24))

    # 5-pin SYNC connector
    x = 0.052
    c = col["Connectors"]
    parts["connectors"].append(C.make_fluted_knob(
        "T04_Sync_Flange", 0.0112, 0.0028, m["steel"], c, flutes=6, depth_frac=1.0,
        top_chamfer=0.0004, matrix=fm(x, CONN_Z, YP)))
    parts["connectors"].append(C.make_cylinder(
        "T04_Sync_Barrel", 0.0078, 0.0125, m["steel"], c, fm(x, CONN_Z, YP - 0.0028, 0.0125),
        segs=36, bevel=0.0005))
    parts["connectors"].append(C.make_cylinder(
        "T04_Sync_Insert", 0.0055, 0.0012, m["polymer"], c, fm(x, CONN_Z, YP - 0.0145, 0.0012),
        segs=28))
    parts["connectors"].append(C.make_box(
        "T04_Sync_Key", (0.0022, 0.0022, 0.0022), m["steel"], c,
        Matrix.Translation((x, YP - 0.0082, CONN_Z + 0.0082)), bevel=0.0004))
    for i in range(5):
        a = 2 * pi * i / 5 + pi / 2
        parts["connectors"].append(C.make_cylinder(
            f"T04_Sync_Pin_{i}", 0.00075, 0.0032, m["brass"], c,
            fm(x + 0.0029 * math.cos(a), CONN_Z + 0.0029 * math.sin(a), YP - 0.0152, 0.0032),
            segs=12))

    # 12 V DC inlet
    x = 0.104
    parts["connectors"].append(C.make_cylinder(
        "T04_DC_Flange", 0.0095, 0.0028, m["polymer"], c, fm(x, CONN_Z), segs=36, bevel=0.0009))
    parts["connectors"].append(C.make_ring(
        "T04_DC_Sleeve", 0.0068, 0.0050, 0.0095, m["steel"], c, fm(x, CONN_Z, YP - 0.0028),
        segs=32, bevel=0.0003))
    parts["connectors"].append(C.make_cylinder(
        "T04_DC_Dark", 0.0050, 0.0006, m["black_anod"], c, fm(x, CONN_Z, YP - 0.0030), segs=24))
    parts["connectors"].append(C.make_cylinder(
        "T04_DC_Pin", 0.0018, 0.0065, m["brass"], c, fm(x, CONN_Z, YP - 0.0035, 0.0065),
        segs=16, bevel=0.0003))

    # =====================================================================
    # 6. HANDLE
    # =====================================================================
    hx = 0.105
    handle_top = Z1 + 0.050
    pivot_z = Z1 + 0.024
    for sx in (-1, 1):
        c = col["Handle"]
        parts["handle"].append(C.make_rounded_box(
            f"T04_HandleBase_{sx}", (0.044, 0.054, 0.006), 0.0020, m["machined"], c,
            Matrix.Translation((sx * hx, -0.010, Z1 + 0.003)), segs=2))
        parts["handle"].append(C.make_rounded_box(
            f"T04_HandleEar_{sx}", (0.013, 0.032, 0.038), 0.0035, m["machined"], c,
            Matrix.Translation((sx * hx, -0.012, Z1 + 0.021)), segs=3))
        # pivot pin through the ear
        parts["handle"].append(C.make_cylinder(
            f"T04_HandlePin_{sx}", 0.0052, 0.019, m["steel"], c,
            Matrix.Translation((sx * hx - 0.0095, -0.012, pivot_z)) @ RY_POS, segs=28,
            bevel=0.0008))
        for yy in (-0.026, 0.004):
            parts["fasteners"].append(C.make_cylinder(
                f"T04_HandleBolt_{sx}_{yy}", 0.0036, 0.0018, m["steel"], c,
                Matrix.Translation((sx * hx, yy, Z1 + 0.006)) @ RX_BACK, segs=20, bevel=0.0004))
    bail_pts = [
        (-hx, -0.012, pivot_z), (-hx, -0.012, Z1 + 0.034), (-hx + 0.006, -0.012, Z1 + 0.044),
        (-hx + 0.022, -0.012, handle_top), (hx - 0.022, -0.012, handle_top),
        (hx - 0.006, -0.012, Z1 + 0.044), (hx, -0.012, Z1 + 0.034), (hx, -0.012, pivot_z),
    ]
    parts["handle"].append(C.make_sweep(
        "T04_HandleBail", C.catmull(bail_pts, 8), 0.0064, m["steel"], col["Handle"],
        radial_segs=18))
    # ribbed rubber grip sleeve over the top bar
    parts["rubber"].append(C.make_cylinder(
        "T04_HandleGrip", 0.0102, 0.108, m["rubber"], col["Handle"],
        Matrix.Translation((-0.054, -0.012, handle_top)) @ RY_POS, segs=32, bevel=0.0022))
    parts["rubber"].append(C.make_cylinder(
        "T04_HandleGripEndL", 0.0108, 0.005, m["rubber"], col["Handle"],
        Matrix.Translation((-0.061, -0.012, handle_top)) @ RY_POS, segs=32, bevel=0.0016))
    parts["rubber"].append(C.make_cylinder(
        "T04_HandleGripEndR", 0.0108, 0.005, m["rubber"], col["Handle"],
        Matrix.Translation((0.056, -0.012, handle_top)) @ RY_POS, segs=32, bevel=0.0016))
    for k in range(5):
        xx = -0.040 + k * 0.020
        parts["rubber"].append(C.make_cylinder(
            f"T04_HandleGripRib_{k}", 0.0106, 0.0040, m["rubber"], col["Handle"],
            Matrix.Translation((xx - 0.0020, -0.012, handle_top)) @ RY_POS, segs=28,
            bevel=0.0007))

    # =====================================================================
    # 7. REAR SERVICE ACCESS
    # =====================================================================
    rc = col["Rear"]
    parts["rear"].append(C.make_box(
        "T04_RearDoorSeam", (0.270, 0.0016, 0.158), m["rubber"], rc,
        Matrix.Translation((0, YR + 0.0004, 0.138)), bevel=0.0006, segs=1))
    parts["rear"].append(C.make_rounded_box(
        "T04_RearDoor", (0.263, 0.0050, 0.151), 0.006, m["powder"], rc,
        Matrix.Translation((0, YR + 0.0022, 0.138)), segs=3, uv_scale=3.0))
    # recessed thumb-grip notch at top of door
    parts["rear"].append(C.make_box(
        "T04_RearDoorGrip", (0.040, 0.0012, 0.006), m["black_anod"], rc,
        Matrix.Translation((0, YR + 0.0048, 0.207)), bevel=0.001, segs=1))
    # four captive quarter-turn knurled fasteners + washers
    for sx in (-1, 1):
        for sz in (-1, 1):
            fx = sx * 0.108
            fz = 0.138 + sz * 0.052
            parts["rear"].append(C.make_cylinder(
                f"T04_RearWasher_{sx}_{sz}", 0.0088, 0.0012, m["steel"], rc,
                rm(fx, fz, YR + 0.0046), segs=28, bevel=0.0003))
            parts["rear"].append(C.make_fluted_knob(
                f"T04_RearFastener_{sx}_{sz}", 0.0066, 0.0050, m["black_anod"], rc, flutes=16,
                depth_frac=0.94, top_chamfer=0.0009, matrix=rm(fx, fz, YR + 0.0058)))
            parts["rear"].append(C.make_box(
                f"T04_RearFastenerSlot_{sx}_{sz}", (0.0068, 0.0006, 0.0013), m["steel"], rc,
                Matrix.Translation((fx, YR + 0.0109, fz))))
    # two service-door hinges on the left edge
    for hz in (0.092, 0.184):
        parts["rear"].append(C.make_cylinder(
            f"T04_RearHinge_{hz}", 0.0052, 0.028, m["machined"], rc,
            Matrix.Translation((-0.128, YR + 0.0028, hz - 0.014)), segs=28, bevel=0.0010))
        parts["rear"].append(C.make_cylinder(
            f"T04_RearHingePin_{hz}", 0.0022, 0.032, m["steel"], rc,
            Matrix.Translation((-0.128, YR + 0.0028, hz - 0.016)), segs=20))
    # service door stencil text
    parts["labels"].append(C.add_text(
        "T04_RearDoorText1", "SERVICE ACCESS", 0.0042, m["white_ink"], rc,
        (0.032, YR + 0.0049, 0.196), normal=(0, 1, 0), up=(0, 0, 1), extrude=0.00012,
        align="CENTER", spacing=1.06))
    parts["labels"].append(C.add_text(
        "T04_RearDoorText2", "12 V  7 Ah  /  FUSE T2A", 0.0028, m["white_ink"], rc,
        (0.032, YR + 0.0049, 0.186), normal=(0, 1, 0), up=(0, 0, 1), extrude=0.00010,
        align="CENTER", spacing=1.06))
    # rear serial plate
    plate = C.make_box(
        "T04_RearSerialPlate", (0.112, 0.0016, 0.028), m["rear_plate"], rc,
        Matrix.Translation((0, YR + 0.0014, 0.233)), bevel=0.0005, segs=1)
    me = plate.data
    uv = me.uv_layers[0]
    for p in me.polygons:
        for li in p.loop_indices:
            co = me.vertices[me.loops[li].vertex_index].co
            uv.data[li].uv = (1.0 - (co.x + 0.056) / 0.112, (co.z - (0.233 - 0.014)) / 0.028)
    parts["rear"].append(plate)
    for sx in (-1, 1):
        parts["rear"].append(C.make_cylinder(
            f"T04_RearPlateRivet_{sx}", 0.0018, 0.0008, m["steel"], rc,
            rm(sx * 0.051, 0.233, YR + 0.0022), segs=16, bevel=0.0002))

    # cooling louvres on right side (near rear), kept clear of corner bumpers
    for k in range(5):
        zz = ZC - 0.040 + k * 0.014
        parts["rear"].append(C.make_rounded_box(
            f"T04_Louvre_{k}", (0.0028, 0.040, 0.0070), 0.0024, m["black_anod"], rc,
            Matrix.Translation((W / 2 + 0.0010, 0.040, zz)), segs=2))
        parts["rear"].append(C.make_box(
            f"T04_LouvreFin_{k}", (0.0016, 0.038, 0.0020), m["machined_dark"], rc,
            Matrix.Translation((W / 2 + 0.0016, 0.040, zz + 0.0045)), bevel=0.0004, segs=1))

    # side fasteners (two per side, near top and bottom)
    for sx in (-1, 1):
        for zz in (Z0 + 0.030, Z1 - 0.030):
            for yy in (-0.040, 0.040):
                mtx = (Matrix.Translation((sx * W / 2, yy, zz)) @
                       (RY_POS if sx > 0 else RY_NEG))
                parts["fasteners"].append(C.make_cylinder(
                    f"T04_SideScrew_{sx}_{yy}_{zz}", 0.0032, 0.0014, m["steel"], rc, mtx,
                    segs=20, bevel=0.00035))
                parts["fasteners"].append(C.make_cylinder(
                    f"T04_SideScrewHex_{sx}_{yy}_{zz}", 0.0013, 0.0004, m["black_anod"], rc,
                    (Matrix.Translation((sx * (W / 2 + 0.0014), yy, zz)) @
                     (RY_POS if sx > 0 else RY_NEG)), segs=6))

    # =====================================================================
    # 8. JOIN INTO LOGICAL SUBSYSTEMS (keeps draw calls low)
    # =====================================================================
    name_map = {
        "enclosure": ("T04_Enclosure", col["Enclosure"]),
        "rubber": ("T04_Rubber_Protection", col["Rubber"]),
        "face": ("T04_FaceFrame", col["FaceFrame"]),
        "panel": ("T04_FrontPanel", col["FrontPanel"]),
        "display": ("T04_Display_Module", col["Display"]),
        "controls": ("T04_Controls", col["Controls"]),
        "connectors": ("T04_Connectors", col["Connectors"]),
        "handle": ("T04_Handle", col["Handle"]),
        "rear": ("T04_Rear_Service", col["Rear"]),
        "fasteners": ("T04_Fasteners", col["Enclosure"]),
        "labels": ("T04_Labels", col["Labels"]),
    }
    joined = []
    for key, (name, c) in name_map.items():
        objs = parts.get(key, [])
        if not objs:
            continue
        obj = C.join_objects(objs, name, c)
        joined.append(obj)

    # tidy collections: only collections with objects stay populated
    return scene, root, joined


def stats(scene):
    meshes = [o for o in bpy.data.objects if o.type == "MESH"]
    tris = 0
    for o in meshes:
        me = o.data
        me.calc_loop_triangles()
        tris += len(me.loop_triangles)
    mn = Vector((1e9, 1e9, 1e9))
    mx = Vector((-1e9, -1e9, -1e9))
    for o in meshes:
        for corner in o.bound_box:
            wc = o.matrix_world @ Vector(corner)
            for i in range(3):
                mn[i] = min(mn[i], wc[i])
                mx[i] = max(mx[i], wc[i])
    return meshes, tris, mn, mx


if __name__ == "__main__":
    scene, root, joined = build()
    bpy.context.view_layer.update()
    meshes, tris, mn, mx = stats(scene)
    C.log(f"objects={len(meshes)} joined={len(joined)} tris={tris}")
    C.log("bounds min", tuple(round(v, 4) for v in mn), "max", tuple(round(v, 4) for v in mx),
          "size", tuple(round(mx[i] - mn[i], 4) for i in range(3)))

    # pack textures so the blend is self-contained
    try:
        bpy.ops.file.pack_all()
    except Exception as e:
        C.log("pack warning", e)

    bpy.ops.wm.save_as_mainfile(filepath=OUT_BLEND)
    C.log("saved blend", OUT_BLEND)

    # GLB export (Draco compressed when available)
    try:
        bpy.ops.export_scene.gltf(
            filepath=OUT_GLB, export_format="GLB", export_materials="EXPORT",
            export_image_format="AUTO", export_apply=False, use_selection=False,
            export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=6,
            export_yup=True)
    except Exception as e:
        C.log("draco export failed, retry plain:", e)
        bpy.ops.export_scene.gltf(
            filepath=OUT_GLB, export_format="GLB", export_materials="EXPORT",
            export_image_format="AUTO", export_apply=False, use_selection=False, export_yup=True)
    C.log("exported GLB", OUT_GLB, os.path.getsize(OUT_GLB) // 1024, "KB")

    try:
        bpy.ops.export_scene.fbx(filepath=OUT_FBX, use_selection=False, apply_unit_scale=True,
                                 path_mode="COPY", embed_textures=True)
        C.log("exported FBX", OUT_FBX)
    except Exception as e:
        C.log("fbx export warning", e)

    manifest = {
        "assetId": "T-04",
        "product": "VORON VP-T04 Signal Timing Calibrator",
        "units": "metres",
        "axes": "Blender: X width, -Y front, Z up; origin bottom centre",
        "dimensions": {
            "width": round(mx.x - mn.x, 4), "depth": round(mx.y - mn.y, 4),
            "height": round(mx.z - mn.z, 4),
            "body": {"width": W, "depth": D, "height": H},
        },
        "boundsMin": [round(v, 4) for v in mn],
        "boundsMax": [round(v, 4) for v in mx],
        "objects": len(meshes),
        "triangles": tris,
        "materials": sorted(m.name for m in bpy.data.materials if m.name.startswith("M_T04_")),
        "groups": sorted(o.name for o in joined),
        "buildScript": "tools/signal_timing_calibrator/build_calibrator.py",
        "designSpec": "docs/equipment/T-04-signal-timing-calibrator-design.md",
    }
    with open(OUT_JSON, "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2)
    C.log("manifest written", OUT_JSON)
