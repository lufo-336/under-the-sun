-- Storico delle segnalazioni: la prima classificazione automatica (colonne *_llm
-- da tutte nulle ad almeno una valorizzata) non è una modifica fatta da una persona.
-- Si saltano SOLO categoria, urgenza e impianto_id; lo stato si registra sempre.
-- Il trigger tr_segnalazione_storico non si tocca: CREATE OR REPLACE lo mantiene.

-- migrate:up

CREATE OR REPLACE FUNCTION registra_storico_segnalazione() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  chi integer := NULLIF(current_setting('app.utente_id', true), '')::integer;
  -- Prima classificazione automatica: non è una modifica fatta da una persona.
  prima_classificazione boolean :=
    OLD.categoria_llm IS NULL AND OLD.urgenza_llm IS NULL AND OLD.impianto_id_llm IS NULL
    AND (NEW.categoria_llm IS NOT NULL OR NEW.urgenza_llm IS NOT NULL OR NEW.impianto_id_llm IS NOT NULL);
BEGIN
  IF NEW.stato IS DISTINCT FROM OLD.stato THEN
    INSERT INTO storico_segnalazione (segnalazione_id, utente_id, campo, valore_prima, valore_dopo)
    VALUES (NEW.id, chi, 'stato', OLD.stato, NEW.stato);
  END IF;
  IF NEW.categoria IS DISTINCT FROM OLD.categoria AND NOT prima_classificazione THEN
    INSERT INTO storico_segnalazione (segnalazione_id, utente_id, campo, valore_prima, valore_dopo)
    VALUES (NEW.id, chi, 'categoria', OLD.categoria, NEW.categoria);
  END IF;
  IF NEW.urgenza IS DISTINCT FROM OLD.urgenza AND NOT prima_classificazione THEN
    INSERT INTO storico_segnalazione (segnalazione_id, utente_id, campo, valore_prima, valore_dopo)
    VALUES (NEW.id, chi, 'urgenza', OLD.urgenza, NEW.urgenza);
  END IF;
  IF NEW.impianto_id IS DISTINCT FROM OLD.impianto_id AND NOT prima_classificazione THEN
    INSERT INTO storico_segnalazione (segnalazione_id, utente_id, campo, valore_prima, valore_dopo)
    VALUES (NEW.id, chi, 'impianto_id', OLD.impianto_id::text, NEW.impianto_id::text);
    -- Se cambia l'impianto, i collegamenti ad anomalie di altri impianti non valgono più.
    DELETE FROM segnalazione_anomalia sa
    USING anomalia a
    WHERE sa.segnalazione_id = NEW.id
      AND a.id = sa.anomalia_id
      AND a.impianto_id IS DISTINCT FROM NEW.impianto_id;
  END IF;
  RETURN NULL;
END;
$$;

-- migrate:down

CREATE OR REPLACE FUNCTION registra_storico_segnalazione() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  chi integer := NULLIF(current_setting('app.utente_id', true), '')::integer;
BEGIN
  IF NEW.stato IS DISTINCT FROM OLD.stato THEN
    INSERT INTO storico_segnalazione (segnalazione_id, utente_id, campo, valore_prima, valore_dopo)
    VALUES (NEW.id, chi, 'stato', OLD.stato, NEW.stato);
  END IF;
  IF NEW.categoria IS DISTINCT FROM OLD.categoria THEN
    INSERT INTO storico_segnalazione (segnalazione_id, utente_id, campo, valore_prima, valore_dopo)
    VALUES (NEW.id, chi, 'categoria', OLD.categoria, NEW.categoria);
  END IF;
  IF NEW.urgenza IS DISTINCT FROM OLD.urgenza THEN
    INSERT INTO storico_segnalazione (segnalazione_id, utente_id, campo, valore_prima, valore_dopo)
    VALUES (NEW.id, chi, 'urgenza', OLD.urgenza, NEW.urgenza);
  END IF;
  IF NEW.impianto_id IS DISTINCT FROM OLD.impianto_id THEN
    INSERT INTO storico_segnalazione (segnalazione_id, utente_id, campo, valore_prima, valore_dopo)
    VALUES (NEW.id, chi, 'impianto_id', OLD.impianto_id::text, NEW.impianto_id::text);
    -- Se cambia l'impianto, i collegamenti ad anomalie di altri impianti non valgono più.
    DELETE FROM segnalazione_anomalia sa
    USING anomalia a
    WHERE sa.segnalazione_id = NEW.id
      AND a.id = sa.anomalia_id
      AND a.impianto_id IS DISTINCT FROM NEW.impianto_id;
  END IF;
  RETURN NULL;
END;
$$;
