# 검사를 통과한 브랜치만 푸시하고 develop으로 PR을 열거나 본문을 갱신합니다.
# 사용법: sh open-pr.sh <이슈 번호> <PR 제목> <본문 파일>
set -eu

issue=${1:?이슈 번호가 필요합니다}
title=${2:?PR 제목이 필요합니다}
body=${3:?본문 파일이 필요합니다}
base=develop

root=$(git rev-parse --show-toplevel)
cd "$root"

branch=$(git branch --show-current)
case "$branch" in
    '' | develop | main | pr-assets)
        echo "작업 브랜치가 아닙니다: '$branch'. develop에서 {type}/{설명} 브랜치를 따세요." >&2
        exit 1
        ;;
esac

[ -f "$body" ] || { echo "본문 파일이 없습니다: $body" >&2; exit 1; }
grep -q "#$issue\\b" "$body" || { echo "본문에 이슈 #$issue 참조(Closes #$issue)가 없습니다." >&2; exit 1; }

if [ -n "$(git status --porcelain)" ]; then
    echo "커밋하지 않은 변경이 있습니다. Task 단위로 커밋한 뒤 다시 실행하세요." >&2
    git status --short >&2
    exit 1
fi

if ! npm run check; then
    echo "npm run check가 실패해 푸시하지 않았습니다." >&2
    exit 1
fi
if ! npm run e2e; then
    echo "npm run e2e가 실패해 푸시하지 않았습니다." >&2
    exit 1
fi

git push -u origin "$branch"

if gh pr view "$branch" --json url >/dev/null 2>&1; then
    gh pr edit "$branch" --title "$title" --body-file "$body" >/dev/null
    gh pr view "$branch" --json url --jq .url
else
    gh pr create --base "$base" --head "$branch" --title "$title" --body-file "$body"
fi
