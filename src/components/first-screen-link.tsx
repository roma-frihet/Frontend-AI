"use client";

import { usePathname } from "next/navigation";

import { TextLink } from "@/components/text-action";
import { firstScreen } from "@/lib/first-screen";
import { useSession } from "@/lib/use-session";

/** 로그인한 사람의 역할에 맞는 첫 화면으로 간다. */
export function FirstScreenLink() {
  const pathname = usePathname();
  const session = useSession();
  const role = session.status === "signed-in" ? session.role : null;

  return <TextLink href={firstScreen(pathname, role)}>처음 화면으로 가기</TextLink>;
}
