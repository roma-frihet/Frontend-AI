"use client";

// 교사 가입 신청과 그 상태. 역할이 없는 계정이 교사 로그인으로 들어오면 여기로 온다.
//
//   신청 없음   학교와 이름을 받아 보낸다
//   PENDING     기다리는 중. 같은 API로 고칠 수 있다
//   APPROVED    이미 받은 토큰에는 역할이 없다. 세션을 새로 받고 교사 화면으로 보낸다
//   REJECTED    사유를 보여 주고 다시 신청하게 한다
//   REVOKED     다시 신청할 수 없다(서버도 TA001로 막는다). 관리자에게 문의하라고 한다
//
// 승인은 관리자가 다른 곳에서 한다. 이 화면을 띄워 둔 채 기다리는 사람을 위해 창으로 돌아오면 다시 본다.

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { AppButton } from "@/components/app-button";
import { AppField, AppInput } from "@/components/app-field";
import { AuthShell } from "@/components/auth/auth-shell";
import { SchoolPicker, type PickedSchool } from "@/components/auth/school-picker";
import { ErrorText, LoadError, LoadingState } from "@/components/states";
import { Callout } from "@/components/surface";
import { TextButton } from "@/components/text-action";
import { useSignOut } from "@/components/teacher/use-sign-out";
import { applyTeacher, useFindMyTeacherApplication } from "@/api/generated";
import type { TeacherApplicationResponseApplication } from "@/api/generated/model";
import { ApiError } from "@/lib/api-fetcher";
import { getSupabaseClient, homeForRole, sessionRole } from "@/lib/supabase/client";
import { useSession } from "@/lib/use-session";

export default function TeacherApplyPage() {
  const router = useRouter();
  const session = useSession();
  const signedIn = session.status === "signed-in";
  const role = signedIn ? session.role : null;

  // 로그인하지 않았으면 로그인부터, 이미 역할이 있으면 제자리로 보낸다.
  useEffect(() => {
    if (session.status === "signed-out") router.replace("/teacher/login");
    else if (role) router.replace(homeForRole(role));
  }, [session.status, role, router]);

  const mine = useFindMyTeacherApplication({
    query: { enabled: signedIn && !role, refetchOnWindowFocus: true, staleTime: 0 },
  });
  const application = mine.data?.data.application ?? null;
  const { signOut, signingOut } = useSignOut();

  const footer = (
    <p className="text-center text-sm text-muted-foreground">
      {session.status === "signed-in" && session.email ? `${session.email}로 로그인했어요. ` : ""}
      <TextButton size="sm" disabled={signingOut} onClick={() => void signOut()}>
        로그아웃
      </TextButton>
    </p>
  );

  if (!signedIn || role || mine.isPending) {
    return (
      <AuthShell badge="교사" title="교사 가입 신청">
        {session.status === "offline" ? (
          <ErrorText error="연결이 끊겼어요. 인터넷 연결을 확인해 주세요." />
        ) : (
          <LoadingState />
        )}
      </AuthShell>
    );
  }

  if (mine.isError) {
    return (
      <AuthShell badge="교사" title="교사 가입 신청">
        <LoadError error={mine.error} onRetry={() => void mine.refetch()} />
        {footer}
      </AuthShell>
    );
  }

  const status = application?.status;

  if (status === "APPROVED") return <Approved footer={footer} />;

  if (status === "REVOKED") {
    return (
      <AuthShell badge="교사" title="교사 권한이 해제됐어요">
        <p className="text-muted-foreground">다시 쓰려면 관리자에게 문의해 주세요.</p>
        {footer}
      </AuthShell>
    );
  }

  if (status === "PENDING") {
    return (
      <Pending
        application={application!}
        onCheck={() => mine.refetch()}
        checking={mine.isFetching}
        onSaved={() => void mine.refetch()}
        footer={footer}
      />
    );
  }

  // 신청이 없거나 반려됐다.
  return (
    <AuthShell
      badge="교사"
      title={status === "REJECTED" ? "신청이 반려됐어요" : "교사 가입 신청"}
      description={
        status === "REJECTED"
          ? "내용을 고쳐 다시 신청할 수 있어요."
          : "근무하는 학교와 이름을 보내 주세요. 관리자가 확인하면 교사 화면을 쓸 수 있어요."
      }
    >
      {status === "REJECTED" ? (
        <Callout tone="danger">
          <p className="font-bold">반려 사유</p>
          <p>{application?.rejectReason || "사유가 적혀 있지 않아요."}</p>
        </Callout>
      ) : null}
      <ApplyForm
        initial={application}
        submitLabel={status === "REJECTED" ? "다시 신청하기" : "신청하기"}
        onSaved={() => void mine.refetch()}
      />
      {footer}
    </AuthShell>
  );
}

function Pending({
  application,
  onCheck,
  checking,
  onSaved,
  footer,
}: {
  application: TeacherApplicationResponseApplication;
  onCheck: () => Promise<unknown>;
  checking: boolean;
  onSaved: () => void;
  footer: React.ReactNode;
}) {
  const [editing, setEditing] = useState(false);
  // 눌렀는데 아직 대기 중이면 화면이 그대로라 눌린 줄 모른다. 확인한 시각을 남긴다.
  // 승인됐으면 이 화면은 바로 사라진다.
  const [checkedAt, setCheckedAt] = useState<Date | null>(null);

  return (
    <AuthShell
      badge="교사"
      title="승인을 기다리고 있어요"
      description="관리자가 확인하면 이 화면에서 바로 교사 화면으로 넘어갈 수 있어요."
    >
      {editing ? (
        <ApplyForm
          initial={application}
          submitLabel="고친 내용 보내기"
          onSaved={() => {
            setEditing(false);
            onSaved();
          }}
          onCancel={() => setEditing(false)}
        />
      ) : (
        <>
          <Callout tone="neutral">
            <dl className="m-0 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1">
              <dt className="text-muted-foreground">학교</dt>
              <dd className="m-0 font-bold">{application.schoolName}</dd>
              <dt className="text-muted-foreground">이름</dt>
              <dd className="m-0 font-bold">{application.name}</dd>
              <dt className="text-muted-foreground">신청한 날</dt>
              <dd className="m-0">{formatDate(application.createdAt)}</dd>
            </dl>
          </Callout>
          {checkedAt ? (
            <p role="status" className="text-sm text-muted-foreground">
              아직 승인 전이에요. {formatTime(checkedAt)}에 확인했어요.
            </p>
          ) : null}
          <div className="grid gap-2 sm:grid-cols-2">
            <AppButton
              block
              disabled={checking}
              onClick={() => void onCheck().then(() => setCheckedAt(new Date()))}
            >
              {checking ? "확인하는 중…" : "승인됐는지 확인하기"}
            </AppButton>
            <AppButton block variant="outline" onClick={() => setEditing(true)}>
              신청 내용 고치기
            </AppButton>
          </div>
        </>
      )}
      {footer}
    </AuthShell>
  );
}

/** 승인됐다. 지금 토큰에는 역할이 없으니 새로 받고 교사 화면으로 간다. */
function Approved({ footer }: { footer: React.ReactNode }) {
  const router = useRouter();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    void getSupabaseClient()
      .auth.refreshSession()
      .then(({ data }) => {
        if (cancelled) return;
        const role = sessionRole(data.session);
        if (role) router.replace(homeForRole(role));
        else setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [attempt, router]);

  return (
    <AuthShell badge="교사" title="승인됐어요">
      {failed ? (
        <>
          <ErrorText error="교사 화면을 열지 못했어요. 잠시 뒤 다시 시도해 주세요." />
          <AppButton
            block
            onClick={() => {
              setFailed(false);
              setAttempt((n) => n + 1);
            }}
          >
            다시 시도하기
          </AppButton>
        </>
      ) : (
        <p className="text-muted-foreground">교사 화면으로 가는 중이에요…</p>
      )}
      {footer}
    </AuthShell>
  );
}

function ApplyForm({
  initial,
  submitLabel,
  onSaved,
  onCancel,
}: {
  initial: TeacherApplicationResponseApplication | null;
  submitLabel: string;
  onSaved: () => void;
  onCancel?: () => void;
}) {
  const [school, setSchool] = useState<PickedSchool | null>(
    initial?.schoolId != null ? { id: initial.schoolId, name: initial.schoolName ?? "" } : null,
  );
  const [name, setName] = useState(initial?.name ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const ready = school != null && name.trim().length > 0;

  const submit = async () => {
    setError(null);
    setBusy(true);
    try {
      await applyTeacher({ schoolId: school!.id, name: name.trim() });
      onSaved();
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : "보내지 못했어요. 잠시 뒤 다시 시도해 주세요.",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <form
      className="grid gap-5"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        if (ready && !busy) void submit();
      }}
    >
      <AppField label="학교">
        <SchoolPicker value={school} onChange={setSchool} />
      </AppField>

      <AppField label="이름" htmlFor="applicant-name">
        <AppInput
          id="applicant-name"
          autoComplete="name"
          maxLength={50}
          placeholder="학생들에게 보일 이름"
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
      </AppField>

      <ErrorText error={error} />

      <div className="grid gap-2">
        <AppButton type="submit" block disabled={!ready || busy}>
          {busy ? "보내는 중…" : submitLabel}
        </AppButton>
        {onCancel ? (
          <AppButton type="button" block variant="outline" onClick={onCancel}>
            취소
          </AppButton>
        ) : null}
      </div>
    </form>
  );
}

const formatDate = (iso?: string) =>
  !iso ? "–" :
  new Date(iso).toLocaleDateString("ko-KR", { year: "numeric", month: "long", day: "numeric" });

const formatTime = (date: Date) =>
  date.toLocaleTimeString("ko-KR", { hour: "numeric", minute: "2-digit", second: "2-digit" });
