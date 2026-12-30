// 학생 화면의 카드 제목 앞에 두는 그림. 로고와 같은 갈색 선과 노랑 면을 쓴다.
//
// Streamline Plump Color(CC BY 4.0)의 색을 바꾼 것이다. 출처는 마이페이지 맨 아래에 적는다.
// 새 그림도 같은 묶음에서 가져와 public/student/icons에 두고 색을 맞춘다.

import { cn } from "cn";

const ICON_FILES = {
  join: "ticket-1",
  solve: "pencil-square",
  result: "star-medal",
  score: "target-3",
  profile: "user-single-neutral-male",
  classroom: "book-1",
  password: "keyhole-lock-circle",
} as const;

export type StudentIconName = keyof typeof ICON_FILES;

export function StudentIcon({ name, className }: { name: StudentIconName; className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`/student/icons/${ICON_FILES[name]}.svg`}
      alt=""
      className={cn("size-5 shrink-0", className)}
    />
  );
}
