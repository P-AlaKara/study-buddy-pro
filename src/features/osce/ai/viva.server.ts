import type { ExaminerQuestion, OsceMode } from "../schema";
import { buildVivaGradingPrompt, VIVA_GRADER_SYSTEM } from "./prompts";
import { generateOsceJson } from "./text-model.server";
import { validateVivaGrade, vivaGradeOutputSchema } from "./validation";

/** Grade one free-text viva answer against its authored marking points. */
export async function gradeVivaWithAi(input: {
  stationTitle: string;
  stationContext: string;
  question: ExaminerQuestion;
  answer: string;
  followUpPrompt: string | null;
  followUpAnswer: string | null;
  allowFollowUp: boolean;
  mode: OsceMode;
}) {
  const output = await generateOsceJson({
    system: VIVA_GRADER_SYSTEM,
    prompt: buildVivaGradingPrompt(input),
    schema: vivaGradeOutputSchema,
    temperature: 0.1,
    maxOutputTokens: 900,
  });
  return validateVivaGrade(output, input.question, {
    answer: input.answer,
    followUpPrompt: input.followUpPrompt,
    followUpAnswer: input.followUpAnswer,
    allowFollowUp: input.allowFollowUp && !input.followUpPrompt,
  });
}
