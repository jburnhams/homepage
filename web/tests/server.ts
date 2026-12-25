import { setupServer } from "msw/node";
import { handlers } from "./mocks";

export { fileListing, filesOn, perf, perfUrl, screenOn, status, statusUrl } from "./mocks";
export const server = setupServer(...handlers);
