
#!/bin/bash
set -e

mkdir -p public/audio

generate() {
  local id="$1"
  local text="$2"

  say -v Moira -r 145 -o "/tmp/${id}.aiff" "$text"

  ffmpeg -y -loglevel error \
    -i "/tmp/${id}.aiff" \
    -codec:a libmp3lame -b:a 128k \
    "public/audio/${id}.mp3"
}

generate \
  "tx-01-static-clears-a-lonely-voice-says-this-is-station-nine" \
  "This is Station Nine. Can anybody hear me?"

generate \
  "tx-02-the-voice-asks-if-anyone-is-listening-from-the-old-road" \
  "Is anyone listening from the old road?"

generate \
  "tx-03-a-wind-chime-sounds-the-voice-asks-will-you-answer" \
  "Please... if you can hear me, answer."

echo "Three audio files generated."
