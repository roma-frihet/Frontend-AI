// 학생 반 화면. 어느 탭을 보는지는 주소 쿼리에 있다.
// 쿼리를 읽는 화면이라 Suspense 안에서 그린다.

import { Suspense } from "react";

import { ClassroomReport } from "@/components/student/classroom-report";

export default function ClassroomPage({
  params,
}: PageProps<"/classrooms/[classroomId]">) {
  return (
    <Suspense fallback={null}>
      <ClassroomReport params={params} />
    </Suspense>
  );
}
