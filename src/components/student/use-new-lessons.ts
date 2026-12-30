"use client";

// 화면을 켜 둔 동안 새로 열린 차시만 골라낸다. 홈이 이것으로 카드를 한 번 강조한다.
//
// 처음 다 읽었을 때 이미 열려 있던 차시와, 다시 받아도 그대로인 차시는 새것이 아니다.

import { useEffect, useState } from "react";

import type { OpenLesson } from "@/components/student/open-lesson-card";

export const lessonKey = (lesson: OpenLesson) => `${lesson.classroomId}/${lesson.lessonNumber}`;

/** settled는 다 읽었는지. 읽는 중에는 목록이 잠깐 비므로 견주지 않는다. */
export function useNewLessons(lessons: OpenLesson[], settled: boolean) {
  const [seen, setSeen] = useState<string | null>(null);
  const [fresh, setFresh] = useState<OpenLesson[]>([]);

  const now = lessons.map(lessonKey).join(" ");
  if (settled && now !== seen) {
    const before = seen?.split(" ");
    setSeen(now);
    setFresh(
      before
        ? lessons.filter((item) => item.phase !== "DONE" && !before.includes(lessonKey(item)))
        : [],
    );
  }

  // 떠난 화면은 숨은 채 남아 있다. 돌아왔을 때 지난 강조가 되풀이되지 않게 처음부터 견준다.
  useEffect(
    () => () => {
      setSeen(null);
      setFresh([]);
    },
    [],
  );

  return fresh;
}
