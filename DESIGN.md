# DESIGN.md

디자인 판단의 기준 문서.

**기준은 디자인 목업(`교사_학생 사이트.html`)이다.** 화면을 만들 때는 목업을 먼저 보고 그대로 옮긴다.
단 **동작과 흐름은 백엔드 스펙이 기준이다.** 목업은 서버가 없던 시절에 만들어져 실제와 다른 시나리오가 섞여 있다.
둘이 어긋나면 백엔드를 따르고, 어긋난 지점은 기록해 둔다(맨 아래).
학생 화면의 모양은 "학생 화면" 절을 따른다.

변경이 필요하면 코드를 바로 고치지 말고 먼저 제안한다.

## 서비스 성격 / 톤

수업 시간에 쓰는 복습 퀴즈. 쓰는 사람은 **중학생과 교사**다.

- 학생 화면은 한 번에 하나만 묻는다. 수업 중 몇 분 쓰고 끝난다.
- 교사 화면은 넓은 관리 화면이다. 표와 대시보드가 중심이다.
- 톤은 차분하고 단정하다. 장식보다 읽히는 것이 먼저다.

## 글(문구)

화면에 적는 문장은 **쓰는 사람이 다음에 무엇을 하면 되는지**를 말한다.
시스템이 왜 그렇게 동작하는지는 적지 않는다. 그건 코드 주석에 쓸 말이다.

```
✗  이미 연 적 있는 차시에는 문제를 더할 수 없습니다. 점수의 분모가 달라지기 때문입니다.
✓  이미 학생에게 연 차시입니다. 새 문제는 다음 차시에 넣어 주세요.

✗  고칠 수 있는 답안이 없습니다. 학생이 시작조차 하지 않은 문제는 교사도 손댈 수 없습니다.
✓  아직 푼 문제가 없습니다. 학생이 문제를 풀면 여기에서 결과를 고칠 수 있습니다.

✗  없습니다.
✓  모두 잘 따라오고 있습니다.
```

- **학생·교사 모두 `~해요`체**로 쓴다(2026-11-28 결정). 클래스팅·토스 같은 서비스의 말투를 기준으로 한다.
- 빈 화면에는 **무엇을 하면 채워지는지**를 적는다. "없어요"로 끝내지 않는다. 갈 곳이 있으면 링크를 함께 둔다.
- 내부 용어(분모, 응시 기록, 세그먼트, phase, 수업=학년+과목 묶음)를 그대로 쓰지 않는다.
- 서버가 주는 `detail`은 사람에게 보여 줘도 되는 문장이므로 그대로 쓴다.
  단 입력값 검증 오류처럼 `필드명: 메시지` 꼴은 "입력한 내용을 다시 확인해 주세요."로 바꿔 보여 준다(`api-fetcher`).

### 쓰지 않는 문장

개발할 때 정한 규칙이나 주의사항을 화면에 옮기지 않는다. 아래 네 가지가 보이면 고친다.

| 패턴 | ✗ | ✓ |
|---|---|---|
| 동작 방식 설명 | 학교와 학번을 고르면 아이디가 자동으로 만들어져요. | 학교와 학번만 있으면 가입할 수 있어요. |
| 하지 말라는 경고 | 잘못 고르면 다른 친구 자리에 들어가니 꼭 확인해 주세요. | 학번이 맞는지 한 번 더 확인해 주세요. |
| 드문 예외를 미리 설명 | 예약한 시각에 열리지 않은 채 마감 시각이 지나면 예약이 취소됩니다. | (평소엔 적지 않고, 그 상황이 생기면 그때 알린다) |
| 시스템 구조 설명 | 같은 학년·과목의 반은 차시와 문제를 함께 씁니다. | 한 번 만들면 같은 학년·과목의 모든 반에서 쓸 수 있어요. |

- 폼만 보고 알 수 있는 내용("이메일과 비밀번호로 로그인합니다")은 설명을 달지 않는다.
- 같은 안내는 한 화면에 한 번만 둔다.
- 정보를 가운뎃점(` · `)이나 화살표(`→`)로 이어 붙이지 않는다. 요소를 나누거나 문장으로 쓴다.
  차시는 `LessonName`(번호는 흐린 색, 제목은 본문색)으로, 글자만 필요하면 `lessonLabel()`로 "3차시 광합성"처럼 쓴다.
  "차시·문제 준비"처럼 두 단어를 묶은 이름(띄어 쓰지 않은 ·)은 괜찮다.
  학생 화면은 "학생 화면" 절을 따른다.
- 설명이 정말 필요한 곳(되돌릴 수 없는 동작, 다시 볼 수 없는 정보)에만 한두 문장으로 쓴다.

### 용어

한 개념은 한 이름으로만 부른다. 학생 화면과 교사 화면도 같은 이름을 쓴다.

| 쓰는 말 | 쓰지 않는 말 |
|---|---|
| 수업 코드 / 수업 참여하기 / 참여하기 | 합류 코드, 코드로 수업 추가, 연결하기 |
| 응답 안 함 | 미응시, 미응답, 답하지 않음 |
| (학생 화면) 수업이 끝나면 | (학생 화면) 마감 — 교사 화면에서만 쓴다 |
| 오답이에요 / 시간이 끝났어요 | 아쉬워요, 답을 내지 못했어요 |

## 타이포그래피

- 본문·제목 모두 **Noto Sans KR** (`--font-sans`). 400 / 500 / 700 / 800을 쓴다.
- 본문 기본 크기는 브라우저 기본값을 따른다. 임의의 `px`를 쓰지 않는다.
- 숫자를 비교해 보여 주는 자리(점수, 통계)는 `tabular-nums`를 쓴다.
- 학생 화면은 "학생 화면" 절을 따른다.

## 컬러 토큰

`src/app/globals.css`의 변수만 쓴다. hex·rgb 직접 입력, `text-[13px]` 같은 임의값은 금지한다.

| 쓰임 | 토큰 |
|---|---|
| 배경 / 글자 | `--background` / `--foreground` |
| 카드 | `--card`, 그림자는 `--shadow-card` |
| 주색 (파랑) | `--primary`, 진한 `--primary-deep`, 옅은 `--primary-soft` |
| 보조 (연보라) | `--accent`, 진한 `--accent-deep`, 강조 `--accent-strong` |
| 경계선 | `--border` |
| 흐린 글자 | `--muted-foreground` |
| 성공 / 주의 / 오류 | `--success` / `--warning` / `--destructive` (각 `-soft` 배경 있음) |
| 차트 | `--chart-1`(내 점수, 파랑) ~ `--chart-5` |

**연보라는 비교값 전용이다.** 반 평균처럼 "내 값과 견주는 값"에 쓰고, 일반 강조에는 쓰지 않는다.

학생 화면은 "학생 화면" 절을 따른다.

화면은 라이트 하나뿐이다(2026-12-26 결정). 기기가 다크여도 라이트로 보인다. `dark:` 변형은 켜지지 않으므로 쓰지 않는다.

## 간격 / radius

- 카드 사이 기본 간격은 `--gap` (1.25rem).
- radius는 `--radius`(1rem)를 기준으로 세 가지만 쓴다: `rounded-lg`(카드) / `rounded-md`(버튼·입력·안내 상자·이미지) / `rounded-full`(칩·알약 버튼).
  `rounded-sm`, `rounded-xl` 이상은 쓰지 않는다(lint가 막는다).
- 페이지 최대 너비는 `--container` (1240px).
- 학생 화면은 "학생 화면" 절을 따른다.

## 공통 컴포넌트

곡률·테두리·그림자·여백·상태 문구를 화면마다 직접 조합하지 않는다. 아래 컴포넌트를 쓰면 저절로 맞춰진다.
없는 모양이 필요하면 화면에 클래스를 박지 말고 여기에 컴포넌트(또는 변형)를 먼저 추가한다.

| 쓰임 | 컴포넌트 | 위치 |
|---|---|---|
| 카드 | `Panel` (`size`: sm·md·lg, `as`: div·section·li·article) | `@/components/surface` |
| 누를 수 있는 카드(Link·button) | `panelClass({ interactive: true })` | `@/components/surface` |
| 옅은 색 안내 상자(요약·완료·주의) | `Callout` (`tone`: primary·success·warning·danger·neutral·outline) | `@/components/surface` |
| 상태 칩 | `Chip` | `@/components/surface` |
| 큰 버튼 | `AppButton` | `@/components/app-button` |
| 글자 버튼 / 글자 링크 | `TextButton` / `TextLink` (`tone`: primary·muted, `size`: sm·base) | `@/components/text-action` |
| 아이콘만 있는 버튼 | `IconButton` (`tone`: neutral·danger, `aria-label` 필수) | `@/components/text-action` |
| 여러 개 중 하나 고르기 | `ToggleChip` | `@/components/text-action` |
| 불러오는 중 | `LoadingState`, 선택 칸 placeholder는 `LOADING_TEXT` | `@/components/states` |
| 로딩 스켈레톤(데이터를 불러오는 동안 최종 레이아웃과 같은 크기로 자리를 잡는다. 빈 상태 문구나 "불러오는 중" 글자 대신 쓴다) | `LoadingSkeleton`(`role=status` 래퍼, 화면당 하나) 안에 `SkeletonBlock` | `@/components/states` |
| 비었음 | `EmptyState` (`action`으로 갈 곳 링크) | `@/components/states` |
| 오류 / 불러오기 실패 | `ErrorText` / `LoadError` | `@/components/states` |
| 문제 사진 (`onBroken`에 `useImageRefresh(refetch)`) | `QuestionImage` (`size`: full·thumb) | `@/components/question-image` |
| 입력 칸 · 선택 칸 · 탭 | `AppField`·`AppInput` / `AppSelect` / `AppTabs` | `@/components/app-*` |

`eslint.config.mjs`가 화면 코드에서 `shadow-card`, `rounded-sm`·`rounded-xl` 이상, "불러오는 중" 문구를 직접 쓰면 오류를 낸다.

학생 화면은 "학생 화면" 절의 공통 컴포넌트를 먼저 쓴다.

## 레이아웃 원칙

- 학생은 `/`가 곧 자기 홈이다. 하단 탭으로 홈, 수업, 상점, 마이를 오간다. 역할 선택 화면은 두지 않는다.
- 교사는 `/teacher` 아래 별도 관리 화면이다. 왼쪽 사이드바로 이동한다.
- 로그인·가입 화면은 가운데 정렬한 카드 하나로 끝낸다 (최대 560px). 학생 화면은 "학생 화면" 절을 따른다.
- 숫자는 점수 대신 **맞힌 문제 수 / 총 문제 수**로 보여 준다. 그래프만 점수 체계를 쓴다.

## 학생 화면

학생 화면은 새 학생 디자인을 그대로 옮긴 것이다(2026-12-26 결정). 앞 절과 겹치는 내용은 이 절이 먼저다.
여기에 없는 것(문구 말투, 용어, 백엔드 기준)은 앞 절을 그대로 따른다.

### 범위

- `src/app/(student)`와 `src/components/student`에만 적용한다. 교사·관리자 화면에서는 이 절의 토큰과 컴포넌트를 쓰지 않는다.
- 학생 색과 글꼴은 `globals.css`의 `.student-app` 안에서만 바뀐다. `:root`나 `<html>`에 걸지 않는다.
- 선택 목록처럼 `body` 끝에 그려지는 요소는 범위 밖이다. 그 요소에 `STUDENT_SCOPE`(`@/components/student/student-scope`)를 붙인다. 선택 칸은 `StudentSelect`가 이미 붙인다.
- 공용 컴포넌트의 기본 모양은 바꾸지 않는다. 학생 화면에서 다르게 보여야 하면 학생 전용 컴포넌트로 감싼다.

### 화면 틀

- 휴대폰 한 열이다. 넓은 화면에서는 393px 열(`max-w-st-col`)을 가운데에 두고 바깥은 `st-outside`로 채운다.
- 화면 전체가 아니라 본문만 스크롤된다.
- 하단 탭은 홈(`/`), 수업(`/classrooms`), 상점(`/shop`), 마이(`/mypage`) 네 개다. 탭이 있는 화면은 `StudentScreen`으로 만든다.
- 로그인, 가입, 비밀번호는 `StudentAuthShell`, 문제 풀이는 `QuizSheet`로 만들고 하단 탭을 두지 않는다.
  탭이 없는 화면의 최상위 요소에는 `data-student-no-nav`를 둔다. 그래야 배경 언덕이 화면 바닥에 닿는다.
- 확대는 막아 두었다. 문제 풀이만 두 손가락으로 확대할 수 있어, 그 화면의 입력 칸은 16px로 둔다.

### 글자

- 글꼴은 **Pretendard**다. 학생 화면에서만 받는다.
- 크기는 `st-text-*`를 쓴다. 이름이 곧 px이다(`st-text-12-5`는 12.5px). 11부터 20까지 `globals.css`에 있는 값만 쓴다.
- `text-st-14` 같은 이름은 만들지 않는다. `cn`이 `text-st-ink` 같은 글자색과 같은 종류로 보고 한쪽을 지운다.
- 공용 컴포넌트에 크기나 곡률을 넘길 때는 `st-text-16!`처럼 `!`를 붙인다. `cn`이 원래의 `text-sm`, `rounded-md`를 지워 주지 않는다.
- 가운뎃점(` · `)과 이모지는 디자인에 있는 대로 쓴다. 카드 제목 앞의 이모지는 `StudentCardTitle`의 `icon`으로 넣는다(화면 낭독기가 읽지 않는다).

### 색

이름은 모두 `st-`로 시작한다. 값은 `globals.css`에만 둔다.

| 쓰임 | 토큰 | 값 |
|---|---|---|
| 화면 바탕 / 넓은 화면의 바깥 | `st-cream` / `st-outside` | `#fbf7ee` / `#ede6d6` |
| 주색(버튼, 지금 탭, 선택) | `st-sprout` | `#63b32e` |
| 옅은 초록 위의 글자 / 옅은 초록 바탕 | `st-sprout-deep` / `st-sprout-light` | `#4b8d21` / `#eaf6e1` |
| 글자 / 설명 글자 | `st-ink` / `st-ink-muted` | `#2d261e` / `#6f6558` |
| 카드 테두리 / 입력 칸 테두리 | `st-line` / `st-field-line` | `#efe6d5` / `#ded5c3` |
| 포인트 바탕 / 포인트 글자 | `st-butter` / `st-point` | `#fff3c4` / `#5b7d20` |
| 보조 파랑(학생 표시, 상태 칩, 점수 그래프의 반 평균) | `st-blue` | `#2f6fca` |
| 막대 바탕 | `st-track` | `#e9e4d8` |

공용 컴포넌트가 쓰는 `--primary`, `--border`, `--ring` 등은 `.student-app`이 같은 값으로 덮는다.
주색이나 바탕색을 바꿀 때는 `@theme`의 `st-` 토큰, `.student-app`, `st-btn`을 함께 고친다.

### 곡률과 그림자

| 쓰임 | 토큰 | 값 |
|---|---|---|
| 카드 | `rounded-st-card` | 20px |
| 입력 칸, 입력 칸 옆 버튼 | `rounded-st-field` | 12px |
| 카드 안 가로 전체 버튼 | `rounded-st-button` | 13px |
| 보기, 고르는 칸, 화면을 끝내는 버튼 | `rounded-st-option` | 14px |
| 문제 풀이 시트 | `rounded-st-sheet` | 24px |
| 칩, 토스트 | `rounded-full` | |
| 카드 그림자 | `shadow-st-card` | |
| 고른 칸의 초록 테 | `shadow-st-selected` | 2px |

카드 사이 간격은 10px, 화면 좌우 여백은 8px이다. `StudentScreen`이 맞춘다.

### 학생 공통 컴포넌트

모두 `@/components/student/` 아래에 있다.

| 쓰임 | 컴포넌트 |
|---|---|
| 하단 탭이 있는 화면 / 로그인·가입 화면 | `StudentScreen` / `StudentAuthShell` |
| 카드 | `StudentCard` (`pad`: md·lg), 제목은 `StudentCardTitle` (`size`: 15·16·17) |
| 누를 수 있는 카드(Link·button) | `studentCardClass()` |
| 버튼 | `StudentButton` (`size`: inline 44px·block 46px·submit 48px, `tone`: sprout·plain) |
| 상태 칩 | `StudentChip` (`tone`: green·sprout·blue·neutral, `size`: 11·12) |
| 탭 | `StudentTabs`, `StudentTabsList`, `StudentTabsTrigger`, `StudentTabsContent` |
| 선택 칸 | `StudentSelect` |
| 짧은 알림 | `useStudentToast()` (하단 탭 위의 검은 알약, 2.2초) |
| 문제 풀이 시트 | `QuizSheet` |
| 마스코트 | `Mascot`, 꾸민 상태는 `useMascot()` |

- 이전, 취소처럼 덜 중요한 동작의 버튼은 `tone="plain"`이다.
- 입력 칸, 로딩·빈·오류 상태, 문제 사진은 앞 절의 공통 컴포넌트를 그대로 쓴다. 색과 글꼴은 `.student-app`이 맞춘다.
- 토스트는 금방 사라진다. 고쳐야 할 오류는 토스트로 띄우지 않고 `ErrorText`로 화면에 남긴다.

### 움직임

- 배경 그림, 마스코트의 손, 화면이 나타날 때의 짧은 움직임이 있다. `globals.css`의 `animate-st-*`만 쓴다.
- `animate-st-*`를 쓰는 곳에는 `motion-reduce:animate-none`을 함께 둔다. 동작 줄이기를 켠 기기에서는 움직이지 않는다.

### 아직 모양만 있는 것

API가 없어 디자인의 모양만 옮겼다. API가 생기면 이 목록에서 지운다.

- **포인트**: 늘 `120P`다(`student-points.ts`).
- **상점**: 고른 색과 장신구는 홈 마스코트에 바로 보이지만 저장하지 않는다. 포인트도 쓰지 않는다. 새로고침하거나 로그아웃하면 처음 모습으로 돌아간다.
- **알림 버튼**: 알림 목록이 없다. 열린 차시가 있으면 몇 차시가 열렸는지, 없으면 새 알림이 없다고 토스트로 알린다.

## 금지 사항

- 임의의 hex·rgb 값, `px` 하드코딩, Tailwind 임의값(`bg-[#fff]`, `text-[13px]`).
- 필요한 값이 토큰에 없으면 코드에 박지 말고 **토큰 추가를 먼저 제안**한다.
- `src/components/ui`를 직접 크게 고치지 않는다. `src/components/`에서 감싸 쓴다.
- API 형태를 추측해 `fetch`를 직접 쓰지 않는다. `src/api/generated`의 훅만 쓴다.

## 목업과 백엔드가 어긋나는 지점

발견할 때마다 추가한다. **전부 백엔드가 기준이다.**

| 목업 | 백엔드 | 처리 |
|---|---|---|
| 승인 대기 화면(`#pending`), "승인하러 가기" | 승인 절차 없음. 합류 코드로 바로 연결된다 | 만들지 않는다 |
| "예시중학교" 등 가짜 학교 목록 | `GET /api/v1/schools`로 검색한다 (현재 다원중학교 1곳) | 실제 API를 쓴다 |
| 차시 문제를 한 번에 제출 | 한 문제씩 `start` → `draft` → `submit` | 백엔드를 따른다 |
| 로그인 화면의 "자동 로그인" 체크박스 | Supabase 세션은 기본이 유지다 | 두지 않는다. 동작 없는 컨트롤을 만들지 않는다 |
| 교사 회원가입 화면 | 교사 권한(`app_metadata.role`)은 service_role 키로만 붙일 수 있고, 그걸 해 주는 엔드포인트가 없다 | **만들지 않는다.** 만들어도 가입한 사람은 전부 학생 권한이 된다. 당분간 계정을 수동으로 발급한다 (2026-11-15 결정) |
