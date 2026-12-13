/**
 * Asset and world validation. Pure functions with an injected filesystem so the
 * same checks run in Node (CLI/test) and can be reused by a future editor.
 *
 * Checks are about real references and file contents, not naming luck:
 *  - missing files, zero-byte files, wrong extension for the asset kind;
 *  - broken GLB header, unparsable JSON chunk, invalid material indices, missing
 *    external buffers/images;
 *  - duplicate ids and duplicate URLs inside one world;
 *  - unknown world ownership and case-folder mismatch;
 *  - incomplete LOD ladders;
 *  - world definition errors (delegated to `validateWorldDefinition`).
 *
 * Every issue carries the world and asset so the report is actionable.
 */

import type { AssetDescriptor, AssetKind } from "./AssetLifecycle";
import {
  formatWorldIssues,
  validateWorldDefinition,
  type WorldDefinition,
  type WorldDefinitionIssue,
} from "@/lib/world/WorldDefinition";

export interface AssetFileSystem {
  exists(path: string): boolean;
  size(path: string): number;
  /** Absolute path from a public URL (`/objects/...`) for sibling checks. */
  publicPath(url: string): string;
  readBinary(path: string): Uint8Array;
  readText(path: string): string;
}

export interface AssetValidationIssue {
  severity: "error" | "warning";
  code: string;
  worldId: string;
  assetId?: string;
  message: string;
}

export interface AssetValidationReport {
  checked: number;
  glbChecked: number;
  textureChecked: number;
  bytes: number;
  issues: AssetValidationIssue[];
  errors: number;
  warnings: number;
}

const KIND_EXTENSIONS: Record<AssetKind, readonly string[]> = {
  gltf: [".glb", ".gltf"],
  texture: [".png", ".jpg", ".jpeg", ".webp", ".ktx2", ".avif"],
  hdri: [".hdr", ".exr"],
  audio: [".mp3", ".wav", ".ogg"],
  procedural: [],
};

function extensionOf(url: string): string {
  const clean = url.split("?")[0];
  const index = clean.lastIndexOf(".");
  return index < 0 ? "" : clean.slice(index).toLowerCase();
}

function basename(url: string): string {
  return url.split("?")[0].split("/").pop() ?? url;
}

function resolveSibling(url: string, reference: string): string {
  if (reference.startsWith("data:") || /^https?:/.test(reference)) return "";
  const base = url.slice(0, url.lastIndexOf("/") + 1);
  return `${base}${reference}`;
}

/** Parse a GLB and return its JSON document, or a reason it is invalid. */
export function parseGlb(
  bytes: Uint8Array,
): { json: Record<string, unknown> } | { error: string } {
  if (bytes.byteLength < 20) return { error: "file is too small to be a GLB" };
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const magic = view.getUint32(0, true);
  if (magic !== 0x46546c67) return { error: "GLB magic is not glTF" };
  const version = view.getUint32(4, true);
  if (version !== 2) return { error: `unsupported GLB version ${version}` };
  const length = view.getUint32(8, true);
  if (length > bytes.byteLength) return { error: "GLB declared length exceeds the file size" };
  const chunkLength = view.getUint32(12, true);
  const chunkType = view.getUint32(16, true);
  if (chunkType !== 0x4e4f534a) return { error: "first GLB chunk is not JSON" };
  if (20 + chunkLength > bytes.byteLength) return { error: "GLB JSON chunk exceeds the file size" };
  try {
    const text = new TextDecoder().decode(bytes.subarray(20, 20 + chunkLength));
    return { json: JSON.parse(text) as Record<string, unknown> };
  } catch {
    return { error: "GLB JSON chunk is not valid JSON" };
  }
}

function validateGltfContent(
  descriptor: AssetDescriptor,
  fs: AssetFileSystem,
  issues: AssetValidationIssue[],
): void {
  if (!descriptor.url) return;
  const path = fs.publicPath(descriptor.url);
  let json: Record<string, unknown> | null = null;
  if (extensionOf(descriptor.url) === ".glb") {
    const parsed = parseGlb(fs.readBinary(path));
    if ("error" in parsed) {
      issues.push({
        severity: "error",
        code: "glb.invalid",
        worldId: descriptor.worldId,
        assetId: descriptor.id,
        message: `${basename(descriptor.url)}: ${parsed.error}.`,
      });
      return;
    }
    json = parsed.json;
  } else {
    try {
      json = JSON.parse(fs.readText(path)) as Record<string, unknown>;
    } catch {
      issues.push({
        severity: "error",
        code: "gltf.invalid",
        worldId: descriptor.worldId,
        assetId: descriptor.id,
        message: `${basename(descriptor.url)}: GLTF JSON does not parse.`,
      });
      return;
    }
  }
  if (!json) return;

  const meshes = Array.isArray(json.meshes) ? (json.meshes as Array<Record<string, unknown>>) : [];
  if (meshes.length === 0) {
    issues.push({
      severity: "error",
      code: "glb.mesh.missing",
      worldId: descriptor.worldId,
      assetId: descriptor.id,
      message: `${basename(descriptor.url)}: GLB has no meshes.`,
    });
  }
  const materials = Array.isArray(json.materials) ? json.materials : [];
  for (const [meshIndex, mesh] of meshes.entries()) {
    const primitives = Array.isArray(mesh.primitives) ? (mesh.primitives as Array<Record<string, unknown>>) : [];
    if (primitives.length === 0) {
      issues.push({
        severity: "error",
        code: "glb.primitive.missing",
        worldId: descriptor.worldId,
        assetId: descriptor.id,
        message: `${basename(descriptor.url)}: mesh ${meshIndex} has no primitives.`,
      });
    }
    for (const [primitiveIndex, primitive] of primitives.entries()) {
      if (primitive.material === undefined) continue;
      if (typeof primitive.material !== "number" || primitive.material < 0 || primitive.material >= materials.length) {
        issues.push({
          severity: "error",
          code: "glb.material.invalid",
          worldId: descriptor.worldId,
          assetId: descriptor.id,
          message: `${basename(descriptor.url)}: mesh ${meshIndex} primitive ${primitiveIndex} references material ${String(primitive.material)}, but the file has ${materials.length}.`,
        });
      }
    }
  }

  const external: string[] = [];
  for (const buffer of (Array.isArray(json.buffers) ? json.buffers : []) as Array<Record<string, unknown>>) {
    if (typeof buffer.uri === "string") external.push(buffer.uri);
  }
  for (const image of (Array.isArray(json.images) ? json.images : []) as Array<Record<string, unknown>>) {
    if (typeof image.uri === "string") external.push(image.uri);
  }
  for (const reference of external) {
    const sibling = resolveSibling(descriptor.url, reference);
    if (!sibling) continue;
    if (!fs.exists(fs.publicPath(sibling))) {
      issues.push({
        severity: "error",
        code: "glb.external.missing",
        worldId: descriptor.worldId,
        assetId: descriptor.id,
        message: `${basename(descriptor.url)}: external file "${reference}" is missing.`,
      });
    }
  }
}

export function validateAssets(
  descriptors: readonly AssetDescriptor[],
  fs: AssetFileSystem,
): AssetValidationReport {
  const issues: AssetValidationIssue[] = [];
  const seenIds = new Map<string, AssetDescriptor>();
  const seenUrls = new Map<string, AssetDescriptor>();
  let glbChecked = 0;
  let textureChecked = 0;
  let bytes = 0;

  for (const descriptor of descriptors) {
    const worldId = descriptor.worldId;
    if (!descriptor.id) {
      issues.push({ severity: "error", code: "asset.id.missing", worldId, message: "Asset has no id." });
      continue;
    }
    const previousId = seenIds.get(descriptor.id);
    if (previousId) {
      issues.push({
        severity: "error",
        code: "asset.id.duplicate",
        worldId,
        assetId: descriptor.id,
        message: `Id "${descriptor.id}" is used by both ${previousId.worldId}/${previousId.url ?? "procedural"} and ${worldId}/${descriptor.url ?? "procedural"}.`,
      });
    } else {
      seenIds.set(descriptor.id, descriptor);
    }

    if (descriptor.kind === "procedural") continue;
    if (!descriptor.url) {
      issues.push({
        severity: "error",
        code: "asset.url.missing",
        worldId,
        assetId: descriptor.id,
        message: `Asset of kind "${descriptor.kind}" has no URL.`,
      });
      continue;
    }
    if (!descriptor.url.startsWith("/")) {
      issues.push({
        severity: "error",
        code: "asset.url.relative",
        worldId,
        assetId: descriptor.id,
        message: `URL "${descriptor.url}" must start with "/" so it resolves from public/.`,
      });
    }

    const extension = extensionOf(descriptor.url);
    if (!KIND_EXTENSIONS[descriptor.kind].includes(extension)) {
      issues.push({
        severity: "error",
        code: "asset.extension.mismatch",
        worldId,
        assetId: descriptor.id,
        message: `Kind "${descriptor.kind}" does not accept "${extension || "(none)"}": ${descriptor.url}.`,
      });
    }

    if (descriptor.scope === "world") {
      // Case folders use zero-padded names; enforce only when the file sits in a
      // case folder, so shared /textures and /hdri art is not rejected.
      const match = /\/case(\d{2})\//.exec(descriptor.url.toLowerCase());
      if (match && `case-${match[1]}` !== worldId) {
        issues.push({
          severity: "error",
          code: "asset.owner.folder-mismatch",
          worldId,
          assetId: descriptor.id,
          message: `Asset is in case-${match[1]} but is registered to ${worldId}.`,
        });
      }
    }

    const urlKey = `${descriptor.worldId}|${descriptor.url}`;
    const previousUrl = seenUrls.get(urlKey);
    if (previousUrl && previousUrl.id !== descriptor.id) {
      issues.push({
        severity: "error",
        code: "asset.url.duplicate",
        worldId,
        assetId: descriptor.id,
        message: `URL "${descriptor.url}" is registered by "${previousUrl.id}" and "${descriptor.id}".`,
      });
    } else {
      seenUrls.set(urlKey, descriptor);
    }

    const path = fs.publicPath(descriptor.url);
    if (!fs.exists(path)) {
      issues.push({
        severity: "error",
        code: "asset.file.missing",
        worldId,
        assetId: descriptor.id,
        message: `Missing file public${descriptor.url}.`,
      });
      continue;
    }
    const size = fs.size(path);
    bytes += descriptor.bytes ?? size;
    if (size <= 0) {
      issues.push({
        severity: "error",
        code: "asset.file.empty",
        worldId,
        assetId: descriptor.id,
        message: `Empty file public${descriptor.url}.`,
      });
      continue;
    }
    if (descriptor.kind === "gltf") {
      validateGltfContent(descriptor, fs, issues);
      glbChecked += 1;
    } else {
      textureChecked += 1;
    }
  }

  // LOD ladders: every instanced set must have high, mid and far.
  const ladders = new Map<string, Set<string>>();
  for (const descriptor of descriptors) {
    if (!descriptor.lod || !descriptor.derivedFrom) continue;
    const key = `${descriptor.worldId}|${descriptor.derivedFrom}`;
    const tiers = ladders.get(key) ?? new Set<string>();
    tiers.add(descriptor.lod);
    ladders.set(key, tiers);
  }
  for (const [key, tiers] of ladders) {
    for (const tier of ["high", "mid", "far"]) {
      if (!tiers.has(tier)) {
        issues.push({
          severity: "error",
          code: "asset.lod.incomplete",
          worldId: key.split("|")[0],
          message: `LOD ladder "${key.split("|")[1]}" is missing the ${tier} tier.`,
        });
      }
    }
  }

  const errors = issues.filter((issue) => issue.severity === "error").length;
  return {
    checked: descriptors.length,
    glbChecked,
    textureChecked,
    bytes,
    issues,
    errors,
    warnings: issues.length - errors,
  };
}

export interface WorldValidationInput {
  definition: WorldDefinition;
  assets: readonly AssetDescriptor[];
}

export function validateWorld(
  { definition, assets }: WorldValidationInput,
  fs: AssetFileSystem,
): { definitionIssues: WorldDefinitionIssue[]; assetReport: AssetValidationReport } {
  const definitionIssues = validateWorldDefinition(definition);
  const declaredIds = new Set(assets.map((asset) => asset.id));
  for (const id of definition.assets) {
    if (!declaredIds.has(id)) {
      definitionIssues.push({
        severity: "error",
        code: "world.asset.undeclared",
        path: "assets",
        message: `World references asset "${id}", but the manifest does not declare it.`,
      });
    }
  }
  const assetReport = validateAssets(assets, fs);
  return { definitionIssues, assetReport };
}

export function formatValidationReport(
  report: AssetValidationReport,
  worlds: readonly { definition: WorldDefinition; definitionIssues: readonly WorldDefinitionIssue[] }[] = [],
): string {
  const lines: string[] = [];
  lines.push(
    `Checked ${report.checked} assets (${report.glbChecked} GLB/GLTF, ${report.textureChecked} textures), ${(report.bytes / (1024 * 1024)).toFixed(1)} MiB.`,
  );
  for (const world of worlds) {
    lines.push(formatWorldIssues(world.definition.identity.id, world.definitionIssues));
  }
  if (report.issues.length === 0 && worlds.every((world) => world.definitionIssues.length === 0)) {
    lines.push("No asset or world issues.");
  }
  for (const issue of report.issues) {
    lines.push(
      `[${issue.severity}] ${issue.worldId}${issue.assetId ? ` ${issue.assetId}` : ""} ${issue.code}: ${issue.message}`,
    );
  }
  lines.push(`${report.errors} error(s), ${report.warnings} warning(s).`);
  return lines.join("\n");
}
