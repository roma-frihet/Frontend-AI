// QR로 들어온 수업 코드를 로그인·가입을 마칠 때까지 이 탭에만 잠깐 들고 있는다.
//
// 코드는 주소의 # 뒤에 담는다. # 뒤는 서버로 가지 않아 접속 기록에 남지 않는다.
// 기기를 돌려 쓰므로 시간이 지나면 버리고, 로그아웃할 때도 지운다.

const KEY = "pending-join";
const KEEP_MS = 10 * 60 * 1000;
export const JOIN_PATH = "/join";

export const joinUrl = (origin: string, code: string) => `${origin}${JOIN_PATH}#${code}`;

export const savePendingJoin = (code: string) => {
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ code, at: Date.now() }));
  } catch {
    // 저장소를 막아 둔 브라우저에서는 코드를 직접 적으면 된다.
  }
};

export const clearPendingJoin = () => {
  try {
    sessionStorage.removeItem(KEY);
  } catch {}
};

export const readPendingJoin = (): string | null => {
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEY) ?? "null") as {
      code: string;
      at: number;
    } | null;
    if (saved && Date.now() - saved.at < KEEP_MS) return saved.code;
  } catch {}
  clearPendingJoin();
  return null;
};

/** 학생이 로그인이나 가입을 마치고 갈 곳. QR로 들어왔으면 참여 화면으로 돌아간다. */
export const afterStudentSignIn = () => (readPendingJoin() ? JOIN_PATH : "/");
