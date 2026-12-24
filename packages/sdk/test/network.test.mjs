import assert from "node:assert/strict";
import test from "node:test";
import { network } from "../src/index.ts";
test("uses the Stellar testnet passphrase", () => assert.equal(network.passphrase, "Test SDF Network ; September 2015"));
