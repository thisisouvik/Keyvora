import { setTimeout as wait } from "node:timers/promises";
import { collect } from "../apps/notifications/collect.mjs";

const url = process.env.DELIVERY_DATABASE_URL;
if (!url || new URL(url).username !== "keyvora_delivery")
  throw Error("Expected the private delivery role.");
const watch = process.argv.includes("--watch");
do {
  try {
    const result = await collect(url);
    console.log("Inbox events added", result.events.length);
  } catch {
    console.error("Collection failed. Check the private service connection.");
    if (!watch) process.exitCode = 1;
  }
  if (watch) await wait(180000);
} while (watch);
