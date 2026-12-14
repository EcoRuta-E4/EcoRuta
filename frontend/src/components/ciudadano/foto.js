// Prepara la foto de una denuncia en el navegador antes de enviarla:
// la reduce a máximo 1280 px por lado y a máximo 500 KB (límite del backend y de Neon).

export const TIPOS_FOTO = ['image/jpeg', 'image/png', 'image/webp'];
export const MAXIMO_BYTES = 500 * 1024;
const LADO_MAXIMO = 1280;

const cargarImagen = (archivo) =>
  new Promise((resolve, reject) => {
    const url = URL.createObjectURL(archivo);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('No pudimos abrir la imagen. Prueba con otra foto.'));
    };
    img.src = url;
  });

const aBlob = (canvas, calidad) => new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', calidad));

const aBase64 = (blob) =>
  new Promise((resolve, reject) => {
    const lector = new FileReader();
    lector.onload = () => resolve(String(lector.result));
    lector.onerror = () => reject(new Error('No pudimos leer la foto.'));
    lector.readAsDataURL(blob);
  });

/**
 * Devuelve { tipo: 'image/jpeg', datos: base64 sin prefijo, vistaPrevia: dataURL, bytes }.
 * Lanza un Error con mensaje en español si el archivo no sirve.
 */
export async function prepararFoto(archivo) {
  if (!TIPOS_FOTO.includes(archivo.type)) {
    throw new Error('La foto debe ser JPG, PNG o WebP.');
  }
  const img = await cargarImagen(archivo);
  let escala = Math.min(1, LADO_MAXIMO / Math.max(img.naturalWidth, img.naturalHeight));

  // Se prueba con menos calidad y, si no alcanza, con menos tamaño
  for (let intento = 0; intento < 6; intento += 1) {
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.naturalWidth * escala));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * escala));
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff'; // fondo blanco para PNG con transparencia
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    for (const calidad of [0.85, 0.72, 0.6]) {
      const blob = await aBlob(canvas, calidad);
      if (blob && blob.size <= MAXIMO_BYTES) {
        const vistaPrevia = await aBase64(blob);
        return { tipo: 'image/jpeg', datos: vistaPrevia.split(',')[1], vistaPrevia, bytes: blob.size };
      }
    }
    escala *= 0.75;
  }
  throw new Error('No logramos dejar la foto por debajo de 500 KB. Prueba con otra.');
}

export const kb = (bytes) => `${Math.round(bytes / 1024)} KB`;
