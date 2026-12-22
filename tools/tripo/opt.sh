#!/usr/bin/env bash
# Tripo에서 받은 GLB를 게임용으로 줄인다 (텍스처 1024·webp, 면 수 줄이기, 양자화).
# 쓰는 법: tools/tripo/opt.sh <in.glb> <out.glb> [ratio]   (필요한 것: npm i @gltf-transform/cli)
set -e; in="$1"; out="$2"; r="${3:-0.45}"; t="$(mktemp -d)"
npx gltf-transform resize "$in" "$t/1.glb" --width 1024 --height 1024 >/dev/null 2>&1
npx gltf-transform simplify "$t/1.glb" "$t/2.glb" --ratio "$r" --error 0.0015 >/dev/null 2>&1
npx gltf-transform webp "$t/2.glb" "$t/3.glb" --quality 88 >/dev/null 2>&1
npx gltf-transform quantize "$t/3.glb" "$t/4.glb" >/dev/null 2>&1
npx gltf-transform prune "$t/4.glb" "$out" >/dev/null 2>&1
rm -rf "$t"; echo "$out $(stat -c %s "$out")"
