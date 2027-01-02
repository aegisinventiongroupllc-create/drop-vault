# Current work
- [x] Google Search Console: verified dropthatthing.com with Google, added it to the property list, and submitted its sitemap (4 URLs, 0 errors, 0 warnings).
- [x] Customer and creator globe navigation matches saved Be Right Back galaxy and tint; pink defaults and staff Customer View preserved. Thirty focused tests and desktop/phone browser checks passed with simulated accounts; real-account cross-device saving not checked.
- [x] Personal globe colors: customer Back to Globe uses saved globe and country-outline colors; creator idle globe listens for look changes. Both-role tests passed; creator desktop/phone browser check passed with temporary local colors restored. Customer authenticated phone walkthrough remains untested; staff previews stay pink.
- [x] Radar asteroid avoidance: oncoming rocks are highlighted, the active warning is pinned on the dashboard radar, and dragging the radar steers the ship; release recenters. Unit tests and a phone-sized browser drag/warning check passed.
- [x] Explore and regular local flights: solid-object crashes explode, four asteroid hits destroy a fresh ship, a three-second wormhole respawn restores the craft, and fast-flight asteroid warnings point to the rock. Focused tests and phone-sized browser checks passed; referee-owned shared-match respawns remain in the shared-match next step.
- [x] Public Explore entry keeps craft selection open until the visitor launches; the lower launch button uses Explore and the chosen craft. Regression tests and phone-sized browser check passed; country-specific feed returns still resume flight.
- [x] Globe screen: one-tap BACK returns from idle and to the last customer page; checked on phone and desktop without private records.
- [x] Show the earlier Brazil, United States and Japan full country-color skies for comparison; current galaxy stays pink.
- [x] Full country-colored Explore sky, matching feed board and swirling wormholes: owner's chosen look restored and checked.
- [x] Spread Explore destinations across the galaxy; STOP holds the ship while asteroids drift. Phone check and flight regression tests passed.
- [x] Admin portal: pink-globe command center with five existing destinations, side panels and wide-screen tool columns; hub navigation tested at 5120×1440, desktop and phone sizes without private records. Owner’s authenticated admin review remains untested.
- [x] Upgrade the shared game guide and future-vision presentation; playable rules unchanged, saved translations reused, desktop/phone guide and future section checked.
- [x] Customer IDs kept (no deletion after a decision) until Persona is on the gaming side; privacy wording updated in every language.
- [ ] Lift the customer-ID hold and clear the held IDs: waits on the owner saying Persona covers the gaming side.
- [x] Age checks: game chat stays on DTT Age Verification; Persona prepared for adult-side customers (live switch, signed result notice, owner's final approve/decline list).
- [ ] Persona go-live: waits on the owner's Persona production API key, webhook secret and live template ID (then the owner's go-ahead switch); the live check, result notice and approval list have not been run against real Persona yet.
- [x] Fan approval now survives ID deletion (kept marker: account, approval time, expiry only).
- [x] Search foundations: add a public-page sitemap and crawler reference; verify existing homepage explanation, approved descriptions and share image without changing private access or game visuals.
- [x] About: keep services, payments, creator earnings and Safety together; move the free game announcement below Safety and above contact.
- [x] Refresh the shared Space Galaxy announcement with country cities, theaters, community events and ongoing visual polish; distinguish the free preview from future concepts and save every menu language.
- [x] Suit setup: reference hangar with pink galaxy behind the pilot and readable controls; checked both suits and phone-sized controls.
- [x] Fair match finding: hidden skill number, 5-second queue sweep with a widening skill range, skill-balanced teams, skill updated after each match.
- [x] Shared match, first step: real opposing pilots fly and shoot in one fight, with a referee server deciding hits, shields, hull and who is down. Rules tested; two browsers flown through the packed referee on this machine.
- [ ] Referee server go-live: waits on the owner creating the DigitalOcean droplet, pointing game.dropthatthing.com at it (GoDaddy), publishing the site, then downloading, checksum-verifying, reviewing and running the setup script from public/game-server/INSTALL.md. Not yet tried on real phones or the real server.
- [ ] Shared match, next: real teammates shown in the sky, linking with a real pilot, shared computer pilots and asteroids, objectives (beacons, zone) judged by the referee, respawns.
- [ ] Parties, refilling a match in progress and rematch with the same lobby (the referee server they need now exists).
- [ ] Match queue: a pilot alone is given computer pilots after about 4 seconds, so two friends must press Find Match together at the same station; a longer wait for real pilots needs the owner's go-ahead.
- [ ] Private chat reveal: per-request consent; blocked on protected two-person media delivery.
- [ ] Feed screen as live TV: it scrolls the real feed as pictures today; playing live video on it waits for live feeds to be connected.
- [ ] A roamable DTT world (owner sent the picture Dec 23): pilots land and walk around, one world per country, people connect there, members build and create things, storefronts for businesses. Owner said Dec 23: no build right now, it is for the future; only a concept picture was made (Files: dtt-world-concept.png). Do not start building until the owner asks.
- [ ] Giant screen with real posts: built (newest first, video stills, refresh each minute) but only checked as a visitor; needs a signed-in member with access and more than the one post that exists today.
- [ ] Realism pass, still to look at: the new suits with a real face in them (head fit was lined up by measurement only), smoothness of the film finish on a real phone, and the cartoon-looking pieces left (cockpit glass read-outs, feed post cards). The relit suit face was checked with two sample photos only; the owner's own photo and a real phone still need a look.
- [x] Linked jets: fix playable controls when linked, make the linked pair fly super fast, and automatically show the glass gunner cockpit view when linked.

- [x] VTuber avatar uploads (picture or short clip) and local live head tracking.
- [ ] VTuber eye/mouth expression animation: requires a compatible rigged character asset.

- [x] Explore: start farther from the giant feed screen so it does not fill the view immediately.

- [x] Uploaded game avatar: keep whole or use its picture in the Cyber Pilot Suit.

- [x] Clarify teaser discovery, regular vault access, separately priced extras and illustrative creator earnings across public and member explanations. Saved changes confirmed; desktop/phone pricing and public creator payment explanation checked; 15 related tests and typecheck pass; all three new paragraphs have saved translations in all 35 languages.
- [x] Founding offer presentation: creator terms, public offer page, legal disclosures, investor slide and both admin panels now show 5 places per category (20 per country), #1 100/0 for year one then 95/5 for life, and #2–#5 91/9 for life; active and expired first-place admin states and all 35 public translations checked.
- [ ] Final signed-in creator onboarding and Analytics wording check: waits on the owner's own entry consent; do not record legal agreement on their behalf. Public creator wording is checked; translations are not native-reviewed.
- [x] Google search and link-preview description refreshed to the owner's chosen wording: no subscriptions, no pay-per-view, real creators organized by country, free teasers, simple 14-day Bit-Token vaults.
- [x] Living Explore galaxy: shuttle traffic with engine trails, drifting rocks and dust, meteors/flares/beacons/warp echoes, pink-and-gold holograms on open pads, way markers, speed gates, shootable crystals and target drones, radar ping, deep-space sound bed and quieter phone controls. Rules tested; flown on phone and desktop sizes. Smoothness and sound on a real phone not checked here.
- [ ] Torpedoes on crystals and target drones: torpedoes need a locked jet today, so only lasers and the turret break them; needs the owner's go-ahead to let torpedoes lock onto targets in Explore.

- [x] Lower the cockpit deck and replace sticks with animated halo hand controls for steering, STOP, flips and weapons. Checked on upright phone, landscape phone and desktop; real-phone smoothness not checked.

- [x] Replace photographic halo hands with fully jointed 3D arms and fingers, retaining steering, STOP and weapon gestures; phone and desktop checked, real-phone smoothness not verified.

- [x] Cover the jointed cockpit arms with continuous armored sleeves and solid gloves, retaining halo gestures.
- [x] Rebalance combat for longer measured fights: comparable shields/hull, damage-based destruction and visible damage stages; keep linked jets stronger.

- [x] Globe look update: owner picked A — keep the current pink country-outline globe with sparkling city lights, unchanged. Six comparison renders stay on /globe-options for later; no globe code changed.

- [x] Be Right Back: full current local date and saved translations for every menu language. Twelve tests pass, including local midnight rollover; English, Spanish, Arabic and Japanese checked in a phone-sized browser.

- [x] Remove New Year page celebration, greetings and celebration jets; repeat only the game fireworks for January 1 in New York. Twelve timing/overlay tests pass and phone-sized Explore renders without the overlay. Real-phone sound and smoothness not checked.

- [x] Add original Diamond Dust star option and /star-options comparison; site and phone game checked in pink Global Orbit and Brazil. Preserve current default and saved colors. Real-phone smoothness remains unchecked.
- [x] Subtle independent Diamond Dust twinkles on the comparison and game. Four tests plus desktop/phone-sized browser checks pass for independent phases, bounded brightness, compiled game shader, pink combat, Explore and reduced motion. Real-phone smoothness remains unchecked.

# New work (Jan 1, 2027)
- [x] One DTT/Space Galaxy identity: saved public name, shared profile picture, profile-colored jet and zoomed real-pilot picture/country are connected; focused tests and browser checks passed.
- [x] Main profile picture studio: photo portrait, existing-photo upload, DTT logo and VTuber avatar choices now share the account profile picture; no suit option or suit shortcut, finished pictures save privately, source media stays on the device, and focused tests plus desktop/phone browser checks passed.
- [x] Main profile picture studio follow-up: removed the Cyber Pilot Suit choice, its avatar-panel shortcut and suit wording; kept photo, existing upload, DTT logo and VTuber avatar choices.
- [x] Email delivery: the confirmation-email sender was not live on the server, so no email ever left. Redeployed it; a real sign-up now produces a sent event.
- [x] Customer waiting list retired from the customer flow: screen, ticket, celebration, $10 pitch and pre-launch gating removed; the 12 joined records stay in the database and in the administrator's view.
- [ ] Entry pricing decision: owner is choosing between free feed access with blurred previews, a small card-on-file charge, or the standard $20. The $10 offer is gone from every page; the server still quotes $10 to the 12 waiting-list accounts until the owner confirms.

- [x] Email privacy concern: screenshot is the owner-only signup progress notice for the synthetic test account, not a public company name or a notice sent to customers.

# Pre-share fix list (Jan 1, 2027 review, worst first)
- [x] 1. Customer entry (owner, Jan 1): no charge. Unverified customers get profile and game, a blurred "verify your age to watch" screen with no creator media, and cannot post (feed likes/comments, hearts, page comments, requests) or unlock/renew/buy vault media; vault, purchased and delivered media refuse them too. Verified adults see the feed free. Unlock refusal run against the database; posting policies read, not run as a customer; signed-in phone walkthrough not run.
- [ ] 1b. Wording still describing a $20 annual entry pass: Terms/payment/refund clauses, "Annual entry is separate" in the creator payment overview, founding-creators customer note, investor slides, the unused entry-pass purchase screen and checkout option. Needs owner-approved legal wording in 35 languages.
- [x] 1c. Owner decided (Jan 2): creator pictures stay visible except nude ones (item 18); suggestion box left open.
- [x] 2. Space Galaxy opens from the customer menu without a pass (signed-in check not run: test session expired).
- [x] 3. Stale "Happy New Year" / "Launching January 1, 2027" wording removed from the opening screen, founding page, creator setup, dashboard and VIP note; shortened founding line saved in all 35 languages. Visitor phone check passed.
- [x] 4. A creator who just accepted the agreement starts on Verify ID, not the idle globe (signed-in check not run).
- [x] 5. Creator My Page before approval says the page is not live yet and links to Verify ID (signed-in check not run).
- [x] 6. New accounts start as member_xxxxxxxx, never the email prefix. Six existing email-derived names unchanged: renaming waits on the owner.
- [x] 7. Terms of Service and Privacy Policy open in place from the 18+ screen and sign-up. Phone check passed.
- [x] 8. A new visitor choosing the teaser feed starts on Create account; LOG IN still opens log-in. Phone check passed.
- [x] 9. Globe menus open with their first choices in front of the globe.
- [x] 11. First-time browsing preferences need at least one pick; later edits may still be empty.
- [x] 13. Zero member count hidden on the front card. Country lookup service still refuses some requests (GeoGate fails open).
- [x] 16a. Referee download repacked; its check passes.
- [ ] 10. Opening screen ignores taps for three seconds: a tested rule, left unchanged pending the owner's say.
- [x] 12. Profile Save button now sits on its own solid bar at the bottom, so it no longer doubles up with the add photo/video button (phone check with a temporary account, Jan 2).
- [x] 15. Public pages compared in English and Spanish (Jan 2): the founding label and year-end award line now translate in all 35 languages; brand names stay in English on purpose. Game mode and weapon names in Space Galaxy are still English.
- [x] 1d. Old entry-pass checkout retired on the server (Jan 2).
- [x] 16b. All seven failing checks resolved (Jan 2): the customer-ID approval rule itself was sound (the check could not reach two service-only pieces; it now stands in for them); waiting-list checks updated for joining being closed since launch; the pay-now invitation campaign is retired on the server because entry is free. Unverified-customer heart, comment and request refusals plus empty feed/media reads were run live as a customer and undone.
- [x] 17. 42 leftover test profiles: owner chose to keep them for now (Jan 2).
- [x] 18. Creator profile pictures marked as showing nudity are withheld (DTT icon instead) from unverified and signed-out people, site and game; creators mark their own, administrators can force it from the creator detail screen. Delivery rule tested; database rule not run live because no creator pictures exist yet. Nothing detects nudity automatically.
- [x] 1b. $20 annual entry pass removed from the Terms payment section, the footer payment summary and the four older Terms texts in all 35 languages; entry checkout closed on the server. Left on purpose: Refund Policy scope still names the Vault Entry Pass (two passes exist), creator terms say entry passes do not count toward Power Week, investor slides and administrator screens.
- [x] 19. Six email-derived names plus two owner test names renamed to neutral member_ names (Jan 2).
- [x] 20. New-customer and new-creator first screens walked on a phone-sized view with temporary accounts (Jan 2): 18+, role choice, picks, verify screen, profile, globe menu; creator setup, both agreements, Verify ID, My Page. Fixed: a creator who has not sent ID now opens on Verify ID every visit, and the MY PAGE button shows the not-live note instead of an empty library.
- [x] 21. Pricing, the first-time token explainer and the customer vault card say Bit-Tokens, never coins; pricing line saved in all 35 languages. Not-found page returns home without replaying the opening screen.
- [x] 22. Founding offer corrected to five places per category and country: #1 100/0 for year one then 95/5 for life; #2–#5 91/9 for life with existing VIP/Power Week calculations preserved. Server allocation refuses a sixth; existing awards untouched. Creator agreement v1.10, public/legal/admin/investor wording and all 35 public translations updated; 46 focused tests and desktop/phone public-page checks passed.
