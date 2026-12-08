# Christmas Code Lyrics

A browser-based, coding-editor-style lyrics visualizer. The editor reveals each lyric character progressively using the word-level timestamps in `data/lyrics.json` and syncs playback to `assets/christmas.mp3`.

## Run locally

1. Open this folder in VS Code.
2. Start it with the Live Server extension (right-click `index.html` → Open with Live Server).
3. Click **Start session**. Browsers require a user action before audio can play.

## Files

- `index.html` — editor layout and player controls
- `style.css` — visual design and animations
- `app.js` — audio sync and character-by-character typing engine
- `data/lyrics.json` — word timestamps
- `assets/christmas.mp3` — audio track

The animation uses the supplied word timestamps. Some source timestamps may need manual adjustment if the transcription is not perfectly aligned with the recording.
