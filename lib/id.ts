/** http（LAN内のスマホ確認など）でも動くID生成。crypto.randomUUIDはhttpsでしか使えない */
export function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
}
