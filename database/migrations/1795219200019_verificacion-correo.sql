-- Up Migration
-- Confirmacion del correo de las cuentas y recuperacion de contrasena por correo.
-- Las cuentas que ya existen (administradores y datos de prueba) quedan como confirmadas.
ALTER TABLE usuarios ADD COLUMN correo_verificado_en TIMESTAMPTZ NULL;
UPDATE usuarios SET correo_verificado_en = NOW();

-- Enlaces de un solo uso que se envian por correo. Solo se guarda el hash SHA-256 del token:
-- quien lea la base no puede usar los enlaces.
CREATE TABLE tokens_cuenta (
  id          SERIAL PRIMARY KEY,
  usuario_id  INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  tipo        VARCHAR(20) NOT NULL CHECK (tipo IN ('verificacion', 'restablecer')),
  token_hash  CHAR(64) NOT NULL UNIQUE,
  expira_en   TIMESTAMPTZ NOT NULL,
  usado_en    TIMESTAMPTZ NULL,
  creado_en   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX tokens_cuenta_usuario_tipo_idx ON tokens_cuenta (usuario_id, tipo);

-- Down Migration
DROP TABLE tokens_cuenta;
ALTER TABLE usuarios DROP COLUMN correo_verificado_en;
