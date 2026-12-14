# Library rules
- Game lobby rows live only on the separate game backend (lib/dogfightSupabase, publishable values, schema in game-backend/); with no connection or any failure the lobby runs locally with computer pilots. Never add game tables to the main backend. Why: lobby traffic must not use main-backend credits or touch accounts, media or payments.
