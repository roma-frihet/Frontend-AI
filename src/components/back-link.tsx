// 뒤로가기 — 화면 맨 위 왼쪽에 두는 "‹ 어디로" 한 줄.
//
// 브라우저 기록(router.back)에 기대지 않고 갈 곳을 이름으로 적는다. 주소로 바로 들어온 사람도
// 같은 곳으로 가고, 누르기 전에 어디로 가는지 알 수 있다.
// 주소로 가면 href, 같은 화면 안에서 보기만 바꾸면 onClick을 넘긴다.

import { ChevronLeft } from "lucide-react";

import { TextButton, TextLink } from "@/components/text-action";
import { cn } from "cn";

type BackLinkProps = { children: React.ReactNode; className?: string } & (
  | { href: string; onClick?: never }
  | { onClick: () => void; href?: never }
);

export function BackLink({ children, className, ...target }: BackLinkProps) {
  const content = (
    <>
      <ChevronLeft className="size-4" aria-hidden />
      {children}
    </>
  );
  const classes = cn("min-h-11", className);

  return target.href != null ? (
    <TextLink href={target.href} size="sm" className={classes}>
      {content}
    </TextLink>
  ) : (
    <TextButton size="sm" onClick={target.onClick} className={classes}>
      {content}
    </TextButton>
  );
}
