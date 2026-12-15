/* 收尾护栏（v3.5.158）
   背景：v3.5.157 用 Firefox 跑 title-prefetch 时，「503」用例断言失败 → context.close()
   没执行 → 下一条「挂住」用例里那条永不 fulfill 的 page.route 一直悬着 →
   Playwright 让 node 进程吊了 20 多分钟，整轮巡检时间全耗在等进程退出。

   这里统一两件事：
   1. 先 unrouteAll({ behavior: "ignoreErrors" })：摘掉路由且不等挂起的 handler 落地；
   2. 给 close() 加死线：即便内核仍卡着，进程也能继续往下走并吐出真实失败原因。
   死线只用于收尾，不参与断言；超时不会把失败改写成通过。 */

export const CLOSE_DEADLINE = 5_000;

export function withDeadline(promise, ms = CLOSE_DEADLINE) {
  let timer;
  const deadline = new Promise((resolve) => {
    timer = setTimeout(resolve, ms);
    timer.unref?.(); // 别让死线自己把进程留住
  });
  return Promise.race([Promise.resolve(promise), deadline])
    .catch(() => {})
    .finally(() => clearTimeout(timer));
}

export async function closePageQuietly(page, context, browser) {
  await withDeadline(page?.unrouteAll?.({ behavior: "ignoreErrors" }));
  await withDeadline(context?.close());
  await withDeadline(browser?.close());
}