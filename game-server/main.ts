/** Starts the referee on this machine. PORT picks the port (8787), ORIGINS adds comma-separated site addresses allowed to connect. */
import { startReferee } from "./referee";
import { LIVE } from "../src/lib/liveMatch";

const port = Number(process.env.PORT) || 8787, origins = (process.env.ORIGINS ?? "").split(",").map(item => item.trim()).filter(Boolean);
startReferee({ port, host: process.env.HOST || "127.0.0.1", origins }).then(referee => console.log(`DTT Space Galaxy referee v${LIVE.version} listening on ${referee.port}`), error => { console.error(error); process.exit(1); });
for (const signal of ["SIGINT", "SIGTERM"] as const) process.on(signal, () => process.exit(0));
