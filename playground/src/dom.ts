const element = <T extends HTMLElement>(selector: string): T => {
  const found = document.querySelector<T>(selector);

  if (!found) {
    throw new Error(`Missing ${selector}`);
  }

  return found;
};

export { element };
