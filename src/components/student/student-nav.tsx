// 학생 화면 아래쪽 탭 네 개.
//
// 지금 탭은 주소를 읽지 않고 화면이 알려 준다. 주소가 바뀌는 화면에서 usePathname을 쓰면
// 하단 탭까지 Suspense 안에 넣어야 한다.

import Link from "next/link";

import { cn } from "cn";

export type StudentTab = "home" | "class" | "shop" | "my";

const TABS: { id: StudentTab; href: string; label: string; icon: React.ReactNode }[] = [
  {
    id: "home",
    href: "/",
    label: "홈",
    icon: (
      <path d="M12 3.2L3.5 10.4c-.3.3-.5.7-.5 1.1V20c0 .8.7 1.5 1.5 1.5h5v-6h5v6h5c.8 0 1.5-.7 1.5-1.5v-8.5c0-.4-.2-.8-.5-1.1L12 3.2z" />
    ),
  },
  {
    id: "class",
    href: "/classrooms",
    label: "수업",
    icon: (
      <>
        <path d="M2 5.5C4.8 4.2 8.2 4.4 12 6.5c3.8-2.1 7.2-2.3 10-1v13c-2.8-1.3-6.2-1.1-10 1-3.8-2.1-7.2-2.3-10-1v-13z" />
        <path d="M12 6.5v13" />
      </>
    ),
  },
  {
    id: "shop",
    href: "/shop",
    label: "상점",
    icon: (
      <>
        <path d="M3 9l1.5-5h15L21 9" />
        <path d="M4 9v10a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1V9" />
        <path d="M9 20v-6h6v6" />
        <path d="M3 9c0 1.7 1.3 3 3 3s3-1.3 3-3c0 1.7 1.3 3 3 3s3-1.3 3-3c0 1.7 1.3 3 3 3s3-1.3 3-3" />
      </>
    ),
  },
  {
    id: "my",
    href: "/mypage",
    label: "마이",
    icon: (
      <>
        <circle cx="12" cy="8" r="4" />
        <path d="M5 20a7 7 0 0 1 14 0" />
      </>
    ),
  },
];

export function StudentNav({ tab }: { tab: StudentTab }) {
  return (
    <nav
      aria-label="학생 메뉴"
      className="st-safe-bottom relative z-20 grid shrink-0 grid-cols-4 border-t border-st-nav-line bg-white/95 px-2 pt-2 backdrop-blur-md"
    >
      {TABS.map((item) => (
        <Link
          key={item.id}
          href={item.href}
          aria-current={item.id === tab ? "page" : undefined}
          className={cn(
            "flex flex-col items-center justify-center gap-0.5 py-1",
            item.id === tab ? "font-extrabold text-st-sprout" : "font-semibold text-st-nav-off",
          )}
        >
          <svg
            className="size-6"
            viewBox="0 0 24 24"
            // 홈 아이콘만 선이 아니라 면으로 그린다.
            {...(item.id === "home"
              ? { fill: "currentColor" }
              : {
                  fill: "none",
                  stroke: "currentColor",
                  strokeWidth: 2,
                  strokeLinecap: "round",
                  strokeLinejoin: "round",
                })}
            aria-hidden
          >
            {item.icon}
          </svg>
          <span className="st-text-11">{item.label}</span>
        </Link>
      ))}
    </nav>
  );
}
