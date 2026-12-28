/* js/ui/scroll-fade.js · 滚动区两端渐隐的公共实现（v3.5.404）
   来历：这套判据最早写在 js/games/afterword.js 的 bindScrollFade 里（v3.5.392），
   只服务后日谈四层。v3.5.403 给收件箱回信卡加了卡内滚动区（.inbox-reply-scroll），
   130% 矮横屏只有 88px 高，滚到中段时上下都被切断，同样需要「上面/下面还有内容」的提示。
   与其在第二处再抄一遍，抽成公共工具挂到 window.SakuraScrollFade，玩法层与面板共用一份。

   判据不变（不要改成静态渐隐）：
   - 只有真能滚（scrollHeight - clientHeight > 2）才挂类，内容不足一屏时不许白切边缘；
   - 只有那个方向确实还有内容才挂对应类，滚到边就撤 —— 「下面还有」不能是假承诺；
   - 滚动事件用 rAF 节流，元素高度变化后由调用方调返回的 refresh 重算。 */
(function () {
  if (window.SakuraScrollFade) return;

  function bindFade(el) {
    if (!el) return () => {};
    let raf = 0;
    const apply = () => {
      raf = 0;
      const max = el.scrollHeight - el.clientHeight;
      const canScroll = max > 2;
      el.classList.toggle("fade-start", canScroll && el.scrollTop > 2);
      el.classList.toggle("fade-end", canScroll && el.scrollTop < max - 2);
    };
    const refresh = () => {
      if (raf) return;
      raf = requestAnimationFrame(apply);
    };
    el.addEventListener("scroll", refresh, { passive: true });
    // 首次立即生效，别等一帧（否则首屏会闪一下没有渐隐）
    apply();
    return refresh;
  }

  window.SakuraScrollFade = { bind: bindFade };
})();
