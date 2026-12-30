// CI에서 한 번 실패했다가 다시 돌려 통과한 테스트를 경고와 실행 요약에 적는다.
// 통과로만 보이면 불안정한 테스트가 쌓이는 것을 아무도 모른다.
import { appendFileSync, existsSync, readFileSync } from "node:fs";

const file = "test-results/e2e.json";
if (!existsSync(file)) {
  console.log("e2e 결과가 없어 건너뜁니다.");
  process.exit(0);
}

const flaky = [];
const visit = (suite) => {
  for (const spec of suite.specs ?? []) {
    if (spec.tests.some((test) => test.status === "flaky")) flaky.push(spec);
  }
  for (const child of suite.suites ?? []) visit(child);
};
for (const suite of JSON.parse(readFileSync(file, "utf8")).suites) visit(suite);

for (const { file: spec, line, title } of flaky) {
  console.log(`::warning file=e2e/${spec},line=${line},title=불안정한 테스트::${title}`);
}

const summary = flaky.length
  ? `### 다시 돌려서 통과한 테스트 ${flaky.length}개\n\n${flaky.map(({ file: spec, line, title }) => `- \`${spec}:${line}\` ${title}`).join("\n")}\n`
  : "다시 돌려서 통과한 테스트가 없습니다.\n";
console.log(summary);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary);
