import * as THREE from 'three';
import {
  AssetMaterialFinish,
  BouquetFlowerType,
  GeneratedDecorAssetSpec,
  LatheProfilePoint,
} from '../types';
import {
  createArchedGrassBladeGeometry,
  createCosmosInvolucreGroup,
  createCosmosPetalGeometry,
  createMergedCosmosInvolucreGeometry,
  createPinnatePoppyLeafGeometry,
  createSculptedPoppyPetalGeometry,
  createSeedPodGeometry,
  createSeedPodReceptacle,
  createSharedReceptacleGeometries,
} from './botanical3DFactory';

function sanitizeColorHex(hex: string | undefined, fallback: number): number {
  if (!hex) return fallback;
  const cleaned = hex.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    return parseInt(cleaned, 16);
  }
  return fallback;
}

function createMaterialForFinish(
  finish: AssetMaterialFinish,
  colorHex: number,
  isSoftwareGl: boolean
): THREE.Material {
  switch (finish) {
    case 'glass':
      return new THREE.MeshPhysicalMaterial({
        color: colorHex,
        metalness: 0.0,
        roughness: 0.06,
        transmission: isSoftwareGl ? 0 : 0.88,
        transparent: true,
        opacity: isSoftwareGl ? 0.42 : 1.0,
        ior: 1.52,
        thickness: 0.14,
        clearcoat: 1.0,
        depthWrite: isSoftwareGl ? false : true,
      });
    case 'brushed_metal':
      return new THREE.MeshPhysicalMaterial({
        color: colorHex,
        metalness: 0.92,
        roughness: 0.22,
        anisotropy: 0.78,
        clearcoat: 0.2,
      });
    case 'ceramic':
      return new THREE.MeshPhysicalMaterial({
        color: colorHex,
        metalness: 0.04,
        roughness: 0.28,
        clearcoat: 0.55,
        clearcoatRoughness: 0.22,
      });
    case 'matte_stone':
      return new THREE.MeshStandardMaterial({
        color: colorHex,
        metalness: 0.02,
        roughness: 0.86,
      });
    case 'wood':
      return new THREE.MeshStandardMaterial({
        color: colorHex,
        metalness: 0.02,
        roughness: 0.72,
      });
    case 'fabric':
      return new THREE.MeshPhysicalMaterial({
        color: colorHex,
        metalness: 0.0,
        roughness: 0.92,
        sheen: 0.78,
        sheenRoughness: 0.7,
        sheenColor: new THREE.Color(0xffffff),
      });
    default:
      return new THREE.MeshStandardMaterial({
        color: colorHex,
        roughness: 0.45,
        metalness: 0.05,
      });
  }
}

function buildSanitizedProfile(
  points: LatheProfilePoint[],
  widthMeters: number,
  heightMeters: number
): THREE.Vector2[] {
  const safeW = Math.max(0.02, widthMeters || 0.2);
  const safeH = Math.max(0.02, heightMeters || 0.26);

  const sorted = [
    ...(points?.length >= 4
      ? points
      : [
          { r: 0.24, y: 0 },
          { r: 0.36, y: 0.25 },
          { r: 0.42, y: 0.55 },
          { r: 0.26, y: 0.82 },
          { r: 0.31, y: 1.0 },
        ]),
  ].sort((a, b) => a.y - b.y);

  const vectors: THREE.Vector2[] = [];
  vectors.push(new THREE.Vector2(0, 0));

  for (let i = 0; i < sorted.length; i++) {
    const pt = sorted[i];
    const r = THREE.MathUtils.clamp(pt.r, 0.02, 0.5) * safeW * 2;
    const y = THREE.MathUtils.clamp(pt.y, 0, 1) * safeH;
    vectors.push(new THREE.Vector2(r, y));
  }

  const topPt = sorted[sorted.length - 1];
  const topR = THREE.MathUtils.clamp(topPt.r, 0.03, 0.5) * safeW * 2;
  vectors.push(new THREE.Vector2(Math.max(0.01, topR - 0.012), safeH));
  vectors.push(new THREE.Vector2(Math.max(0.008, topR * 0.65), safeH * 0.72));
  vectors.push(new THREE.Vector2(0, safeH * 0.7));

  return vectors;
}

function buildFlowerHead(
  species: BouquetFlowerType,
  bloomHex: number,
  isFake: boolean,
  shared: {
    outerPetalGeo: THREE.BufferGeometry;
    innerPetalGeo: THREE.BufferGeometry;
    cosmosPetalGeo: THREE.BufferGeometry;
    cosmosInvolucreGeo: THREE.BufferGeometry;
    podGeo: THREE.BufferGeometry;
    receptacleGeos: ReturnType<typeof createSharedReceptacleGeometries>;
    podMat: THREE.Material;
    crownMat: THREE.Material;
    antherGeo: THREE.BufferGeometry;
    antherMat: THREE.Material;
    filMat: THREE.Material;
    discMat: THREE.Material;
    bractMat: THREE.Material;
  }
): THREE.Group {
  const head = new THREE.Group();

  // Real botanical petals have velvety matte micro-crepe; fake/faux silk petals have crisper satin sheen
  const petalMat = new THREE.MeshPhysicalMaterial({
    color: bloomHex,
    roughness: isFake ? 0.33 : 0.54,
    metalness: isFake ? 0.04 : 0.0,
    sheen: isFake ? 0.55 : 0.92,
    sheenRoughness: isFake ? 0.28 : 0.5,
    sheenColor: new THREE.Color(isFake ? 0xffffff : 0xffd2c4),
    clearcoat: isFake ? 0.16 : 0.04,
    clearcoatRoughness: 0.35,
    side: THREE.DoubleSide,
  });

  if (species === 'poppy') {
    const receptacle = createSeedPodReceptacle(
      shared.podGeo,
      shared.podMat,
      shared.crownMat,
      shared.antherGeo,
      shared.antherMat,
      shared.filMat,
      shared.receptacleGeos
    );
    receptacle.scale.setScalar(0.68);
    head.add(receptacle);

    for (let p = 0; p < 6; p++) {
      const isInner = p >= 3;
      const pAngle = ((p % 3) / 3) * Math.PI * 2 + (isInner ? Math.PI / 3 : 0);
      const petal = new THREE.Mesh(isInner ? shared.innerPetalGeo : shared.outerPetalGeo, petalMat);
      petal.position.set(Math.sin(pAngle) * 0.008, 0.006, Math.cos(pAngle) * 0.008);
      petal.rotation.set(isInner ? 0.65 : 1.0, pAngle, 0, 'YXZ');
      petal.castShadow = true;
      head.add(petal);
    }
  } else if (species === 'rose') {
    const coreGeo = new THREE.ConeGeometry(0.015, 0.032, 8);
    coreGeo.translate(0, 0.018, 0);
    const core = new THREE.Mesh(coreGeo, petalMat);
    head.add(core);

    const rings = [
      { count: 4, radius: 0.011, tilt: 0.38, scale: 0.42 },
      { count: 5, radius: 0.017, tilt: 0.66, scale: 0.54 },
      { count: 6, radius: 0.022, tilt: 0.96, scale: 0.64 },
    ];
    rings.forEach((ring, rIdx) => {
      for (let i = 0; i < ring.count; i++) {
        const a = (i / ring.count) * Math.PI * 2 + rIdx * 0.45;
        const pMesh = new THREE.Mesh(shared.innerPetalGeo, petalMat);
        pMesh.scale.setScalar(ring.scale);
        pMesh.position.set(Math.sin(a) * ring.radius, 0.006, Math.cos(a) * ring.radius);
        pMesh.rotation.set(ring.tilt, a, 0, 'YXZ');
        pMesh.castShadow = rIdx === 2;
        head.add(pMesh);
      }
    });
  } else if (species === 'ranunculus') {
    const centerOrbGeo = new THREE.SphereGeometry(0.014, 10, 8);
    centerOrbGeo.translate(0, 0.016, 0);
    head.add(new THREE.Mesh(centerOrbGeo, petalMat));

    for (let ring = 0; ring < 3; ring++) {
      const cnt = 5 + ring * 2;
      const rad = 0.01 + ring * 0.006;
      const tilt = 0.32 + ring * 0.28;
      for (let i = 0; i < cnt; i++) {
        const a = (i / cnt) * Math.PI * 2 + ring * 0.3;
        const pMesh = new THREE.Mesh(shared.innerPetalGeo, petalMat);
        pMesh.scale.setScalar(0.38 + ring * 0.11);
        pMesh.position.set(Math.sin(a) * rad, 0.005, Math.cos(a) * rad);
        pMesh.rotation.set(tilt, a, 0, 'YXZ');
        head.add(pMesh);
      }
    }
  } else if (species === 'cosmos') {
    const involucre = createCosmosInvolucreGroup(shared.bractMat, shared.cosmosInvolucreGeo);
    head.add(involucre);

    const discGeo = new THREE.CylinderGeometry(0.019, 0.014, 0.01, 14);
    discGeo.translate(0, 0.008, 0);
    head.add(new THREE.Mesh(discGeo, shared.discMat));

    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const ray = new THREE.Mesh(shared.cosmosPetalGeo, petalMat);
      ray.scale.setScalar(0.62);
      ray.position.set(Math.sin(a) * 0.013, 0.007, Math.cos(a) * 0.013);
      ray.rotation.set(1.25, a, 0, 'YXZ');
      ray.castShadow = true;
      head.add(ray);
    }
  } else {
    // Chamomile multi-floret sprig
    const florets = [
      { x: 0, y: 0.018, z: 0, s: 0.72 },
      { x: 0.022, y: 0.004, z: 0.015, s: 0.58 },
      { x: -0.02, y: 0.008, z: -0.014, s: 0.55 },
    ];
    florets.forEach((f) => {
      const fg = new THREE.Group();
      fg.position.set(f.x, f.y, f.z);
      fg.scale.setScalar(f.s);
      const discGeo = new THREE.SphereGeometry(0.015, 10, 8);
      discGeo.scale(1, 0.65, 1);
      fg.add(new THREE.Mesh(discGeo, shared.discMat));

      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        const p = new THREE.Mesh(shared.cosmosPetalGeo, petalMat);
        p.scale.set(0.42, 0.36, 0.42);
        p.position.set(Math.sin(a) * 0.011, 0.0, Math.cos(a) * 0.011);
        p.rotation.set(1.38, a, 0, 'YXZ');
        fg.add(p);
      }
      head.add(fg);
    });
  }

  return head;
}

export function buildDecorAssetGroup(
  spec: GeneratedDecorAssetSpec,
  isSoftwareGl: boolean
): THREE.Group {
  const root = new THREE.Group();
  root.userData.assetId = spec.id;

  const primaryHex = sanitizeColorHex(spec.primaryColorHex, 0xc76c4e);
  const secondaryHex = sanitizeColorHex(spec.secondaryColorHex, 0x3b3530);

  const safeW = Math.max(0.02, spec.widthMeters || 0.22);
  const safeH = Math.max(0.02, spec.heightMeters || 0.26);

  const isLinenWrapBouquet = spec.bouquetConfig?.vesselStyle === 'linen_wrap';

  // 1. Primary Vessel / Wrap Silhouette
  if (isLinenWrapBouquet) {
    // Hand-tied Belgian linen bouquet cone wrap + satin ribbon tie
    const wrapProfile = [
      new THREE.Vector2(0.022, 0),
      new THREE.Vector2(0.048, safeH * 0.22),
      new THREE.Vector2(0.036, safeH * 0.46),
      new THREE.Vector2(0.095, safeH * 0.88),
      new THREE.Vector2(0.115, safeH),
      new THREE.Vector2(0.098, safeH * 0.96),
      new THREE.Vector2(0.025, safeH * 0.44),
      new THREE.Vector2(0, safeH * 0.4),
    ];
    const wrapGeo = new THREE.LatheGeometry(wrapProfile, 28);
    wrapGeo.computeVertexNormals();
    const wrapMat = createMaterialForFinish('fabric', primaryHex, isSoftwareGl);
    const wrapMesh = new THREE.Mesh(wrapGeo, wrapMat);
    wrapMesh.castShadow = true;
    wrapMesh.receiveShadow = true;
    root.add(wrapMesh);

    const ribbonGeo = new THREE.TorusGeometry(0.039, 0.008, 10, 28);
    const ribbonMat = new THREE.MeshPhysicalMaterial({
      color: secondaryHex,
      roughness: 0.38,
      sheen: 0.85,
      sheenColor: new THREE.Color(0xffffff),
    });
    const ribbon = new THREE.Mesh(ribbonGeo, ribbonMat);
    ribbon.rotation.x = Math.PI / 2;
    ribbon.position.y = safeH * 0.46;
    root.add(ribbon);
  } else {
    const profile = buildSanitizedProfile(spec.profilePoints, safeW, safeH);
    const bodyGeo = new THREE.LatheGeometry(profile, 36);
    bodyGeo.computeVertexNormals();
    const bodyMat = createMaterialForFinish(spec.materialFinish, primaryHex, isSoftwareGl);
    const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
    bodyMesh.castShadow = true;
    bodyMesh.receiveShadow = true;
    root.add(bodyMesh);

    // Secondary Foot Base Ring
    const firstR = profile[1]?.x ?? safeW * 0.5;
    const footGeo = new THREE.CylinderGeometry(firstR * 1.02, firstR * 1.05, 0.014, 28);
    const accentMat = new THREE.MeshStandardMaterial({
      color: secondaryHex,
      roughness: spec.materialFinish === 'ceramic' ? 0.75 : 0.3,
      metalness: spec.materialFinish === 'brushed_metal' ? 0.15 : 0.4,
    });
    const footMesh = new THREE.Mesh(footGeo, accentMat);
    footMesh.position.y = 0.007;
    footMesh.castShadow = true;
    root.add(footMesh);

    // Rim Accent Collar
    const topPoint = spec.profilePoints?.[spec.profilePoints.length - 1] ?? { r: 0.28, y: 1 };
    const topRadius = THREE.MathUtils.clamp(topPoint.r, 0.04, 0.5) * safeW * 2;
    const rimGeo = new THREE.TorusGeometry(topRadius, Math.min(0.009, safeW * 0.05), 12, 32);
    const rimMesh = new THREE.Mesh(rimGeo, accentMat);
    rimMesh.rotation.x = Math.PI / 2;
    rimMesh.position.y = safeH;
    rimMesh.castShadow = true;
    root.add(rimMesh);

    // Optional Side Handles
    if (spec.hasHandles) {
      const midY = safeH * 0.58;
      const midR = Math.max(firstR, topRadius) * 0.92;
      [-1, 1].forEach((dir) => {
        const curve = new THREE.QuadraticBezierCurve3(
          new THREE.Vector3(dir * midR * 0.9, midY - safeH * 0.18, 0),
          new THREE.Vector3(dir * (midR + safeW * 0.34), midY + safeH * 0.04, 0),
          new THREE.Vector3(dir * topRadius * 0.95, safeH * 0.86, 0)
        );
        const handleGeo = new THREE.TubeGeometry(
          curve,
          16,
          Math.max(0.006, safeW * 0.04),
          10,
          false
        );
        const handleMesh = new THREE.Mesh(handleGeo, bodyMat);
        handleMesh.castShadow = true;
        root.add(handleMesh);
      });
    }
  }

  // Optional Procedural Candle Flame
  if (spec.hasCandleFlame) {
    const wickGeo = new THREE.CylinderGeometry(0.003, 0.003, 0.025, 8);
    const wickMat = new THREE.MeshStandardMaterial({ color: 0x22201d, roughness: 0.9 });
    const wick = new THREE.Mesh(wickGeo, wickMat);
    wick.position.y = safeH + 0.01;
    root.add(wick);

    const flameGeo = new THREE.ConeGeometry(0.013, 0.048, 12);
    const flameMat = new THREE.MeshBasicMaterial({ color: 0xffc86b });
    const flame = new THREE.Mesh(flameGeo, flameMat);
    flame.position.y = safeH + 0.042;
    flame.userData.isAnimatedFlame = true;
    root.add(flame);
  }

  // Sculpted Multi-Species Botanical Bouquets (Real Fresh vs. Faux Silk Florals)
  if (spec.hasFlorals || spec.bouquetConfig) {
    const cfg = spec.bouquetConfig;
    const isFake = cfg?.authenticity === 'fake';
    const stemCount = Math.max(1, Math.min(200, Math.round(cfg?.stemCount ?? 4)));
    const speciesList: BouquetFlowerType[] =
      cfg?.flowerTypes && cfg.flowerTypes.length > 0 ? cfg.flowerTypes : ['poppy'];
    const floralColors =
      spec.floralPalette && spec.floralPalette.length > 0
        ? spec.floralPalette
        : ['#C43C32', '#F3EFE6'];

    const topPoint = spec.profilePoints?.[spec.profilePoints.length - 1] ?? { r: 0.28, y: 1 };
    const topRadius = isLinenWrapBouquet
      ? 0.085
      : THREE.MathUtils.clamp(topPoint.r, 0.04, 0.5) * safeW * 2;

    const stemMat = new THREE.MeshStandardMaterial({
      color: isFake ? 0x4f5a4a : 0x3f5b35,
      roughness: isFake ? 0.52 : 0.8,
      metalness: isFake ? 0.06 : 0.0,
    });
    const leafMat = new THREE.MeshPhysicalMaterial({
      color: isFake ? 0x4b5c46 : 0x466339,
      roughness: isFake ? 0.42 : 0.68,
      sheen: isFake ? 0.35 : 0.6,
      side: THREE.DoubleSide,
    });

    const outerPetalGeo = createSculptedPoppyPetalGeometry(0.62, 0.62, 0);
    const innerPetalGeo = createSculptedPoppyPetalGeometry(0.54, 0.56, 1);
    const cosmosPetalGeo = createCosmosPetalGeometry();
    const cosmosInvolucreGeo = createMergedCosmosInvolucreGeometry();
    const podGeo = createSeedPodGeometry();
    const receptacleGeos = createSharedReceptacleGeometries();

    const shared = {
      outerPetalGeo,
      innerPetalGeo,
      cosmosPetalGeo,
      cosmosInvolucreGeo,
      podGeo,
      receptacleGeos,
      podMat: new THREE.MeshStandardMaterial({ color: 0x526544, roughness: 0.72 }),
      crownMat: new THREE.MeshStandardMaterial({ color: 0x261d19, roughness: 0.85 }),
      antherGeo: new THREE.SphereGeometry(0.0024, 6, 5),
      antherMat: new THREE.MeshStandardMaterial({ color: 0xd9a841, roughness: 0.6 }),
      filMat: new THREE.MeshStandardMaterial({ color: 0x1d1414, roughness: 0.8 }),
      discMat: new THREE.MeshStandardMaterial({ color: 0xd99b26, roughness: 0.65 }),
      bractMat: new THREE.MeshStandardMaterial({ color: 0x4b5f3d, roughness: 0.78 }),
    };

    const bouquetPivot = new THREE.Group();
    bouquetPivot.userData.isLiveBotanical = !isFake;
    root.add(bouquetPivot);

    const goldenAngle = 2.3999632;
    for (let i = 0; i < stemCount; i++) {
      const frac = stemCount > 1 ? i / (stemCount - 1) : 0.5;
      const angle = i * goldenAngle + 0.35;
      const radialFactor = i === 0 ? 0.12 : 0.42 + Math.sqrt(frac) * 0.95;
      const spread = Math.max(0.045, topRadius * 1.12) * radialFactor;
      const tipX = Math.cos(angle) * spread;
      const tipZ = Math.sin(angle) * spread;
      const archLift = (1 - radialFactor * 0.45) * 0.16;
      const tipY = safeH + 0.11 + archLift + (i % 3) * 0.032;

      // Real stems curve organically with weight; fake wired stems hold straighter architectural lines
      const ctrlOffset = isFake ? 0.28 : 0.52;
      const stemOriginY = isLinenWrapBouquet ? safeH * 0.42 : safeH * 0.65;
      const curve = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(tipX * 0.08, stemOriginY, tipZ * 0.08),
        new THREE.Vector3(tipX * ctrlOffset, safeH + 0.06, tipZ * ctrlOffset),
        new THREE.Vector3(tipX, tipY, tipZ)
      );
      const stemGeo = new THREE.TubeGeometry(curve, 12, 0.0046, 6, false);
      const stem = new THREE.Mesh(stemGeo, stemMat);
      stem.castShadow = true;
      bouquetPivot.add(stem);

      const species = speciesList[i % speciesList.length];
      const bloomHex = sanitizeColorHex(floralColors[i % floralColors.length], 0xc43c32);
      const bloomGroup = buildFlowerHead(species, bloomHex, isFake, shared);
      bloomGroup.position.set(tipX, tipY, tipZ);
      bloomGroup.lookAt(tipX * 1.35, tipY + 0.35, tipZ * 1.35);
      bloomGroup.rotateX(Math.PI * 0.32);
      const sizeJitter = isFake ? 0.96 : 0.86 + ((i * 37) % 10) * 0.028;
      bloomGroup.scale.setScalar(sizeJitter);
      bouquetPivot.add(bloomGroup);
    }

    // Optional Botanical Foliage (Pinnate Leaves & Meadow Grass Plumes)
    if (cfg?.includeFoliage) {
      const leafGeo = createPinnatePoppyLeafGeometry();
      const grassGeo = createArchedGrassBladeGeometry();
      const leafCount = Math.min(8, Math.max(4, Math.ceil(stemCount * 0.65)));
      for (let l = 0; l < leafCount; l++) {
        const la = (l / leafCount) * Math.PI * 2 + 0.25;
        const leaf = new THREE.Mesh(leafGeo, leafMat);
        leaf.position.set(Math.cos(la) * topRadius * 0.65, safeH * 0.96, Math.sin(la) * topRadius * 0.65);
        leaf.rotation.set(0.75, la, 0, 'YXZ');
        leaf.scale.setScalar(0.85);
        leaf.castShadow = true;
        bouquetPivot.add(leaf);

        if (l % 2 === 0) {
          const grass = new THREE.Mesh(grassGeo, leafMat);
          grass.position.set(Math.cos(la + 0.2) * topRadius * 0.5, safeH * 0.88, Math.sin(la + 0.2) * topRadius * 0.5);
          grass.rotation.set(0.22, la + 0.2, 0, 'YXZ');
          grass.scale.setScalar(0.55);
          bouquetPivot.add(grass);
        }
      }
    }
  }

  return root;
}

export function disposeDecorGroup(group: THREE.Group) {
  group.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const mesh = obj as THREE.Mesh;
      mesh.geometry.dispose();
      if (Array.isArray(mesh.material)) {
        mesh.material.forEach((m) => m.dispose());
      } else {
        mesh.material.dispose();
      }
    }
  });
}

