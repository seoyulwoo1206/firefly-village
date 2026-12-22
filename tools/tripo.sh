#!/usr/bin/env bash
# Tripo AI로 캐릭터 3D 모델을 만드는 도구. 키는 여기에 적지 않는다.
#   TRIPO_API_KEY 환경 변수가 있으면 그것을 쓰고, 없으면 작업 환경에 저장해 둔 키가 요청에 붙는다.
# 쓰는 법:
#   tools/tripo.sh balance                         남은 크레딧
#   tools/tripo.sh gen <이름> "<영어 설명>" [면 수]   글 → 색 입힌 모델 (20 크레딧)
#   tools/tripo.sh rig <이름> [biped|quadruped|...]  뼈대 넣기 (25 크레딧)
#   tools/tripo.sh check <이름>                     뼈대를 넣을 수 있는지 검사 (무료)
#   tools/tripo.sh wait <작업 id> <저장할 파일>       끝날 때까지 기다렸다가 내려받기
# 만든 파일과 쓴 크레딧 기록은 $TRIPO_OUT (기본 ./tripo-out) 에 쌓인다.
set -euo pipefail
API="https://openapi.tripo3d.com/v3"
OUT="${TRIPO_OUT:-./tripo-out}"; mkdir -p "$OUT"
LEDGER="$OUT/ledger.jsonl"
auth=(); [ -n "${TRIPO_API_KEY:-}" ] && auth=(-H "Authorization: Bearer $TRIPO_API_KEY")
call() { curl -sS -m 60 "${auth[@]}" -H "Content-Type: application/json" "$@"; }

wait_task() { # <id> <file>
  local id="$1" file="$2" st="" body
  for _ in $(seq 1 240); do
    body="$(call "$API/tasks/$id")"
    st="$(jq -r '.data.status // "unknown"' <<<"$body")"
    case "$st" in
      success) break ;;
      failed|cancelled|banned|expired) echo "작업 실패: $body" >&2; return 1 ;;
    esac
    sleep 5
  done
  [ "$st" = success ] || { echo "시간 초과: $id ($st)" >&2; return 1; }
  jq -c '{at: (now | todate), id: .data.task_id, type: .data.type, credits: .data.credits_consumed}' <<<"$body" >>"$LEDGER"
  echo "$body" >"${file%.*}.task.json"
  local url; url="$(jq -r '.data.output | (.model_url // .pbr_model_url // .base_model_url // empty)' <<<"$body")"
  if [ -n "$url" ] && [ -n "$file" ]; then curl -sS -m 300 -L -o "$file" "$url"; echo "저장: $file ($(stat -c %s "$file") 바이트)"; fi
  local img; img="$(jq -r '.data.output.rendered_image_url // empty' <<<"$body")"
  [ -n "$img" ] && curl -sS -m 120 -L -o "${file%.*}.preview.webp" "$img" || true
  jq -r '"크레딧: \(.data.credits_consumed)"' <<<"$body"
}
submit() { # <주소> <json>
  local res; res="$(call -X POST "$API/$1" -d "$2")"
  local id; id="$(jq -r '.data.task_id // empty' <<<"$res")"
  [ -n "$id" ] || { echo "요청 실패: $res" >&2; return 1; }
  echo "$id"
}

cmd="${1:-}"; shift || true
case "$cmd" in
  balance) call "$API/account/balance"; echo ;;
  gen)
    name="$1"; prompt="$2"; faces="${3:-20000}"
    body="$(jq -n --arg p "$prompt" --argjson f "$faces" '{prompt: $p, model: "v3.1-20260211", texture: true, pbr: false, face_limit: $f, negative_prompt: "weapon, base, pedestal, floor, extra limbs, text"}')"
    id="$(submit generation/text-to-model "$body")"; echo "$id" >"$OUT/$name.id"; echo "작업 $id"
    wait_task "$id" "$OUT/$name.glb" ;;
  check)
    name="$1"; id="$(submit animations/rig-check "$(jq -n --arg i "$(cat "$OUT/$name.id")" '{input: $i}')")"
    wait_task "$id" "" ; jq '.data.output' "$OUT/.task.json" 2>/dev/null || true ;;
  rig)
    name="$1"; type="${2:-biped}"
    ver="v3.0-20260909"; [ "$type" = biped ] || ver="v2.5-20260210"
    body="$(jq -n --arg i "$(cat "$OUT/$name.id")" --arg t "$type" --arg v "$ver" '{input: $i, model: $v, rig_type: $t, out_format: "glb"} + (if $t == "biped" then {spec: "mixamo"} else {} end)')"
    id="$(submit animations/rig "$body")"; echo "$id" >"$OUT/$name.rig.id"; echo "작업 $id"
    wait_task "$id" "$OUT/$name.rig.glb" ;;
  wait) wait_task "$1" "$2" ;;
  *) sed -n 2,11p "$0" ;;
esac
