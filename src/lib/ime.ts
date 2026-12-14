/**
 * True while an input method editor (IME) is composing text, e.g. Japanese,
 * Chinese or Korean input. The Enter that picks a candidate must not submit.
 *
 * Safari fires that keydown after compositionend, so `isComposing` is already
 * false there; its keyCode is still 229, which is the documented fallback.
 */
export function isImeComposing(event: { nativeEvent: KeyboardEvent; keyCode: number }): boolean {
  return event.nativeEvent.isComposing || event.keyCode === 229;
}
