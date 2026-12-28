import { useEffect, useMemo } from 'react';
import { Environment, Lightformer, MeshReflectorMaterial } from '@react-three/drei';
import * as THREE from 'three';

export type ChamberQuality = 'low' | 'medium' | 'high';
type Biome = 'forest' | 'cyber' | 'ice' | 'lava' | 'space';

const SURFACES = {
  forest: { color: '#41664e', trim: '#9fdcaa', roughness: 0.91, metalness: 0.04 },
  cyber: { color: '#343b62', trim: '#56d9fa', roughness: 0.36, metalness: 0.65 },
  ice: { color: '#507998', trim: '#a4ecff', roughness: 0.24, metalness: 0.24 },
  lava: { color: '#56362a', trim: '#ff9a43', roughness: 0.84, metalness: 0.16 },
  space: { color: '#40556f', trim: '#88a8ff', roughness: 0.38, metalness: 0.72 },
} satisfies Record<Biome, { color: string; trim: string; roughness: number; metalness: number }>;

// Repeatable, original material detail. No network assets or per-frame texture generation.
function makeSurface(biome: Biome, size: number) {
  const color = new Uint8Array(size * size * 4);
  const height = new Uint8Array(size * size * 4);
  const tiled = biome === 'cyber' || biome === 'space';
  let seed = 5821;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x / size) * Math.PI * 2;
      const v = (y / size) * Math.PI * 2;
      const grain = random();
      const veins = Math.sin(u * 3 + Math.sin(v * 2) * 2) + Math.cos(v * 4 + Math.sin(u * 2));
      const seam = tiled
        ? Math.min(x, y, size - 1 - x, size - 1 - y) < 2
        : Math.abs(veins) < 0.045;
      const tone = seam ? 57 : Math.round(163 + veins * 14 + grain * 47);
      const relief = seam ? 55 : Math.round(128 + veins * 18 + grain * 35);
      const offset = (y * size + x) * 4;
      color.set([tone, tone, tone, 255], offset);
      height.set([relief, relief, relief, 255], offset);
    }
  }
  const texture = (pixels: Uint8Array) => {
    const map = new THREE.DataTexture(pixels, size, size, THREE.RGBAFormat);
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(7, 6);
    map.magFilter = THREE.LinearFilter;
    map.minFilter = THREE.LinearMipmapLinearFilter;
    map.generateMipmaps = true;
    map.anisotropy = 4;
    map.needsUpdate = true;
    return map;
  };
  const map = texture(color);
  map.colorSpace = THREE.SRGBColorSpace;
  const bump = texture(height);
  return { map, bump };
}

export function ChamberFloor({ biome, quality }: { biome: Biome; quality: ChamberQuality }) {
  const material = SURFACES[biome];
  const detail = useMemo(() => makeSurface(biome, quality === 'high' ? 256 : 128), [biome, quality]);
  useEffect(() => () => {
    detail.map.dispose();
    detail.bump.dispose();
  }, [detail]);
  const reflective = quality === 'high' && (biome === 'cyber' || biome === 'ice' || biome === 'space');
  const surfaceProps = {
    color: material.color,
    roughness: material.roughness,
    metalness: material.metalness,
    map: detail.map,
    bumpMap: detail.bump,
    bumpScale: biome === 'forest' || biome === 'lava' ? 0.12 : 0.035,
  };
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <planeGeometry args={[22, 18]} />
      {reflective ? (
        <MeshReflectorMaterial
          {...surfaceProps}
          resolution={256}
          mirror={0.15}
          mixStrength={0.8}
          mixBlur={0.8}
          blur={[160, 60]}
        />
      ) : (
        <meshStandardMaterial {...surfaceProps} />
      )}
    </mesh>
  );
}

// Scene-only visual details; nothing here participates in navigation or interactions.
export function ChamberScenery({ biome, quality }: { biome: Biome; quality: ChamberQuality }) {
  const material = SURFACES[biome];
  const natural = biome === 'forest' || biome === 'lava';
  return (
    <>
      {quality !== 'low' && (
        <Environment frames={1} resolution={128}>
          <Lightformer form="rect" intensity={1.8} color="#dbeafe" position={[0, 6, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[7, 5]} />
          <Lightformer form="rect" intensity={2.1} color={material.trim} position={[-5, 2, 1]} rotation={[0, Math.PI / 2, 0]} scale={[5, 3]} />
        </Environment>
      )}
      <group position={[0, 0, -7.65]}>
        {[-1.88, 1.88].map((x) => (
          <group key={x} position={[x, 0, 0]}>
            <mesh position={[0, 1.82, 0]} castShadow receiveShadow>
              <boxGeometry args={[0.44, 3.64, 0.48]} />
              <meshStandardMaterial color={material.color} roughness={material.roughness} metalness={material.metalness} />
            </mesh>
            <mesh position={[0, 1.82, 0.255]}>
              <boxGeometry args={[0.055, 3.35, 0.03]} />
              <meshStandardMaterial color={material.trim} emissive={material.trim} emissiveIntensity={1.35} />
            </mesh>
          </group>
        ))}
        <mesh position={[0, 3.78, 0]} castShadow>
          <boxGeometry args={[4.2, 0.32, 0.48]} />
          <meshStandardMaterial color={material.color} roughness={material.roughness} metalness={material.metalness} />
        </mesh>
      </group>
      {[-7, -4.6, 4.6, 7].map((x) => (
        <group key={x} position={[x, 2.3, -7.78]}>
          <mesh receiveShadow>
            <boxGeometry args={[natural ? 1.5 : 2.0, 4.25, 0.22]} />
            <meshStandardMaterial color={material.color} roughness={material.roughness} metalness={material.metalness} />
          </mesh>
          <mesh position={[0, 0, 0.13]}>
            <boxGeometry args={[0.06, 3.5, 0.04]} />
            <meshStandardMaterial color={material.trim} emissive={material.trim} emissiveIntensity={0.7} />
          </mesh>
        </group>
      ))}
    </>
  );
}
