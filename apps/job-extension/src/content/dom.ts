const MAX_TEXT_LENGTH = 200;

// Keep ordinary navigation menus in the action inventory.
export const FORM_MENU_SELECTOR = 'form button[aria-haspopup="menu"][aria-controls][aria-labelledby][aria-required]';

export function cleanText(value: string | null): string | null {
  const cleaned = value?.replace(/\s+/g, " ").trim().slice(0, MAX_TEXT_LENGTH);
  return cleaned || null;
}

export function isVisible(element: HTMLElement): boolean {
  for (let current: HTMLElement | null = element; current; current = current.parentElement) {
    if (current.hidden || current.hasAttribute("inert") || current.getAttribute("aria-hidden") === "true") return false;

    const style = window.getComputedStyle(current);
    if (style.display === "none" || style.visibility === "hidden" || style.visibility === "collapse") return false;
  }
  return true;
}

export function getFormIndices(): Map<HTMLFormElement, number> {
  return new Map(Array.from(document.forms, (form, index) => [form, index]));
}

export function getFormIndex(element: HTMLElement, indices: Map<HTMLFormElement, number>): number | null {
  const form = element instanceof HTMLInputElement || element instanceof HTMLSelectElement || element instanceof HTMLTextAreaElement || element instanceof HTMLButtonElement
    ? element.form
    : element.closest("form");
  return form ? (indices.get(form) ?? null) : null;
}

export function getAriaLabelledBy(element: HTMLElement): string | null {
  const ids = element.getAttribute("aria-labelledby")?.split(/\s+/) ?? [];
  return cleanText(ids.map((id) => cleanText(document.getElementById(id)?.textContent ?? null)).filter((part): part is string => part !== null).join(" "));
}

export function getVisibleUploadTrigger(element: HTMLInputElement): HTMLElement | null {
  const label = Array.from(element.labels ?? []).find(isVisible);
  if (label) return label;
  const parent = element.closest<HTMLElement>('button, [role="button"]');
  if (parent && isVisible(parent)) return parent;
  if (element.id) {
    const trigger = Array.from(document.querySelectorAll<HTMLElement>("[aria-controls]")).find((candidate) =>
      candidate.getAttribute("aria-controls")?.split(/\s+/).includes(element.id) && isVisible(candidate));
    if (trigger) return trigger;
  }

  // A separate upload link is only useful when both ends are unique within the form.
  const form = element.form;
  if (!form || isVisible(element) || element.disabled) return null;
  const files = Array.from(form.elements).filter((control) => control instanceof HTMLInputElement && control.type === "file");
  if (files.length !== 1) return null;
  const links = Array.from(form.querySelectorAll<HTMLAnchorElement>('a[href="#"]:not([aria-controls], [aria-disabled="true"], [download])'))
    .filter((link) => {
      const text = (link.innerText ?? link.textContent ?? "").trim();
      return isVisible(link) && /^(?:upload|attach|choose|select|add)\b.*\b(?:file|document|resume|cv)\b/i.test(text);
    });
  return links.length === 1 ? links[0] ?? null : null;
}
