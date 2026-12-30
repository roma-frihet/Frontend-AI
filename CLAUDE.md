# CLAUDE.md

이 문서는 AI(Claude Code)가 이 레포에서 일관되게 작업하기 위한 규칙이다. 코드는 대부분 AI가 작성하므로, 아래 규칙을 임의로 어기지 말 것.

> Next.js 버전에 따라 API/규칙이 다를 수 있다. 코드를 쓰기 전에 `AGENTS.md`의 안내대로 `node_modules/next/dist/docs/`의 관련 문서를 확인한다.

## 프로젝트 개요

- **프론트엔드 전용 레포**다. 백엔드(Kotlin + Spring, DDD)는 별도 레포이다.
- 백엔드는 springdoc으로 `/v3/api-docs`에 `openapi.json`을 바로 내보낸다. (별도 스펙 저장소 없음)
- 프론트는 `npm run api:sync`로 그 스펙을 받아 orval로 타입/React Query 훅을 생성해 사용한다. (스펙 기반 연동)
- 로그인·회원가입·토큰 발급은 백엔드가 아니라 **Supabase Auth**가 한다. 백엔드에는 토큰만 `Authorization: Bearer`로 보낸다.
- 스택: Next.js(App Router) · TypeScript · Tailwind CSS v4 · shadcn/ui · @tanstack/react-query · orval · Supabase Auth · Playwright

## 폴더 구조

```
src/app/                # Next.js App Router (페이지, layout, providers.tsx)
src/components/ui/      # shadcn/ui 컴포넌트 (CLI로 생성, 직접 크게 수정 금지)
src/components/         # 도메인 컴포넌트 (ui 컴포넌트를 조합/래핑)
src/api/generated/      # orval 생성물 (수정 금지, api:gen으로만 갱신)
src/lib/                # 유틸, query client 등
e2e/                    # Playwright 테스트
api/                    # 받아온 openapi.json 위치 (api:sync 결과)
scripts/                # 보조 스크립트 (sync-spec.mjs 등)
.claude/skills/         # AI 스킬 (hallmark)
DESIGN.md               # 디자인 판단 기준
```

## 스타일 규칙

- 색상·간격·폰트·radius는 `src/app/globals.css`의 **CSS 변수(토큰)와 Tailwind 테마**만 사용한다.
- 임의의 hex/rgb 값, `px` 하드코딩, `text-[13px]`·`bg-[#fff]` 같은 임의값(arbitrary value) 금지.
- 필요한 값이 토큰에 없으면 코드에 박지 말고, 토큰 추가를 먼저 제안한다.

## 컴포넌트 규칙

- 새 컴포넌트를 만들기 전에 `src/components/ui`를 먼저 확인한다.
- 없으면 `npx shadcn@latest add <name>`으로 추가한다.
- `components/ui`는 직접 크게 수정하지 말고, `src/components/`에서 **감싸서(wrapping)** 사용한다.
- 현재 shadcn 스타일(base-nova)에는 `form` 컴포넌트가 없고 `field`가 대신 쓰인다.
- 카드·안내 상자·글자 버튼·로딩/빈/오류 상태는 `DESIGN.md`의 "공통 컴포넌트"를 쓴다. 화면에서 곡률·그림자·여백을 직접 조합하지 않는다.

## API 규칙

- 서버 호출은 **반드시 `src/api/generated`의 훅으로만** 한다.
- 생성물은 손으로 수정하지 않는다.
- API의 형태(경로, 필드, 응답)를 추측해서 `fetch`를 직접 작성하지 않는다.
- 스펙이 바뀌었다면 먼저 `npm run api:update`를 실행한다. 백엔드가 떠 있어야 한다.
- 브라우저는 백엔드를 직접 부르지 않는다. `next.config.ts`의 rewrites가 `/api/v1/*`을 넘긴다 (백엔드에 CORS 설정이 없다).
- 토큰은 `src/lib/api-fetcher.ts`가 Supabase 세션에서 꺼내 자동으로 붙인다. 화면에서 직접 다루지 않는다.

## 디자인 규칙

- 디자인 판단은 `DESIGN.md`를 따른다.
- `DESIGN.md`나 테마를 바꿔야 하면 **바로 바꾸지 말고 먼저 제안**한다.
- 새 화면/페이지 디자인에는 `.claude/skills/hallmark` 스킬을 사용한다.

## 완료 조건

- `npm run check`(typecheck → lint → build)가 통과해야 한다.
- 화면을 변경했다면 Playwright MCP로 직접 띄워서(`npm run dev`) 확인한다.
- 주요 동작을 추가했다면 `e2e/`에 테스트를 추가하고 `npm run e2e`로 확인한다.

## e2e 규칙

e2e는 **사용자가 무엇을 해서 어떤 결과를 얻는지**를 확인한다. 디자인을 바꿔도 깨지지 않아야 한다.

- 넣는다: 로그인·풀이·제출·차시 열기 같은 시나리오, 실패했을 때의 안내와 다시 시도, 다음 사람에게 앞 사람의 정보가 보이지 않음, 공개 전 점수와 정답이 드러나지 않음, 실제로 났던 버그의 재발 확인.
- 넣지 않는다: 카드 높이, 여백, 색, 글꼴, 애니메이션처럼 모양만 확인하는 테스트. 모양은 PR의 스크린샷으로 본다.
- 모양은 사용자가 일을 못 하게 될 때만 시나리오 안에서 확인한다. (제출 버튼이 가려짐, 좁은 화면에서 잘림, 글자가 겹쳐 읽을 수 없음) 이때도 정한 숫자나 색과 견주지 않고 "겹치지 않는다", "화면 안에 있다"로 적는다.
- 새 테스트를 만들기 전에 같은 화면의 테스트를 찾아, 이어서 확인할 수 있으면 거기에 더한다.

## 작업 흐름

- 작업 흐름은 Superpowers 플러그인을 쓴다. 코드를 바꾸는 요청은 `.claude/skills/feature-workflow`를 따라 `explorer` → `planner` → 이슈 → `implementer` → `reviewer` → 화면 증거 → PR 순서로 진행한다.
- 규칙이 겹치면 이 문서와 `feature-workflow`가 Superpowers보다 우선한다. 워크트리는 쓰지 않고, 계획 문서(`docs/superpowers/`)는 커밋하지 않는다.
- 화면을 바꾼 PR에는 e2e로 찍은 스크린샷과 GIF를 붙인다.

## 브랜치/커밋

`docs/CONVENTION.md`를 따른다. (`<type>/<설명>`, `<type>: <한글 설명>`)

- 작업 브랜치에서는 계획의 Task 하나를 끝낼 때마다 묻지 않고 커밋한다.
- 작업이 끝나면 묻지 않고 푸시하고 `develop`으로 PR을 연다. PR 본문에는 이슈의 AC를 얼마나 충족했는지 적는다.
- `develop`, `main`에 직접 커밋하거나 푸시하지 않는다. PR은 사용자가 요청할 때만 병합한다.
- `pr-assets` 브랜치는 PR 이미지 보관용이다. `pr-evidence.sh`만 여기에 쓴다.

## 자주 쓰는 명령어

| 명령어 | 설명 |
| --- | --- |
| `npm run dev` | 로컬 개발 환경 실행 (localhost:3000) |
| `npm run build` | 프로덕션 빌드 |
| `npm run typecheck` | 타입 체크 |
| `npm run lint` | ESLint |
| `npm run check` | typecheck → lint → build |
| `npm run e2e` | Playwright 테스트 (로컬은 개발 서버, CI는 배포용 빌드) |
| `npm run e2e:build` | CI처럼 배포용 빌드를 만들어 Playwright 테스트 |
| `npm run api:sync` | 백엔드에서 openapi.json 받기 |
| `npm run api:gen` | orval로 타입/훅 생성 |
| `npm run api:update` | api:sync → api:gen → typecheck |
| `npx shadcn@latest add <name>` | shadcn 컴포넌트 추가 |
