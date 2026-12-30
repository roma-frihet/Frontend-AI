// 내 반 목록. 학년도 칸으로 묶어 카드로 보여 준다.

import { ClassroomCard } from "@/components/student/classroom-card";
import type { ClassroomMembershipResponseResult } from "@/api/generated/model";
import { schoolYearLabel } from "@/lib/course-label";

export function ClassroomList({ memberships }: { memberships: ClassroomMembershipResponseResult[] }) {
  // 서버가 학년도 내림차순으로 주므로 정렬하지 않고, 이어지는 같은 학년도만 묶는다.
  const years: { schoolYear?: number; items: typeof memberships }[] = [];
  for (const membership of memberships) {
    const last = years[years.length - 1];
    if (last && last.schoolYear === membership.schoolYear) last.items.push(membership);
    else years.push({ schoolYear: membership.schoolYear, items: [membership] });
  }

  return (
    <>
      <h1 className="st-text-19 font-extrabold text-st-ink">내 수업</h1>

      {years.map((group) => (
        <section
          key={group.schoolYear ?? "none"}
          aria-labelledby={group.schoolYear == null ? undefined : `year-${group.schoolYear}`}
          className="grid gap-2.5"
        >
          {group.schoolYear == null ? null : (
            <h2
              id={`year-${group.schoolYear}`}
              className="st-text-17 font-extrabold text-st-ink"
            >
              {schoolYearLabel(group.schoolYear)}
            </h2>
          )}
          <ul className="grid gap-2.5">
            {group.items.map((membership) => (
              <li key={membership.id}>
                <ClassroomCard
                  classroomId={membership.classroomId}
                  grade={membership.grade}
                  subjectName={membership.subjectName}
                  classNo={membership.classNo}
                  openLessonNumber={membership.openLessonNumber}
                />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
