import { read } from "../history";
export function GET(request: Request) {
  return read(request, "health");
}
