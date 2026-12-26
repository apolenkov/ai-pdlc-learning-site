#!/bin/zsh
# Scene 8 derivatives: full Clone click and Sync Changes click (scene-12-fix from 11.5 s, already committed).
cd "$(dirname "$0")"
E=(-c:v libx264 -crf 14 -preset medium -pix_fmt yuv420p -r 30 -an)
ffmpeg -v error -y -i scene-08-clone-button.mp4 $E scene-08-clone.v3.mp4
ffmpeg -v error -y -ss 11.5 -t 4.0 -i scene-12-fix.mp4 $E scene-08-sync.v3.mp4
for n in scene-08-clone scene-08-sync; do ffmpeg -v error -y -i $n.v3.mp4 -frames:v 1 $n.v3.first.png; done
# Publish Branch: scene-09-push from 9.4 s (already committed, Publish Branch click at 1.84 s).
ffmpeg -v error -y -ss 9.4 -t 4.0 -i scene-09-push.mp4 $E scene-08-publish.v3.mp4
ffmpeg -v error -y -i scene-08-publish.v3.mp4 -frames:v 1 scene-08-publish.v3.first.png
