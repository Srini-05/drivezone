import { useLayoutEffect, useMemo, useRef, useEffect } from 'react';
import { Color, Object3D, CanvasTexture, SRGBColorSpace } from 'three';
import { ROADS, buildings, trees, lamps, boundarySegments, PARKING } from './world.js';

const block = (x, y, z, w, h, d, color, yaw = 0) => ({ x, y, z, w, h, d, color, yaw });

export function Instances({ items, shape = 'box', roughness = 0.85, castShadow = false, metalness = 0 }) {
  const ref = useRef();
  useLayoutEffect(() => {
    const transform = new Object3D();
    const color = new Color();
    items.forEach((item, i) => {
      transform.position.set(item.x, item.y, item.z);
      transform.scale.set(item.w, item.h, item.d);
      transform.rotation.set(item.pitch || 0, item.yaw || 0, 0, 'YXZ');
      transform.updateMatrix();
      ref.current.setMatrixAt(i, transform.matrix);
      ref.current.setColorAt(i, color.set(item.color));
    });
    ref.current.instanceMatrix.needsUpdate = true;
    if (ref.current.instanceColor) ref.current.instanceColor.needsUpdate = true;
    ref.current.computeBoundingSphere();
  }, [items]);
  return <instancedMesh ref={ref} args={[undefined, undefined, items.length]} castShadow={castShadow} receiveShadow>
    {shape === 'box' ? <boxGeometry /> : shape === 'tree' ? <icosahedronGeometry args={[0.5, 1]} /> : <cylinderGeometry args={[0.5, 0.5, 1, 6]} />}
    <meshStandardMaterial roughness={roughness} metalness={metalness} />
  </instancedMesh>;
}

function createCityGeometry() {
  const ground = [
    block(0, -0.15, 0, 470, 0.25, 470, '#7e9a65'),
    block(280, -0.18, 0, 98, 0.25, 2450, '#829969'),
    block(203, -0.13, 0, 130, 0.2, 42, '#849a6d'),
    block(34, 0.11, 47, 39, 0.08, 59, '#87918c'),
    block(9, 0.09, 62, 20, 0.1, 12, '#87918c'),
    block(66, 0.105, 45, 33, 0.07, 65, '#6f985c'),
  ];
  const roads = [];
  const paint = [];
  const sidewalks = [];
  for (const r of ROADS) {
    roads.push(block(r, -0.006, 0, 18, 0.08, 448, '#3c484d'));
    roads.push(block(0, -0.012, r, 448, 0.08, 18, '#3c484d'));
    for (let p = -218; p <= 218; p += 10) {
      if (ROADS.some((v) => Math.abs(v - p) < 13)) continue;
      paint.push(block(r - 0.17, 0.041, p, 0.12, 0.015, 4.5, '#e6cf81'));
      paint.push(block(r + 0.17, 0.041, p, 0.12, 0.015, 4.5, '#e6cf81'));
      paint.push(block(p, 0.042, r - 0.17, 4.5, 0.015, 0.12, '#e6cf81'));
      paint.push(block(p, 0.042, r + 0.17, 4.5, 0.015, 0.12, '#e6cf81'));
    }
    for (const cross of ROADS) {
      for (let stripe = -6; stripe <= 6; stripe += 2) {
        for (const side of [-1, 1]) {
          paint.push(block(r + stripe, 0.052, cross + side * 12, 1, 0.018, 2.5, '#d8ded5'));
          paint.push(block(r + side * 12, 0.052, cross + stripe, 2.5, 0.018, 1, '#d8ded5'));
        }
      }
    }
  }
  for (const x of [-135, -45, 45, 135]) {
    for (const z of [-135, -45, 45, 135]) {
      sidewalks.push(block(x, 0.03, z, 71.5, 0.13, 71.5, '#b4b8aa'));
      if (x !== 45 || z !== 45) ground.push(block(x, 0.11, z, 64, 0.12, 64, '#9ba68c'));
    }
  }
  // The park block is flush at the driveway so the parking area is fully accessible.
  roads.push(block(280, -0.006, 0, 28, 0.08, 2400, '#3c484d'));
  roads.push(block(250, -0.012, 0, 68, 0.08, 18, '#3c484d'));
  for (let z = -1190; z < 1200; z += 12) {
    for (const x of [275, 285]) paint.push(block(x, 0.042, z, 0.14, 0.015, 6, '#dde1d5'));
  }
  for (const x of [267, 293]) paint.push(block(x, 0.042, 0, 0.16, 0.015, 2390, '#e5dcc1'));
  for (const x of [20, 30, 40, 50]) {
    paint.push(block(x, 0.17, 33, 0.12, 0.015, 9, '#e6e8df'));
    paint.push(block(x, 0.17, 44, 0.12, 0.015, 9, '#e6e8df'));
  }
  paint.push(block(35, 0.17, 27.5, 30, 0.015, 0.12, '#e6e8df'));
  paint.push(block(35, 0.17, 49, 30, 0.015, 0.12, '#e6e8df'));
  const architecture = [], glass = [], accents = [];
  for (const b of buildings) {
    architecture.push(block(b.x, b.h / 2 + 0.2, b.z, b.w, b.h, b.d, b.color));
    architecture.push(block(b.x, b.h + 0.3, b.z, b.w + 0.6, 0.6, b.d + 0.6, '#d8d4c3'));
    architecture.push(block(b.x + 3, b.h + 1.1, b.z, 6, 1.5, 5, '#7d8b8c'));
    for (let y = 3; y < b.h - 1; y += 3.5) {
      const color = y % 7 < 3.5 ? '#456775' : '#5a7b86';
      glass.push(block(b.x, y, b.z - b.d / 2 - 0.025, b.w - 1.4, 1.9, 0.04, color));
      glass.push(block(b.x, y, b.z + b.d / 2 + 0.025, b.w - 1.4, 1.9, 0.04, color));
      glass.push(block(b.x - b.w / 2 - 0.025, y, b.z, 0.04, 1.9, b.d - 1.4, color));
      glass.push(block(b.x + b.w / 2 + 0.025, y, b.z, 0.04, 1.9, b.d - 1.4, color));
    }
    for (const side of [-1, 1]) {
      for (let off = -8; off <= 8; off += 4) {
        accents.push(block(b.x + off, b.h / 2, b.z + side * (b.d / 2 + 0.07), 0.17, b.h, 0.08, b.color));
        accents.push(block(b.x + side * (b.w / 2 + 0.07), b.h / 2, b.z + off, 0.08, b.h, 0.17, b.color));
      }
    }
    accents.push(block(b.x, 1.8, b.z - b.d / 2 - 0.08, 3.4, 3.5, 0.1, '#29444b'));
    accents.push(block(b.x, 3.8, b.z - b.d / 2 - 0.8, 5.5, 0.22, 1.8, '#d2c6ac'));
  }
  const trunks = trees.map((t) => block(t.x, t.scale * 1.5, t.z, 0.45, t.scale * 3, 0.45, '#736654'));
  const leaves = trees.flatMap((t) => [
    block(t.x, 4.3 * t.scale, t.z, 4 * t.scale, 5.5 * t.scale, 4 * t.scale, '#466f50'),
    block(t.x + 0.8, 5 * t.scale, t.z - 0.3, 3 * t.scale, 3.5 * t.scale, 3 * t.scale, '#668452'),
  ]);
  const street = [], bulbs = [];
  for (const lamp of lamps) {
    street.push(block(lamp.x, 3.8, lamp.z, 0.13, 7.6, 0.13, '#445357'));
    street.push(block(lamp.x - 0.9, 7.55, lamp.z, 1.9, 0.12, 0.15, '#445357'));
    bulbs.push(block(lamp.x - 1.7, 7.5, lamp.z, 0.75, 0.1, 0.4, '#f4e7b8'));
  }
  for (const [x, z, w, d] of boundarySegments()) street.push(block(x, 0.5, z, w, 1, d, '#a5aca0'));
  for (let z = -1100; z < 1200; z += 100) {
    street.push(block(296, 5, z, 0.2, 10, 0.2, '#667577'));
    street.push(block(293.5, 10, z, 5, 0.2, 0.2, '#667577'));
  }
  for (const x of [-90, 0, 90]) {
    for (const z of [-90, 0, 90]) {
      street.push(block(x + 10.5, 2.4, z + 10.5, 0.15, 4.8, 0.15, '#445357'));
      street.push(block(x + 10.5, 4.25, z + 10.5, 0.48, 1.25, 0.4, '#293c41'));
    }
  }
  return { ground, roads, paint, sidewalks, architecture, glass, accents, trunks, leaves, street, bulbs };
}

export function RoadSign({ position, title, subtitle, width = 8, color = '#26493f' }) {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 192;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, 512, 192);
    ctx.strokeStyle = '#dce9d7';
    ctx.lineWidth = 5;
    ctx.strokeRect(9, 9, 494, 174);
    ctx.fillStyle = '#f3f5e8';
    ctx.textAlign = 'center';
    ctx.font = 'bold 45px sans-serif';
    ctx.fillText(title, 256, 83);
    ctx.font = '24px sans-serif';
    ctx.fillText(subtitle, 256, 134);
    const result = new CanvasTexture(canvas);
    result.colorSpace = SRGBColorSpace;
    return result;
  }, [title, subtitle, color]);
  useEffect(() => () => texture.dispose(), [texture]);
  return <group position={position}>
    <mesh position={[0, -2, 0]}><boxGeometry args={[0.15, 4, 0.15]} /><meshStandardMaterial color="#617272" /></mesh>
    <mesh><boxGeometry args={[width + 0.15, width * 0.375 + 0.15, 0.15]} /><meshStandardMaterial color="#435854" /></mesh>
    <mesh position={[0, 0, 0.085]}><planeGeometry args={[width, width * 0.375]} /><meshStandardMaterial map={texture} /></mesh>
  </group>;
}

export function City({ mode }) {
  const data = useMemo(createCityGeometry, []);
  return <group>
    {['ground', 'sidewalks', 'roads', 'paint', 'accents', 'street', 'bulbs'].map((key) => <Instances key={key} items={data[key]} />)}
    <Instances items={data.architecture} castShadow />
    <Instances items={data.glass} roughness={0.3} metalness={0.35} />
    <Instances items={data.trunks} shape="cylinder" />
    <Instances items={data.leaves} shape="tree" castShadow />
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[900, -0.22, 0]} receiveShadow>
      <planeGeometry args={[1160, 3600]} /><meshStandardMaterial color="#71a4aa" roughness={0.28} metalness={0.2} />
    </mesh>
    <RoadSign position={[15, 4, 79]} title="DOWNTOWN" subtitle="DRIVEZONE / DISTRICT 01" width={6} />
    <RoadSign position={[50, 3, 55]} title="P" subtitle="PUBLIC PARKING" width={3} color="#376274" />
    <RoadSign position={[280, 8, 1030]} title="COAST EXPRESSWAY" subtitle="NORTHBOUND / 2.2 KM" width={20} />
    <RoadSign position={[280, 8, -1120]} title="FINISH" subtitle="COAST RUN COMPLETE" width={18} />
    <RoadSign position={[211, 4, -11]} title="COAST  >" subtitle="EXPRESSWAY" width={6} />
    <mesh position={[66, 0.4, 45]} receiveShadow><cylinderGeometry args={[7, 7.6, 0.6, 32]} /><meshStandardMaterial color="#b3b7a3" /></mesh>
    <mesh position={[66, 0.74, 45]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[6.4, 32]} /><meshStandardMaterial color="#71aebb" metalness={0.4} roughness={0.15} /></mesh>
    <mesh position={[66, 1.25, 45]}><cylinderGeometry args={[1.2, 1.8, 1.2, 16]} /><meshStandardMaterial color="#d1ccba" /></mesh>
    {mode === 'parking' && <group position={[PARKING.x, 0.19, PARKING.z]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[PARKING.width, PARKING.length]} /><meshBasicMaterial color="#cefb79" transparent opacity={0.3} depthWrite={false} /></mesh>
      {[-1, 1].map((side) => <group key={side}>
        <mesh position={[side * PARKING.width / 2, 0.015, 0]}><boxGeometry args={[0.12, 0.025, PARKING.length]} /><meshBasicMaterial color="#dcff8b" /></mesh>
        <mesh position={[0, 0.015, side * PARKING.length / 2]}><boxGeometry args={[PARKING.width, 0.025, 0.12]} /><meshBasicMaterial color="#dcff8b" /></mesh>
      </group>)}
    </group>}
  </group>;
}
