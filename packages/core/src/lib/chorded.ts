/** Whether a key arrives with Alt, Ctrl or Meta: the browser's or the application's shortcut, not the control's. */
export const chorded = (event: { altKey: boolean; ctrlKey: boolean; metaKey: boolean }) => event.altKey || event.ctrlKey || event.metaKey;
