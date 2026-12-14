-- Up Migration
-- Comunidad del panel ciudadano: foro (publicaciones y comentarios) y jornadas de limpieza.
-- Todo el texto se guarda como texto plano; el frontend nunca lo muestra como HTML.
CREATE TABLE publicaciones (
  id         SERIAL PRIMARY KEY,
  usuario_id INTEGER      NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  barrio_id  INTEGER      NULL     REFERENCES barrios(id)  ON DELETE SET NULL,
  categoria  VARCHAR(20)  NOT NULL CHECK (categoria IN ('consejo', 'pregunta', 'iniciativa', 'otro')),
  titulo     VARCHAR(120) NOT NULL CHECK (char_length(titulo) BETWEEN 5 AND 120),
  contenido  TEXT         NOT NULL CHECK (char_length(contenido) BETWEEN 10 AND 3000),
  oculta     BOOLEAN      NOT NULL DEFAULT FALSE,
  creado_en  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX publicaciones_creado_idx ON publicaciones (creado_en DESC);
CREATE INDEX publicaciones_usuario_idx ON publicaciones (usuario_id);

CREATE TABLE comentarios (
  id             SERIAL PRIMARY KEY,
  publicacion_id INTEGER     NOT NULL REFERENCES publicaciones(id) ON DELETE CASCADE,
  usuario_id     INTEGER     NOT NULL REFERENCES usuarios(id)      ON DELETE CASCADE,
  contenido      TEXT        NOT NULL CHECK (char_length(contenido) BETWEEN 2 AND 1000),
  oculto         BOOLEAN     NOT NULL DEFAULT FALSE,
  creado_en      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX comentarios_publicacion_idx ON comentarios (publicacion_id, creado_en);

-- Jornadas comunitarias: las crea el administrador
CREATE TABLE jornadas (
  id          SERIAL PRIMARY KEY,
  titulo      VARCHAR(120) NOT NULL CHECK (char_length(titulo) BETWEEN 5 AND 120),
  descripcion TEXT         NOT NULL CHECK (char_length(descripcion) BETWEEN 10 AND 3000),
  fecha       DATE         NOT NULL,
  hora_inicio TIME         NOT NULL,
  lugar       VARCHAR(150) NOT NULL,
  barrio_id   INTEGER      NULL REFERENCES barrios(id)  ON DELETE SET NULL,
  creado_por  INTEGER      NULL REFERENCES usuarios(id) ON DELETE SET NULL,
  creado_en   TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX jornadas_fecha_idx ON jornadas (fecha);

-- "Asistire": uno por usuario
CREATE TABLE jornada_asistentes (
  jornada_id INTEGER     NOT NULL REFERENCES jornadas(id) ON DELETE CASCADE,
  usuario_id INTEGER     NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  creado_en  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (jornada_id, usuario_id)
);

-- Down Migration
DROP TABLE jornada_asistentes;
DROP TABLE jornadas;
DROP TABLE comentarios;
DROP TABLE publicaciones;
