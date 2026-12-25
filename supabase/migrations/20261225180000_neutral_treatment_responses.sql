-- Treatment responses that gave the diagnosis away.
--
-- What a student reads straight after giving a treatment (its response, the
-- alternatives for a changed patient, and the safety warning) sometimes named
-- the diagnosis or the right next step while the case was still running. These
-- now say only what happens. Responses that end the case are unchanged, and the
-- debrief still explains each harmful choice.
--
-- Follows 20261225120000_neutral_treatment_notes.sql. A text is replaced only
-- where it still reads exactly as it was seeded, in the published case and in
-- any draft. Wording changed in the studio is kept.

BEGIN;

CREATE TEMP TABLE neutral_responses (
  case_id uuid NOT NULL,
  old_text text NOT NULL,
  new_text text NOT NULL,
  PRIMARY KEY (case_id, old_text)
) ON COMMIT DROP;

INSERT INTO neutral_responses (case_id, old_text, new_text)
VALUES
  ('a1000000-0000-4000-8000-000000000001',
   'Oxygen is applied via a non-rebreather mask. Her saturation climbs only to {spo2}%: better, but she is still hypoxaemic until the cause is treated.',
   'Oxygen is applied via a non-rebreather mask. Her saturation climbs only to {spo2}%: better, but she is still hypoxaemic.'),
  ('a1000000-0000-4000-8000-000000000001',
   'Thrombolysis is given although her blood pressure is holding at {bp}. Without shock, it exposes Amara to major and intracranial bleeding risk for no survival benefit.',
   'Thrombolysis is given. Her blood pressure is holding at {bp}, and she now needs close watching for bleeding.'),
  ('a1000000-0000-4000-8000-000000000001',
   'Thrombolysis is given on top of therapeutic anticoagulation, although her blood pressure is holding at {bp}. Without shock, the combination adds major and intracranial bleeding risk for no survival benefit.',
   'Thrombolysis is given on top of therapeutic anticoagulation. Her blood pressure is holding at {bp}, and she now needs close watching for bleeding.'),
  ('a1000000-0000-4000-8000-000000000001',
   'Antibiotics are given, but they do not address her worsening hypoxaemia or thromboembolic disease.',
   'Antibiotics are given. She is no less breathless, and her saturation is {spo2}%.'),
  ('a1000000-0000-4000-8000-000000000002',
   'IV esmolol is titrated: heart rate falls to {hr} bpm (target ≤60) and right-arm pressure to {bp}. Systolic is still above the 100–120 target; with the rate controlled, a vasodilator can now be added safely.',
   'IV esmolol is titrated: heart rate falls to {hr} bpm and right-arm pressure to {bp}.'),
  ('a1000000-0000-4000-8000-000000000002',
   'IV esmolol blunts the reflex tachycardia from the vasodilator: heart rate falls to {hr} bpm (target ≤60) and right-arm pressure to {bp}.',
   'IV esmolol blunts the reflex tachycardia from the vasodilator: heart rate falls to {hr} bpm and right-arm pressure to {bp}.'),
  ('a1000000-0000-4000-8000-000000000002',
   'GTN lowers the pressure to {bp}, but reflex tachycardia to {hr} bpm increases the force on the injured aortic wall.',
   'GTN lowers the pressure to {bp}, but his heart rate climbs to {hr} bpm.'),
  ('a1000000-0000-4000-8000-000000000002',
   'Add a vasodilator only after beta-blockade has controlled the heart rate; otherwise reflex tachycardia increases aortic wall shear.',
   'The heart rate was not controlled first, so lowering the pressure set off a reflex tachycardia.'),
  ('a1000000-0000-4000-8000-000000000002',
   'The cardiothoracic team accepts him on the clinical picture and activates the emergency theatre pathway for suspected type A dissection, asking for CT aortography on the way.',
   'The cardiothoracic team accepts him on the clinical picture, alerts theatre and asks for urgent imaging on the way.'),
  ('a1000000-0000-4000-8000-000000000002',
   'The cardiothoracic team comes straight down: with falling pressure and a likely haemopericardium, he is taken directly to theatre.',
   'The cardiothoracic team comes straight down. With his pressure falling, he is taken directly to theatre.'),
  ('a1000000-0000-4000-8000-000000000002',
   'Early surgical discussion is appropriate as soon as type A dissection is strongly suspected; do not wait for every result.',
   'An urgent referral needs findings that support it, but there is no need to wait for every result.'),
  ('a1000000-0000-4000-8000-000000000002',
   'Antithrombotic treatment is given for presumed ACS. His pressure drops to {bp} as the risk of catastrophic haemorrhage rises sharply.',
   'Aspirin and heparin are given for presumed ACS. His pressure drops to {bp}.'),
  ('a1000000-0000-4000-8000-000000000002',
   'The antacid has no effect. His pain continues while definitive imaging and impulse control are delayed.',
   'The antacid has no effect. His pain continues.'),
  ('a1000000-0000-4000-8000-000000000003',
   'A fixed-rate IV insulin infusion (0.1 units/kg/hour) is started with the fluids running. Hourly glucose, ketone and potassium checks are set up.',
   'A fixed-rate IV insulin infusion (0.1 units/kg/hour) is started. Hourly blood checks are set up.'),
  ('a1000000-0000-4000-8000-000000000003',
   'A fixed-rate IV insulin infusion is finally started. Ketone production will now switch off, but the acidosis was allowed to deepen for too long.',
   'A fixed-rate IV insulin infusion is started and hourly blood checks are set up. He is still breathing at {rr} a minute.'),
  ('a1000000-0000-4000-8000-000000000003',
   'IV ondansetron settles the vomiting. It does nothing for the cause.',
   'IV ondansetron settles the vomiting.'),
  ('a1000000-0000-4000-8000-000000000003',
   'Bicarbonate is pushed to ''fix the pH''. His potassium drops further and the sodium load adds to the osmotic stress on his brain — with no faster recovery of the acidosis.',
   'Bicarbonate is given. His potassium falls, and he is no more alert.'),
  ('a1000000-0000-4000-8000-000000000003',
   'He vomits the oral rehydration solution within minutes. Ten minutes pass without IV fluid while his pressure drifts down to {bp}.',
   'He vomits the oral rehydration solution within minutes. Over the next ten minutes his pressure drifts down to {bp}.'),
  ('a1000000-0000-4000-8000-000000000003',
   'The surgical registrar examines him, finds a soft abdomen and asks whether anyone has checked a glucose. Ten minutes gone.',
   'The surgical registrar examines him, finds a soft abdomen and does not plan an operation. Ten minutes have passed.'),
  ('a1000000-0000-4000-8000-000000000004',
   'A warmed 500 mL crystalloid bolus runs in under pressure. HR {hr}, BP {bp}: better, but only blood and a surgeon will fix the source.',
   'A warmed 500 mL crystalloid bolus runs in under pressure. HR {hr}, BP {bp}.'),
  ('a1000000-0000-4000-8000-000000000004',
   'Two rapid warmed boluses are given through both lines. Her pressure climbs to {bp} and she opens her eyes — but she has already lost a lot of blood.',
   'Two rapid warmed boluses are given through both lines. Her pressure climbs to {bp} and she opens her eyes.'),
  ('a1000000-0000-4000-8000-000000000004',
   'The gynaecology registrar accepts her on the picture of a positive pregnancy test, pain and shock, and books the emergency theatre for laparoscopy.',
   'The gynaecology registrar accepts her on the clinical picture and books the emergency theatre for laparoscopy.'),
  ('a1000000-0000-4000-8000-000000000004',
   'The gynaecology team comes straight down. With a shocked patient and a positive pregnancy test she goes directly to theatre for laparotomy.',
   'The gynaecology team comes straight down. She is now in shock and goes directly to theatre for laparotomy.'),
  ('a1000000-0000-4000-8000-000000000004',
   'The gynaecology registrar reviews the free fluid on your bedside scan and takes her straight to theatre for laparoscopic salpingectomy.',
   'The gynaecology registrar reviews the free fluid on your bedside scan and takes her straight to theatre for laparoscopy.'),
  ('a1000000-0000-4000-8000-000000000004',
   'Call gynaecology as soon as pregnancy is confirmed in a woman with pain and signs of bleeding; do not wait for a formal scan.',
   'An urgent referral needs findings that support it, but there is no need to wait for a formal scan.'),
  ('a1000000-0000-4000-8000-000000000004',
   'Methotrexate is given. It will take days to work; she is bleeding into her abdomen now and needs an operation, not a drug.',
   'Methotrexate is given. Her pain continues, and her pressure is {bp}.'),
  ('a1000000-0000-4000-8000-000000000004',
   'The surgical registrar reviews her, asks for a pregnancy test and a gynaecology opinion, and twelve minutes have passed while she keeps bleeding.',
   'The surgical registrar reviews her but does not list her for theatre. Twelve minutes have passed, and her pressure is {bp}.'),
  ('a1000000-0000-4000-8000-000000000004',
   'IV antibiotics for presumed pelvic inflammatory disease are given. She is afebrile, has no discharge, and is still bleeding.',
   'IV antibiotics are given for presumed pelvic inflammatory disease. Her pain continues, and her pressure is {bp}.');

DO $$
DECLARE
  item record;
  wording record;
  next_published text;
  next_draft text;
BEGIN
  FOR item IN
    SELECT id, published::text AS published, draft::text AS draft
    FROM public.clinical_cases
    WHERE id IN (SELECT case_id FROM neutral_responses)
    FOR UPDATE
  LOOP
    next_published := item.published;
    next_draft := item.draft;
    -- Quoted as JSON, a text matches only a whole value, never part of one.
    FOR wording IN
      SELECT to_jsonb(old_text)::text AS old_json, to_jsonb(new_text)::text AS new_json
      FROM neutral_responses
      WHERE case_id = item.id
    LOOP
      next_published := replace(next_published, wording.old_json, wording.new_json);
      next_draft := replace(next_draft, wording.old_json, wording.new_json);
    END LOOP;

    IF next_published IS DISTINCT FROM item.published OR next_draft IS DISTINCT FROM item.draft THEN
      UPDATE public.clinical_cases
      SET published = next_published::jsonb,
          draft = next_draft::jsonb,
          version = version + 1,
          updated_at = now()
      WHERE id = item.id;
    END IF;
  END LOOP;
END
$$;

COMMIT;
