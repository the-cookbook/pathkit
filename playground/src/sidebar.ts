import { exampleGroups, examples, guideGroups, type Example, type GuideEntry } from './catalog';
import { element } from './dom';
import { escapeHtml, renderPieces } from './highlight';
import { scanRoute } from './pattern';

type Tab = 'examples' | 'guide';

interface SidebarHandlers {
  onExample: (example: Example) => void;
  onInsert: (entry: GuideEntry) => void;
}

const guideEntries = guideGroups.flatMap((group) => group.entries);

const routeCode = (route: string): string => renderPieces(route, scanRoute(route).pieces);

const renderExamples = (): string => {
  let index = 0;

  return exampleGroups
    .map(
      (group) =>
        `<section class="group"><h3 class="group-title">${escapeHtml(group.title)}</h3><ul class="item-list">${group.examples
          .map(
            (example) =>
              `<li><button type="button" class="item example" data-example="${String(index++)}"><span class="item-title">${escapeHtml(example.label)}</span><code class="item-code">${routeCode(example.route)}</code></button></li>`,
          )
          .join('')}</ul></section>`,
    )
    .join('');
};

const renderGuide = (): string => {
  let index = 0;

  return `<p class="guide-intro">Select an item to add it to the route. A constraint goes into the param at the cursor, or into a new param.</p>${guideGroups
    .map(
      (group) =>
        `<section class="group"><h3 class="group-title">${escapeHtml(group.title)}</h3><ul class="item-list">${group.entries
          .map(
            (entry) =>
              `<li><button type="button" class="item guide-item" data-guide="${String(index++)}"><code class="item-code">${entry.constraint ? `<span class="tok tok-constraint">${escapeHtml(entry.insert)}</span>` : routeCode(entry.insert)}</code><span class="item-text">${escapeHtml(entry.meaning)}</span></button></li>`,
          )
          .join('')}</ul></section>`,
    )
    .join(
      '',
    )}<p class="guide-more"><a href="https://github.com/the-cookbook/pathkit#route-syntax">Route syntax in the docs</a></p>`;
};

const setupSidebar = ({ onExample, onInsert }: SidebarHandlers) => {
  const sidebar = element<HTMLElement>('#sidebar');
  const scrim = element<HTMLDivElement>('#scrim');
  const tabs = [...sidebar.querySelectorAll<HTMLButtonElement>('[role="tab"]')];
  const wide = window.matchMedia('(min-width: 64rem)');
  let opener: HTMLElement | undefined;

  element<HTMLElement>('#panel-examples').innerHTML = renderExamples();
  element<HTMLElement>('#panel-guide').innerHTML = renderGuide();

  const select = (tab: Tab): void => {
    for (const button of tabs) {
      const selected = button.dataset['tab'] === tab;

      button.setAttribute('aria-selected', String(selected));
      button.tabIndex = selected ? 0 : -1;
      element<HTMLElement>(`#${button.getAttribute('aria-controls')!}`).hidden = !selected;
    }
  };

  const isOpen = (): boolean => document.body.classList.contains('drawer-open');

  const open = (tab: Tab): void => {
    opener = document.activeElement instanceof HTMLElement ? document.activeElement : undefined;
    select(tab);
    document.body.classList.add('drawer-open');
    sidebar.inert = false;
    scrim.hidden = false;
    tabs.find((button) => button.dataset['tab'] === tab)?.focus();
  };

  const close = (restoreFocus: boolean): void => {
    if (!isOpen()) {
      return;
    }

    document.body.classList.remove('drawer-open');
    sidebar.inert = !wide.matches;
    scrim.hidden = true;

    if (restoreFocus) {
      opener?.focus();
    }
  };

  const layout = (): void => {
    close(false);
    sidebar.inert = !wide.matches;
  };

  sidebar.addEventListener('click', (event) => {
    const target = (event.target as HTMLElement).closest<HTMLElement>(
      '[data-example], [data-guide], [data-tab], [data-close]',
    );

    if (!target) {
      return;
    }

    const { example, guide, tab } = target.dataset;

    if (tab) {
      select(tab as Tab);
    } else if (example !== undefined) {
      close(false);
      onExample(examples[Number(example)]!);
    } else if (guide !== undefined) {
      close(false);
      onInsert(guideEntries[Number(guide)]!);
    } else {
      close(true);
    }
  });

  sidebar.addEventListener('keydown', (event) => {
    const index = tabs.indexOf(event.target as HTMLButtonElement);

    if (index === -1 || (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight')) {
      return;
    }

    const next = tabs[(index + (event.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length]!;

    select(next.dataset['tab'] as Tab);
    next.focus();
  });

  document.querySelectorAll<HTMLButtonElement>('[data-open]').forEach((button) => {
    button.addEventListener('click', () => {
      open(button.dataset['open'] as Tab);
    });
  });

  scrim.addEventListener('click', () => {
    close(true);
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && isOpen()) {
      close(true);
    }
  });

  wide.addEventListener('change', layout);
  layout();
  select('examples');

  return {
    markCurrent(route: string): void {
      sidebar.querySelectorAll<HTMLButtonElement>('[data-example]').forEach((button) => {
        const current = examples[Number(button.dataset['example'])]?.route === route;

        if (current) {
          button.setAttribute('aria-current', 'true');
        } else {
          button.removeAttribute('aria-current');
        }
      });
    },
  };
};

export { setupSidebar };
