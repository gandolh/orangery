# README images

Take an image again when the screen it shows changes. One browser spec makes all three.

| File | Shows | Taken |
|---|---|---|
| today.webp | Today at 15:20 with two bottles, a grown mint and five full days in a row | 2026-12-25 |
| today-night.webp | The same in the dark theme | 2026-12-25 |
| plants.webp | The shelf and the seed shop with 90 coins | 2026-12-25 |

From the repo's root, after `npm ci`:

```bash
SHOTS_DIR=/tmp/orangery-shots npm run test:e2e -- shots
for f in /tmp/orangery-shots/*.png; do
  ffmpeg -y -loglevel error -i "$f" -c:v libwebp -quality 82 "docs/images/$(basename "$f" .png).webp"
done
```

[web/e2e/shots.spec.ts](../../web/e2e/shots.spec.ts) starts the app on a scratch database with a throwaway owner, sets
the server's clock to 10 November 2027 and lays down 18 made-up days. The page is 412 × 1130 at 2x. Without `SHOTS_DIR`
the spec is skipped.
