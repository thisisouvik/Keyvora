export function retryNotice(response: Response) {
  if (response.status !== 429) return "";
  const seconds = Number(response.headers.get("Retry-After"));
  const wait = Number.isInteger(seconds) && seconds > 0 ? seconds : 60;
  return `Too many checks. Retry in ${wait} seconds.`;
}
