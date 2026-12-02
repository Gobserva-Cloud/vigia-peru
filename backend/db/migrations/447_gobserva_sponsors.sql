-- Quien quiere patrocinar Gobserva (gobserva.cloud/sponsors, 2026-12-02): lo que dejó en el formulario. La API
-- (POST /gobserva/sponsors) escribe aquí cuando la tabla existe; sin ella, el aviso por correo a hello@gobserva.cloud es
-- el registro. Datos de contacto de quien los dio para que le escribamos: no se publican ni se comparten.

CREATE TABLE IF NOT EXISTS gobserva_sponsors (
  id            bigserial PRIMARY KEY,
  creado        timestamptz NOT NULL DEFAULT now(),
  tipo          text NOT NULL CHECK (tipo IN ('empresa', 'persona', 'organizacion', 'medio', 'academia')),
  nombre        text NOT NULL,
  organizacion  text,
  cargo         text,
  email         text NOT NULL,
  telefono      text,
  pais          text,
  apoyo         text[] NOT NULL DEFAULT '{}',
  monto         text,
  mensaje       text,
  origen        text,
  -- Lo que hizo el equipo: nuevo, conversando, cerrado o descartado.
  estado        text NOT NULL DEFAULT 'nuevo' CHECK (estado IN ('nuevo', 'conversando', 'cerrado', 'descartado'))
);

CREATE INDEX IF NOT EXISTS idx_gobserva_sponsors_creado ON gobserva_sponsors (creado DESC);

COMMENT ON TABLE gobserva_sponsors IS
  'Interesados en patrocinar Gobserva, del formulario de gobserva.cloud/sponsors. Datos de contacto: nunca se exponen por la API pública. Migración 447.';

-- La API escribe; el panel lee. Sólo los roles que existan (en DEV no están todos).
DO $$
DECLARE r text;
BEGIN
  FOREACH r IN ARRAY ARRAY['vigia_api', 'vigia_api_admin'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
      EXECUTE format('GRANT SELECT, INSERT ON gobserva_sponsors TO %I', r);
      EXECUTE format('GRANT USAGE, SELECT ON SEQUENCE gobserva_sponsors_id_seq TO %I', r);
    END IF;
  END LOOP;
END $$;
