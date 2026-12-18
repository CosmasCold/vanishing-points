"""Stage-gate blockout for the VP-T04 Signal Timing Calibrator.

Coarse volumes only, at the real proportions and control layout, so the
silhouette and interface can be reviewed before detail modelling.

Run:  blender.exe --background --factory-startup --python blockout_t04.py
Out:  signal_timing_calibrator_blockout.blend
"""
from __future__ import annotations

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import bpy
from math import pi, radians
from mathutils import Matrix, Vector

import t04_common as C
from t04_common import (W, D, H, Z0, Z1, ZC, YF, YR, PANEL_FACE_Y, PANEL_W, PANEL_H,
                        PANEL_X0, PANEL_Z0)
import math

OUT_BLEND = os.path.join(C.BASE, "signal_timing_calibrator_blockout.blend")


def build():
    scene, root = C.reset_scene()
    cols = {n: C.make_collection(root, n) for n in
            ("ENCLOSURE", "PANEL", "DISPLAY", "CONTROLS", "CONNECTORS", "RUBBER", "HANDLE")}
    m = C.build_blockout_materials()

    # --- enclosure volumes -------------------------------------------------
    C.make_rounded_box("Body", (W, D, H), 0.014, m["powder"], cols["ENCLOSURE"],
                       Matrix.Translation((0, 0, ZC)), segs=5)
    # raised face frame with panel opening
    frame = C.make_box("FaceFrame", (W, 0.0075, H), m["machined"], cols["PANEL"],
                       Matrix.Translation((0, YF - 0.00375, ZC)), uv_scale=8)
    cutter = C.make_box("_cut", (0.2988, 0.02, 0.2158), None, cols["PANEL"],
                        Matrix.Translation((0, YF - 0.004, PANEL_Z0 + PANEL_H / 2)))
    C.boolean_cut(frame, cutter)
    C.add_bevel(frame, 0.0016, 2)

    # printed panel plate
    panel = C.make_box("Panel", (PANEL_W, 0.004, PANEL_H), m["panel"], cols["PANEL"],
                       Matrix.Translation((0, PANEL_FACE_Y + 0.002, PANEL_Z0 + PANEL_H / 2)),
                       bevel=0.0006, segs=1, uv_scale=1.0)
    C.planar_uv_box(panel, PANEL_X0, PANEL_X0 + PANEL_W, PANEL_Z0, PANEL_Z0 + PANEL_H, PANEL_FACE_Y)

    # --- rubber corner bumpers + feet --------------------------------------
    for sx in (-1, 1):
        for sy in (-1, 1):
            for sz in (-1, 1):
                cx = sx * (W / 2 - 0.001)
                cy = sy * (D / 2 - 0.001)
                cz = ZC + sz * (H / 2 - 0.013)
                C.make_rounded_box(f"Corner_{sx}_{sy}_{sz}", (0.036, 0.036, 0.046), 0.0105,
                                   m["rubber"], cols["RUBBER"], Matrix.Translation((cx, cy, cz)),
                                   segs=4)
        for sy in (-1, 1):
            C.make_cylinder(f"Foot_{sx}_{sy}", 0.020, 0.014, m["rubber"], cols["RUBBER"],
                            Matrix.Translation((sx * 0.118, sy * 0.044, -0.002)), segs=24, bevel=0.002)

    # --- handle ------------------------------------------------------------
    hx = 0.108
    for sx in (-1, 1):
        C.make_rounded_box(f"HandleBracket_{sx}", (0.034, 0.050, 0.020), 0.004, m["machined"],
                           cols["HANDLE"], Matrix.Translation((sx * hx, -0.004, Z1 + 0.010)))
        C.make_box(f"HandleEar_{sx}", (0.016, 0.030, 0.038), m["machined"], cols["HANDLE"],
                   Matrix.Translation((sx * hx, -0.004, Z1 + 0.024)), bevel=0.004)
    path = [(-hx, -0.004, Z1 + 0.034), (-hx, -0.004, Z1 + 0.044), (-hx + 0.020, -0.004, Z1 + 0.054),
            (hx - 0.020, -0.004, Z1 + 0.054), (hx, -0.004, Z1 + 0.044), (hx, -0.004, Z1 + 0.034)]
    C.make_sweep("HandleBail", C.catmull(path, 8), 0.0065, m["steel"], cols["HANDLE"],
                 radial_segs=16)
    C.make_cylinder("HandleGrip", 0.0105, 0.110, m["rubber"], cols["HANDLE"],
                    Matrix.Translation((0, -0.004, Z1 + 0.054)) @ Matrix.Rotation(radians(90), 4, "Y"),
                    segs=28, bevel=0.002)

    # --- LCD module --------------------------------------------------------
    lx, lz = C.mm(*C.LCD_C)
    y_panel = PANEL_FACE_Y
    bezel = C.make_box("LCD_Bezel", (C.LCD_W, 0.008, C.LCD_H), m["machined_dark"], cols["DISPLAY"],
                       Matrix.Translation((lx, y_panel - 0.004, lz)), uv_scale=8)
    cut = C.make_box("_cut", (C.LCD_W - 0.016, 0.02, C.LCD_H - 0.016), None, cols["DISPLAY"],
                     Matrix.Translation((lx, y_panel - 0.004, lz)))
    C.boolean_cut(bezel, cut)
    C.add_bevel(bezel, 0.0012, 2)
    C.make_box("LCD_Screen", (0.158, 0.002, 0.070), m["lcd"], cols["DISPLAY"],
               Matrix.Translation((lx, y_panel - 0.0025, lz)), uv_scale=1.0)
    scr = bpy.data.objects["LCD_Screen"]
    # planar uv over active area
    me = scr.data
    uv = me.uv_layers[0]
    for p in me.polygons:
        for li in p.loop_indices:
            co = me.vertices[me.loops[li].vertex_index].co
            uv.data[li].uv = ((co.x - (lx - 0.079)) / 0.158, (co.z - (lz - 0.035)) / 0.070)
    C.make_box("LCD_Glass", (0.158, 0.001, 0.070), m["glass"], cols["DISPLAY"],
               Matrix.Translation((lx, y_panel - 0.0050, lz)))

    # --- selector knob -----------------------------------------------------
    kx, kz = C.mm(*C.KNOB)
    C.make_cylinder("Sel_Skirt", 0.027, 0.004, m["machined"], cols["CONTROLS"],
                    C.front_matrix(kx, kz, y_panel, 0.004), segs=48, bevel=0.0008)
    C.make_fluted_knob("Sel_Knob", 0.022, 0.018, m["black_anod"], cols["CONTROLS"], flutes=24,
                       matrix=C.front_matrix(kx, kz, y_panel - 0.004, 0.018))
    C.make_cylinder("Sel_Cap", 0.016, 0.002, m["machined"], cols["CONTROLS"],
                    C.front_matrix(kx, kz, y_panel - 0.0215, 0.002), segs=40, bevel=0.0006)

    # --- measurement keys 2x2 ---------------------------------------------
    key_specs = (
        (C.KEY_COLS[0], C.KEY_ROWS[0], "MEASURE", m["green_key"]),
        (C.KEY_COLS[1], C.KEY_ROWS[0], "SYNC", m["blue_key"]),
        (C.KEY_COLS[0], C.KEY_ROWS[1], "HOLD", m["amber_key"]),
        (C.KEY_COLS[1], C.KEY_ROWS[1], "STORE", m["polymer"]),
    )
    for kx_mm, kz_mm, lab, mat in key_specs:
        x, z = C.mm(kx_mm, kz_mm)
        C.make_rounded_box(f"KeyBezel_{lab}", (0.036, 0.004, 0.028), 0.0025, m["machined_dark"],
                           cols["CONTROLS"], Matrix.Translation((x, y_panel - 0.0008, z)), segs=2)
        C.make_rounded_box(f"Key_{lab}", (0.029, 0.009, 0.021), 0.004, mat, cols["CONTROLS"],
                           Matrix.Translation((x, y_panel - 0.005, z)), segs=3)
        C.add_text(f"KeyText_{lab}", lab, 0.0036, m["white_ink"], cols["CONTROLS"],
                   (x, y_panel - 0.0098, z), normal=(0, -1, 0), up=(0, 0, 1), extrude=0.00015)

    # --- value encoder + power key ----------------------------------------
    ex, ez = C.mm(*C.ENC)
    C.make_cylinder("Enc_Skirt", 0.017, 0.003, m["machined"], cols["CONTROLS"],
                    C.front_matrix(ex, ez, y_panel, 0.003), segs=40, bevel=0.0006)
    C.make_fluted_knob("Enc_Knob", 0.012, 0.015, m["black_anod"], cols["CONTROLS"], flutes=18,
                       matrix=C.front_matrix(ex, ez, y_panel - 0.003, 0.015))
    C.make_cylinder("Enc_Cap", 0.009, 0.0015, m["machined"], cols["CONTROLS"],
                    C.front_matrix(ex, ez, y_panel - 0.018, 0.0015), segs=32, bevel=0.0004)
    pxr, pzr = C.mm(*C.PWR)
    C.make_cylinder("Pwr_Ring", 0.011, 0.0025, m["machined"], cols["CONTROLS"],
                    C.front_matrix(pxr, pzr, y_panel, 0.0025), segs=36, bevel=0.0005)
    C.make_cylinder("Pwr_Button", 0.0085, 0.007, m["green_key"], cols["CONTROLS"],
                    C.front_matrix(pxr, pzr, y_panel - 0.0025, 0.007), segs=32, bevel=0.0015)

    # --- status LEDs -------------------------------------------------------
    led_mats = (m["led_green"], m["led_green"], m["led_amber"], m["led_green"], m["led_dark"])
    for lxm, lm in zip(C.LEDS, led_mats):
        x, z = C.mm(lxm, C.LED_Z)
        C.make_cylinder(f"LED_Ring_{lxm}", 0.0035, 0.0012, m["machined"], cols["CONTROLS"],
                        C.front_matrix(x, z, y_panel, 0.0012), segs=24)
        C.make_sphere(f"LED_{lxm}", 0.0022, lm, cols["CONTROLS"],
                      Matrix.Translation((x, y_panel - 0.0016, z)) @ Matrix.Diagonal((1, 0.55, 1, 1)))

    # --- connectors --------------------------------------------------------
    conn_z = C.mm(0, C.CONN_Z)[1]

    def add_bnc(x_mm, tag):
        x = x_mm * 0.001
        C.make_cylinder(f"BNC_{tag}_Flange", 0.0125, 0.0025, m["steel"], cols["CONNECTORS"],
                        C.front_matrix(x, conn_z, y_panel, 0.0025), segs=32, bevel=0.0005)
        C.make_cylinder(f"BNC_{tag}_Body", 0.0085, 0.014, m["steel"], cols["CONNECTORS"],
                        C.front_matrix(x, conn_z, y_panel - 0.0025, 0.014), segs=32, bevel=0.0006)
        C.make_cylinder(f"BNC_{tag}_Nut", 0.0105, 0.007, m["machined"], cols["CONNECTORS"],
                        C.front_matrix(x, conn_z, y_panel - 0.010, 0.007), segs=32, bevel=0.0008)
        C.make_cylinder(f"BNC_{tag}_Diel", 0.0062, 0.001, m["ptfe"], cols["CONNECTORS"],
                        C.front_matrix(x, conn_z, y_panel - 0.017, 0.001), segs=24)
        C.make_cylinder(f"BNC_{tag}_Pin", 0.0016, 0.004, m["brass"], cols["CONNECTORS"],
                        C.front_matrix(x, conn_z, y_panel - 0.0175, 0.004), segs=16)

    add_bnc(-112.0, "A")
    add_bnc(-64.0, "B")
    for x_mm, tag, ring_mat in ((-28.0, "REF", m["red"]), (-8.0, "TRIG", m["black_anod"]),
                                (12.0, "GND", m["yellow"])):
        x = x_mm * 0.001
        C.make_cylinder(f"Jack_{tag}_Ring", 0.0075, 0.002, ring_mat, cols["CONNECTORS"],
                        C.front_matrix(x, conn_z, y_panel, 0.002), segs=28, bevel=0.0005)
        C.make_cylinder(f"Jack_{tag}_Body", 0.0045, 0.012, m["brass"], cols["CONNECTORS"],
                        C.front_matrix(x, conn_z, y_panel - 0.002, 0.012), segs=24, bevel=0.0008)
    # 5-pin sync connector
    x = 0.052
    C.make_cylinder("Sync_Flange", 0.0105, 0.0025, m["steel"], cols["CONNECTORS"],
                    C.front_matrix(x, conn_z, y_panel, 0.0025), segs=32, bevel=0.0005)
    C.make_cylinder("Sync_Barrel", 0.0075, 0.014, m["steel"], cols["CONNECTORS"],
                    C.front_matrix(x, conn_z, y_panel - 0.0025, 0.014), segs=32, bevel=0.0006)
    C.make_cylinder("Sync_Insert", 0.0052, 0.0015, m["polymer"], cols["CONNECTORS"],
                    C.front_matrix(x, conn_z, y_panel - 0.015, 0.0015), segs=24)
    for i in range(5):
        a = 2 * pi * i / 5
        C.make_cylinder(f"Sync_Pin_{i}", 0.0008, 0.003, m["brass"], cols["CONNECTORS"],
                        C.front_matrix(x + 0.0028 * math.cos(a), conn_z + 0.0028 * math.sin(a),
                                       y_panel - 0.0155, 0.003), segs=12)
    # DC inlet
    x = 0.104
    C.make_cylinder("DC_Flange", 0.0095, 0.003, m["polymer"], cols["CONNECTORS"],
                    C.front_matrix(x, conn_z, y_panel, 0.003), segs=32, bevel=0.0008)
    C.make_cylinder("DC_Barrel", 0.0062, 0.010, m["steel"], cols["CONNECTORS"],
                    C.front_matrix(x, conn_z, y_panel - 0.003, 0.010), segs=28, bevel=0.0005)
    C.make_cylinder("DC_Pin", 0.0018, 0.006, m["brass"], cols["CONNECTORS"],
                    C.front_matrix(x, conn_z, y_panel - 0.010, 0.006), segs=16)

    return scene, root


if __name__ == "__main__":
    scene, root = build()
    bpy.ops.wm.save_as_mainfile(filepath=OUT_BLEND)
    C.log("saved blockout", OUT_BLEND)
