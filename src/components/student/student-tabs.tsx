"use client";

// 반 화면의 탭 네 개. 카드 한 장 안에 같은 너비로 놓고, 지금 탭은 하단 탭과 같은 색과 밑줄로 알린다.

import { StudentCard } from "@/components/student/student-card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "cn";

export function StudentTabs({ className, ...props }: React.ComponentProps<typeof Tabs>) {
  return <Tabs className={cn("min-w-0 gap-2.5", className)} {...props} />;
}

export function StudentTabsList({ children }: { children: React.ReactNode }) {
  return (
    <StudentCard>
      <TabsList
        variant="line"
        // ui/tabs의 높이(32px)가 group-data 조건으로 걸려 있어 같은 조건으로 덮는다.
        className="grid w-full grid-cols-4 gap-0 p-0 group-data-horizontal/tabs:h-auto"
      >
        {children}
      </TabsList>
    </StudentCard>
  );
}

export function StudentTabsTrigger({
  className,
  ...props
}: React.ComponentProps<typeof TabsTrigger>) {
  return (
    <TabsTrigger
      className={cn(
        "st-text-12-5! h-10 px-0 font-semibold text-st-nav-off",
        "data-active:font-extrabold data-active:text-st-sprout data-active:hover:text-st-sprout",
        "after:bg-st-sprout group-data-horizontal/tabs:after:bottom-0 group-data-horizontal/tabs:after:h-0.75",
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
