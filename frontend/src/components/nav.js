export const SECCIONES = [
  { to: '/dashboard', label: 'Dashboard', icon: 'home' },
  { to: '/vehiculos', label: 'Vehículos', icon: 'vehiculos' },
  { to: '/conductores', label: 'Conductores', icon: 'users' },
  { to: '/barrios', label: 'Barrios y Rutas', icon: 'nodes', match: ['/barrios', '/rutas'] },
  { to: '/mapa-rutas', label: 'Mapa de Rutas', icon: 'map' },
  { to: '/puntos-recoleccion', label: 'Puntos de recolección', icon: 'pin' },
  { to: '/programacion', label: 'Programación', icon: 'calendar' },
  { to: '/simulacion', label: 'Simulación', icon: 'play' },
];
