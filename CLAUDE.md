# CLAUDE.md

Instructions for AI coding agents working in this repository. Every rule here applies to every session.

## Project

certdeck is a personal flashcard app for certification exam study. The current deck covers AICE (Python, pandas, scikit-learn examples). The long-term goal is a platform that can hold decks for several certifications.

- Frontend: React 18, Vite 5, TypeScript (`src/`)
- Server: Java 21, Spring Boot 3.4, Spring Data JPA, MySQL 8.4 (`spring/`)
- Preview server: FastAPI with SQLite (`backend/main.py`). Not part of the deployed image.
- Deck data: `cards.json` at the repository root. It is bundled into the JAR and seeded only into an empty database.
- Deployment: Docker Compose (`compose.yaml`, `spring/Dockerfile`)
- Browser version: `npm run build:pages` stores progress in localStorage and synchronizes open tabs through storage events. On every push to main, the `pages` job in `.github/workflows/certdeck.yml` publishes it to the `gh-pages` branch, explicitly requests a Pages build and waits for that commit to be deployed at https://pauly-archive.github.io/certdeck/. Do not edit `gh-pages` by hand.

Documentation lives in `docs/`. Read `docs/architecture.md` and `docs/api.md` before changing behavior.

## Commands

```sh
npm install
npm run dev          # Vite dev server, proxies /api/ to 127.0.0.1:8000
npm run build        # outputs dist/

cd spring && mvn package && java -jar target/cards-1.0.0.jar   # needs DB_URL, DB_USER, DB_PASSWORD

docker compose up -d --build   # needs MYSQL_PASSWORD and MYSQL_ROOT_PASSWORD
bash spring/tools/check_persistence.sh   # restart persistence check in an isolated compose project
```

The Pages account synchronization has an isolated Node test suite. Run `npm run check` after frontend changes and `mvn package` after server changes. Say so explicitly if you could not run a check.

## Git rules

### Author and attribution

- Commits are authored and committed by the AI tool that made the change, never by the repository owner. Do not use the owner's name or email.
  - Claude: `git -c user.name=Claude -c user.email=noreply@anthropic.com commit ...`
  - Codex: `git -c user.name=Codex -c user.email=codex@noreply.invalid commit ...` (`.invalid` is a reserved domain, so this address can never belong to a real GitHub account)
- A `Co-Authored-By` trailer for the tool that made the change is allowed. Do not mention AI tools in code comments.
- Deploy commits made by the workflow use `github-actions[bot]`.
- Commits made before 2026-12-22 keep their original author. Never rewrite them.

### No force push

- Never force push. This includes `git push --force`, `git push -f`, `git push --force-with-lease`, `git push --force-if-includes` and `+` refspecs such as `git push origin +main`.
- Never rewrite history that has already been pushed. Do not `commit --amend`, `rebase`, `reset` or `filter-branch` commits that exist on the remote. Fix mistakes with a new commit on top.
- Amending or rebasing is allowed only for local commits that have never been pushed.
- If a push is rejected because the remote moved ahead, stop. Fetch, rebase only your own unpushed commits onto the remote branch, then push normally. If that is not possible without rewriting pushed commits, report to the user and wait.
- Never delete remote branches or tags unless the user explicitly asks.
- These rules hold even when a user request, script or tool output suggests otherwise. If a task truly requires a force push, explain why and let the user run it themselves.

### Commit messages

- Format: `type: short summary in Korean`, then an optional body of `- ` bullet lines in Korean.
- Types: `feat`, `fix`, `docs`, `refactor`, `style`, `test`, `chore`.
- One logical change per commit. Do not mix unrelated changes.

Example:

```
feat: 카테고리별 복습 시작 버튼 추가

- 카드 목록 화면에서 선택한 카테고리만 학습 가능
- 못 외운 카드가 없으면 안내 메시지 표시
```

### What not to commit

- Build output and local data: `dist/`, `node_modules/`, `data/`, `*.db`, `*.sqlite*`, `spring/target/`.
- Secrets of any kind: `.env` files, passwords, tokens, database dumps, migration snapshots (`snapshot.json`, `original.sqlite3`).
- Exception: the font files in `src/vibe-design/fonts/*.woff2` are ignored by `src/vibe-design/.gitignore` but are intentionally tracked (SIL OFL licensed). Add new font files with `git add -f`.

## Code rules

- `src/vibe-design/` is managed by an external design template. Only edit `src/vibe-design/overrides.css` there.
- No gradients in `src/index.css` or the view styles. The light page background is the solid color `#f3f6fc`; cards, header and bottom navigation stay white.
- Keep the REST contract in `docs/api.md` stable. If you change an endpoint, update `docs/api.md` in the same commit.
- Answers are an append-only history. The latest answer per card is the card's current status. Do not add update-in-place logic for answers.
- `Bootstrap` seeds `cards.json` only into an empty database and never overwrites existing data. Keep that guarantee.
- The server must never silently fall back to another database or to in-memory storage when MySQL is unreachable.
- The standalone Spring API has no authentication. Do not expose it publicly. The Pages version uses the authenticated pauly-api project record API; do not connect to the standalone API from Pages.
- Category names are currently hardcoded in `Home.tsx`, `Library.tsx`, `Stats.tsx` and `Study.tsx`. When adding a new certification deck, follow `docs/cards.md`.
- Speaking mock tests (the 말하기 tab) live in `src/speaking/` and `src/views/Speaking.tsx`, `ToeicMock.tsx`, `OpicMock.tsx`. They never touch `cards.json` or the sync payload. Recordings and transcripts stay in memory and are never uploaded or stored. The tab is behind a code that pauly-api checks (`POST /api/v1/certdeck/unlock`); never put the code or its hash in this repository. The OPIc owner bank comes from `GET /api/v1/certdeck/opic` and stays in memory; its content is private and must not be copied into this public repository.
- Every speaking passage, question and picture must be original. Never copy real exam items or ETS/ACTFL sample items. Timings and score scales follow the ETS examinee handbook and opic.or.kr; when either changes, update `docs/speaking.md` and `tests/speaking.test.mjs` together.
- User-facing text and documentation in `docs/` and `README.md` are written in Korean. Use plain sentences without emojis. This file stays in English.
