-- Treatment names and notes that gave the diagnosis away.
--
-- Students read a treatment's name and risk note before choosing it, and some
-- named the diagnosis or said the treatment was wrong ("Catastrophic risk from
-- untreated pulmonary embolism"). They now describe the treatment's own risks;
-- the debrief still explains why a choice was harmful.
--
-- Each text is replaced only where it still reads exactly as it was seeded, in
-- the published case and in any draft. Wording changed in the studio is kept.

BEGIN;

CREATE TEMP TABLE neutral_wording (
  case_id uuid NOT NULL,
  action_id text NOT NULL,
  field text NOT NULL,
  old_text text NOT NULL,
  new_text text NOT NULL,
  PRIMARY KEY (case_id, action_id, field)
) ON COMMIT DROP;

INSERT INTO neutral_wording (case_id, action_id, field, old_text, new_text)
VALUES
  ('a1000000-0000-4000-8000-000000000001', 'give_thrombolysis', 'riskNote',
   'Major and intracranial bleeding risk; reserved for haemodynamic instability in PE.',
   'Major bleeding risk, including intracranial bleeding.'),
  ('a1000000-0000-4000-8000-000000000001', 'give_antibiotics', 'riskNote',
   'Adverse drug effects and delay of correct treatment.',
   'Allergy and other adverse drug effects.'),
  ('a1000000-0000-4000-8000-000000000001', 'discharge_anxiety', 'riskNote',
   'Catastrophic risk from untreated pulmonary embolism.',
   'Sends the patient home without further monitoring.'),
  ('a1000000-0000-4000-8000-000000000002', 'give_vasodilator_alone', 'riskNote',
   'Without prior rate control, reflex tachycardia increases shear on the aortic wall.',
   'Can drop the blood pressure and cause a reflex tachycardia.'),
  ('a1000000-0000-4000-8000-000000000002', 'give_acs_antithrombotics', 'riskNote',
   'Can worsen bleeding into the aortic wall, pericardium, or rupture site.',
   'Bleeding risk; check contraindications first.'),
  ('a1000000-0000-4000-8000-000000000002', 'give_thrombolysis', 'riskNote',
   'Potentially fatal in aortic dissection.',
   'Major bleeding risk, including intracranial bleeding.'),
  ('a1000000-0000-4000-8000-000000000002', 'give_ppi', 'riskNote',
   'Dangerous delay of definitive treatment.',
   'Takes time to see whether it helps.'),
  ('a1000000-0000-4000-8000-000000000002', 'discharge_reflux', 'riskNote',
   'Catastrophic risk from untreated type A dissection.',
   'Sends the patient home without further monitoring.'),
  ('a1000000-0000-4000-8000-000000000003', 'start_iv_fluids', 'riskNote',
   'Reassess after each bolus; avoid over-rapid correction in young patients.',
   'Reassess after each bolus; risk of fluid overload.'),
  ('a1000000-0000-4000-8000-000000000003', 'give_bicarbonate', 'riskNote',
   'No proven benefit in DKA; worsens hypokalaemia and risks cerebral oedema.',
   'Adds a large sodium load and can lower potassium.'),
  ('a1000000-0000-4000-8000-000000000003', 'give_oral_rehydration_only', 'riskNote',
   'Dangerous delay in a shocked, vomiting patient.',
   'Relies on the patient keeping fluids down.'),
  ('a1000000-0000-4000-8000-000000000003', 'request_surgical_review', 'riskNote',
   'Diverts attention from the metabolic emergency.',
   'Takes time while you wait for the review.'),
  ('a1000000-0000-4000-8000-000000000003', 'discharge_gastroenteritis', 'riskNote',
   'Catastrophic risk from untreated ketoacidosis.',
   'Sends the patient home without further monitoring.'),
  ('a1000000-0000-4000-8000-000000000004', 'start_fluid_resuscitation', 'riskNote',
   'Permissive targets: enough to perfuse, not enough to dilute and dislodge clot.',
   'Reassess after each bolus; risk of fluid overload.'),
  ('a1000000-0000-4000-8000-000000000004', 'transfuse_blood', 'riskNote',
   'Transfusion reactions; give anti-D later if RhD negative.',
   'Risk of transfusion reactions.'),
  ('a1000000-0000-4000-8000-000000000004', 'give_methotrexate', 'label',
   'Give methotrexate for the ectopic',
   'Give methotrexate'),
  ('a1000000-0000-4000-8000-000000000004', 'give_methotrexate', 'riskNote',
   'Medical management is only for stable, unruptured ectopics with low hCG.',
   'Can harm the bone marrow and liver; needs baseline bloods and follow-up.'),
  ('a1000000-0000-4000-8000-000000000004', 'refer_for_appendicectomy', 'riskNote',
   'Wrong team, wrong operation, long delay.',
   'Anaesthetic and surgical risks.'),
  ('a1000000-0000-4000-8000-000000000004', 'give_antibiotics_pid', 'riskNote',
   'Treats a diagnosis she does not have while the real one progresses.',
   'Allergy and other adverse drug effects.'),
  ('a1000000-0000-4000-8000-000000000004', 'discharge_with_analgesia', 'riskNote',
   'Catastrophic risk from an untreated ruptured ectopic pregnancy.',
   'Sends the patient home without further monitoring.');

-- A case's actions, in order, with the wording above applied.
CREATE OR REPLACE FUNCTION pg_temp.reworded(target uuid, definition jsonb) RETURNS jsonb
LANGUAGE sql STABLE AS $$
  SELECT jsonb_set(definition, '{actions}', (
    SELECT jsonb_agg(
      item.action || COALESCE(
        (SELECT jsonb_object_agg(w.field, w.new_text)
         FROM neutral_wording w
         WHERE w.case_id = target
           AND w.action_id = item.action->>'id'
           AND w.old_text = item.action->>w.field),
        '{}'::jsonb)
      ORDER BY item.position)
    FROM jsonb_array_elements(definition->'actions') WITH ORDINALITY AS item(action, position)
  ))
$$;

UPDATE public.clinical_cases c
SET published = next.published,
    draft = next.draft,
    version = c.version + 1,
    updated_at = now()
FROM (
  SELECT id,
    CASE WHEN jsonb_array_length(published->'actions') > 0
      THEN pg_temp.reworded(id, published) ELSE published END AS published,
    CASE WHEN jsonb_array_length(draft->'actions') > 0
      THEN pg_temp.reworded(id, draft) ELSE draft END AS draft
  FROM public.clinical_cases
  WHERE id IN (SELECT case_id FROM neutral_wording)
) next
WHERE c.id = next.id
  AND (c.published IS DISTINCT FROM next.published OR c.draft IS DISTINCT FROM next.draft);

COMMIT;
