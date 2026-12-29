import { read } from "../../../../history";

export async function GET(
  request: Request,
  context: { params: Promise<{ address: string; contract: string }> },
) {
  const { address, contract } = await context.params;
  return read(request, "vault", address, contract);
}
