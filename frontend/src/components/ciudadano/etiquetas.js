// Etiquetas en español de los valores que guarda la base.
export const ESTADOS_DENUNCIA = {
  pendiente: 'Pendiente',
  en_revision: 'En revisión',
  atendida: 'Atendida',
  rechazada: 'Rechazada',
};

export const CATEGORIAS_DENUNCIA = {
  basura_acumulada: 'Basura acumulada',
  punto_critico: 'Punto crítico',
  quema_basura: 'Quema de basura',
  camion_no_paso: 'El camión no pasó',
  otro: 'Otro',
};

export const CATEGORIAS_FORO = {
  consejo: 'Consejo',
  pregunta: 'Pregunta',
  iniciativa: 'Iniciativa',
  otro: 'Otro',
};

// Foto por defecto de cada categoría cuando la denuncia no tiene foto
export const FOTO_CATEGORIA = {
  basura_acumulada: '/img/trabajadores.jpg',
  punto_critico: '/img/trabajadores.jpg',
  quema_basura: '/img/comunidad.jpg',
  camion_no_paso: '/img/recoleccion.jpg',
  otro: '/img/faro.jpg',
};
