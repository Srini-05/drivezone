import { forwardRef, useImperativeHandle, useRef, useMemo, useEffect } from 'react';
import { BufferGeometry, Float32BufferAttribute } from 'three';
import { RoundedBox } from '@react-three/drei';

function Part({ at, size, color, metal = 0, rough = 0.5, children, ...props }) {
  return <mesh position={at} castShadow receiveShadow {...props}>
    <boxGeometry args={size} />
    {children ?? <meshStandardMaterial color={color} metalness={metal} roughness={rough} />}
  </mesh>;
}

function Wheel({ x, z, steeringRef, spinRef }) {
  return <group position={[x, 0.42, z]} ref={steeringRef}>
    <group ref={spinRef}>
      <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.4, 0.4, 0.29, 20]} />
        <meshStandardMaterial color="#171e23" roughness={0.92} />
      </mesh>
      <mesh position={[Math.sign(x) * 0.16, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.285, 0.285, 0.025, 16]} />
        <meshStandardMaterial color="#222b31" metalness={0.85} roughness={0.24} />
      </mesh>
      {[0, 1, 2, 3, 4].map((n) => <group key={n} position={[Math.sign(x) * 0.18, 0, 0]} rotation={[n * Math.PI * 2 / 5, 0, 0]}>
        <Part at={[0, 0.14, 0]} size={[0.035, 0.23, 0.055]} color="#b6c0c4" metal={0.9} rough={0.2} />
      </group>)}
      <mesh position={[Math.sign(x) * 0.19, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.085, 0.085, 0.04, 12]} />
        <meshStandardMaterial color="#edf2e7" metalness={0.8} />
      </mesh>
    </group>
  </group>;
}

export const Car = forwardRef(function Car({ color = '#cef36b', simple = false, cockpit = false }, ref) {
  const root = useRef();
  const wheelSteers = [useRef(), useRef()];
  const spins = [useRef(), useRef(), useRef(), useRef()];
  const steeringWheel = useRef();
  const brakeLight = useRef();
  const cabin = useMemo(() => {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute([
      -0.83, 0.91, -1.18, 0.83, 0.91, -1.18, 0.83, 0.91, 1.02, -0.83, 0.91, 1.02,
      -0.72, 1.42, -0.73, 0.72, 1.42, -0.73, 0.72, 1.42, 0.65, -0.72, 1.42, 0.65,
    ], 3));
    geometry.setIndex([0, 4, 5, 0, 5, 1, 1, 5, 6, 1, 6, 2, 2, 6, 7, 2, 7, 3, 3, 7, 4, 3, 4, 0, 4, 7, 6, 4, 6, 5]);
    geometry.computeVertexNormals();
    return geometry;
  }, []);
  useEffect(() => () => cabin.dispose(), [cabin]);
  useImperativeHandle(ref, () => ({
    root: root.current,
    animate(steer, spin, brake) {
      wheelSteers.forEach((r) => { if (r.current) r.current.rotation.y = steer; });
      spins.forEach((r) => { if (r.current) r.current.rotation.x = spin; });
      if (steeringWheel.current) steeringWheel.current.rotation.z = steer * 3;
      if (brakeLight.current) brakeLight.current.emissiveIntensity = brake ? 3 : 0.65;
    },
  }));
  return <group ref={root}>
    <RoundedBox position={[0, 0.57, 0]} args={[1.86, 0.45, 4.25]} radius={0.12} smoothness={2} castShadow receiveShadow>
      <meshStandardMaterial color={color} metalness={0.52} roughness={0.28} />
    </RoundedBox>
    <Part at={[0, 0.8, -1.3]} size={[1.82, 0.18, 1.55]} color={color} metal={0.55} rough={0.23} rotation={[-0.055, 0, 0]} />
    <Part at={[0, 0.83, 1.45]} size={[1.8, 0.2, 1.22]} color={color} metal={0.5} rough={0.24} />
    <Part at={[0, 0.35, -2.1]} size={[1.95, 0.15, 0.2]} color="#172227" />
    <Part at={[0, 0.4, 2.12]} size={[1.95, 0.19, 0.15]} color="#172227" />
    <Part at={[0, 0.58, -2.14]} size={[0.95, 0.2, 0.025]} color="#15242a" />
    {[-1, 1].map((side) => <group key={side}>
      <Part at={[side * 0.94, 0.4, 0]} size={[0.07, 0.13, 2.9]} color="#1a282a" />
      <Part at={[side * 0.72, 0.75, -2.09]} size={[0.42, 0.075, 0.055]} color="#f9ffef">
        <meshStandardMaterial color="#effffb" emissive="#d1fff3" emissiveIntensity={2.5} />
      </Part>
      <Part at={[side * 0.64, 0.5, 2.2]} size={[0.23, 0.12, 0.15]} color="#7f9195" metal={0.9} />
      <Part at={[side * 0.96, 1.1, -0.45]} size={[0.35, 0.13, 0.25]} color={color} metal={0.5} />
      <Part at={[side * 0.9, 0.82, 0.45]} size={[0.04, 0.035, 0.2]} color="#364649" />
    </group>)}
    <mesh position={[0, 0.82, 2.155]}>
      <boxGeometry args={[1.65, 0.085, 0.035]} />
      <meshStandardMaterial ref={brakeLight} color="#ff3d36" emissive="#ff231c" emissiveIntensity={0.65} />
    </mesh>
    <Part at={[0, 0.58, 2.205]} size={[0.52, 0.14, 0.02]} color="#d5ded6" />
    <group visible={!cockpit}>
      <mesh geometry={cabin} castShadow><meshStandardMaterial color="#284956" metalness={0.6} roughness={0.18} /></mesh>
      <Part at={[0, 1.44, -0.04]} size={[1.48, 0.07, 1.4]} color={color} metal={0.55} rough={0.23} />
      {[-0.8, 0.8].map((x) => <Part key={x} at={[x, 1.13, 0.22]} size={[0.055, 0.58, 0.075]} color="#1c292c" />)}
    </group>
    {!simple && <>
      <Part at={[0, 1.03, -0.56]} size={[1.55, 0.15, 0.46]} color="#202a2e" />
      <Part at={[0, 1.13, -0.55]} size={[0.26, 0.15, 0.035]} color="#a8d8bf" />
      <group position={[0.42, 1.12, -0.34]} rotation={[-0.25, 0, 0]}>
        <group ref={steeringWheel}>
          <mesh><torusGeometry args={[0.19, 0.025, 6, 20]} /><meshStandardMaterial color="#20272a" /></mesh>
          <Part at={[0, 0, 0]} size={[0.34, 0.03, 0.025]} color="#6c7a7b" metal={0.8} />
          <Part at={[0, -0.07, 0]} size={[0.04, 0.14, 0.035]} color="#6c7a7b" metal={0.8} />
        </group>
      </group>
      {[-0.43, 0.43].map((x) => <Part key={x} at={[x, 1.05, 0.48]} size={[0.55, 0.57, 0.24]} color="#253137" />)}
      <Part at={[0, 1.01, 1.85]} size={[1.75, 0.07, 0.35]} color="#29363a" metal={0.4} />
      {[-0.6, 0.6].map((x) => <Part key={x} at={[x, 0.92, 1.85]} size={[0.06, 0.2, 0.12]} color="#29363a" />)}
    </>}
    <Wheel x={-0.95} z={-1.32} steeringRef={wheelSteers[0]} spinRef={spins[0]} />
    <Wheel x={0.95} z={-1.32} steeringRef={wheelSteers[1]} spinRef={spins[1]} />
    <Wheel x={-0.95} z={1.32} spinRef={spins[2]} />
    <Wheel x={0.95} z={1.32} spinRef={spins[3]} />
  </group>;
});
