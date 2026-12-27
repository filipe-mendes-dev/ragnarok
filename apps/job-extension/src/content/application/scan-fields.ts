import type { ApplicationField, ApplicationOption } from "../../shared/page-scan";
import { isApplicantEmail, isApplicantName, isFileUploadField } from "../../shared/form-discovery";
import { cleanText, FORM_MENU_SELECTOR, getAriaLabelledBy, getFormIndex, getVisibleUploadTrigger, isVisible } from "../dom";

const MAX_FIELDS = 200;
const MAX_OPTIONS = 50;
const NEARBY_LIMIT = 120;
const QUESTION_LIMIT = 500;
const CHOICE_SELECTOR = '[role="radio"], [role="checkbox"]';
const CONTROL_SELECTOR = `input:not([type="hidden"]), select, textarea, [role="combobox"], button[aria-haspopup="listbox"], ${CHOICE_SELECTOR}, ${FORM_MENU_SELECTOR}`;

export interface FieldScan {
  fields: ApplicationField[];
  truncated: boolean;
}

interface DetectedField {
  element: HTMLElement;
  field: ApplicationField;
}

interface ResolvedLabel {
  label: ApplicationField["label"];
  source: ApplicationField["labelSource"];
}

export function scanFields(formIndices: Map<HTMLFormElement, number>): FieldScan {
  const detected: DetectedField[] = [];
  let truncated = false;

  for (const element of document.querySelectorAll(CONTROL_SELECTOR)) {
    if (!(element instanceof HTMLElement)) continue;
    if (isUnsupportedInput(element)) continue;
    if (element.parentElement?.closest(`[role="combobox"], ${CHOICE_SELECTOR}`)) continue;
    if (!isInspectableField(element)) continue;
    if (detected.length >= MAX_FIELDS) {
      truncated = true;
      break;
    }
    detected.push({ element, field: makeField(element, detected.length, formIndices) });
  }

  for (const { element, field } of detected) {
    const choice = resolveRadioReferences(element);
    const group = resolveGroup(element, detected);
    const title = findDropZoneTitle(element, detected) ?? findFieldTitle(element, detected);
    const resolved = choice?.option ?? resolveFieldLabel(element, field, detected, title);
    field.label = withoutRequirement(resolved.label);
    field.labelSource = resolved.source;
    field.groupLabel = withoutRequirement(group.label ?? choice?.question ?? null);
    if (field.control === "combobox" && field.groupLabel === field.label) field.groupLabel = null;
    if (group.checkboxRequirement) field.groupRequiredSource = group.checkboxRequirement;
    field.description = getDescription(element, title, field.label);
    if (element.getAttribute("aria-required") !== "false" || field.inputType !== "file") {
      field.requiredSource = field.requiredSource ?? group.requiredSource ?? markerSource(title) ??
        uploadHeadingMarker(element, field.label, detected);
    }
    field.required = field.requiredSource !== null;
  }
  assignFieldAreas(detected);
  return { fields: detected.map(({ field }) => field), truncated };
}

function isNativeField(element: Element): element is HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement {
  return element instanceof HTMLInputElement || element instanceof HTMLSelectElement || element instanceof HTMLTextAreaElement;
}

function isCombobox(element: HTMLElement): boolean {
  if (element.getAttribute("role") === "combobox") return true;
  if (!(element instanceof HTMLButtonElement)) return false;
  return element.getAttribute("aria-haspopup") === "listbox" || element.matches(FORM_MENU_SELECTOR);
}

function isUnsupportedInput(element: HTMLElement): boolean {
  if (!(element instanceof HTMLInputElement)) return false;
  return ["hidden", "button", "submit", "reset", "image"].includes(element.type);
}

function hasInspectableUploadTrigger(element: HTMLElement): boolean {
  if (!(element instanceof HTMLInputElement)) return false;
  if (element.type !== "file") return false;
  if (getVisibleUploadTrigger(element)) return true;

  // Some upload widgets connect the button and input only through a labelled group.
  const group = element.closest<HTMLElement>('fieldset,[role="group"]');
  if (!group || !getGroupLabel(group) || group.querySelectorAll(CONTROL_SELECTOR).length !== 1) return false;
  const buttons = Array.from(group.querySelectorAll<HTMLElement>('button,[role="button"]')).filter(isVisible);
  const button = buttons[0];
  if (buttons.length !== 1 || !button || button.matches(':disabled,[aria-disabled="true"],[aria-controls]')) return false;
  if (button instanceof HTMLButtonElement && button.type !== "button") return false;
  return /\b(upload|attach|add file|choose file|select file|browse)\b/i.test(
    getAriaLabelledBy(button) ?? button.getAttribute("aria-label") ?? button.innerText ?? button.textContent ?? "",
  );
}

function isInspectableField(element: HTMLElement): boolean {
  if (isVisible(element)) return true;
  return hasInspectableUploadTrigger(element);
}

function getFieldControl(element: HTMLElement): ApplicationField["control"] {
  if (isCombobox(element)) return "combobox";
  if (element instanceof HTMLInputElement || element.matches(CHOICE_SELECTOR)) return "input";
  if (element instanceof HTMLSelectElement) return "select";
  return "textarea";
}

function findInnerInput(element: HTMLElement, control: ApplicationField["control"]): HTMLInputElement | null {
  if (element instanceof HTMLInputElement) return null;
  if (element.matches(CHOICE_SELECTOR)) {
    return element.querySelector<HTMLInputElement>(`input[type="${element.getAttribute("role")}"]`);
  }
  if (control !== "combobox") return null;
  return element.querySelector<HTMLInputElement>('input:not([type="hidden"])');
}

type RequiredSource = Exclude<ApplicationField["requiredSource"], undefined>;

function requiredSource(element: HTMLElement, innerInput: HTMLInputElement | null): RequiredSource {
  if ((isNativeField(element) && element.required) || innerInput?.required) return "native";
  if (element.getAttribute("aria-required") === "true" || innerInput?.getAttribute("aria-required") === "true") return "aria";
  return null;
}

function withoutRequirement(label: string | null): string | null {
  if (!label) return null;
  return label
    .replace(/^(?:Required\.|\(required\))\s*/i, "")
    .replace(/\s*(?:[✱*]+\s*(?:required|\(required\))?|\(required\))$/i, "")
    .trim() || label;
}

function markerSource(title: HTMLElement | null): "label-marker" | "css-marker" | null {
  if (!title || !isVisible(title)) return null;
  const text = title.innerText ?? title.textContent ?? "";
  if (/^\s*[✱*]|[✱*]\s*(?:required)?\s*$|\(required\)\s*$/i.test(text)) return "label-marker";
  for (const pseudo of ["::after", "::before"]) {
    const style = window.getComputedStyle(title, pseudo);
    if (style.display === "none" || style.visibility === "hidden") continue;
    if (/^["']\s*\*\s*["']$/.test(style.content)) return "css-marker";
  }
  return null;
}

function findDropZoneTitle(element: HTMLElement, detected: DetectedField[]): HTMLElement | null {
  if (!element.matches('input[type="file"]')) return null;
  const zone = element.closest<HTMLElement>('button,[role="button"]');
  const heading = zone?.previousElementSibling;
  if (!(heading instanceof HTMLElement) || !zone?.parentElement) return null;
  if (!isIsolatedLabelContainer(zone.parentElement, detected) || !isStaticText(heading)) return null;
  return nearbyText(heading) ? heading : null;
}

function uploadHeadingMarker(element: HTMLElement, label: string | null, detected: DetectedField[]): RequiredSource {
  if (!element.matches('input[type="file"]') || !label || element.getAttribute("aria-required") === "false") return null;
  let current = element;
  for (let depth = 0; depth < 3; depth++) {
    const parent = current.parentElement;
    if (!parent || !isIsolatedLabelContainer(parent, detected)) break;
    const heading = current.previousElementSibling;
    if (heading instanceof HTMLElement && isStaticText(heading)) {
      for (const candidate of [heading, ...heading.children]) {
        if (!(candidate instanceof HTMLElement)) continue;
        const text = cleanText(candidate.textContent);
        if (!text || !label.toLowerCase().includes(text.toLowerCase())) continue;
        const source = markerSource(candidate);
        if (source) return source;
      }
    }
    current = parent;
  }
  return null;
}

function isFieldDisabled(element: HTMLElement, innerInput: HTMLInputElement | null): boolean {
  if (element.matches(":disabled")) return true;
  if (innerInput?.matches(":disabled")) return true;
  return element.getAttribute("aria-disabled") === "true";
}

function makeField(element: HTMLElement, index: number, formIndices: Map<HTMLFormElement, number>): ApplicationField {
  const control = getFieldControl(element);
  const innerInput = findInnerInput(element, control);
  const source = requiredSource(element, innerInput);
  const input = element instanceof HTMLInputElement ? element : innerInput;
  const field: ApplicationField = {
    index,
    formIndex: getFormIndex(element, formIndices) ?? (innerInput ? getFormIndex(innerInput, formIndices) : null),
    areaKey: null,
    control,
    inputType: element.matches(CHOICE_SELECTOR) ? element.getAttribute("role") : input?.type ?? null,
    label: null,
    labelSource: null,
    groupLabel: null,
    name: cleanText(element.getAttribute("name")) ?? cleanText(innerInput?.getAttribute("name") ?? null),
    id: cleanText(element.id) ?? cleanText(innerInput?.id ?? null),
    placeholder: cleanText(element.getAttribute("placeholder")) ?? cleanText(innerInput?.getAttribute("placeholder") ?? null),
    autocomplete: cleanText(element.getAttribute("autocomplete")) ?? cleanText(innerInput?.getAttribute("autocomplete") ?? null),
    required: source !== null,
    requiredSource: source,
    disabled: isFieldDisabled(element, innerInput),
  };

  if (!(element instanceof HTMLSelectElement)) return field;
  if (control !== "select") return field;
  const options: ApplicationOption[] = Array.from(element.options).slice(0, MAX_OPTIONS).map((option) => ({
    label: cleanText(option.label) ?? "",
    value: cleanText(option.value) ?? "",
  }));
  field.options = options;
  field.optionCount = element.options.length;
  return field;
}

function isInteractiveLabelCandidate(element: HTMLElement): boolean {
  if (element.matches("button, a, [role=button]")) return true;
  return element.querySelector(`${CONTROL_SELECTOR}, button, a[href], [role="button"]`) !== null;
}

function nearbyText(node: Node | null): string | null {
  if (!node) return null;
  if (node instanceof HTMLElement) {
    if (!isVisible(node)) return null;
    if (isInteractiveLabelCandidate(node)) return null;
  }
  const text = cleanText(node.textContent);
  if (!text) return null;
  if (text.length > NEARBY_LIMIT) return null;
  return text;
}

function isIsolatedLabelContainer(parent: HTMLElement, detected: DetectedField[]): boolean {
  if (parent.matches("form, body, html")) return false;
  return detected.filter((candidate) => parent.contains(candidate.element)).length === 1;
}

function findNearbyLabel(element: HTMLElement, allowFollowing: boolean, detected: DetectedField[]): string | null {
  let current: HTMLElement = element;

  const isSelect = element instanceof HTMLSelectElement;
  for (let depth = 0; depth < (isSelect ? 3 : 2); depth += 1) {
    const parent = current.parentElement;
    if (!parent) break;
    if (!isIsolatedLabelContainer(parent, detected)) break;

    for (let sibling = current.previousSibling; sibling; sibling = sibling.previousSibling) {
      // Long policy questions can sit outside the select's layout wrappers.
      if (isSelect && sibling instanceof HTMLElement) {
        if (!isVisible(sibling) || !isStaticText(sibling)) continue;
        const question = (sibling.innerText ?? sibling.textContent ?? "").trim().replace(/\s+/g, " ");
        if (question && question.length <= QUESTION_LIMIT) return question;
        continue;
      }
      const text = nearbyText(sibling);
      if (text) return text;
    }
    if (allowFollowing) {
      for (let sibling = current.nextSibling; sibling; sibling = sibling.nextSibling) {
        const text = nearbyText(sibling);
        if (text) return text;
      }
    }
    current = parent;
  }
  return null;
}

function readLabel(label: HTMLElement): string | null {
  const parts: string[] = [];
  function visit(node: Node): void {
    if (node.nodeType === Node.TEXT_NODE) {
      parts.push(node.textContent ?? "");
      return;
    }
    if (!(node instanceof HTMLElement) || !isVisible(node)) return;
    if (node.childElementCount === 0 && /^required\.?$/i.test(node.textContent?.trim() ?? "")) return;
    if (node.matches(`${CONTROL_SELECTOR}, button, [role=alert], [role=status], [contenteditable], script, style`)) return;
    for (const child of node.childNodes) visit(child);
  }

  // Prefer the title next to a control wrapper over the wrapper's options and feedback.
  const children = Array.from(label.childNodes);
  const outside = children.filter((node) => !(node instanceof HTMLElement && node.querySelector(CONTROL_SELECTOR)));
  for (const child of outside) visit(child);
  if (!cleanText(parts.join("")) && outside.length !== children.length) {
    parts.length = 0;
    for (const child of children) visit(child);
  }
  return cleanText(parts.join(""));
}

function getHtmlLabel(element: HTMLElement): string | null {
  if (!isNativeField(element)) return null;
  return cleanText(Array.from(element.labels ?? [], readLabel).join(" "));
}

const HEADINGS = "h1,h2,h3,h4,h5,h6,[role=heading]";

function isStaticText(node: HTMLElement): boolean {
  return !node.closest("[contenteditable], [role=textbox]") &&
    !node.matches(CONTROL_SELECTOR) && !node.querySelector("[contenteditable], [role=textbox]") &&
    !isInteractiveLabelCandidate(node);
}

function uniqueTitle(container: HTMLElement, selector: string): HTMLElement | null {
  const candidates = Array.from(container.querySelectorAll<HTMLElement>(selector)).filter((node) => {
    if (node instanceof HTMLLabelElement && node.control) return false;
    return isStaticText(node) && nearbyText(node) !== null;
  });
  return candidates.length === 1 ? candidates[0] ?? null : null;
}

function findFieldTitle(element: HTMLElement, detected: DetectedField[]): HTMLElement | null {
  if (isNativeField(element)) {
    const label = Array.from(element.labels ?? []).find(isVisible);
    if (label) return label;
  }
  if (element.matches(`input[type="radio"], ${CHOICE_SELECTOR}`)) return null;
  let parent = element.parentElement;
  for (let depth = 0; parent && depth < 3; depth++, parent = parent.parentElement) {
    if (!isIsolatedLabelContainer(parent, detected)) break;
    const label = uniqueTitle(parent, ":scope > label");
    if (label) return label;
    const heading = uniqueTitle(parent, element.matches('input[type="file"]') ? HEADINGS : `:scope > :is(${HEADINGS})`);
    if (heading) return heading;
  }
  return null;
}

function getDescription(element: HTMLElement, title: HTMLElement | null, label: string | null): string | null {
  const ids = element.getAttribute("aria-describedby")?.split(/\s+/) ?? [];
  const explicit = cleanText(ids.map((id) => {
    const node = document.getElementById(id);
    return node && isStaticText(node) ? node.textContent : null;
  }).join(" "));
  if (explicit) return explicit;
  const helper = title?.nextElementSibling;
  if (!(helper instanceof HTMLElement) || !helper.matches("p,div,small,span")) return null;
  if (!isStaticText(helper) || helper.contains(element) || helper.querySelector("label")) return null;
  if (helper.parentElement?.querySelectorAll(CONTROL_SELECTOR).length && !helper.parentElement.contains(element)) return null;
  const text = nearbyText(helper);
  return text === label ? null : text;
}

interface GroupEvidence {
  label: string | null;
  requiredSource: RequiredSource;
  checkboxRequirement?: ReturnType<typeof markerSource>;
}

// Some radios reference both an external question and their own option text.
function resolveRadioReferences(element: HTMLElement): { question: string; option: ResolvedLabel } | null {
  if (!element.matches('[role="radio"]')) return null;
  const ids = element.getAttribute("aria-labelledby")?.split(/\s+/) ?? [];
  const nodes = ids.map((id) => document.getElementById(id)).filter((node) => node !== null);
  const question = cleanText(nodes.filter((node) => !element.contains(node)).map(readLabel).join(" "));
  const label = cleanText(nodes.filter((node) => element.contains(node)).map(readLabel).join(" "));
  return question && label ? { question, option: { label, source: "aria-labelledby" } } : null;
}

function getGroupLabel(group: HTMLElement): string | null {
  return cleanText(group.querySelector(":scope > legend")?.textContent ?? null)
    ?? getAriaLabelledBy(group) ?? cleanText(group.getAttribute("aria-label"));
}

function groupRequirement(element: HTMLElement, group: HTMLElement): RequiredSource {
  if (!(element instanceof HTMLInputElement) || element.getAttribute("aria-required") === "false") return null;
  const controls = Array.from(group.querySelectorAll(CONTROL_SELECTOR));
  const upload = element.type === "file" && controls.length === 1;
  const sharedText = element.type === "text" && controls.length > 1 &&
    controls.every((control) => control instanceof HTMLInputElement && control.type === "text");
  if (!upload && !sharedText) return null;
  if (group.getAttribute("aria-required") === "true") return "aria";
  if (group.getAttribute("aria-required") === "false") return null;
  const titleId = group.getAttribute("aria-labelledby")?.trim();
  const title = group.querySelector<HTMLElement>(":scope > legend") ?? (titleId ? document.getElementById(titleId) : null);
  return markerSource(title);
}

function checkboxQuestion(element: HTMLInputElement): GroupEvidence | null {
  // Some forms label a hidden answer field and give each visible choice its own label.
  const container = element.closest("label")?.parentElement ?? element.parentElement;
  if (!container || container.matches("form,body,html")) return null;
  const controls = Array.from(container.querySelectorAll(CONTROL_SELECTOR));
  if (!controls.every((control) => control.matches('input[type="checkbox"]'))) return null;
  const questions = Array.from(container.querySelectorAll<HTMLLabelElement>(":scope > label[for]")).filter((label) => {
    const target = document.getElementById(label.htmlFor);
    return target instanceof HTMLInputElement && target.type === "hidden" && target.parentElement === container &&
      target.form === element.form && isVisible(label);
  });
  const title = questions[0];
  if (questions.length !== 1 || !title) return null;
  const label = (title.innerText ?? title.textContent ?? "").trim().replace(/\s+/g, " ");
  if (!label || label.length > QUESTION_LIMIT) return null;
  const marker = markerSource(title);
  return controls.length === 1
    ? { label, requiredSource: marker }
    : { label, requiredSource: null, checkboxRequirement: marker };
}

function resolveGroup(element: HTMLElement, detected: DetectedField[]): GroupEvidence {
  const group = element.closest<HTMLElement>('fieldset,[role="radiogroup"],[role="group"]');
  const legend = group?.querySelector<HTMLElement>(":scope > legend");
  const explicit = group && getGroupLabel(group);
  if (!explicit && element instanceof HTMLInputElement && element.type === "checkbox") {
    const question = checkboxQuestion(element);
    if (question) return question;
  }
  if (group && element.matches('input[type="checkbox"],[role="checkbox"]') && legend) {
    const options = detected.filter((item) => group.contains(item.element));
    if (options.length > 1 && options.every((item) => item.field.inputType === "checkbox")) {
      return { label: explicit, requiredSource: null, checkboxRequirement: markerSource(legend) };
    }
  }
  if (!(element instanceof HTMLInputElement) || element.type !== "radio") {
    return { label: explicit, requiredSource: group && groupRequirement(element, group) };
  }

  const peers = detected.filter(({ element: other }) =>
    other instanceof HTMLInputElement && other.type === "radio" && other.form === element.form &&
    (element.name ? other.name === element.name : other === element)
  );
  const native = peers.some(({ element: radio }) => radio.hasAttribute("required"));
  const aria = group?.getAttribute("aria-required") === "true" ||
    peers.some(({ element: radio }) => radio.getAttribute("aria-required") === "true");
  let container = group ?? element.parentElement;
  while (container && !peers.every(({ element: radio }) => container?.contains(radio))) {
    container = container.parentElement;
  }
  // An inferred question must belong to this set of options alone.
  const isolated = container && !container.matches("form,body,html") &&
    detected.every((item) => !container?.contains(item.element) || peers.includes(item));
  const title = legend ?? (isolated && container
    ? uniqueTitle(container, ":scope > label") ?? uniqueTitle(container, `:scope > :is(${HEADINGS})`)
    : null);
  return {
    label: explicit ?? cleanText(title?.textContent ?? null),
    requiredSource: native ? "native" : aria ? "aria" : markerSource(title),
  };
}

function resolveUploadTriggerLabel(element: HTMLElement): ResolvedLabel | null {
  if (!(element instanceof HTMLInputElement)) return null;
  if (element.type !== "file") return null;
  const trigger = getVisibleUploadTrigger(element);
  if (!trigger) return null;
  const label = cleanText(trigger.textContent);
  // An existing trigger with no text still takes precedence over nearby text.
  return { label, source: label ? "upload-trigger" : null };
}

function resolveFieldLabel(element: HTMLElement, field: ApplicationField, detected: DetectedField[], title: HTMLElement | null): ResolvedLabel {
  const labelledBy = getAriaLabelledBy(element);
  if (labelledBy) return { label: labelledBy, source: "aria-labelledby" };
  const ariaLabel = cleanText(element.getAttribute("aria-label"));
  if (ariaLabel) return { label: ariaLabel, source: "aria-label" };
  const htmlLabel = getHtmlLabel(element);
  if (htmlLabel) return { label: htmlLabel, source: "html-label" };
  if (element.matches(CHOICE_SELECTOR)) {
    const text = readLabel(element);
    if (text) return { label: text, source: "nearby" };
  }

  const uploadTrigger = resolveUploadTriggerLabel(element);
  if (title && uploadTrigger?.label && /\b(?:drag|drop|browse)\b/i.test(uploadTrigger.label) &&
      !/\b(?:autofill|auto[- ]fill)\b/i.test(uploadTrigger.label) &&
      title === element.closest('button,[role="button"]')?.previousElementSibling) {
    return { label: nearbyText(title), source: "nearby" };
  }
  const genericUpload = uploadTrigger?.label && /^(?:upload|choose|select)(?: a)? file$/i.test(uploadTrigger.label);
  if (uploadTrigger?.label && (!genericUpload || !title)) return uploadTrigger;
  if (title && !(title instanceof HTMLLabelElement && title.contains(element))) {
    const source = title instanceof HTMLLabelElement ? "container-label" : "heading";
    return { label: cleanText(title.textContent), source };
  }
  if (uploadTrigger) return uploadTrigger;

  const allowFollowing = field.inputType === "checkbox" || field.inputType === "radio";
  const nearby = findNearbyLabel(element, allowFollowing, detected);
  if (nearby) return { label: nearby, source: "nearby" };
  return { label: field.label, source: field.labelSource };
}

function containsApplicationFormSignals(fields: ApplicationField[]): boolean {
  if (!fields.some(isApplicantName)) return false;
  if (!fields.some(isApplicantEmail)) return false;
  return fields.some(isFileUploadField);
}

function isApplicationAreaContainer(parent: HTMLElement, detected: DetectedField[]): boolean {
  const fields = detected
    .filter((candidate) => candidate.field.formIndex === null && parent.contains(candidate.element))
    .map((candidate) => candidate.field);
  if (containsApplicationFormSignals(fields)) return true;
  return parent.matches('[role="form"], [role="dialog"], dialog');
}

function assignFieldAreas(detected: DetectedField[]): void {
  const containers = new Map<HTMLElement, string>();
  for (const { element, field } of detected) {
    if (field.formIndex !== null) {
      field.areaKey = `form:${field.formIndex}`;
      continue;
    }
    for (let parent = element.parentElement; parent && !parent.matches("body, html"); parent = parent.parentElement) {
      // Group controls only when their common container has all recognition signals.
      if (!isApplicationAreaContainer(parent, detected)) continue;
      const key = containers.get(parent) ?? `area:${containers.size}`;
      containers.set(parent, key);
      field.areaKey = key;
      break;
    }
  }
}
