import { SurveyorReport } from '../src/agents/roles/surveyor.js';
import { assertToolSchemaCompatible, toToolInputSchema } from '../src/agents/runtime/structured.js';
import { ExaminerReport } from '../src/schema/documents.js';

for (const [name, schema] of [
  ['SurveyorReport', SurveyorReport],
  ['ExaminerReport', ExaminerReport],
] as const) {
  const js = toToolInputSchema(schema);
  console.log(name, JSON.stringify(js).slice(0, 300));
  try {
    assertToolSchemaCompatible(js);
    console.log(name, 'OK');
  } catch (e) {
    console.log(name, 'FAIL', (e as Error).message);
  }
}
