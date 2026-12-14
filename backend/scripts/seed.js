// Carga los archivos SQL de database/seeds (en orden alfabetico) en la base de DATABASE_URL.
// Uso:  npm run seed                   -> carga los datos de prueba
//       npm run seed -- --reset        -> vacia las tablas de datos (no usuarios) y vuelve a cargar
//       npm run seed -- --demo         -> ademas carga database/seeds/demo (ciudadanos de prueba con
//                                         contrasena conocida: SOLO en tu computador, nunca en Neon de produccion)
//       npm run seed -- --solo=004     -> carga solo los archivos cuyo nombre contiene "004", sin tocar
//                                         lo demas (sirve para agregar un archivo nuevo a una base ya cargada)
import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const carpeta = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../database/seeds');
const reiniciar = process.argv.includes('--reset');
const conDemo = process.argv.includes('--demo');
const solo = process.argv.find((arg) => arg.startsWith('--solo='))?.slice('--solo='.length) || null;

// --reset vacia todo: si despues solo se cargara un archivo, la base quedaria a medias.
if (reiniciar && solo) {
  console.error('No se puede usar --reset junto con --solo: --reset vacia todas las tablas de datos.');
  process.exit(1);
}

if (!process.env.DATABASE_URL) {
  console.error('Falta DATABASE_URL. Copia .env.example como backend/.env y pega la cadena de Neon (rama dev).');
  process.exit(1);
}

// Neon exige SSL; en una base local (localhost) no hace falta.
const local = /localhost|127\.0\.0\.1|[?&]host=\//.test(process.env.DATABASE_URL);
const cliente = new pg.Client({
  connectionString: process.env.DATABASE_URL,
  ssl: local ? false : { rejectUnauthorized: true },
});

const sqlDe = (dir) =>
  fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort().map((f) => path.join(dir, f));
// Los datos de demostracion van aparte (carpeta demo/) y solo se cargan con --demo.
const archivos = [...sqlDe(carpeta), ...(conDemo ? sqlDe(path.join(carpeta, 'demo')) : [])].filter(
  (archivo) => !solo || path.basename(archivo).includes(solo)
);
if (solo && archivos.length === 0) {
  console.error(`Ningun archivo de database/seeds contiene "${solo}" en su nombre.`);
  process.exit(1);
}

try {
  await cliente.connect();
  await cliente.query('BEGIN');
  if (reiniciar) {
    // usuarios no se toca: asi no se pierde el administrador inicial.
    // barrios NO va en el TRUNCATE: con CASCADE, PostgreSQL vaciaria tambien toda tabla que apunte a
    // barrios (usuarios.barrio_id, migracion 016) y se borraria el administrador. Se borra con DELETE:
    // usuarios.barrio_id queda en NULL (ON DELETE SET NULL).
    await cliente.query(`TRUNCATE ultima_posicion, posiciones, programacion_dias, programaciones,
      puntos_recoleccion, ruta_barrios, rutas, turnos, conductores, vehiculos,
      denuncias, publicaciones, jornadas RESTART IDENTITY CASCADE`);
    await cliente.query('DELETE FROM barrios');
    await cliente.query("SELECT setval(pg_get_serial_sequence('barrios', 'id'), 1, false)");
    console.log('Tablas de datos vaciadas.');
  }
  for (const archivo of archivos) {
    await cliente.query(fs.readFileSync(archivo, 'utf8'));
    console.log(`Cargado ${path.relative(carpeta, archivo)}`);
  }
  await cliente.query('COMMIT');
  console.log('Datos de prueba listos.');
} catch (error) {
  await cliente.query('ROLLBACK').catch(() => {});
  if (error.code === '23505') {
    console.error('Los datos de prueba ya existen. Usa `npm run seed -- --reset` para vaciar y volver a cargar.');
  } else {
    console.error('Error al cargar los datos:', error.message);
  }
  process.exitCode = 1;
} finally {
  await cliente.end();
}
