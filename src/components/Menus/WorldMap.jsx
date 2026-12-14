import { useState } from 'react';
import { ArrowRight, Flag, MapPin, Navigation, X } from 'lucide-react';
import { Modal } from './Menus.jsx';
import { MAPS, PLACES, roads, WORLD_BOUNDS, getMap } from '../../services/MapService.js';

export function RoadMap({ snapshot, bounds, onDestination, compact = false }) {
  const iconSize = compact ? 9 : Math.max(6, bounds[2] / 85);
  const destination = snapshot.navigation.destination;
  return <svg className={compact ? 'minimap' : 'world-map-svg'} viewBox={bounds.join(' ')} role="img" aria-label={compact ? 'Minimap showing roads, route and player' : 'Interactive road map: click near a road to set a destination'}
    onClick={onDestination ? (event) => {
      const svg = event.currentTarget, point = svg.createSVGPoint();
      point.x = event.clientX; point.y = event.clientY;
      const local = point.matrixTransform(svg.getScreenCTM().inverse());
      onDestination({ x: local.x, z: local.y, name: 'Custom destination' });
    } : undefined}>
    <rect x="-1460" y="-1240" width="1780" height="2490" fill="#20383a" />
    <rect x="313" y="-1240" width="1500" height="2490" fill="#234d60" />
    {MAPS.filter((m) => !['city', 'highway', 'coastal'].includes(m.id)).map((m) => <rect key={m.id} x={m.bounds[0]} y={m.bounds[1]} width={m.bounds[2]} height={m.bounds[3]} fill={m.color} opacity="0.12" />)}
    {roads.map((road) => <path key={road.id} d={`M${road.a.x} ${road.a.z}L${road.b.x} ${road.b.z}`} stroke={road.region === 'mountain' ? '#8b9884' : '#647d7d'} strokeWidth={road.width} fill="none" />)}
    {snapshot.navigation.enabled && snapshot.navigation.points.length > 0 && <polyline points={snapshot.navigation.points.map((p) => `${p.x},${p.z}`).join(' ')} stroke="#d0f57a" strokeWidth={compact ? 4 : 5} strokeLinejoin="round" fill="none" />}
    {!compact && PLACES.map((place) => <g key={place.id} role="button" tabIndex="0" aria-label={`Navigate to ${place.name}`} className="map-poi" onClick={(event) => { event.stopPropagation(); onDestination?.(place); }} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onDestination?.(place); } }}>
      <circle cx={place.x} cy={place.z} r={iconSize * 1.25} fill="#25484b" stroke="#a4c9b0" strokeWidth={iconSize * 0.15} />
      <circle cx={place.x} cy={place.z} r={iconSize * 0.35} fill="#d6f28e" />
      <text x={place.x + iconSize * 1.8} y={place.z + iconSize * 0.4} fill="#d8e5d9" fontSize={iconSize * 1.35}>{place.name}</text>
    </g>)}
    {destination && <g><circle cx={destination.x} cy={destination.z} r={iconSize * 1.5} stroke="#d0f57a" strokeWidth={iconSize * 0.25} fill="#d0f57a25" /><circle cx={destination.x} cy={destination.z} r={iconSize * 0.5} fill="#d0f57a" /></g>}
    <circle cx={snapshot.x} cy={snapshot.z} r={iconSize * 2} fill="#d0f57a20" />
    <path d={`M0 ${-iconSize * 1.4}L${iconSize} ${iconSize}L0 ${iconSize * 0.5}L${-iconSize} ${iconSize}Z`} transform={`translate(${snapshot.x} ${snapshot.z}) rotate(${-snapshot.yaw * 180 / Math.PI})`} fill="#eeffae" stroke="#153034" strokeWidth={iconSize * 0.16} />
  </svg>;
}

export function WorldMap({ engine, snapshot, onClose }) {
  const [region, setRegion] = useState(snapshot.player.selectedMap);
  const [error, setError] = useState('');
  const map = region === 'all' ? null : getMap(region);
  const bounds = map ? [map.bounds[0] - 30, map.bounds[1] - 30, map.bounds[2] + 60, map.bounds[3] + 60] : WORLD_BOUNDS;
  const navigate = (destination) => {
    try { engine.setDestination(destination); setError(''); } catch (reason) { setError(reason.message); }
  };
  return <Modal title="Find your next road." eyebrow="OFFLINE WORLD MAP / FICTIONAL CHENNAI-INSPIRED REGION" onClose={onClose} className="wide-modal world-map">
    <div className="filter-tabs"><button className={region === 'all' ? 'selected' : ''} onClick={() => setRegion('all')}>Whole world</button>{MAPS.map((m) => <button key={m.id} className={region === m.id ? 'selected' : ''} onClick={() => setRegion(m.id)}>{m.name}</button>)}</div>
    <div className="world-map-layout"><div className="world-map-frame"><RoadMap snapshot={snapshot} bounds={bounds} onDestination={navigate} /><span className="map-north">N ↑</span></div>
      <aside className="destination-list"><span className="tiny-label">CHOOSE A DESTINATION</span>{PLACES.filter((place) => region === 'all' || place.region === region).map((place) => <button key={place.id} onClick={() => navigate(place)}><MapPin size={14} /><span>{place.name}<small>{place.kind}</small></span><ArrowRight size={12} /></button>)}</aside>
    </div>
    <div className="map-summary"><div><Navigation size={19} /><span>{snapshot.navigation.destination?.name ?? 'Click a road or choose a landmark'}<small>{snapshot.navigation.destination ? `${(snapshot.navigation.remaining / 1000).toFixed(2)} km · ETA ${Math.ceil(snapshot.navigation.eta / 60)} min · ${snapshot.navigation.checkpoints} route checkpoints` : 'Routes snap to connected, drivable roads. North is up.'}</small></span></div>{snapshot.navigation.destination && <button onClick={() => engine.clearDestination()}><X size={15} /> Clear route</button>}<button onClick={() => engine.toggleNavigation()}>{snapshot.navigation.enabled ? 'Hide GPS' : 'Show GPS'}</button></div>
    {error && <p className="inline-error" role="alert">{error}</p>}
    <div className="map-actions"><p>{map?.subtitle ?? 'Seven connected environments. Offline roads, not live traffic data.'}</p>{map && <button onClick={() => { try { engine.selectMap(map.id); onClose(); } catch (reason) { setError(reason.message); } }}><Flag size={15} /> Free roam here</button>}<button className="primary-button" onClick={() => { if (snapshot.status === 'home') engine.start('free'); else engine.resume(); onClose(); }}>Drive with route <ArrowRight size={16} /></button></div>
  </Modal>;
}
