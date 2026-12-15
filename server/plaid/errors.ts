import { CalendarError } from "../calendar/errors";

export class PlaidError extends CalendarError {
  constructor(
    message: string,
    status = 400,
    readonly code = "",
  ) {
    super(message, status);
  }
}
