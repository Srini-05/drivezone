import { forwardRef, useImperativeHandle, useRef } from 'react';
import { Car } from './Car.jsx';

function Box({ p, s, color, ...props }) {
  return <mesh position={p} castShadow receiveShadow {...props}><boxGeometry args={s} /><meshStandardMaterial color={color} roughness={0.4} metalness={0.25} /></mesh>;
}
function Tyre({ position, radius, width, front, wheels, index }) {
  const wheel = wheels.current[index] ??= { front };
  return <group position={position} ref={(node) => { wheel.steer = node; }}>
    <group ref={(node) => { wheel.spin = node; }}>
      <mesh rotation={[0, 0, Math.PI / 2]} castShadow><cylinderGeometry args={[radius, radius, width, 18]} /><meshStandardMaterial color="#20282d" roughness={0.95} /></mesh>
      {[-1, 1].map((side) => <mesh key={side} position={[width * side / 2, 0, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[radius * 0.67, radius * 0.67, 0.03, 10]} /><meshStandardMaterial color="#9bafb3" metalness={0.8} roughness={0.25} /></mesh>)}
      <Box p={[width / 2 + 0.02, 0, 0]} s={[0.03, radius * 1.25, 0.07]} color="#35484e" />
    </group>
  </group>;
}
function Rod({ a, b, color = '#5e7780', width = 0.065 }) {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
  const length = Math.hypot(dx, dy, dz);
  return <mesh position={a.map((n, i) => (n + b[i]) / 2)} rotation={[Math.atan2(dz, dy), 0, -Math.atan2(dx, Math.hypot(dy, dz))]}><cylinderGeometry args={[width, width, length, 8]} /><meshStandardMaterial color={color} metalness={0.4} /></mesh>;
}

export const VehicleModel = forwardRef(function VehicleModel({ vehicle, color, cockpit = false }, ref) {
  const root = useRef(), body = useRef(), sports = useRef(), steering = useRef(), pedals = useRef();
  const wheels = useRef([]);
  useImperativeHandle(ref, () => ({
    root: root.current,
    animate(steer, spin, brake, speed = 0) {
      sports.current?.animate(steer, spin, brake);
      wheels.current.forEach((wheel) => {
        if (wheel?.front && wheel.steer) wheel.steer.rotation.y = steer;
        if (wheel?.spin) wheel.spin.rotation.x = spin;
      });
      if (steering.current) steering.current.rotation.z = steer * 3;
      if (pedals.current) pedals.current.rotation.x = spin * 0.25;
      if (body.current) {
        const lean = vehicle.wheels === 2 ? Math.max(-0.45, Math.min(0.45, steer * speed * 0.085)) : Math.max(-0.055, Math.min(0.055, -steer * speed * vehicle.centerOfGravity * 0.009));
        body.current.rotation.z = lean;
      }
    },
  }), [vehicle]);
  const { width: w, length: l, height: h, shape, wheelbase, wheels: count } = vehicle;
  const paint = color ?? vehicle.color;
  const radius = count === 2 ? vehicle.bicycle ? 0.35 : shape === 'scooter' ? 0.24 : 0.33 : vehicle.mass > 5000 ? 0.52 : shape === 'offroad' ? 0.46 : 0.38;
  const commercial = ['bus', 'school', 'mini', 'van', 'truck'].includes(shape);
  const bus = ['bus', 'school', 'mini'].includes(shape);
  const high = ['suv', 'offroad', 'pickup'].includes(shape);
  return <group ref={root}><group ref={body}>
    {['sport', 'super'].includes(shape) ? <group scale={[w / 1.9, h / 1.5, l / 4.3]}>
      <Car ref={sports} color={paint} cockpit={cockpit} />
      {shape === 'super' && <><Box p={[0, 1.18, 1.8]} s={[1.95, 0.08, 0.5]} color="#1f3037" /><Box p={[0, 0.9, -1.3]} s={[0.2, 0.04, 1.45]} color="#1f3037" /></>}
    </group> : count === 2 ? <>
      <Tyre position={[0, radius, -wheelbase / 2]} radius={radius} width={vehicle.bicycle ? 0.045 : 0.17} front wheels={wheels} index={0} />
      <Tyre position={[0, radius, wheelbase / 2]} radius={radius} width={vehicle.bicycle ? 0.045 : 0.2} wheels={wheels} index={1} />
      {vehicle.bicycle ? <>
        <Rod a={[0, 0.52, -0.28]} b={[0, 0.76, 0.34]} color={paint} width={0.045} />
        <Rod a={[0, 0.5, 0.35]} b={[0, 0.35, -0.45]} color={paint} width={0.045} />
        <Rod a={[0, 0.65, 0.45]} b={[0, 0.9, -0.3]} color={paint} width={0.045} />
        <Box p={[0, 0.8, 0.2]} s={[0.07, 0.56, 0.07]} color={paint} rotation={[0.25, 0, 0]} />
        <group ref={pedals} position={[0, 0.43, 0.12]}><Box p={[0, 0, 0]} s={[0.38, 0.055, 0.06]} color="#43585d" /><Box p={[0.21, 0.07, 0]} s={[0.13, 0.055, 0.13]} color="#1b292e" /></group>
      </> : <>
        <Box p={[0, 0.57, 0.1]} s={[0.35, 0.36, 0.78]} color="#687981" />
        <Box p={[0, 0.8, -0.12]} s={[0.45, 0.3, 0.64]} color={paint} rotation={[0.14, 0, 0]} />
        {shape === 'sportbike' && <Box p={[0, 0.83, -0.57]} s={[0.5, 0.45, 0.4]} color={paint} rotation={[-0.3, 0, 0]} />}
        {shape === 'scooter' && <><Box p={[0, 0.68, -0.44]} s={[0.53, 0.68, 0.12]} color={paint} rotation={[0.2, 0, 0]} /><Box p={[0, 0.38, 0]} s={[0.5, 0.08, 0.7]} color="#334950" /></>}
        <Box p={[0.2, 0.4, 0.47]} s={[0.13, 0.13, 0.65]} color="#a8b4b4" />
      </>}
      <Box p={[0, vehicle.bicycle ? 1 : 0.97, 0.35]} s={[vehicle.bicycle ? 0.2 : 0.4, 0.09, vehicle.bicycle ? 0.3 : 0.55]} color="#1e2b30" />
      <Box p={[0, 0.75, -wheelbase / 2]} s={[0.08, 0.76, 0.08]} color="#9cabad" rotation={[-0.2, 0, 0]} />
      <Box p={[0, 1.14, -wheelbase / 2 + 0.06]} s={[w, 0.045, 0.055]} color="#293f48" />
      {shape === 'roadbike' && [-1, 1].map((side) => <group key={side} position={[side * 0.22, 1.04, -wheelbase / 2 + 0.06]}><Box p={[0, 0, 0]} s={[0.04, 0.2, 0.04]} color="#293f48" /><Box p={[0, -0.1, 0.05]} s={[0.04, 0.04, 0.14]} color="#293f48" /></group>)}
      {shape === 'bicycle' && [-1, 1].map((side) => <Box key={side} p={[side * 0.08, 0.54, -wheelbase / 2]} s={[0.045, 0.35, 0.045]} color="#b3bfbb" rotation={[-0.15, 0, 0]} />)}
      {!vehicle.bicycle && <Box p={[0, 1.02, -wheelbase / 2 - 0.06]} s={[0.23, 0.18, 0.06]} color="#fff9cf" />}
      <Box p={[0, 0.98, 0.64]} s={[0.18, 0.04, 0.04]} color="#e35e4d" />
    </> : <>
      <Box p={[0, radius + 0.18, 0]} s={[w, 0.46, l]} color={paint} />
      <Box p={[0, radius - 0.1, 0]} s={[w * 0.83, 0.15, l]} color="#2b3c42" />
      <Box p={[0, radius + 0.42, -l * 0.32]} s={[w * 0.97, 0.15, l * 0.32]} color={paint} rotation={[-0.05, 0, 0]} />
      <group visible={!cockpit}>
        {commercial ? <>
          <Box p={[0, h * 0.6, bus ? 0 : -l * 0.3]} s={[w * 0.97, h * 0.7, bus ? l * 0.92 : l * 0.28]} color={paint} />
          <Box p={[0, h * 0.74, -l * 0.475]} s={[w * 0.87, h * 0.3, 0.04]} color="#294b59" />
          {bus && [-1, 1].map((side) => Array.from({ length: Math.floor(l / 1.25) }, (_, i) => <Box key={`${side}-${i}`} p={[side * w * 0.491, h * 0.74, -l * 0.36 + i * 1.16]} s={[0.04, h * 0.26, 0.85]} color="#315867" />))}
          {shape === 'school' && <Box p={[0, h * 0.98, -l * 0.47]} s={[w * 0.6, 0.2, 0.06]} color="#242b2c" />}
          {!bus && <Box p={[0, h * 0.6, l * 0.14]} s={[w * 0.96, h * (shape === 'truck' ? 0.73 : 0.65), l * 0.64]} color={shape === 'truck' ? '#c3c9c0' : paint} />}
          {shape === 'truck' && Array.from({ length: 8 }, (_, i) => <Box key={i} p={[0, h * 0.6, -l * 0.12 + i * l * 0.075]} s={[w, h * 0.7, 0.04]} color="#83949a" />)}
        </> : <>
          <Box p={[0, h * 0.73, shape === 'pickup' ? -l * 0.13 : 0]} s={[w * 0.8, h * 0.4, l * (shape === 'pickup' ? 0.34 : shape === 'hatch' ? 0.59 : 0.49)]} color="#315361" />
          <Box p={[0, h * 0.965, shape === 'pickup' ? -l * 0.13 : 0]} s={[w * 0.85, 0.09, l * (shape === 'pickup' ? 0.34 : shape === 'suv' ? 0.63 : shape === 'hatch' ? 0.59 : 0.49)]} color={paint} />
          {[-1, 1].map((side) => <Box key={side} p={[side * w * 0.41, h * 0.72, 0.15]} s={[0.055, h * 0.5, 0.08]} color={paint} />)}
          {shape === 'pickup' && <><Box p={[0, 0.96, l * 0.29]} s={[w * 0.83, 0.08, l * 0.28]} color="#2b3e45" /><Box p={[0, 1.15, l * 0.47]} s={[w, 0.4, 0.12]} color={paint} /></>}
          {shape === 'offroad' && <><Box p={[0, h + 0.05, 0.2]} s={[w * 0.88, 0.1, l * 0.6]} color="#31474e" /><mesh position={[0, 1.15, l / 2 + 0.08]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.44, 0.44, 0.2, 16]} /><meshStandardMaterial color="#24343b" /></mesh></>}
          {high && <Box p={[0, 0.44, -l / 2 - 0.06]} s={[w + 0.1, 0.17, 0.2]} color="#54686d" />}
        </>}
      </group>
      {[-1, 1].map((side) => <group key={side}>
        <Box p={[side * w * 0.38, radius + 0.3, -l / 2 - 0.02]} s={[w * 0.19, 0.12, 0.04]} color="#f2f5d4" />
        <Box p={[side * w * 0.38, radius + 0.3, l / 2 + 0.02]} s={[w * 0.19, 0.12, 0.04]} color="#e15b4d" />
        <Box p={[side * w * 0.53, h * 0.66, -l * 0.26]} s={[0.26, 0.17, 0.27]} color={paint} />
      </group>)}
      <Box p={[0, h * 0.58, -wheelbase * 0.3]} s={[w * 0.78, 0.16, 0.48]} color="#263b43" />
      <group ref={steering} position={[w * 0.2, h * 0.65, -wheelbase * 0.25]}><mesh><torusGeometry args={[0.21, 0.027, 6, 18]} /><meshStandardMaterial color="#1e3039" /></mesh><Box p={[0, 0, 0]} s={[0.37, 0.04, 0.03]} color="#839b9e" /></group>
      {[-1, 1].flatMap((side, s) => [-1, 1].map((end, e) => <Tyre key={`${side}-${end}`} position={[side * w / 2, radius, end * wheelbase / 2]} radius={radius} width={commercial ? 0.34 : 0.26} front={end < 0} wheels={wheels} index={s * 2 + e} />))}
      {shape === 'truck' && [-1, 1].map((side, i) => <Tyre key={side} position={[side * w / 2, radius, wheelbase / 2 - 1.25]} radius={radius} width={0.34} wheels={wheels} index={4 + i} />)}
    </>}
  </group></group>;
});
