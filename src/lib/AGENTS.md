# Library rules
- Game lobby rows live only on the separate game backend (lib/dogfightSupabase, publishable values, schema in game-backend/); with no connection or any failure the lobby runs locally with computer pilots. Never add game tables to the main backend. Why: lobby traffic must not use main-backend credits or touch accounts, media or payments.
- Game pilot portraits (lib/pilotPortrait) are small validated embedded pictures kept in device storage per account, never sent to the lobby or stored on any backend; drawn looks reuse generate-avatar-portrait with purpose=pilot for signed-in pilots only, the unchanged-photo look is made on the device. Why: a face must not leak to other accounts or lobby rows, and visitors must not spend AI credits.
- Ship glow is stored as the picked colour and always read through neonOf (lib/shipBuild). Why: every craft must glow bright whatever the wheel or a saved profile colour gives.

