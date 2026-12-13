import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { start } from "../tools/asset-server/server.mjs";
test("loopback manifest, checksum, access and lifecycle", async (t) => {
  const server = await start(0);
  t.after(() => server.close());
  const { port, address } = server.address();
  assert.equal(address, "127.0.0.1");
  const url = "http://" + address + ":" + port;
  await assert.rejects(start(port), { code: "EADDRINUSE" });
  const m = await (await fetch(url + "/manifest.json")).json();
  for (const f of m.files) {
    const data = await (await fetch(url + "/" + f.name)).arrayBuffer();
    assert.equal(f.bytes, data.byteLength);
    assert.equal(
      f.sha,
      createHash("sha256").update(new Uint8Array(data)).digest("hex"),
    );
  }
  assert.equal((await fetch(url + "/package.json")).status, 404);
  assert.equal(
    (
      await fetch(url + "/preview.json", {
        headers: { Origin: "https://example.org" },
      })
    ).status,
    403,
  );
  await new Promise((resolve) => server.close(resolve));
  const next = await start(port);
  next.close();
});
