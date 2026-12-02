import { ReadOnlyNotice } from "./ReadOnlyNotice"
import { isStaticDump } from "./staticDump"

/** The screen as it is, or a notice in the read-only copy of the site. */
export const readOnlyOr = (screen: JSX.Element): JSX.Element => isStaticDump() ? <ReadOnlyNotice /> : screen
