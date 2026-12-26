// 학생 화면 뒤의 배경 그림. 카드 가장자리로 은은하게 보인다.

import Image from "next/image";

import { cn } from "cn";

type Piece = {
  name: string;
  width: number;
  height: number;
  className: string;
  delay?: string;
  /** 바닥에 놓인 그림. 하단 탭이 없는 화면에서는 탭 높이만큼 내려간다(globals.css). */
  ground?: boolean;
};

const PIECES: Piece[] = [
  { name: "cloud", width: 90, height: 48, className: "top-9.5 -left-4.5 w-20 animate-st-cloud opacity-85" },
  { name: "flower", width: 40, height: 40, className: "top-25 -right-1.5 w-9 animate-st-float opacity-80" },
  { name: "butterfly", width: 36, height: 32, className: "top-60.5 left-0.5 w-7 animate-st-flutter opacity-85" },
  { name: "cloud", width: 90, height: 48, className: "top-75 -right-5.5 w-24 animate-st-cloud opacity-80", delay: "-3s" },
  { name: "leaf", width: 32, height: 32, className: "right-0.5 bottom-30 w-7 origin-bottom animate-st-leaf opacity-80", ground: true },
  { name: "hill-left", width: 120, height: 46, className: "bottom-17 -left-1.5 w-28 opacity-75", ground: true },
  { name: "sprout", width: 32, height: 32, className: "bottom-19.5 left-2 w-7 origin-bottom animate-st-leaf opacity-85", delay: "-1.5s", ground: true },
  { name: "hill-right", width: 130, height: 50, className: "-right-2.5 bottom-17 w-32 opacity-75", ground: true },
];

export function StudentBackground() {
  return (
    <div
      data-testid="student-background"
      className="pointer-events-none absolute inset-0 z-0 overflow-hidden"
      aria-hidden
    >
      {PIECES.map((piece, index) => (
        <Image
          key={index}
          src={`/student/${piece.name}.svg`}
          alt=""
          width={piece.width}
          height={piece.height}
          loading="eager"
          data-ground={piece.ground}
          className={cn("absolute h-auto motion-reduce:animate-none", piece.className)}
          style={piece.delay ? { animationDelay: piece.delay } : undefined}
        />
      ))}
    </div>
  );
}
