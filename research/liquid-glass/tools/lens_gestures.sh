#!/bin/sh
# Records the booted simulator while app/uitest's XCUITest holds and drags CtlLab's tab bar and
# segmented control (scene=lens&music=1), then extracts every frame with its time.
#   OUT=<dir> NAME=<name> QUERY='scene=lens&music=1&scheme=dark&pattern=lights' tools/lens_gestures.sh
set -e
HERE="$(cd "$(dirname "$0")/.." && pwd)"
DD="${DD:-$OUT/dd}"
mkdir -p "$OUT/$NAME"
xcrun simctl io booted recordVideo --codec=h264 --force "$OUT/$NAME.mp4" >"$OUT/$NAME.log" 2>&1 &
REC=$!
until grep -q "Recording started" "$OUT/$NAME.log"; do sleep 0.2; done
TEST_RUNNER_GESTURE_QUERY="$QUERY" timeout 360 xcodebuild -project "$HERE/app/uitest/CtlLabUI.xcodeproj" -scheme CtlLabGestures \
  -destination "id=$(xcrun simctl list devices booted -j | python3 -c 'import json,sys;print([d["udid"] for r in json.load(sys.stdin)["devices"].values() for d in r if d["state"]=="Booted"][0])')" \
  -derivedDataPath "$DD" test-without-building >"$OUT/$NAME.xcodebuild.log" 2>&1 || true
kill -INT $REC
while kill -0 $REC 2>/dev/null; do sleep 0.3; done
ffmpeg -v error -i "$OUT/$NAME.mp4" -fps_mode passthrough "$OUT/$NAME/f%04d.png" 2>/dev/null || true
ffprobe -v error -select_streams v -show_entries frame=pts_time -of csv=p=0 "$OUT/$NAME.mp4" | tr -d ',' > "$OUT/$NAME/times.txt"
grep -E "Test Suite|passed|failed" "$OUT/$NAME.xcodebuild.log" | tail -3
echo "$(ls "$OUT/$NAME" | wc -l) frames"
