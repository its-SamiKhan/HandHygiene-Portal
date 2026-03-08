-- Add new columns to public.observations
ALTER TABLE public.observations
ADD COLUMN role text,
ADD COLUMN submission_type text CHECK (submission_type IN ('photo', 'digital', 'both')),
ADD COLUMN image_public_url text,
ADD COLUMN structured_data jsonb,
ADD COLUMN compliance_percent numeric;

-- Enable logical replication for Realtime on observations table
begin;
  -- remove the supabase_realtime publication if it doesn't exist to prevent errors, though typically it does.
  -- we'll just add the table directly.
  alter publication supabase_realtime add table public.observations;
commit;

-- Create function to calculate compliance
CREATE OR REPLACE FUNCTION calculate_compliance()
RETURNS trigger AS $$
DECLARE
  opp jsonb;
  total_actions int := 0;
  total_opportunities int := 0;
BEGIN
  -- Only calculate if we have structured data and it is a digital/both submission
  IF NEW.submission_type IN ('digital', 'both') AND NEW.structured_data IS NOT NULL THEN
    
    -- Iterate over each opportunity in the JSONB array
    -- Ensure opportunities exists and is an array
    IF jsonb_typeof(NEW.structured_data->'opportunities') = 'array' THEN
      FOR opp IN SELECT * FROM jsonb_array_elements(NEW.structured_data->'opportunities') LOOP
        total_opportunities := total_opportunities + 1;
        
        -- If any compliant action (HR or HW) is true, we count it as a compliant action
        -- Assuming structured_data format: { "opportunities": [ { "actions": { "hr": true, "hw": false, "missed": false } } ] }
        IF (opp->'actions'->>'hr')::boolean = true OR (opp->'actions'->>'hw')::boolean = true THEN
           total_actions := total_actions + 1;
        END IF;
      END LOOP;

      -- Calculate percentage
      IF total_opportunities > 0 THEN
        NEW.compliance_percent := round((total_actions::numeric / total_opportunities::numeric) * 100, 2);
      ELSE
        NEW.compliance_percent := 0;
      END IF;
    END IF;

  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create the trigger
DROP TRIGGER IF EXISTS compliance_calc_trigger ON public.observations;
CREATE TRIGGER compliance_calc_trigger
BEFORE INSERT OR UPDATE ON public.observations
FOR EACH ROW
EXECUTE FUNCTION calculate_compliance();
