/**
 * Pure-Node.js 2D Dish Photo -> Real glTF 2.0 Binary (.glb) 3D Tabletop AR Frame Generator
 * Inspired by AR Code's "AR Frame" feature: converts any uploaded JPG/PNG dish photo
 * into a true-scale 1:1 (20 cm x 20 cm) luxury gold-bezel tabletop easel standee
 * that opens natively in iOS AR Quick Look & Android Scene Viewer / WebXR!
 */

function pad4(buf, padByte = 0x00) {
  const rem = buf.length % 4;
  if (rem === 0) return buf;
  return Buffer.concat([buf, Buffer.alloc(4 - rem, padByte)]);
}

function makeBoxGeometry(cx, cy, cz, wx, hy, dz) {
  const hx = wx / 2, hh = hy / 2, hd = dz / 2;
  const x0 = cx - hx, x1 = cx + hx;
  const y0 = cy - hh, y1 = cy + hh;
  const z0 = cz - hd, z1 = cz + hd;

  // 6 faces * 4 verts = 24 verts
  const positions = [
    // Front (+Z)
    x0, y0, z1,  x1, y0, z1,  x1, y1, z1,  x0, y1, z1,
    // Back (-Z)
    x1, y0, z0,  x0, y0, z0,  x0, y1, z0,  x1, y1, z0,
    // Top (+Y)
    x0, y1, z1,  x1, y1, z1,  x1, y1, z0,  x0, y1, z0,
    // Bottom (-Y)
    x0, y0, z0,  x1, y0, z0,  x1, y0, z1,  x0, y0, z1,
    // Right (+X)
    x1, y0, z1,  x1, y0, z0,  x1, y1, z0,  x1, y1, z1,
    // Left (-X)
    x0, y0, z0,  x0, y0, z1,  x0, y1, z1,  x0, y1, z0
  ];

  const normals = [
     0,  0,  1,   0,  0,  1,   0,  0,  1,   0,  0,  1,
     0,  0, -1,   0,  0, -1,   0,  0, -1,   0,  0, -1,
     0,  1,  0,   0,  1,  0,   0,  1,  0,   0,  1,  0,
     0, -1,  0,   0, -1,  0,   0, -1,  0,   0, -1,  0,
     1,  0,  0,   1,  0,  0,   1,  0,  0,   1,  0,  0,
    -1,  0,  0,  -1,  0,  0,  -1,  0,  0,  -1,  0,  0
  ];

  const indices = [];
  for (let f = 0; f < 6; f++) {
    const b = f * 4;
    indices.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }

  return { positions, normals, indices };
}

function boundsOf(positions) {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < positions.length; i += 3) {
    for (let k = 0; k < 3; k++) {
      const v = positions[i + k];
      if (v < min[k]) min[k] = v;
      if (v > max[k]) max[k] = v;
    }
  }
  return { min, max };
}

function createPhotoArFrameGlb(imageBuffer, mimeType = "image/jpeg") {
  const safeMime = mimeType === "image/png" ? "image/png" : "image/jpeg";

  // 1) Front textured photo canvas quad (18cm x 18cm, elevated above base at y=0.02..0.20)
  const photoPos = new Float32Array([
    -0.09, 0.024, 0.008,
     0.09, 0.024, 0.008,
     0.09, 0.204, 0.008,
    -0.09, 0.204, 0.008
  ]);
  const photoNorm = new Float32Array([
    0, 0, 1,
    0, 0, 1,
    0, 0, 1,
    0, 0, 1
  ]);
  // glTF UV origin is top-left (0,0) -> bottom-left (0,1)
  const photoUv = new Float32Array([
    0, 1,
    1, 1,
    1, 0,
    0, 0
  ]);
  const photoIdx = new Uint16Array([0, 1, 2, 0, 2, 3]);

  // 2) Obsidian Backing Slate Frame (20cm x 20cm x 1.2cm)
  const frameBox = makeBoxGeometry(0, 0.114, 0.0, 0.202, 0.202, 0.012);
  const framePos  = new Float32Array(frameBox.positions);
  const frameNorm = new Float32Array(frameBox.normals);
  const frameIdx  = new Uint16Array(frameBox.indices);

  // 3) Weighted Burnished-Gold Pedestal Stand Base resting flush at y = 0
  const baseBox = makeBoxGeometry(0, 0.007, 0.0, 0.214, 0.014, 0.072);
  const basePos  = new Float32Array(baseBox.positions);
  const baseNorm = new Float32Array(baseBox.normals);
  const baseIdx  = new Uint16Array(baseBox.indices);

  // Pack all binary chunks cleanly with 4-byte alignment
  const chunks = [];
  const bufferViews = [];
  let offset = 0;

  function appendView(rawBuf, target) {
    const padded = pad4(rawBuf, 0x00);
    const bv = { buffer: 0, byteOffset: offset, byteLength: rawBuf.length };
    if (target) bv.target = target;
    bufferViews.push(bv);
    chunks.push(padded);
    offset += padded.length;
    return bufferViews.length - 1;
  }

  const bvPhotoPos  = appendView(Buffer.from(photoPos.buffer), 34962);
  const bvPhotoNorm = appendView(Buffer.from(photoNorm.buffer), 34962);
  const bvPhotoUv   = appendView(Buffer.from(photoUv.buffer), 34962);
  const bvPhotoIdx  = appendView(Buffer.from(photoIdx.buffer), 34963);

  const bvFramePos  = appendView(Buffer.from(framePos.buffer), 34962);
  const bvFrameNorm = appendView(Buffer.from(frameNorm.buffer), 34962);
  const bvFrameIdx  = appendView(Buffer.from(frameIdx.buffer), 34963);

  const bvBasePos   = appendView(Buffer.from(basePos.buffer), 34962);
  const bvBaseNorm  = appendView(Buffer.from(baseNorm.buffer), 34962);
  const bvBaseIdx   = appendView(Buffer.from(baseIdx.buffer), 34963);

  const bvImage     = appendView(Buffer.from(imageBuffer), null);

  const binBody = Buffer.concat(chunks);

  const pb = boundsOf(photoPos);
  const fb = boundsOf(framePos);
  const bb = boundsOf(basePos);

  const gltf = {
    asset: { version: "2.0", generator: "VistaQR AR Photo Frame Engine" },
    scene: 0,
    scenes: [{ nodes: [0, 1, 2] }],
    nodes: [
      { name: "PhotoCanvas", mesh: 0 },
      { name: "ObsidianFrame", mesh: 1 },
      { name: "GoldBase", mesh: 2 }
    ],
    materials: [
      {
        name: "DishPhotoMaterial",
        doubleSided: true,
        pbrMetallicRoughness: {
          baseColorTexture: { index: 0 },
          metallicFactor: 0.0,
          roughnessFactor: 0.35
        }
      },
      {
        name: "ObsidianSlate",
        pbrMetallicRoughness: {
          baseColorFactor: [0.08, 0.10, 0.14, 1.0],
          metallicFactor: 0.15,
          roughnessFactor: 0.42
        }
      },
      {
        name: "SaffronGold",
        pbrMetallicRoughness: {
          baseColorFactor: [0.84, 0.64, 0.29, 1.0],
          metallicFactor: 0.85,
          roughnessFactor: 0.26
        }
      }
    ],
    textures: [{ sampler: 0, source: 0 }],
    samplers: [{ magFilter: 9729, minFilter: 9987, wrapS: 33071, wrapT: 33071 }],
    images: [{ bufferView: bvImage, mimeType: safeMime }],
    meshes: [
      {
        name: "PhotoMesh",
        primitives: [{
          attributes: { POSITION: 0, NORMAL: 1, TEXCOORD_0: 2 },
          indices: 3,
          material: 0
        }]
      },
      {
        name: "FrameMesh",
        primitives: [{
          attributes: { POSITION: 4, NORMAL: 5 },
          indices: 6,
          material: 1
        }]
      },
      {
        name: "BaseMesh",
        primitives: [{
          attributes: { POSITION: 7, NORMAL: 8 },
          indices: 9,
          material: 2
        }]
      }
    ],
    accessors: [
      { bufferView: bvPhotoPos,  componentType: 5126, count: 4,  type: "VEC3", min: pb.min, max: pb.max },
      { bufferView: bvPhotoNorm, componentType: 5126, count: 4,  type: "VEC3" },
      { bufferView: bvPhotoUv,   componentType: 5126, count: 4,  type: "VEC2" },
      { bufferView: bvPhotoIdx,  componentType: 5123, count: 6,  type: "SCALAR" },

      { bufferView: bvFramePos,  componentType: 5126, count: 24, type: "VEC3", min: fb.min, max: fb.max },
      { bufferView: bvFrameNorm, componentType: 5126, count: 24, type: "VEC3" },
      { bufferView: bvFrameIdx,  componentType: 5123, count: 36, type: "SCALAR" },

      { bufferView: bvBasePos,   componentType: 5126, count: 24, type: "VEC3", min: bb.min, max: bb.max },
      { bufferView: bvBaseNorm,  componentType: 5126, count: 24, type: "VEC3" },
      { bufferView: bvBaseIdx,   componentType: 5123, count: 36, type: "SCALAR" }
    ],
    bufferViews,
    buffers: [{ byteLength: binBody.length }]
  };

  const jsonChunk = pad4(Buffer.from(JSON.stringify(gltf), "utf8"), 0x20);
  const binChunk  = pad4(binBody, 0x00);

  const totalLen = 12 + 8 + jsonChunk.length + 8 + binChunk.length;
  const header = Buffer.alloc(12);
  header.writeUInt32LE(0x46546C67, 0); // "glTF"
  header.writeUInt32LE(2, 4);          // version 2
  header.writeUInt32LE(totalLen, 8);

  const jsonHdr = Buffer.alloc(8);
  jsonHdr.writeUInt32LE(jsonChunk.length, 0);
  jsonHdr.writeUInt32LE(0x4E4F534A, 4); // "JSON"

  const binHdr = Buffer.alloc(8);
  binHdr.writeUInt32LE(binChunk.length, 0);
  binHdr.writeUInt32LE(0x004E4942, 4); // "BIN\0"

  return Buffer.concat([header, jsonHdr, jsonChunk, binHdr, binChunk]);
}

module.exports = { createPhotoArFrameGlb };
