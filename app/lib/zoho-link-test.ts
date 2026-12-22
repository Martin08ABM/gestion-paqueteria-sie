import "server-only";
import { neon } from "@neondatabase/serverless";
import { isolatedNeonUrl, zohoRuntimeConfig } from "./zoho-hosted-config.mjs";

export function testLinkDatabase() {
  const config = zohoRuntimeConfig(process.env);
  if (!config || process.env.ZOHO_LINK_TEST_ENABLE !== "1") throw new Error("Prueba desactivada");
  const configured = config.hosted ? process.env.ZOHO_ISOLATED_DATABASE_URL : process.env.DATABASE_URL;
  return neon(isolatedNeonUrl(configured, config.hosted));
}
