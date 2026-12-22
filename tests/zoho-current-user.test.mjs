import assert from "node:assert/strict";
import test from "node:test";
import { getCatalystCurrentUser } from "../app/lib/zoho-current-user.mjs";

const base = { apiOrigin: "https://api.catalyst.zoho.com", projectId: "123", organizationId: "456", environment: "Development", accessToken: "token" };

test("accepts only an active user with a precise Catalyst ID", async () => {
  const fetchImpl = async () => Response.json({ status: "success", data: { status: "ACTIVE", user_id: "123456789012345678" } });
  assert.deepEqual(await getCatalystCurrentUser({ ...base, fetchImpl }), { id: "123456789012345678" });
  for (const data of [{ status: "DISABLED", user_id: "123" }, { status: "ACTIVE", user_id: 123456789012345678 }]) {
    assert.equal(await getCatalystCurrentUser({ ...base, fetchImpl: async () => Response.json({ status: "success", data }) }), null);
  }
});

test("rejects an invalid or unavailable session", async () => {
  for (const fetchImpl of [async () => new Response(null, { status: 401 }), async () => { throw new Error("offline"); }]) {
    assert.equal(await getCatalystCurrentUser({ ...base, fetchImpl }), null);
  }
});
