import { createSign } from "node:crypto";

/** Token de acceso de una hora con la clave de una cuenta de servicio (el JSON que da Google, en base64), sin gcloud. */
export async function tokenDeCuenta(b64, pedir = fetch) {
  const c = JSON.parse(Buffer.from(b64, "base64").toString("utf8")), ahora = Math.floor(Date.now() / 1000);
  const parte = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const cuerpo = `${parte({ alg: "RS256", typ: "JWT" })}.${parte({ iss: c.client_email, scope: "https://www.googleapis.com/auth/cloud-platform", aud: c.token_uri, iat: ahora, exp: ahora + 3600 })}`;
  const firma = createSign("RSA-SHA256").update(cuerpo).sign(c.private_key, "base64url");
  const r = await pedir(c.token_uri, { method: "POST", signal: AbortSignal.timeout(30000), body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${cuerpo}.${firma}` }) });
  const j = await r.json();
  if (!j.access_token) throw new Error(`Google no aceptó la cuenta de voz: ${j.error_description ?? j.error ?? r.status}`);
  return j.access_token;
}
