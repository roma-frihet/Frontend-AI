# PR 본문 형식

```markdown
## 요약
무엇을 왜 바꿨는지 2~3줄

Closes #{이슈 번호}

## 화면
pr-evidence.sh가 출력한 마크다운. 장면마다 어떤 AC를 보여주는지 한 줄씩 덧붙입니다.

> e2e의 목 데이터로 찍은 화면입니다.

## AC 충족 ({n}/{m})
| AC | 상태 | 근거 |
|---|---|---|
| AC1: ... | ✅ 충족 | e2e 테스트 이름, 화면 번호 |
| AC2: ... | ⚠️ 부분 | 빠진 것 |

## 변경 사항
- `{type}: ...` 커밋별 한 줄

## 검증
- `npm run check`: 통과
- `npm run e2e`: 통과 n개

## 리뷰 메모
reviewer가 남긴 medium, low 지적과 남은 일

🤖 Generated with [Claude Code](https://claude.com/claude-code)
```

- 상태는 ✅ 충족, ⚠️ 부분, ❌ 미충족 셋만 씁니다.
- ❌나 ⚠️가 있으면 요약에 이유를 적습니다. 숨기지 않습니다.
