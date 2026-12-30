"use client";

// 학생 마이페이지 — 내 정보, 참여한 수업, 비밀번호 바꾸기, 로그아웃.
//
// 학년·반·번호는 학생이 직접 고친다(해마다 바뀐다). 학교와 이름은 고칠 수 없어 잘못됐으면 선생님께 말하게 한다.

import { useId, useState } from "react";

import { EmptyState, LoadError, LoadingState } from "@/components/states";
import { useMascot } from "@/components/student/mascot-context";
import { ProfileNumberForm } from "@/components/student/profile-number-form";
import { NewPasswordForm } from "@/components/student/new-password-form";
import { StudentButton } from "@/components/student/student-button";
import { StudentCard, StudentCardTitle } from "@/components/student/student-card";
import { StudentScreen } from "@/components/student/student-screen";
import { useStudentReady } from "@/components/student/use-student-ready";
import { Callout } from "@/components/surface";
import { useSignOut } from "@/components/teacher/use-sign-out";
import { useFindMyClassrooms, useFindMyStudentProfile } from "@/api/generated";
import { clearPendingJoin } from "@/lib/pending-join";
import { useResetOnLeave } from "@/lib/use-reset-on-leave";
import { cn } from "cn";

export default function StudentMyPage() {
  const ready = useStudentReady();

  const mine = useFindMyStudentProfile({ query: { enabled: ready } });
  const profile = mine.data?.data.profile;
  const classrooms = useFindMyClassrooms({ query: { enabled: ready } });
  const memberships = classrooms.data?.data ?? [];

  const [changing, setChanging] = useState(false);
  const [changed, setChanged] = useState(false);
  const [editingNumber, setEditingNumber] = useState(false);
  const [numberChanged, setNumberChanged] = useState(false);
  const { signOut, signingOut } = useSignOut("/login");
  const mascot = useMascot();
  const profileTitleId = useId();
  const classroomsTitleId = useId();
  const passwordTitleId = useId();

  // 떠난 화면은 숨은 채 상태가 남는다. 다시 열면 비밀번호 칸이 닫혀 있고 완료 문구도 없게 한다.
  useResetOnLeave(() => {
    setChanging(false);
    setChanged(false);
    setEditingNumber(false);
    setNumberChanged(false);
  });

  if (!ready) return null;

  return (
    <StudentScreen tab="my">
      <h1 className="sr-only">마이페이지</h1>

      <StudentCard as="section" pad="lg" aria-labelledby={profileTitleId}>
        <StudentCardTitle id={profileTitleId} icon="profile" className="mb-3">
          내 정보
        </StudentCardTitle>
        {mine.isPending ? (
          <LoadingState className="st-text-14 text-st-ink-muted" />
        ) : mine.isLoadingError ? (
          <LoadError error={mine.error} onRetry={() => void mine.refetch()} />
        ) : (
          <>
            <dl className="st-text-14 space-y-2.5">
              <Row label="아이디" value={profile?.loginId} />
              <Row label="학교" value={profile?.schoolName} />
              <Row
                label="학번"
                value={
                  profile
                    ? `${profile.studentNumber} (${profile.grade}학년 ${profile.classNumber}반 ${profile.seatNumber}번)`
                    : null
                }
              />
              <Row label="이름" value={profile?.name} />
            </dl>
            {profile && editingNumber ? (
              <ProfileNumberForm
                current={profile}
                onCancel={() => setEditingNumber(false)}
                onDone={() => {
                  setEditingNumber(false);
                  setNumberChanged(true);
                }}
              />
            ) : profile ? (
              <div className="mt-3 grid gap-2.5">
                {numberChanged ? (
                  <Callout tone="success" role="status" className="st-text-14">
                    <p>학번을 고쳤어요.</p>
                  </Callout>
                ) : null}
                <StudentButton
                  tone="plain"
                  className="w-fit"
                  onClick={() => {
                    setNumberChanged(false);
                    setEditingNumber(true);
                  }}
                >
                  학번 고치기
                </StudentButton>
              </div>
            ) : null}
            <p className="st-text-12 mt-3 border-t border-st-divider pt-2.5 text-st-ink-muted">
              학교나 이름이 잘못됐으면 선생님께 말씀해 주세요.
            </p>
          </>
        )}
      </StudentCard>

      <StudentCard as="section" className="st-text-14" aria-labelledby={classroomsTitleId}>
        <StudentCardTitle id={classroomsTitleId} icon="classroom" size={16} className="mb-2.5">
          참여한 수업
        </StudentCardTitle>
        {classrooms.isPending ? (
          <LoadingState className="st-text-14 text-st-ink-muted" />
        ) : classrooms.isLoadingError ? (
          <LoadError error={classrooms.error} onRetry={() => void classrooms.refetch()} />
        ) : memberships.length === 0 ? (
          <EmptyState action={{ href: "/", label: "수업 참여하러 가기" }}>
            선생님께 받은 수업 코드를 넣으면 여기에 수업이 생겨요.
          </EmptyState>
        ) : (
          <ul className="space-y-2">
            {memberships.map((membership, index) => (
              <li
                key={membership.id}
                className={cn(
                  "flex items-center justify-between gap-2 rounded-st-field border px-3 py-2.5",
                  index % 2 === 0
                    ? "border-st-row-blue-line bg-st-row-blue"
                    : "border-st-row-green-line bg-st-row-green",
                )}
              >
                <span className="st-text-14 min-w-0 font-bold text-st-ink">
                  {membership.grade}학년 {membership.subjectName} {membership.classNo}반
                </span>
                {membership.joinedAt ? (
                  <span className="st-text-11-5 whitespace-nowrap text-st-ink-muted">
                    {new Date(membership.joinedAt).toLocaleDateString("ko-KR", {
                      year: "numeric",
                      month: "long",
                      day: "numeric",
                    })}
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </StudentCard>

      <StudentCard as="section" aria-labelledby={passwordTitleId}>
        <StudentCardTitle id={passwordTitleId} icon="password" size={16} className="mb-2.5">
          비밀번호
        </StudentCardTitle>
        {changing ? (
          <NewPasswordForm
            submitLabel="비밀번호 바꾸기"
            onCancel={() => setChanging(false)}
            onDone={() => {
              setChanging(false);
              setChanged(true);
            }}
          />
        ) : (
          <div className="grid gap-2.5">
            {changed ? (
              <Callout tone="success" role="status" className="st-text-14">
                <p>비밀번호를 바꿨어요. 다음 로그인부터 새 비밀번호를 써 주세요.</p>
              </Callout>
            ) : null}
            <StudentButton
              tone="plain"
              className="w-fit"
              onClick={() => {
                setChanged(false);
                setChanging(true);
              }}
            >
              비밀번호 바꾸기
            </StudentButton>
          </div>
        )}
      </StudentCard>

      <StudentCard>
        <StudentButton
          tone="plain"
          className="block w-full"
          disabled={signingOut}
          onClick={() => {
            // 학교 태블릿을 여러 학생이 쓴다. 다음 학생에게 꾸민 모습과 QR로 읽은 코드를 남기지 않는다.
            mascot.reset();
            clearPendingJoin();
            void signOut();
          }}
        >
          로그아웃
        </StudentButton>
      </StudentCard>

      {/* 아이콘 라이선스(CC BY 4.0)의 조건이라 지우면 안 된다. */}
      <details className="st-text-11 px-2 text-center text-st-nav-off">
        <summary className="cursor-pointer list-none [&::-webkit-details-marker]:hidden">
          아이콘 출처
        </summary>
        <p className="mt-1">
          <a href="https://www.streamlinehq.com" target="_blank" rel="noreferrer">
            Streamline
          </a>
          {" · "}
          <a
            href="https://creativecommons.org/licenses/by/4.0/"
            target="_blank"
            rel="noreferrer"
          >
            CC BY 4.0
          </a>
          {" · 색을 바꿔 썼어요"}
        </p>
      </details>
    </StudentScreen>
  );
}

function Row({ label, value }: { label: string; value?: string | null }) {
  return (
    <div>
      <dt className="st-text-11-5 font-semibold text-st-ink-muted">{label}</dt>
      <dd className="font-extrabold text-st-ink">{value ?? "–"}</dd>
    </div>
  );
}
