#!/bin/bash
# 사용법: runall.sh <tag> "<vp> <vp> ..."  — 화면 크기 4개씩 나란히 돌린다
tag=$1; shift
cd "$(dirname "$0")"
run() { timeout 900 node audit.js "$tag" "$1" > "log-$tag-$1.txt" 2>&1; }
n=0
for vp in $@; do
  run "$vp" &
  n=$((n + 1))
  if [ $((n % 4)) -eq 0 ]; then wait; fi
done
wait
echo ALLDONE
