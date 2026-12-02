/** An error answered by the server (or by the read-only copy of the site, which answers 403 to anything that writes). */
export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}
