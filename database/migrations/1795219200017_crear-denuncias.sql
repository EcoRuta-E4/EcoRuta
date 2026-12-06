-- Up Migration
-- Denuncias ciudadanas (panel ciudadano): reportes publicos de basura acumulada, puntos criticos, etc.
-- Las fotos van en PostgreSQL (BYTEA) porque el disco gratuito de Render se borra en cada despliegue.
-- Limite de Neon: una foto por denuncia y maximo 500 KB (lo comprueba el backend).
CREATE TABLE denuncias (
  id              SERIAL PRIMARY KEY,
  usuario_id      INTEGER      NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  barrio_id       INTEGER      NOT NULL REFERENCES barrios(id)  ON DELETE RESTRICT,
  categoria       VARCHAR(30)  NOT NULL
                  CHECK (categoria IN ('basura_acumulada', 'punto_critico', 'quema_basura', 'camion_no_paso', 'otro')),
  titulo          VARCHAR(120) NOT NULL CHECK (char_length(titulo) BETWEEN 5 AND 120),
  descripcion     TEXT         NOT NULL CHECK (char_length(descripcion) BETWEEN 20 AND 1000),
  -- Ubicacion opcional, siempre dentro de los limites del Distrito de Buenaventura
  latitud         NUMERIC(9,6) NULL CHECK (latitud  IS NULL OR latitud  BETWEEN 3.0 AND 4.3),
  longitud        NUMERIC(9,6) NULL CHECK (longitud IS NULL OR longitud BETWEEN -77.7 AND -76.4),
  estado          VARCHAR(15)  NOT NULL DEFAULT 'pendiente'
                  CHECK (estado IN ('pendiente', 'en_revision', 'atendida', 'rechazada')),
  respuesta_admin TEXT         NULL,
  oculta          BOOLEAN      NOT NULL DEFAULT FALSE,
  creado_en       TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  actualizado_en  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  -- Latitud y longitud van juntas: las dos o ninguna
  CONSTRAINT denuncias_ubicacion_completa CHECK ((latitud IS NULL) = (longitud IS NULL))
);

CREATE INDEX denuncias_barrio_idx    ON denuncias (barrio_id);
CREATE INDEX denuncias_estado_idx    ON denuncias (estado);
CREATE INDEX denuncias_creado_idx    ON denuncias (creado_en DESC);
CREATE INDEX denuncias_usuario_idx   ON denuncias (usuario_id, creado_en DESC);

-- Una sola foto por denuncia (la llave primaria es la misma denuncia)
CREATE TABLE denuncia_fotos (
  denuncia_id INTEGER     PRIMARY KEY REFERENCES denuncias(id) ON DELETE CASCADE,
  tipo_mime   VARCHAR(20) NOT NULL CHECK (tipo_mime IN ('image/jpeg', 'image/png', 'image/webp')),
  datos       BYTEA       NOT NULL,
  creado_en   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- "Apoyar" una denuncia: uno por usuario
CREATE TABLE denuncia_apoyos (
  denuncia_id INTEGER     NOT NULL REFERENCES denuncias(id) ON DELETE CASCADE,
  usuario_id  INTEGER     NOT NULL REFERENCES usuarios(id)  ON DELETE CASCADE,
  creado_en   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (denuncia_id, usuario_id)
);

-- Cambios de estado hechos por el administrador, con la respuesta publica opcional
CREATE TABLE denuncia_historial (
  id          SERIAL PRIMARY KEY,
  denuncia_id INTEGER     NOT NULL REFERENCES denuncias(id) ON DELETE CASCADE,
  estado      VARCHAR(15) NOT NULL
              CHECK (estado IN ('pendiente', 'en_revision', 'atendida', 'rechazada')),
  comentario  TEXT        NULL,
  usuario_id  INTEGER     NULL REFERENCES usuarios(id) ON DELETE SET NULL,
  creado_en   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX denuncia_historial_denuncia_idx ON denuncia_historial (denuncia_id, creado_en);

-- Down Migration
DROP TABLE denuncia_historial;
DROP TABLE denuncia_apoyos;
DROP TABLE denuncia_fotos;
DROP TABLE denuncias;
