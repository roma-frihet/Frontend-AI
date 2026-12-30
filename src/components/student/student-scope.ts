// 학생 화면의 테마 범위. 이 클래스가 붙은 요소 안에서만 학생 토큰과 Pretendard가 쓰인다.
//
// 학생 화면에서만 import한다. 교사 화면이 가져가면 글꼴 파일까지 함께 받는다.
// 선택 목록처럼 body 끝에 그려지는 요소는 범위 밖이라 그 요소에 직접 붙인다.

import localFont from "next/font/local";

const pretendard = localFont({
  src: "../../../node_modules/pretendard/dist/web/variable/woff2/PretendardVariable.woff2",
  variable: "--font-pretendard",
  weight: "45 920",
  display: "swap",
});

export const STUDENT_SCOPE = `${pretendard.variable} student-app`;
