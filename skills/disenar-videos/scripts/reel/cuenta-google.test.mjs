// node cuenta-google.test.mjs
import assert from "node:assert/strict";
import { createVerify, generateKeyPairSync } from "node:crypto";
import { tokenDeCuenta } from "./cuenta-google.mjs";

const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const cuenta = { client_email: "voz@x", token_uri: "https://token", private_key: privateKey.export({ type: "pkcs8", format: "pem" }) };
const b64 = Buffer.from(JSON.stringify(cuenta)).toString("base64");
let jwt;
assert.equal(await tokenDeCuenta(b64, async (url, o) => { assert.equal(url, "https://token"); jwt = o.body.get("assertion"); return { json: async () => ({ access_token: "t" }) }; }), "t");
const [cab, datos, firma] = jwt.split(".");
assert.ok(createVerify("RSA-SHA256").update(`${cab}.${datos}`).verify(publicKey, firma, "base64url"));
assert.equal(JSON.parse(Buffer.from(datos, "base64url")).iss, "voz@x");
await assert.rejects(tokenDeCuenta(b64, async () => ({ json: async () => ({ error: "invalid_grant" }) })), /invalid_grant/);
console.log("ok cuenta de Google");
