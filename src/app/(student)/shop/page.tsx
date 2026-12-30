"use client";

// 상점 — 마스코트의 색과 장신구를 바로 입혀 본다. 포인트는 쓰지 않고 저장도 하지 않는다.

import { useId, useRef } from "react";

import { Mascot } from "@/components/student/mascot";
import { hopMascot } from "@/components/student/mascot-hop";
import {
  useMascot,
  type MascotAccessory,
  type MascotColor,
} from "@/components/student/mascot-context";
import { StudentCard, StudentCardTitle } from "@/components/student/student-card";
import { StudentScreen } from "@/components/student/student-screen";
import { useStudentToast } from "@/components/student/student-toast";
import { useStudentReady } from "@/components/student/use-student-ready";
import { cn } from "cn";

const COLORS: { id: MascotColor; label: string; swatch: string }[] = [
  { id: "basic", label: "기본", swatch: "bg-st-body-basic" },
  { id: "mint", label: "민트", swatch: "bg-st-body-mint" },
  { id: "peach", label: "피치", swatch: "bg-st-body-peach" },
  { id: "sky", label: "하늘", swatch: "bg-st-body-sky" },
];

const ACCESSORIES: { id: MascotAccessory; label: string; icon: string }[] = [
  { id: "glasses", label: "둥근 안경", icon: "👓" },
  { id: "ribbon", label: "새싹 스카프", icon: "🎀" },
];

export default function ShopPage() {
  const ready = useStudentReady();
  const showToast = useStudentToast();
  const mascot = useMascot();
  const mascotRef = useRef<SVGSVGElement>(null);
  const colorTitleId = useId();
  const accessoryTitleId = useId();

  if (!ready) return null;

  return (
    <StudentScreen tab="shop">
      <StudentCard pad="lg" className="flex flex-col items-center">
        <div className="mb-1 flex w-full items-center justify-between">
          <StudentCardTitle as="h1">캐릭터 꾸미기</StudentCardTitle>
          <div className="flex items-center gap-1 rounded-full border border-st-butter-line bg-st-butter px-2.5 py-1">
            <span className="st-text-12" aria-hidden>
              🌱
            </span>
            <span className="st-text-12-5 font-extrabold text-st-point">포인트 준비 중</span>
          </div>
        </div>
        <div className="my-1 flex h-32 w-36 items-center justify-center">
          <Mascot ref={mascotRef} hopOnTap className="size-32" />
        </div>
        <p className="st-text-12 text-st-ink-muted">색상이나 장신구를 눌러 바로 착용해 보세요!</p>
      </StudentCard>

      <StudentCard>
        <StudentCardTitle id={colorTitleId} size={15} className="mb-2.5">
          캐릭터 색상
        </StudentCardTitle>
        <div role="group" aria-labelledby={colorTitleId} className="grid grid-cols-4 gap-2">
          {COLORS.map((color) => (
            <OptionButton
              key={color.id}
              selected={mascot.color === color.id}
              className="flex-col gap-1 p-2"
              onClick={() => {
                mascot.setColor(color.id);
                hopMascot(mascotRef.current, color.id);
                showToast("캐릭터 색상을 적용했어요!");
              }}
            >
              <span
                className={cn("size-8 rounded-full border border-st-brand/30", color.swatch)}
                aria-hidden
              />
              <span className="st-text-11 font-bold">{color.label}</span>
            </OptionButton>
          ))}
        </div>
      </StudentCard>

      <StudentCard>
        <StudentCardTitle id={accessoryTitleId} size={15} className="mb-2.5">
          장신구
        </StudentCardTitle>
        <div role="group" aria-labelledby={accessoryTitleId} className="grid grid-cols-2 gap-2">
          {ACCESSORIES.map((item) => (
            <OptionButton
              key={item.id}
              selected={mascot[item.id]}
              className="justify-between gap-1 px-2 py-3"
              onClick={() => {
                showToast(
                  mascot[item.id] ? "장신구를 벗었어요." : "장신구를 미리 착용해 봤어요!",
                );
                mascot.toggle(item.id);
                hopMascot(mascotRef.current);
              }}
            >
              <span className="flex items-center gap-1.5">
                <span className="text-xl" aria-hidden>
                  {item.icon}
                </span>
                <span className="st-text-13 font-bold break-keep">{item.label}</span>
              </span>
              <span className="st-text-11 shrink-0 whitespace-nowrap rounded-full bg-st-butter px-1.5 py-0.5 font-extrabold text-st-point">
                준비 중
              </span>
            </OptionButton>
          ))}
        </div>
      </StudentCard>
    </StudentScreen>
  );
}

function OptionButton({
  selected,
  className,
  ...props
}: Omit<React.ComponentProps<"button">, "type"> & { selected: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={cn(
        "flex items-center rounded-st-option border-2 transition",
        selected
          ? "border-st-sprout bg-st-selected shadow-st-selected"
          : "border-st-option-line",
        className,
      )}
      {...props}
    />
  );
}
