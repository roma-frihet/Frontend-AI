# e2e 테스트를 영상과 스크린샷을 켜고 돌린 뒤, 결과를 pr-assets 브랜치에 올리고
# PR 본문에 붙일 마크다운을 출력합니다. 코드 브랜치와 작업 트리는 건드리지 않습니다.
# 사용법: sh pr-evidence.sh <playwright test 인자...>
# PR_EVIDENCE_DRY_RUN=1이면 올리지 않고 파일을 test-results/evidence-dry-run에 모읍니다.
set -eu

[ "$#" -gt 0 ] || { echo "테스트 파일이나 -g 필터를 주세요. 전체 e2e를 올리지 않습니다." >&2; exit 1; }

root=$(git rev-parse --show-toplevel)
cd "$root"
script_dir=.claude/skills/feature-workflow/scripts
out=test-results/evidence
assets_branch=pr-assets

rm -rf "$out"
npx playwright test --config "$script_dir/evidence.config.ts" "$@" >&2

stage=$(mktemp -d)
trap 'rm -rf "$stage"' EXIT

have_ffmpeg=no
command -v ffmpeg >/dev/null 2>&1 && have_ffmpeg=yes

n=0
for dir in "$out"/*/; do
    [ -d "$dir" ] || continue
    n=$((n + 1))
    # Playwright가 만든 폴더 이름에서 끝의 해시와 브라우저 이름을 뗀다.
    name=$(basename "$dir" | sed -E 's/-[0-9a-f]{5}-.*$//; s/-chromium$//')
    prefix=$(printf '%02d-%s' "$n" "$name")
    for png in "$dir"evidence-*.png; do
        [ -f "$png" ] && cp "$png" "$stage/$prefix-$(basename "$png")"
    done
    for png in "$dir"test-finished-*.png; do
        [ -f "$png" ] && cp "$png" "$stage/$prefix-final.png"
    done
    if [ -f "$dir/video.webm" ] && [ "$have_ffmpeg" = yes ]; then
        ffmpeg -loglevel error -y -i "$dir/video.webm" \
            -vf "fps=8,scale=960:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=128[p];[b][p]paletteuse=dither=bayer" \
            "$stage/$prefix-flow.gif"
    fi
done

[ -n "$(ls -A "$stage")" ] || { echo "증거 파일이 없습니다. 테스트가 실행됐는지 확인하세요." >&2; exit 1; }

if [ "${PR_EVIDENCE_DRY_RUN:-}" = 1 ]; then
    rm -rf test-results/evidence-dry-run
    cp -r "$stage" test-results/evidence-dry-run
    ls -la test-results/evidence-dry-run
    exit 0
fi

branch=$(git branch --show-current | tr '/' '-')
folder="pr/$branch/$(date +%Y%m%d-%H%M%S)"
repo=$(gh repo view --json nameWithOwner --jq .nameWithOwner)

# 작업 트리를 바꾸지 않도록 임시 인덱스로 pr-assets 브랜치에 커밋을 만든다.
git fetch -q origin "$assets_branch" 2>/dev/null || true
parent=$(git rev-parse -q --verify "refs/remotes/origin/$assets_branch" || true)
index=$(mktemp)
rm -f "$index"
export GIT_INDEX_FILE="$index"
if [ -n "$parent" ]; then git read-tree "$parent"; else git read-tree --empty; fi
for f in "$stage"/*; do
    blob=$(git hash-object -w "$f")
    git update-index --add --cacheinfo "100644,$blob,$folder/$(basename "$f")"
done
tree=$(git write-tree)
unset GIT_INDEX_FILE
rm -f "$index"
if [ -n "$parent" ]; then
    commit=$(git commit-tree "$tree" -p "$parent" -m "chore: $branch PR 화면 증거")
else
    commit=$(git commit-tree "$tree" -m "chore: PR 화면 증거 보관용 브랜치")
fi
git push -q origin "$commit:refs/heads/$assets_branch"

[ "$have_ffmpeg" = yes ] || echo "ffmpeg가 없어 GIF를 만들지 않았습니다. 'sudo apt install -y ffmpeg' 후 다시 실행하면 GIF가 붙습니다." >&2

for f in "$stage"/*; do
    file=$(basename "$f")
    encoded=$(node -e 'process.stdout.write(process.argv[1].split("/").map(encodeURIComponent).join("/"))' "$folder/$file")
    printf '![%s](https://raw.githubusercontent.com/%s/%s/%s)\n\n' "${file%.*}" "$repo" "$commit" "$encoded"
done
