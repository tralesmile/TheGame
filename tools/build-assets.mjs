// Turns the raw CC0 KayKit packs into three small, mobile-friendly GLBs.
//   node tools/build-assets.mjs <folder containing the cloned KayKit repos>
// Characters: every skinned part + hat + cape is baked into ONE skinned mesh (1 draw call per unit).
// World: every building/tile/prop shares one texture, so the whole nation renders from one material.
import { NodeIO, Document } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTTextureWebP } from '@gltf-transform/extensions';
import { mergeDocuments, prune, dedup, unpartition, textureCompress, meshopt, resample, flatten, join } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';

const SRC = process.argv[2], OUT = path.resolve('public/models');
await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const ADV = `${SRC}/KayKit-Character-Pack-Adventures-1.0/addons/kaykit_character_pack_adventures/`;
const SKE = `${SRC}/KayKit-Character-Pack-Skeletons-1.0/addons/kaykit_character_pack_skeletons/`;
const HEX = `${SRC}/KayKit-Medieval-Hexagon-Pack-1.0/addons/kaykit_medieval_hexagon_pack/Assets/gltf/`;

const COMMON = ['1H_Melee_Attack_Chop','1H_Melee_Attack_Slice_Diagonal','2H_Melee_Attack_Chop','2H_Melee_Attack_Spin','2H_Ranged_Shoot','1H_Ranged_Shoot','Spellcast_Shoot','Spellcast_Raise','Dualwield_Melee_Attack_Slice','Cheer','Walking_A','Running_A','Throw'];
const KEEP_ADV = [...COMMON,'Idle','Death_A','Interact','Block','Sit_Floor_Idle','2H_Melee_Idle'];
const KEEP_SKE = [...COMMON,'Idle_Combat','Death_C_Skeletons','Spawn_Ground_Skeletons','Walking_D_Skeletons','Running_C','Spellcast_Summon','Taunt'];

const mul = (m, v, w) => [m[0]*v[0]+m[4]*v[1]+m[8]*v[2]+m[12]*w, m[1]*v[0]+m[5]*v[1]+m[9]*v[2]+m[13]*w, m[2]*v[0]+m[6]*v[1]+m[10]*v[2]+m[14]*w];

function bakeCharacter(doc, keepAnims) {
  const root = doc.getRoot(), scene = root.listScenes()[0], buffer = root.listBuffers()[0];
  for (const a of root.listAnimations()) if (!keepAnims?.includes(a.getName())) { a.listSamplers().forEach(s => s.dispose()); a.listChannels().forEach(c => c.dispose()); a.dispose(); }
  for (const a of root.listAnimations()) for (const c of a.listChannels()) // IK helpers and scale tracks do nothing at runtime
    if (/IK|control/.test(c.getTargetNode()?.getName() || '') || c.getTargetPath() === 'scale') { const s = c.getSampler(); c.dispose(); s.dispose(); }
  const nodes = root.listNodes(), skinned = nodes.filter(n => n.getMesh() && n.getSkin());
  const skin = skinned[0].getSkin(), joints = skin.listJoints();
  const P = [], N = [], U = [], J = [], W = [], I = []; let base = 0;
  const push = (prim, xf, joint) => {
    const g = s => prim.getAttribute(s), pos = g('POSITION'), nor = g('NORMAL'), uv = g('TEXCOORD_0'), jo = g('JOINTS_0'), we = g('WEIGHTS_0');
    for (let i = 0; i < pos.getCount(); i++) {
      let p = pos.getElement(i, []), n = nor.getElement(i, []);
      if (xf) { p = mul(xf, p, 1); n = mul(xf, n, 0); const l = Math.hypot(...n) || 1; n = n.map(x => x / l); }
      P.push(...p); N.push(...n); U.push(...uv.getElement(i, []));
      if (joint !== undefined) { J.push(joint, 0, 0, 0); W.push(1, 0, 0, 0); } else { J.push(...jo.getElement(i, [])); W.push(...we.getElement(i, [])); }
    }
    const idx = prim.getIndices(); for (let i = 0; i < idx.getCount(); i++) I.push(base + idx.getScalar(i));
    base += pos.getCount();
  };
  const mat = skinned[0].getMesh().listPrimitives()[0].getMaterial();
  for (const n of skinned) for (const p of n.getMesh().listPrimitives()) push(p);
  for (const n of nodes) {
    if (!n.getMesh() || n.getSkin()) continue;
    const parent = n.getParentNode();
    if (/handslot/.test(parent?.getName() || '')) continue; // weapons stay switchable
    const ji = joints.indexOf(parent); if (ji < 0) { console.warn('no joint for', n.getName()); continue; }
    for (const p of n.getMesh().listPrimitives()) push(p, n.getWorldMatrix(), ji);
    n.dispose();
  }
  const acc = (type, arr) => doc.createAccessor().setType(type).setArray(arr).setBuffer(buffer);
  const prim = doc.createPrimitive().setMaterial(mat).setIndices(acc('SCALAR', new Uint16Array(I)))
    .setAttribute('POSITION', acc('VEC3', new Float32Array(P))).setAttribute('NORMAL', acc('VEC3', new Float32Array(N)))
    .setAttribute('TEXCOORD_0', acc('VEC2', new Float32Array(U))).setAttribute('JOINTS_0', acc('VEC4', new Uint8Array(J))).setAttribute('WEIGHTS_0', acc('VEC4', new Float32Array(W)));
  const host = skinned[0], hostParent = host.getParentNode();
  const body = doc.createNode('Body').setMesh(doc.createMesh('Body').addPrimitive(prim)).setSkin(skin);
  (hostParent || scene).addChild(body);
  skinned.forEach(n => n.dispose());
  return base;
}

const slim = async (doc, size) => doc.transform(resample(), prune({ keepLeaves: true }), dedup(), unpartition(),
  textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [size, size], quality: 88 }), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));

fs.mkdirSync(OUT, { recursive: true });
const write = async (doc, name) => { await io.write(`${OUT}/${name}.glb`, doc); console.log(name, (fs.statSync(`${OUT}/${name}.glb`).size / 1024 | 0) + ' KB'); };

for (const [dir, list, keep] of [[ADV, ['Knight','Barbarian','Mage','Rogue','Rogue_Hooded'], KEEP_ADV], [SKE, ['Skeleton_Warrior','Skeleton_Minion','Skeleton_Rogue','Skeleton_Mage'], KEEP_SKE]])
  for (const [i, n] of list.entries()) {
    const doc = await io.read(`${dir}Characters/gltf/${n}.glb`);
    const verts = bakeCharacter(doc, i === 0 ? keep : null); // first of each family carries the shared animation set
    await slim(doc, 512); console.log(n, verts, 'verts'); await write(doc, n.toLowerCase());
  }

// skeleton weapons
const merge = async (files, name, size) => {
  const doc = new Document(); doc.createBuffer(); const scene = doc.createScene('s');
  for (const f of files) {
    const d = await io.read(f), nm = path.basename(f, '.gltf');
    d.getRoot().listAnimations().forEach(a => a.dispose());
    mergeDocuments(doc, d);
    const s = doc.getRoot().listScenes().at(-1), holder = doc.createNode(nm);
    s.listChildren().forEach(c => { s.removeChild(c); holder.addChild(c); }); if (s !== scene) s.dispose(); scene.addChild(holder);
  }
  await doc.transform(prune({ keepLeaves: true }), dedup(), unpartition(), textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [size, size], quality: 92 }), meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 14 }));
  await write(doc, name);
};
await merge(['Axe','Blade','Crossbow','Staff','Shield_Large_A','Shield_Small_A','Arrow'].map(n => `${SKE}Assets/gltf/Skeleton_${n}.gltf`), 'bones', 256);
const B = ['archeryrange','barracks','blacksmith','castle','church','home_A','home_B','lumbermill','market','mine','tavern','tower_A','tower_B','tower_base','tower_catapult','watermill','well','windmill'];
const w = [];
for (const c of ['blue','green','red','yellow']) for (const b of B) w.push(`buildings/${c}/building_${b}_${c}`);
w.push(...['bridge_A','destroyed','dirt','grain','scaffolding','stage_A','stage_B','stage_C'].map(n => `buildings/neutral/building_${n}`), ...['fence_stone_straight','fence_wood_straight','projectile_catapult','wall_straight','wall_straight_gate','wall_corner_A_outside'].map(n => `buildings/neutral/${n}`));
w.push(...['cloud_big','cloud_small','hill_single_A','hills_A','hills_A_trees','hills_B','hills_C_trees','mountain_A','mountain_A_grass','mountain_B','mountain_B_grass_trees','mountain_C','mountain_C_grass','rock_single_A','rock_single_B','rock_single_C','rock_single_D','rock_single_E','tree_single_A','tree_single_B','tree_single_A_cut','trees_A_large','trees_A_medium','trees_A_small','trees_B_large','trees_B_medium','trees_A_cut'].map(n => `decoration/nature/${n}`));
w.push(...['barrel','bucket_arrows','crate_A_big','crate_B_small','crate_open','crate_long_A','flag_blue','flag_green','flag_red','flag_yellow','ladder','pallet','resource_lumber','resource_stone','sack','target','tent','weaponrack','wheelbarrow'].map(n => `decoration/props/${n}`), 'tiles/base/hex_grass', 'tiles/base/hex_water');
await merge(w.map(f => `${HEX}${f}.gltf`), 'world', 1024);
