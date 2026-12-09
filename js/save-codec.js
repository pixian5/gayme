/* ========================================
   存档编解码（save-codec.js）v2
   目的：Chromium 单 origin localStorage 约 5 MiB；云端允许 6 MiB 大包，
   若原样写入会 QuotaExceededError。这里把超过阈值的 JSON 字符串用
   fflate zlib 压缩成二进制字符串后再写入，读取时自动解压。
   - 前缀 ZL1: 用于识别压缩值；旧数据无前缀，按原样返回。
   - 压缩后没有更小则保留原文，避免随机/短文本反而变大。
   - fflate 0.8.2（MIT）树摇子集，v3.5.75 起独立为 js/fflate.bundle.js，
     由 title 在 boot 后 idle 预取；本文件保持同步 API，未就绪时按下述规则回退。
   ======================================== */
(function () {
  "use strict";
  var PREFIX = "ZL1:";
  var THRESHOLD = 1024 * 1024;

  function bytesFromBinary(binary) {
    var bytes = new Uint8Array(binary.length);
    for (var i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i) & 255;
    return bytes;
  }

  // 预取完成前 fflate 可能不在：同步 API 不回退成 Promise，
  // 写入按原文落盘、读取按原值返回；等 sakura:fflate-ready 后 Saves 会重读。
  var pending = 0;
  function lib() {
    if (typeof window !== "undefined" && window.fflate) return window.fflate;
    if (typeof fflate !== "undefined") return fflate;
    return null;
  }
  function kick() {
    pending += 1;
    try {
      if (typeof window !== "undefined" && window.__sakuraEnsureFflate) window.__sakuraEnsureFflate();
    } catch (err) { /* 加载失败按回退处理 */ }
  }

  function encode(raw) {
    if (typeof raw !== "string" || raw.length < THRESHOLD || raw.indexOf(PREFIX) === 0) return raw;
    var z = lib();
    if (!z) { kick(); return raw; }
    try {
      var packed = z.zlibSync(z.strToU8(raw), { level: 6 });
      var binary = z.strFromU8(packed, true);
      if (!binary || binary.length >= raw.length) return raw;
      return PREFIX + binary;
    } catch (err) {
      return raw;
    }
  }

  function decode(stored) {
    if (typeof stored !== "string" || stored.indexOf(PREFIX) !== 0) return stored;
    var z = lib();
    if (!z) { kick(); return stored; }
    try {
      var raw = z.strFromU8(z.unzlibSync(bytesFromBinary(stored.slice(PREFIX.length))));
      return typeof raw === "string" && raw ? raw : stored;
    } catch (err) {
      return stored;
    }
  }

  var api = { encode: encode, decode: decode, PREFIX: PREFIX, THRESHOLD: THRESHOLD,
    pendingCount: function () { return pending; } };
  if (typeof window !== "undefined") window.SavesCodec = api;
  if (typeof globalThis !== "undefined") globalThis.SavesCodec = api;
})();
