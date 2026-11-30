"use client";

import React, { useEffect, useMemo } from "react";
import * as THREE from "three";

/**
 * Moonlit Japanese Autumn Night Sky Dome + Starfield + Moon Disc + Layered Dark Nara
 * Basin / Mt. Wakakusa / Kasuga-yama Mountain Ridges (supports `?daylightInspect=1`).
 */
export function NaraDreamlandSky() {
  const neutralInspect = useMemo(() => {
    if (typeof window === "undefined") return false;
    return new URLSearchParams(window.location.search).get("daylightInspect") === "1";
  }, []);

  const resources = useMemo(() => {
    const skyGeo = new THREE.SphereGeometry(490, 32, 20, 0, Math.PI * 2, 0, Math.PI * 0.56);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uZenith: { value: new THREE.Color(neutralInspect ? "#6f86a0" : "#040812") },
        uMid: { value: new THREE.Color(neutralInspect ? "#9cb0c4" : "#0c1729") },
        uHorizon: { value: new THREE.Color(neutralInspect ? "#cfd5dc" : "#1b2b42") },
        uMoonDir: { value: new THREE.Vector3(-0.56, 0.34, 0.75).normalize() },
        uDaylight: { value: neutralInspect ? 1.0 : 0.0 },
      },
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uZenith;
        uniform vec3 uMid;
        uniform vec3 uHorizon;
        uniform vec3 uMoonDir;
        uniform float uDaylight;
        varying vec3 vDir;
        float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
        float n2(vec2 p){vec2 i=floor(p);vec2 f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
        void main() {
          vec3 dir = normalize(vDir);
          float h = clamp(dir.y, 0.0, 1.0);
          vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.28, h));
          col = mix(col, uZenith, smoothstep(0.24, 0.85, h));

          float moonDot = max(dot(dir, uMoonDir), 0.0);
          if (uDaylight < 0.5) {
            // Soft lunar atmospheric halo + crisp moon disc
            col += vec3(0.14, 0.20, 0.30) * pow(moonDot, 12.0);
            col += vec3(0.75, 0.84, 0.96) * smoothstep(0.9985, 0.9994, moonDot);
            // Subtle nocturnal cloud wisps illuminated near moon
            vec2 uv = dir.xz / (h + 0.24);
            float cloud = n2(uv * 1.55) * 0.58 + n2(uv * 3.4 + 4.1) * 0.42;
            float cloudMask = smoothstep(0.46, 0.80, cloud) * smoothstep(0.03, 0.32, h);
            vec3 cloudCol = mix(vec3(0.05, 0.09, 0.15), vec3(0.24, 0.32, 0.44), pow(moonDot, 3.0));
            col = mix(col, cloudCol, cloudMask * 0.72);
            // Crisp faint starfield in clear patches above horizon
            vec2 starCell = floor(dir.xz * 260.0 / (h + 0.35));
            float starVal = h2(starCell);
            float star = step(0.9965, starVal) * (1.0 - cloudMask) * smoothstep(0.12, 0.42, h);
            col += vec3(0.68, 0.76, 0.90) * star * 0.85;
          } else {
            col += vec3(0.12, 0.11, 0.09) * pow(moonDot, 6.0);
          }
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });

    const buildRidge = (radius: number, baseH: number, amp: number, seed: number) => {
      const segs = 96;
      const geo = new THREE.CylinderGeometry(radius, radius, 1, segs, 1, true);
      const pos = geo.getAttribute("position");
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const y = pos.getY(i);
        const z = pos.getZ(i);
        if (y > 0) {
          const ang = Math.atan2(z, x);
          const ridge =
            baseH +
            Math.sin(ang * 3.0 + seed) * amp * 0.55 +
            Math.cos(ang * 7.0 - seed * 1.4) * amp * 0.28 +
            Math.sin(ang * 13.0 + seed * 2.1) * amp * 0.17;
          pos.setY(i, Math.max(8, ridge));
        } else {
          pos.setY(i, -26);
        }
      }
      geo.computeVertexNormals();
      return geo;
    };

    const farRidgeGeo = buildRidge(450, 42, 22, 1.2);
    const nearRidgeGeo = buildRidge(395, 28, 16, 3.7);
    const farRidgeMat = new THREE.MeshBasicMaterial({
      color: neutralInspect ? "#7c8c9a" : "#111b2a",
      side: THREE.BackSide,
      fog: false,
    });
    const nearRidgeMat = new THREE.MeshBasicMaterial({
      color: neutralInspect ? "#5c6d67" : "#0b121c",
      side: THREE.BackSide,
      fog: false,
    });

    return { skyGeo, skyMat, farRidgeGeo, nearRidgeGeo, farRidgeMat, nearRidgeMat };
  }, [neutralInspect]);

  useEffect(
    () => () => {
      resources.skyGeo.dispose();
      resources.skyMat.dispose();
      resources.farRidgeGeo.dispose();
      resources.nearRidgeGeo.dispose();
      resources.farRidgeMat.dispose();
      resources.nearRidgeMat.dispose();
    },
    [resources],
  );

  return (
    <group name="nara-dreamland-sky">
      <mesh geometry={resources.skyGeo} material={resources.skyMat} />
      <mesh geometry={resources.farRidgeGeo} material={resources.farRidgeMat} />
      <mesh geometry={resources.nearRidgeGeo} material={resources.nearRidgeMat} />
    </group>
  );
}
