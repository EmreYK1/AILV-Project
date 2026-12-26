// Springt nach dem Absenden zum ersten fehlerhaften Feld. Wartet einen Frame,
// weil React die Fehler erst nach dem Ereignis in das Formular schreibt.
export function focusFirstInvalidField(form: HTMLFormElement): void {
  requestAnimationFrame(() => {
    form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  });
}
