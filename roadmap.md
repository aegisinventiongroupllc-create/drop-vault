# DTT Space Galaxy Update Roadmap

- [x] Laser bolts: switch all four craft to Long glowing beams (`src/lib/gunLooks.ts`)
- [x] Laser sound: keep Heavy cannon crack default, add 4-style sound presets & tap-to-hear preview (`src/lib/dogfightAudio.ts`, `src/components/dogfight/ShipHangar.tsx`)
- [x] Bigger, sharper fighter jets in combat: closer aerial camera, larger crisp craft sprite, much larger sharper enemy jets, higher canvas clarity (`src/components/dogfight/DogfightScene.tsx`, `src/components/dogfight/CraftChase.tsx`)
- [x] 10v10 Creators vs Fans: seed 5 USA and 5 Canada computer pilots so same-country jets are ready to link (`src/lib/matchLobby.ts`, `src/components/dogfight/MatchLobby.tsx`)
- [x] Transformers-style jet-linking sequence: cascading mechanical locks, hydraulic slams, rising power hum, bass drop, sparks, shake, visible docked wingman & shared bubble shield (`src/lib/dogfightAudio.ts`, `src/components/dogfight/DogfightScene.tsx`)
- [x] Bigger Cyber Pilot Suit profile heads so the suit does not swallow the head (`src/lib/cyberPilot.ts`)
- [ ] Update & run vitest tests, verify in headless browser (phone & desktop), check build logs, commit