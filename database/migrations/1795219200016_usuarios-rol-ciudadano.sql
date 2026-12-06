-- Up Migration
-- Cuentas de ciudadano para el panel ciudadano (crear denuncias, apoyarlas, publicar en el foro).
-- El valor por defecto de rol sigue siendo 'admin' porque los seeds y el script crear-admin dependen
-- de el; el backend SIEMPRE envia el rol de forma explicita al registrar ('ciudadano').
ALTER TABLE usuarios DROP CONSTRAINT usuarios_rol_check;
ALTER TABLE usuarios ADD CONSTRAINT usuarios_rol_check CHECK (rol IN ('admin', 'ciudadano'));

-- Barrio del ciudadano (opcional) y fecha en que acepto la politica de datos (Ley 1581 de 2012)
ALTER TABLE usuarios ADD COLUMN barrio_id INTEGER NULL REFERENCES barrios(id) ON DELETE SET NULL;
ALTER TABLE usuarios ADD COLUMN acepto_datos_en TIMESTAMPTZ NULL;

CREATE INDEX usuarios_rol_idx ON usuarios (rol);

-- Down Migration
-- Al volver atras se borran las cuentas de ciudadano: el CHECK anterior solo admite 'admin'.
DROP INDEX usuarios_rol_idx;
DELETE FROM usuarios WHERE rol = 'ciudadano';
ALTER TABLE usuarios DROP COLUMN acepto_datos_en;
ALTER TABLE usuarios DROP COLUMN barrio_id;
ALTER TABLE usuarios DROP CONSTRAINT usuarios_rol_check;
ALTER TABLE usuarios ADD CONSTRAINT usuarios_rol_check CHECK (rol IN ('admin'));
