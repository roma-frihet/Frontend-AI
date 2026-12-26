// 학생 화면의 공통 껍데기. 주소에는 드러나지 않는 묶음이다.
//
// data-storybook이 화면에 있으면 globals.css의 그림책 테마가 켜진다. 교사·관리자 화면은 바뀌지 않는다.
// 선택 목록처럼 body에 붙는 요소까지 같은 색이 되도록, 테마 값은 이 요소가 아니라 :root에서 바꾼다.

import { Jua } from "next/font/google";

const jua = Jua({ variable: "--font-jua", subsets: ["latin"], weight: "400", display: "swap" });

export default function StudentLayout({ children }: { children: React.ReactNode }) {
  return (
    <div data-storybook className={`${jua.variable} flex flex-1 flex-col`}>
      {children}
    </div>
  );
}
