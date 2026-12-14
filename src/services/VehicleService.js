// All vehicles are fictional. Specifications are game-balance values, not manufacturer claims.
const definitions = [
  ['volt', 'Volt GT', 'Sports car', 'sport', 1.9, 4.3, 1.5, 1250, 320, 410, 151.2, 9.5, 22, 0.52, 2.7, 'RWD', 55, 0, 1, 42],
  ['apex', 'Apex V12', 'Supercar', 'super', 2.04, 4.7, 1.25, 1450, 690, 740, 280, 13.8, 24, 0.48, 2.8, 'AWD', 80, 24000, 5, 62],
  ['metro', 'Metro LX', 'Sedan', 'sedan', 1.8, 4.7, 1.55, 1460, 175, 250, 170, 6.3, 16, 0.54, 2.8, 'FWD', 52, 1500, 1, 36],
  ['swift', 'Pocket S', 'Hatchback', 'hatch', 1.68, 3.75, 1.52, 1050, 118, 160, 145, 5.8, 17, 0.61, 2.4, 'FWD', 38, 1000, 1, 48],
  ['summit', 'Summit AWD', 'SUV', 'suv', 2.05, 4.9, 1.9, 2150, 260, 410, 175, 5.9, 14, 0.46, 3, 'AWD', 72, 5500, 2, 32],
  ['trail', 'Trailmaster', 'Off-road car', 'offroad', 1.95, 4.4, 2.03, 1900, 230, 390, 145, 5.3, 13, 0.55, 2.6, 'AWD', 70, 7500, 3, 30],
  ['citybus', 'Marina City Bus', 'City bus', 'bus', 2.5, 10.5, 3.2, 10800, 290, 1150, 85, 2.4, 8, 0.44, 5.5, 'RWD', 220, 14000, 4, 22],
  ['schoolbus', 'Sunrise School Bus', 'School bus', 'school', 2.45, 9, 3.05, 8500, 235, 880, 80, 2.7, 9, 0.46, 4.8, 'RWD', 170, 11000, 3, 24],
  ['minibus', 'Citylink Mini', 'Mini bus', 'mini', 2.1, 6.4, 2.6, 3700, 150, 370, 110, 3.5, 11, 0.5, 3.6, 'RWD', 90, 4500, 2, 29],
  ['van', 'Parcel Van', 'Delivery van', 'van', 2, 5.5, 2.55, 2450, 145, 340, 125, 4.2, 12, 0.5, 3.3, 'FWD', 75, 1800, 1, 31],
  ['pickup', 'Frontier Pickup', 'Pickup truck', 'pickup', 2.03, 5.4, 1.88, 2240, 225, 430, 150, 5, 12.5, 0.48, 3.2, 'AWD', 80, 4500, 2, 34],
  ['cargo', 'Hauler 18T', 'Heavy cargo truck', 'truck', 2.5, 9.5, 3.5, 12000, 410, 1800, 95, 2, 7.5, 0.4, 5.2, 'RWD', 350, 18000, 4, 19],
  ['motorcycle', 'Coast 500', 'Motorcycle', 'motorcycle', 0.85, 2.1, 1.25, 205, 48, 46, 165, 8, 17, 0.48, 1.43, 'RWD', 16, 2300, 1, 75],
  ['sportbike', 'Pulse 900', 'Sports bike', 'sportbike', 0.78, 2.06, 1.18, 195, 145, 98, 245, 13, 21, 0.4, 1.42, 'RWD', 17, 10000, 3, 90],
  ['scooter', 'Breeze 125', 'Scooter', 'scooter', 0.75, 1.85, 1.25, 115, 10, 11, 85, 3.8, 11, 0.65, 1.28, 'RWD', 6, 800, 1, 100],
  ['mountainbike', 'Ridge MTB', 'Mountain bicycle', 'bicycle', 0.65, 1.8, 1.1, 15, 0.4, 55, 38, 1.6, 8, 0.7, 1.12, 'RWD', 0, 0, 1, 0],
  ['roadbike', 'Aero Road', 'Road bicycle', 'roadbike', 0.48, 1.76, 1.03, 9, 0.45, 48, 48, 1.8, 8.5, 0.58, 1.06, 'RWD', 0, 500, 1, 0],
];

export const VEHICLES = definitions.map(([id, name, category, shape, width, length, height, mass, hp, torque, maxSpeed, acceleration, braking, steering, wheelbase, drivetrain, fuel, price, level, pitch]) => ({
  id, name, category, shape, width, length, height, mass, hp, torque, maxSpeed, acceleration, braking, steering, wheelbase, drivetrain, fuel, price, level, pitch,
  group: ['bus', 'school', 'mini', 'van', 'pickup', 'truck'].includes(shape) ? 'Commercial' : width < 1 ? 'Two-wheelers' : 'Cars',
  wheels: width < 1 ? 2 : 4,
  bicycle: ['bicycle', 'roadbike'].includes(shape),
  grip: shape === 'offroad' ? 10 : mass > 3000 ? 7 : width < 1 ? 12 : 11,
  offroad: ['offroad', 'suv', 'pickup', 'bicycle'].includes(shape) ? 0.7 : 0.35,
  centerOfGravity: height * (mass > 3000 ? 0.48 : 0.38),
  color: shape === 'school' ? '#f3bb39' : shape === 'truck' ? '#d37251' : shape === 'bus' ? '#7ec3b4' : '#cef36b',
}));
export const PAINTS = [
  { id: 'lime', name: 'Acid lime', color: '#cef36b', price: 0 },
  { id: 'pearl', name: 'Pearl white', color: '#e6ece8', price: 100 },
  { id: 'ocean', name: 'Ocean blue', color: '#4f9fbf', price: 150 },
  { id: 'ember', name: 'Ember red', color: '#df654b', price: 150 },
  { id: 'midnight', name: 'Midnight', color: '#394b60', price: 200 },
  { id: 'gold', name: 'Saffron gold', color: '#e5b853', price: 300 },
];
export function getVehicle(id) {
  const vehicle = VEHICLES.find((item) => item.id === id);
  if (!vehicle) throw new Error(`Unknown vehicle: ${id}`);
  return vehicle;
}
