/**
 * Base de datos simulada en memoria para las pruebas de flujos (ECO-29).
 *
 * Las pruebas de flujos recorren la API de punta a punta (login, vehículos, conductores, rutas,
 * turnos y programaciones) sin PostgreSQL. Esta "base" guarda los datos en listas de JavaScript y
 * responde a las mismas consultas SQL que envían los servicios del backend, así lo que se crea en un
 * paso se puede leer, editar o usar en el siguiente.
 *
 * Límites (dichos claramente):
 * - Solo entiende las consultas que usan los flujos probados. Si un servicio cambia su SQL, la prueba
 *   falla con "SQL no soportado por la base simulada" en vez de pasar en falso.
 * - fn_conflictos_programacion (migración 13) se reproduce aquí en JavaScript con la misma regla:
 *   mismo vehículo o conductor, estado programada, fechas que se tocan, un día de la semana en común
 *   y horarios de turno que se cruzan. La función SQL real se prueba en integracion-programaciones.test.js,
 *   que necesita una base PostgreSQL (TEST_DATABASE_URL).
 * - BEGIN guarda una copia de los datos y ROLLBACK la restaura: así se comprueba que una operación que
 *   falla a mitad de camino no deja nada guardado.
 */

const MINUTOS_DIA = 24 * 60;

const errorPg = (code, constraint, mensaje) => Object.assign(new Error(mensaje), { code, constraint });

// 1 = lunes ... 7 = domingo, igual que EXTRACT(ISODOW ...) de PostgreSQL.
const diaIso = (fecha) => {
  const dia = new Date(`${fecha}T00:00:00Z`).getUTCDay();
  return dia === 0 ? 7 : dia;
};

const aMinutos = (hora) => {
  const [h, m] = hora.split(':').map(Number);
  return h * 60 + m;
};

// Un turno que cruza la medianoche (22:00 a 06:00) termina "al día siguiente", como en la migración 13.
const intervaloTurno = (turno) => {
  const ini = aMinutos(turno.hora_inicio);
  const finBase = aMinutos(turno.hora_fin);
  return { ini, fin: finBase > ini ? finBase : finBase + MINUTOS_DIA };
};

const filas = (lista) => ({ rows: lista, rowCount: lista.length });

export const crearBaseSimulada = ({ usuarios = [], barrios = [] } = {}) => {
  let tablas = {
    usuarios: usuarios.map((u, i) => ({ id: i + 1, activo: true, ...u })),
    barrios: barrios.map((nombre, i) => ({ id: i + 1, nombre })),
    vehiculos: [],
    conductores: [],
    rutas: [],
    ruta_barrios: [],
    turnos: [],
    programaciones: [],
    programacion_dias: [],
  };
  const secuencias = {};
  let copiaTransaccion = null;

  const siguienteId = (tabla) => {
    secuencias[tabla] = (secuencias[tabla] || 0) + 1;
    return secuencias[tabla];
  };
  const buscar = (tabla, id) => tablas[tabla].find((fila) => fila.id === Number(id));

  // ---- Vistas: lo que devuelven las consultas con columnas calculadas ----

  const vistaRuta = (ruta) => {
    const trazado = ruta.trazado ?? null;
    return {
      id: ruta.id,
      nombre: ruta.nombre,
      descripcion: ruta.descripcion,
      tipo_servicio: ruta.tipo_servicio,
      estado: ruta.estado,
      creado_en: ruta.creado_en,
      tiene_trazado: trazado !== null,
      total_puntos: trazado ? trazado.length : 0,
      trazado,
      barrios: tablas.ruta_barrios
        .filter((rb) => rb.ruta_id === ruta.id)
        .map((rb) => buscar('barrios', rb.barrio_id))
        .sort((a, b) => a.nombre.localeCompare(b.nombre))
        .map((b) => ({ id: b.id, nombre: b.nombre })),
    };
  };

  const vistaTurno = (turno) => {
    const { ini, fin } = intervaloTurno(turno);
    return {
      ...turno,
      cruza_medianoche: aMinutos(turno.hora_fin) < aMinutos(turno.hora_inicio),
      duracion_minutos: fin - ini,
      programaciones_vigentes: tablas.programaciones.filter((p) => p.turno_id === turno.id && p.estado === 'programada').length,
    };
  };

  const vistaConductor = (conductor) => ({ ...conductor, nombre: `${conductor.nombres} ${conductor.apellidos}` });

  const diasDe = (programacionId) =>
    tablas.programacion_dias
      .filter((d) => d.programacion_id === programacionId)
      .map((d) => d.dia_semana)
      .sort((a, b) => a - b);

  // Igual que v_programaciones_detalle + las columnas que pide el servicio de programaciones.
  const detalleProgramacion = (p) => {
    const ruta = buscar('rutas', p.ruta_id);
    const vehiculo = buscar('vehiculos', p.vehiculo_id);
    const conductor = buscar('conductores', p.conductor_id);
    const turno = buscar('turnos', p.turno_id);
    return {
      id: p.id,
      estado: p.estado,
      fecha_inicio: p.fecha_inicio,
      fecha_fin: p.fecha_fin,
      dias_semana: diasDe(p.id),
      ruta_id: ruta.id,
      ruta: ruta.nombre,
      ruta_con_trazado: ruta.trazado != null,
      vehiculo_id: vehiculo.id,
      placa: vehiculo.placa,
      conductor_id: conductor.id,
      conductor: `${conductor.nombres} ${conductor.apellidos}`,
      turno_id: turno.id,
      turno: turno.nombre,
      hora_inicio: turno.hora_inicio,
      hora_fin: turno.hora_fin,
      creado_en: p.creado_en,
    };
  };

  const ordenarDetalle = (a, b) =>
    a.fecha_inicio.localeCompare(b.fecha_inicio) || a.hora_inicio.localeCompare(b.hora_inicio) || a.id - b.id;

  // fn_conflictos_programacion de la migración 13, en JavaScript.
  const conflictos = ([vehiculoId, conductorId, turnoId, inicio, fin, dias, ignorarId]) => {
    const nuevo = intervaloTurno(buscar('turnos', turnoId));
    const otros = tablas.programaciones.filter(
      (p) =>
        p.estado === 'programada' &&
        (ignorarId == null || p.id !== Number(ignorarId)) &&
        p.fecha_inicio <= fin &&
        p.fecha_fin >= inicio &&
        diasDe(p.id).some((dia) => dias.includes(dia))
    );
    const seCruzan = (p) => {
      const otro = intervaloTurno(buscar('turnos', p.turno_id));
      return otro.ini < nuevo.fin && nuevo.ini < otro.fin;
    };
    const resultado = [
      ...otros.filter((p) => p.vehiculo_id === Number(vehiculoId) && seCruzan(p)).map((p) => ({ tipo: 'vehiculo', p })),
      ...otros.filter((p) => p.conductor_id === Number(conductorId) && seCruzan(p)).map((p) => ({ tipo: 'conductor', p })),
    ];
    // ORDER BY c.tipo_conflicto DESC, d.fecha_inicio, d.programacion_id
    return resultado
      .sort((a, b) => b.tipo.localeCompare(a.tipo) || a.p.fecha_inicio.localeCompare(b.p.fecha_inicio) || a.p.id - b.p.id)
      .map(({ tipo, p }) => ({ tipo, ...detalleProgramacion(p) }));
  };

  // ---- Restricciones UNIQUE de las migraciones ----

  const exigirUnico = (tabla, fila, idPropio = null) => {
    const otros = tablas[tabla].filter((f) => f.id !== idPropio);
    if (tabla === 'vehiculos' && otros.some((f) => f.placa === fila.placa)) {
      throw errorPg('23505', 'vehiculos_placa_key', 'llave duplicada viola restricción de unicidad «vehiculos_placa_key»');
    }
    if (tabla === 'conductores') {
      if (otros.some((f) => f.documento === fila.documento)) throw errorPg('23505', 'conductores_documento_key', 'documento duplicado');
      if (otros.some((f) => f.numero_licencia === fila.numero_licencia)) {
        throw errorPg('23505', 'conductores_numero_licencia_key', 'licencia duplicada');
      }
    }
    if ((tabla === 'rutas' || tabla === 'turnos') && otros.some((f) => f.nombre.toLowerCase() === fila.nombre.toLowerCase())) {
      throw errorPg('23505', `${tabla}_nombre_unico`, 'nombre duplicado');
    }
  };

  // UPDATE tabla SET a = $1, b = $2 WHERE id = $3 [RETURNING ...]
  const actualizar = (tabla, asignaciones, parametros, posicionId, conRetorno) => {
    const fila = buscar(tabla, parametros[posicionId - 1]);
    if (!fila) return { rows: [], rowCount: 0 };

    const cambios = {};
    for (const asignacion of asignaciones.split(', ')) {
      const [, campo, posicion] = asignacion.match(/^(\w+) = \$(\d+)/);
      let valor = parametros[Number(posicion) - 1];
      if (campo === 'trazado' && typeof valor === 'string') valor = JSON.parse(valor);
      if (campo === 'capacidad_toneladas' && valor != null) valor = String(valor);
      cambios[campo] = valor;
    }
    exigirUnico(tabla, { ...fila, ...cambios }, fila.id);
    Object.assign(fila, cambios);

    if (!conRetorno) return { rows: [], rowCount: 1 };
    const vista = tabla === 'conductores' ? vistaConductor(fila) : { ...fila };
    return { rows: [vista], rowCount: 1 };
  };

  const ejecutar = async (sql, p = []) => {
    const s = sql.replace(/\s+/g, ' ').trim();

    // Transacciones
    if (s === 'BEGIN') {
      copiaTransaccion = structuredClone({ tablas, secuencias: { ...secuencias } });
      return filas([]);
    }
    if (s === 'COMMIT') {
      copiaTransaccion = null;
      return filas([]);
    }
    if (s === 'ROLLBACK') {
      if (copiaTransaccion) {
        tablas = copiaTransaccion.tablas;
        Object.keys(secuencias).forEach((k) => delete secuencias[k]);
        Object.assign(secuencias, copiaTransaccion.secuencias);
      }
      copiaTransaccion = null;
      return filas([]);
    }

    // Login (authController)
    if (s.includes('FROM usuarios WHERE LOWER(correo) = LOWER($1)')) {
      return filas(tablas.usuarios.filter((u) => u.correo.toLowerCase() === String(p[0]).toLowerCase()));
    }

    // UPDATE genérico (vehículos, conductores, rutas, turnos y programaciones)
    const update = s.match(/^UPDATE (\w+) SET (.+?) WHERE id = \$(\d+)( RETURNING .*)?$/);
    if (update) return actualizar(update[1], update[2], p, Number(update[3]), Boolean(update[4]));

    // ---- Vehículos ----
    if (s.startsWith('INSERT INTO vehiculos')) {
      const [placa, numero_interno, marca, modelo, capacidad, estado] = p;
      const fila = {
        id: 0,
        placa,
        numero_interno,
        marca,
        modelo,
        capacidad_toneladas: capacidad == null ? null : String(capacidad),
        estado,
        activo: true,
        creado_en: new Date().toISOString(),
      };
      exigirUnico('vehiculos', fila);
      fila.id = siguienteId('vehiculos');
      tablas.vehiculos.push(fila);
      return filas([{ ...fila }]);
    }
    if (/FROM vehiculos WHERE id = \$1/.test(s)) {
      const fila = buscar('vehiculos', p[0]);
      return filas(fila ? [{ ...fila }] : []);
    }
    if (/^SELECT .* FROM vehiculos( WHERE activo = (TRUE|FALSE))? ORDER BY id DESC$/.test(s)) {
      const soloActivos = s.includes('activo = TRUE') ? true : s.includes('activo = FALSE') ? false : null;
      const lista = tablas.vehiculos.filter((v) => soloActivos === null || v.activo === soloActivos);
      return filas(lista.map((v) => ({ ...v })).sort((a, b) => b.id - a.id));
    }

    // ---- Conductores ----
    if (s.includes('BOOL_OR(regexp_replace(documento')) {
      const [documento, licencia, exceptoId] = p;
      const otros = tablas.conductores.filter((c) => exceptoId == null || c.id !== Number(exceptoId));
      return filas([
        {
          documento: documento == null ? null : otros.some((c) => c.documento.replace(/[^0-9]/g, '') === documento),
          numero_licencia:
            licencia == null ? null : otros.some((c) => c.numero_licencia.toUpperCase().replace(/[^A-Z0-9]/g, '') === licencia),
        },
      ]);
    }
    if (s.startsWith('INSERT INTO conductores')) {
      const [nombres, apellidos, documento, telefono, numero_licencia, categoria_licencia, vencimiento_licencia, estado] = p;
      const fila = {
        id: 0,
        nombres,
        apellidos,
        documento,
        telefono,
        numero_licencia,
        categoria_licencia,
        vencimiento_licencia,
        estado,
        creado_en: new Date().toISOString(),
      };
      exigirUnico('conductores', fila);
      fila.id = siguienteId('conductores');
      tablas.conductores.push(fila);
      return filas([{ ...fila }]);
    }
    if (/FROM conductores WHERE id = \$1/.test(s)) {
      const fila = buscar('conductores', p[0]);
      return filas(fila ? [vistaConductor(fila)] : []);
    }

    // ---- Barrios y rutas ----
    if (s.startsWith('SELECT id FROM barrios WHERE id = ANY($1::int[])')) {
      return filas(tablas.barrios.filter((b) => p[0].includes(b.id)).map((b) => ({ id: b.id })));
    }
    if (s.startsWith('INSERT INTO rutas')) {
      const [nombre, descripcion, tipo_servicio, estado, trazado] = p;
      const fila = {
        id: 0,
        nombre,
        descripcion,
        tipo_servicio,
        estado,
        trazado: trazado ? JSON.parse(trazado) : null,
        creado_en: new Date().toISOString(),
      };
      exigirUnico('rutas', fila);
      fila.id = siguienteId('rutas');
      tablas.rutas.push(fila);
      return filas([{ id: fila.id }]);
    }
    if (s === 'DELETE FROM ruta_barrios WHERE ruta_id = $1') {
      tablas.ruta_barrios = tablas.ruta_barrios.filter((rb) => rb.ruta_id !== Number(p[0]));
      return filas([]);
    }
    if (s.startsWith('INSERT INTO ruta_barrios')) {
      p[1].forEach((barrioId) => tablas.ruta_barrios.push({ ruta_id: Number(p[0]), barrio_id: barrioId }));
      return filas([]);
    }
    if (s === 'SELECT 1 FROM rutas WHERE id = $1 FOR UPDATE') {
      return filas(buscar('rutas', p[0]) ? [{ '?column?': 1 }] : []);
    }
    if (/FROM rutas (r )?WHERE (r\.)?id = \$1/.test(s)) {
      const fila = buscar('rutas', p[0]);
      return filas(fila ? [vistaRuta(fila)] : []);
    }

    // ---- Turnos ----
    if (s.startsWith('INSERT INTO turnos')) {
      const [nombre, hora_inicio, hora_fin, activo] = p;
      const fila = { id: 0, nombre, hora_inicio, hora_fin, activo, creado_en: new Date().toISOString() };
      exigirUnico('turnos', fila);
      fila.id = siguienteId('turnos');
      tablas.turnos.push(fila);
      return filas([{ id: fila.id }]);
    }
    if (/FROM turnos (t )?WHERE (t\.)?id = \$1/.test(s)) {
      const fila = buscar('turnos', p[0]);
      return filas(fila ? [vistaTurno(fila)] : []);
    }

    // ---- Programaciones ----
    if (s.includes('fn_conflictos_programacion')) return filas(conflictos(p));
    if (s.startsWith('INSERT INTO programaciones')) {
      const [ruta_id, vehiculo_id, conductor_id, turno_id, fecha_inicio, fecha_fin] = p.map((v, i) => (i < 4 ? Number(v) : v));
      // Llaves foráneas (ON DELETE RESTRICT): 23503 si falta alguna referencia
      if (!buscar('rutas', ruta_id) || !buscar('vehiculos', vehiculo_id) || !buscar('conductores', conductor_id) || !buscar('turnos', turno_id)) {
        throw errorPg('23503', 'programaciones_fk', 'violación de llave foránea');
      }
      const fila = {
        id: siguienteId('programaciones'),
        ruta_id,
        vehiculo_id,
        conductor_id,
        turno_id,
        fecha_inicio,
        fecha_fin,
        estado: 'programada',
        creado_en: new Date().toISOString(),
      };
      tablas.programaciones.push(fila);
      return filas([{ id: fila.id }]);
    }
    if (s === 'DELETE FROM programacion_dias WHERE programacion_id = $1') {
      tablas.programacion_dias = tablas.programacion_dias.filter((d) => d.programacion_id !== Number(p[0]));
      return filas([]);
    }
    if (s.startsWith('INSERT INTO programacion_dias')) {
      for (const dia of p[1]) {
        if (dia < 1 || dia > 7) throw errorPg('23514', 'programacion_dias_dia_semana_check', 'día fuera de rango');
        tablas.programacion_dias.push({ programacion_id: Number(p[0]), dia_semana: dia });
      }
      return filas([]);
    }
    if (s.includes('FROM programaciones p WHERE p.id = $1 FOR UPDATE')) {
      const fila = buscar('programaciones', p[0]);
      if (!fila) return filas([]);
      const { ruta_id, vehiculo_id, conductor_id, turno_id, estado, fecha_inicio, fecha_fin } = fila;
      return filas([{ id: fila.id, ruta_id, vehiculo_id, conductor_id, turno_id, estado, fecha_inicio, fecha_fin, dias_semana: diasDe(fila.id) }]);
    }
    if (s.includes('FROM v_programaciones_detalle d JOIN programaciones p ON p.id = d.programacion_id')) {
      const porId = s.match(/WHERE d\.programacion_id = \$1$/);
      if (porId) {
        const fila = buscar('programaciones', p[0]);
        return filas(fila ? [detalleProgramacion(fila)] : []);
      }
      // Listado con filtros: d.campo = $n y, si viene, la fecha ($n::date BETWEEN ...)
      let lista = tablas.programaciones.map(detalleProgramacion);
      for (const [, campo, posicion] of s.matchAll(/d\.(\w+) = \$(\d+)/g)) {
        const valor = p[Number(posicion) - 1];
        lista = lista.filter((d) => String(d[campo]) === String(valor));
      }
      const fecha = s.match(/\$(\d+)::date BETWEEN d\.fecha_inicio AND d\.fecha_fin/);
      if (fecha) {
        const dia = p[Number(fecha[1]) - 1];
        lista = lista.filter((d) => d.fecha_inicio <= dia && dia <= d.fecha_fin && d.dias_semana.includes(diaIso(dia)));
      }
      return filas(lista.sort(ordenarDetalle));
    }

    throw new Error(`SQL no soportado por la base simulada: ${s.slice(0, 90)}`);
  };

  return {
    ejecutar,
    // Acceso de solo lectura para comprobar en las pruebas qué quedó guardado.
    get tablas() {
      return tablas;
    },
  };
};
