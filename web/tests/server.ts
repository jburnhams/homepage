import { setupServer } from "msw/node";
import { handlers } from "./mocks";

export { perf, perfUrl, screenOn, status, statusUrl } from "./mocks";
export const server = setupServer(...handlers);
