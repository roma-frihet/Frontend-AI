"use client";

// 화면 테마 고르기 — 오른쪽 위 아이콘 버튼을 누르면 라이트 / 다크 / 기기 설정 따르기 중에서 고른다.
//
// 기본은 기기 설정을 따른다. 아이콘은 지금 보이는 테마(해 / 달)를 CSS로 바꿔 그려서
// 서버 HTML과 첫 화면이 어긋나지 않는다.

import { Monitor, Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "cn";

const OPTIONS = [
  { value: "light", label: "라이트", icon: Sun },
  { value: "dark", label: "다크", icon: Moon },
  { value: "system", label: "기기 설정 따르기", icon: Monitor },
] as const;

export function ThemeToggle({ className }: { className?: string }) {
  const { theme = "system", setTheme } = useTheme();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label="화면 테마"
        className={cn(
          "inline-grid size-11 shrink-0 place-items-center rounded-full border border-border bg-card text-muted-foreground transition-colors hover:text-foreground",
          className,
        )}
      >
        <Sun className="size-4.5 dark:hidden" aria-hidden />
        <Moon className="hidden size-4.5 dark:block" aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-44">
        <DropdownMenuRadioGroup value={theme} onValueChange={(value) => setTheme(String(value))}>
          {OPTIONS.map((option) => (
            <DropdownMenuRadioItem key={option.value} value={option.value} className="gap-2 py-2">
              <option.icon className="size-4" aria-hidden />
              {option.label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
