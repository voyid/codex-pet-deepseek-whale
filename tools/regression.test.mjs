import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import vm from "node:vm";
import sharp from "sharp";

test("preview: nine cards, compass directions, pause and wrap", () => {
  const nodes = {};
  const element = () => ({
    children: [], style: {}, dataset: {}, parentElement: {}, value: 1,
    append(...items) { this.children.push(...items); },
    appendChild(item) { this.append(item); },
    classList: { add() {}, toggle() {} },
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 200, height: 200 })
  });
  const document = {
    getElementById: id => nodes[id] ??= { ...element(), id },
    createElement: element
  };
  const html = readFileSync("preview.html", "utf8");
  vm.runInNewContext(html.split("<script>")[1].split("</script>")[0], {
    document, matchMedia: () => ({ matches: false }), setTimeout() {}, clearTimeout() {}
  });
  assert.equal(nodes.grid.children.length, 9);
  nodes.buttons.children.find(b => b.dataset.name === "look").onclick();
  for (let i = 0; i < 16; i++) {
    const a = i * Math.PI / 8;
    nodes.live.parentElement.onpointermove({
      clientX: 100 + 90 * Math.sin(a), clientY: 100 - 90 * Math.cos(a)
    });
    assert.ok(nodes.status.textContent.endsWith(i * 22.5 + "°"));
  }
  nodes.next.onclick();
  assert.equal(nodes.live.style.backgroundPosition, "0% 90%");
  nodes.live.parentElement.onpointermove({ clientX: 190, clientY: 100 });
  assert.equal(nodes.live.style.backgroundPosition, "0% 90%");
});

test("reject a full-size RGB atlas before cell checks", async t => {
  const dir = mkdtempSync(join(tmpdir(), "atlas-test-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const file = join(dir, "rgb.png");
  await sharp({ create: { width: 1536, height: 2288, channels: 3, background: "white" } }).png().toFile(file);
  const result = spawnSync(process.execPath, ["tools/validate-atlas.mjs", file], { encoding: "utf8" });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /atlas with alpha/);
});
