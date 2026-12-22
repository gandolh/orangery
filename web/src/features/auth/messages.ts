import { authMessages } from "../../../vendor/ward/ward-auth-react.js";

export const { waitText, loginMessage, wardSignInMessage, sessionReasonMessage, accountMessage } =
  authMessages("Orangery");

/** What a page says when it can't ask the server and has nothing of its own to show. */
export const UNREACHABLE = "Orangery can't be reached. Check your connection and try again.";
