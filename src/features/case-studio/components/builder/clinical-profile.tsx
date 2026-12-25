import {
  CONDITIONS,
  CONDITION_IDS,
  isConditionId,
} from "@/features/case-challenge/results/conditions";
import type { ClinicalProfile, MedicalCase } from "@/features/case-challenge/schema";
import { describeCondition, ruleTitle } from "../../case-analysis";
import { ChipToggleGroup, Disclosure, Field, Panel, PanelHeading, Tag } from "../studio-ui";

type ProfileCondition = ClinicalProfile["conditions"][number];

/**
 * What is wrong with the patient, chosen from reusable conditions. They decide
 * the result of every test and examination the author leaves blank.
 */
export function ClinicalProfileEditor({
  definition,
  onChange,
}: {
  definition: MedicalCase;
  onChange: (next: MedicalCase) => void;
}) {
  const conditions = definition.clinicalProfile?.conditions ?? [];
  const save = (next: ProfileCondition[]) =>
    onChange({ ...definition, clinicalProfile: { conditions: next } });
  const known = conditions.filter(({ id }) => isConditionId(id));

  return (
    <Panel id="studio-profile">
      <PanelHeading
        level={3}
        title="Clinical profile"
        description="Students can order any test and do any examination. For the ones you don't write, these conditions decide what comes back. Choose everything that is truly wrong with this patient."
        aside={
          <Tag tone={known.length > 0 ? "accent" : "warn"}>
            {known.length} {known.length === 1 ? "condition" : "conditions"}
          </Tag>
        }
      />
      <ChipToggleGroup
        label="Conditions"
        options={CONDITION_IDS.map((id) => ({
          id,
          label: CONDITIONS[id].label,
          hint: CONDITIONS[id].description,
        }))}
        value={known.map(({ id }) => id)}
        onChange={(ids) =>
          save(ids.map((id) => conditions.find((condition) => condition.id === id) ?? { id }))
        }
      />
      {known.length > 0 && definition.deteriorationRules.length > 0 && (
        <Disclosure
          className="mt-4"
          title="When each condition starts"
          summary={known.some(({ when }) => when) ? "Some start later" : "All present on arrival"}
        >
          <div className="space-y-4">
            {known.map((condition) => (
              <Field
                key={condition.id}
                group
                label={isConditionId(condition.id) ? CONDITIONS[condition.id].label : condition.id}
                help={
                  condition.when
                    ? `Starts once: ${describeCondition(definition, condition.when).join(" and ")}`
                    : "Present on arrival. Choose an event if it only starts after one."
                }
              >
                <ChipToggleGroup
                  label="Starts after"
                  options={definition.deteriorationRules.map((rule) => ({
                    id: rule.id,
                    label: ruleTitle(definition, rule),
                  }))}
                  value={condition.when?.afterDeterioration ?? []}
                  onChange={(afterDeterioration) => {
                    const { afterDeterioration: _before, ...others } = condition.when ?? {};
                    const when = {
                      ...others,
                      ...(afterDeterioration.length > 0 ? { afterDeterioration } : {}),
                    };
                    save(
                      conditions.map((item) =>
                        item !== condition
                          ? item
                          : Object.keys(when).length > 0
                            ? { id: item.id, when }
                            : { id: item.id },
                      ),
                    );
                  }}
                />
              </Field>
            ))}
          </div>
        </Disclosure>
      )}
    </Panel>
  );
}
