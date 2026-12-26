#!/bin/zsh
set -eu
# Scene 9 derivatives: New merge request form (scene-10-new-mr from 4.2 s), line comment (scene-11-comment from 6.5 s),
# Ready to merge status and Merge (scene-13-merge from 0.3 s). Keep 1x speed and trim only the edges.
cd "$(dirname "$0")"
E=(-c:v libx264 -crf 14 -preset medium -pix_fmt yuv420p -r 30 -an)
ffmpeg -v error -y -ss 4.2 -t 7.2 -i scene-10-new-mr.mp4 $E scene-09-mr.v3.mp4
# Hold the last frame of the New merge request form for 6 s after the click because narration outlasts the recording.
ffmpeg -v error -y -i scene-09-mr.v3.mp4 -vf tpad=stop_mode=clone:stop_duration=6 $E scene-09-mr.v4.mp4
ffmpeg -v error -y -ss 6.5 -t 4.0 -i scene-11-comment.mp4 $E scene-09-comment.v3.mp4
ffmpeg -v error -y -ss 0.3 -t 4.0 -i scene-13-merge.mp4 $E scene-09-merge.v3.mp4
for n in scene-09-mr scene-09-comment scene-09-merge; do ffmpeg -v error -y -i $n.v3.mp4 -frames:v 1 $n.v3.first.png; done

# The Merge click occurs at 2.63 s in the source and 1.33 s in the composition.
# Check the reconstruction before replacing the original recording. If it differs,
# keep the candidate separate for comparison with the original.
candidate=$(mktemp -d ./merge-candidate.XXXXXXXX)
clip=scene-09-merge.v4.mp4
ffmpeg -v error -y -ss 1.3 -t 4.1 -i scene-13-merge.mp4 $E "$candidate/$clip"
expected=$(awk -v name="./film/assets/rec/$clip" '$2 == name {print $1}' ../../../MEDIA.sha256)
actual=$(shasum -a 256 "$candidate/$clip" | awk '{print $1}')
if [[ "$actual" != "$expected" ]]; then
  print -u2 "SHA-256 mismatch: $candidate/$clip ($actual, expected $expected)"
  exit 1
fi
ffmpeg -v error -y -i "$candidate/$clip" -frames:v 1 "$candidate/scene-09-merge.v4.first.png"
mv "$candidate/$clip" "$candidate/scene-09-merge.v4.first.png" .
rmdir "$candidate"
