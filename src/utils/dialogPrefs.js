// Local device preferences for confirmation dialogs and book view defaults.

const SKIP_DELETE_KEY = 'clockkit_skip_delete_confirm';
const PAPER_RULE_KEY = 'clockkit_paper_rule';

export function shouldSkipDeleteConfirm() {
  try {
    return localStorage.getItem(SKIP_DELETE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setSkipDeleteConfirm(skip) {
  try {
    if (skip) localStorage.setItem(SKIP_DELETE_KEY, 'true');
    else localStorage.removeItem(SKIP_DELETE_KEY);
  } catch {
    // Ignore storage errors (e.g. private browsing restrictions)
  }
}

export function resetAllDialogs() {
  try {
    localStorage.removeItem(SKIP_DELETE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function getSavedBookRule() {
  try {
    return localStorage.getItem(PAPER_RULE_KEY) || 'dots';
  } catch {
    return 'dots';
  }
}

export function resetBookRule() {
  try {
    localStorage.removeItem(PAPER_RULE_KEY);
  } catch {
    // Ignore storage errors
  }
}
