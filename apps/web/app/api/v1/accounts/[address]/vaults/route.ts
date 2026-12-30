import { read } from "../../../history";
export async function GET(
  request: Request,
  context: { params: Promise<{ address: string }> },
) {
  return read(request, "vaults", (await context.params).address);
}
