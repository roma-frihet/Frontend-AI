// 마스코트 "봄이"와 풀밭 배경. 모두 장식이라 화면 읽기 도구에는 읽히지 않는다.
//
// 같은 자세가 여러 화면에 되풀이되면 금방 지루해진다. 화면이 하는 일에 맞는 자세를 고른다.

import Image from "next/image";

import { cn } from "cn";

/** 자세별 그림(public/mascot/bomi-{이름}.webp)의 원본 크기 */
const POSES = {
  jump: { width: 402, height: 406 },
  walk: { width: 380, height: 416 },
  /** 엎드려 턱을 괸 모습. 카드 위에 올려 둔다 */
  peek: { width: 366, height: 332 },
  key: { width: 356, height: 399 },
  pencil: { width: 394, height: 401 },
  paper: { width: 331, height: 396 },
  stretch: { width: 328, height: 400 },
  water: { width: 330, height: 404 },
  teach: { width: 400, height: 422 },
  write: { width: 319, height: 429 },
  read: { width: 452, height: 398 },
  search: { width: 387, height: 402 },
  cheer: { width: 392, height: 416 },
  rest: { width: 290, height: 429 },
  nap: { width: 424, height: 338 },
  puzzled: { width: 318, height: 401 },
} as const;

export type MascotPose = keyof typeof POSES;

/** 봄이. 크기는 className의 너비로 정한다. 발은 그대로 두고 숨 쉬듯 살짝 움직인다. */
export function Mascot({ pose, className }: { pose: MascotPose; className?: string }) {
  return (
    <Image
      src={`/mascot/bomi-${pose}.webp`}
      alt=""
      {...POSES[pose]}
      sizes="18rem"
      loading="eager"
      className={cn(
        "pointer-events-none h-auto shrink-0 origin-bottom select-none motion-safe:animate-breathe",
        className,
      )}
    />
  );
}

/** 봄이의 말풍선. 꼬리는 봄이가 있는 쪽을 향한다. */
export function MascotBubble({
  tail = "right",
  className,
  children,
}: {
  tail?: "left" | "right";
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <span
      aria-hidden
      className={cn(
        "relative w-fit rounded-md border-2 border-border bg-card px-4 py-2 font-display text-lg text-card-foreground",
        className,
      )}
    >
      {children}
      <span
        className={cn(
          "absolute top-1/2 size-3.5 -translate-y-1/2 rotate-45 border-border bg-card",
          tail === "right" ? "-right-2 border-t-2 border-r-2" : "-left-2 border-b-2 border-l-2",
        )}
      />
    </span>
  );
}

/** 카드 바로 위에 서서 한마디 건네는 봄이. 아래 카드에 발이 닿도록 간격을 줄인다. */
export function MascotSays({
  pose,
  side = "right",
  className = "w-28",
  children,
}: {
  pose: MascotPose;
  /** 봄이가 서는 쪽 */
  side?: "left" | "right";
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "-mb-gap flex items-center gap-4 px-4",
        side === "right" ? "justify-end" : "flex-row-reverse justify-end",
      )}
    >
      <MascotBubble tail={side}>{children}</MascotBubble>
      <Mascot pose={pose} className={className} />
    </div>
  );
}

/** 비어 있거나 볼 수 없는 화면의 안내. 봄이 옆에 무엇을 하면 되는지 적는다. */
export function MascotNote({
  pose,
  className,
  children,
}: {
  pose: MascotPose;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("flex items-center gap-5", className)}>
      <Mascot pose={pose} className="w-24 sm:w-32" />
      <div className="grid min-w-0 gap-2">{children}</div>
    </div>
  );
}

/** 부모(relative)를 채우는 풀밭. */
export function Meadow({ className }: { className?: string }) {
  return (
    <Image
      src="/mascot/meadow-day.webp"
      alt=""
      fill
      sizes="100vw"
      priority
      className={cn("pointer-events-none object-cover object-bottom select-none", className)}
    />
  );
}
