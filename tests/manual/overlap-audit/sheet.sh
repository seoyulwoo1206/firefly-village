#!/bin/bash
# 사용법: sheet.sh <tag> <vp> <cols> <thumbWidth> [pattern]
# 장면 사진을 이름표와 함께 한 장으로 모은다
tag=$1; vp=$2; cols=${3:-6}; tw=${4:-300}; pat=${5:-*}
cd "$(dirname "$0")/shots/$tag/$vp" || exit 1
files=$(ls $pat.png 2>/dev/null)
n=0; part=1; batch=()
per=$((cols * ${ROWS:-2}))
for f in $files; do
  batch+=("$f"); n=$((n + 1))
  if [ $n -eq $per ]; then
    montage -label '%t' -pointsize 13 "${batch[@]}" -tile ${cols}x -geometry ${tw}x+4+4 -background '#222' -fill white "../../sheet-$tag-$vp-$part.png"
    part=$((part + 1)); n=0; batch=()
  fi
done
if [ $n -gt 0 ]; then montage -label '%t' -pointsize 13 "${batch[@]}" -tile ${cols}x -geometry ${tw}x+4+4 -background '#222' -fill white "../../sheet-$tag-$vp-$part.png"; fi
ls ../../sheet-$tag-$vp-*.png
