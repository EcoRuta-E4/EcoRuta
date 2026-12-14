-- Up Migration
-- Foto de perfil de las cuentas (administrador o ciudadano) y foto de cada conductor.
-- Igual que las fotos de denuncias: van en PostgreSQL (BYTEA) porque el disco gratuito de Render
-- se borra en cada despliegue. Una foto por cuenta y una por conductor (la llave primaria es el dueño).
-- El navegador la recorta cuadrada y la reduce; el backend revisa tipo real y tamaño (máximo 500 KB).

CREATE TABLE usuario_fotos (
  usuario_id     INTEGER     PRIMARY KEY REFERENCES usuarios(id) ON DELETE CASCADE,
  tipo_mime      VARCHAR(20) NOT NULL CHECK (tipo_mime IN ('image/jpeg', 'image/png', 'image/webp')),
  datos          BYTEA       NOT NULL CHECK (octet_length(datos) <= 512000),
  actualizado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE conductor_fotos (
  conductor_id   INTEGER     PRIMARY KEY REFERENCES conductores(id) ON DELETE CASCADE,
  tipo_mime      VARCHAR(20) NOT NULL CHECK (tipo_mime IN ('image/jpeg', 'image/png', 'image/webp')),
  datos          BYTEA       NOT NULL CHECK (octet_length(datos) <= 512000),
  actualizado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Down Migration
DROP TABLE conductor_fotos;
DROP TABLE usuario_fotos;
