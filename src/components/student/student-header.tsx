"use client";

// 학생 화면 위쪽 줄 — 로고, 알림, 마이페이지.

import Image from "next/image";
import Link from "next/link";

import { SERVICE_NAME } from "@/components/brand";
import { useStudentToast } from "@/components/student/student-toast";
import { useFindMyClassrooms, useFindMyStudentProfile } from "@/api/generated";

/** 헤더 줄의 자리와 여백. 버튼이 없는 로그인 화면의 로고 줄도 같은 높이다. */
export const STUDENT_HEADER_CLASS =
  "relative z-20 flex min-h-13 shrink-0 items-center justify-between px-3 py-2";

/** 로고 줄 왼쪽. 서버를 부르지 않아 로그인 전 화면에서도 쓴다. href가 없으면 누를 수 없다. */
export function StudentLogo({ href }: { href?: string }) {
  const content = (
    <>
      <Image src="/student/logo.svg" alt="" width={28} height={28} loading="eager" />
      <span className="st-text-20 font-extrabold tracking-tight text-st-brand">{SERVICE_NAME}</span>
      <span className="st-text-11 ml-0.5 rounded-full bg-st-blue-badge px-2 py-0.5 font-bold text-st-blue">
        학생
      </span>
    </>
  );

  if (!href) return <span className="flex items-center gap-1.5">{content}</span>;

  return (
    <Link href={href} className="flex items-center gap-1.5">
      {content}
    </Link>
  );
}

const ICON_BUTTON_CLASS =
  "flex size-9 items-center justify-center rounded-full text-st-icon transition hover:bg-black/5 active:scale-95";

const ICON_PROPS = {
  className: "size-5",
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
} as const;

export function StudentHeader() {
  const showToast = useStudentToast();
  const profile = useFindMyStudentProfile().data?.data.profile;
  const memberships = useFindMyClassrooms().data?.data;
  const openLessonNumber = memberships?.find((item) => item.openLessonNumber != null)
    ?.openLessonNumber;

  return (
    <header className={STUDENT_HEADER_CLASS}>
      <StudentLogo href="/" />

      <div className="flex items-center gap-1">
        <button
          type="button"
          aria-label="알림"
          className={ICON_BUTTON_CLASS}
          onClick={() =>
            showToast(
              openLessonNumber == null
                ? "새 알림이 없어요."
                : `🔔 ${openLessonNumber}차시 새 문제가 열렸어요!`,
            )
          }
        >
          <svg {...ICON_PROPS}>
            <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
            <path d="M13.73 21a2 2 0 0 1-3.46 0" />
          </svg>
        </button>
        <Link href="/mypage" className={ICON_BUTTON_CLASS}>
          <svg {...ICON_PROPS}>
            <circle cx="12" cy="12" r="9" />
            <circle cx="12" cy="10" r="3" />
            <path d="M7 18.6A6 6 0 0 1 12 16a6 6 0 0 1 5 2.6" />
          </svg>
          <span className="sr-only">{profile?.name ? `${profile.name} 마이페이지` : "마이페이지"}</span>
        </Link>
      </div>
    </header>
  );
}
