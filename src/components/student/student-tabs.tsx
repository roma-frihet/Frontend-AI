"use client";

// 반 화면의 탭. 같은 너비의 칸으로 나누고, 지금 탭은 초록 글자와 밑줄로 알린다(인스타그램 프로필 탭처럼).
// 밑줄은 하나이고, 탭을 옮기면 그 탭으로 미끄러진다.
// 평소에는 흰 카드이고, 내려서 위에 붙으면 카드 너비 그대로 화면 배경색이 되어 머리글에 이어진다.
// 내용을 아래로 내려도 탭은 화면 위에 붙어 있어 언제든 다른 탭으로 옮길 수 있다.

import { useEffect, useRef, useState } from "react";
import { Tabs as TabsPrimitive } from "@base-ui/react/tabs";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "cn";

export function StudentTabs({ className, ...props }: React.ComponentProps<typeof Tabs>) {
  return <Tabs className={cn("min-w-0 gap-1", className)} {...props} />;
}

export function StudentTabsList({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [stuck, setStuck] = useState(false);

  // 위에 붙었는지 알아서, 붙은 동안만 아래 경계선을 그어 머리글처럼 보이게 한다.
  // 붙으면 기준선 위로 조금 나가 전부 보이지 않게 되는 것으로 안다.
  useEffect(() => {
    const bar = ref.current;
    const root = bar?.closest("main");
    if (!bar || !root) return;
    const observer = new IntersectionObserver(
      ([entry]) =>
        setStuck(
          entry.intersectionRatio < 1 &&
            entry.boundingClientRect.top <= (entry.rootBounds?.top ?? 0),
        ),
      // 위 여백(4px)을 덮느라 붙으면 스크롤 영역의 맨 위와 꼭 맞으므로, 1px 안쪽을 기준으로 잰다.
      { root, threshold: 1, rootMargin: "-1px 0px 0px 0px" },
    );
    observer.observe(bar);
    return () => observer.disconnect();
  }, []);

  return (
    // 붙어 있는 동안 아래로 지나가는 내용이 비치지 않게 본문의 위와 좌우 여백까지 덮는다.
    // 바깥은 붙어 있는 동안 위쪽 틈을 배경색으로 덮어 지나가는 내용이 비치지 않게 한다. 좌우 여백은 덮지 않는다.
    // 카드가 그 여백을 지나가지 않고, 덮으면 여백에 놓인 배경 그림(꽃, 구름)이 잘린다.
    // 안쪽은 늘 카드 너비를 지키고, 붙기 전에는 흰 카드, 붙으면 배경색에 아래 선만 남는다.
    <div
      ref={ref}
      data-stuck={stuck || undefined}
      className="group/sticky sticky -top-1 z-20 pt-1 transition-colors duration-200 data-stuck:bg-st-cream"
    >
      <div
        className={cn(
          "overflow-hidden rounded-st-card border border-st-line bg-white/95 shadow-st-card",
          "transition-[border-radius,background-color,box-shadow,border-color] duration-200",
          "group-data-stuck/sticky:rounded-none group-data-stuck/sticky:border-x-transparent group-data-stuck/sticky:border-t-transparent group-data-stuck/sticky:bg-st-cream group-data-stuck/sticky:shadow-none",
        )}
      >
        <TabsList
          variant="line"
          // ui/tabs의 높이(32px)가 group-data 조건으로 걸려 있어 같은 조건으로 덮는다.
          className="relative grid w-full auto-cols-fr grid-flow-col gap-0 p-0 group-data-horizontal/tabs:h-auto"
        >
          {children}
          <TabsPrimitive.Indicator className="st-tab-ink absolute bottom-0 h-0.75 bg-st-sprout" />
        </TabsList>
      </div>
    </div>
  );
}

export function StudentTabsTrigger({
  className,
  ...props
}: React.ComponentProps<typeof TabsTrigger>) {
  return (
    <TabsTrigger
      className={cn(
        "st-text-14! h-11 rounded-none px-0 font-semibold text-st-nav-off",
        "data-active:font-extrabold data-active:text-st-sprout-deep data-active:hover:text-st-sprout-deep",
        // 탭마다 있는 밑줄 대신 목록에 있는 하나를 쓴다.
        "after:hidden",
        className,
      )}
      {...props}
    />
  );
}

/** 탭 내용. ui/tabs의 text-sm이 줄 높이까지 줄이므로 되돌린다. */
export function StudentTabsContent({
  className,
  ...props
}: React.ComponentProps<typeof TabsContent>) {
  return <TabsContent className={cn("grid gap-2.5 leading-normal", className)} {...props} />;
}
