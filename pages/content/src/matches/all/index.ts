import { sampleFunction } from '@src/sample-function';

console.log('[CEB] All content script loaded');

void sampleFunction();

// Gmail double-click toggle read/unread
(function attachGmailDoubleClickHandler() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  // Only run on Gmail pages
  if (!/mail\.google\.com$/.test(location.hostname) && !location.hostname.includes('mail.google.com')) {
    return;
  }

  console.log('[CEB] Attaching Gmail double-click handler (MutationObserver)');

  // Helper: sleep
  const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

  const toggleReadForRow = async (row: HTMLElement) => {
    try {
      const isUnread = row.classList.contains('zE'); // zE is common Gmail class for unread

      // Try to find the row checkbox (role="checkbox") and click it to select message
      const checkbox = row.querySelector<HTMLElement>('[role="checkbox"]');
      if (checkbox) {
        checkbox.click();
      } else {
        // fallback: click the row selection area (small avatar/div) if present
        const sel = row.querySelector<HTMLElement>('.oZ-jc'); // older gmail checkbox wrapper
        if (sel) sel.click();
        else row.click(); // as a last resort
      }

      // Wait briefly for Gmail toolbar to update
      await sleep(160);

      // Find the toolbar button that marks read/unread. The aria-label is usually one of these.
      const wantLabel = isUnread ? 'Mark as read' : 'Mark as unread';
      const buttonEl = row.querySelector<HTMLElement>(`[data-tooltip="${wantLabel}"]`);

      if (buttonEl) {
        // todo sometimes it doesn't work perfectly, may need to do a check and try again if the state didn't change
        buttonEl.click();
      }

      // small delay then unselect the message
      await sleep(120);
      const checkbox2 = row.querySelector<HTMLElement>('[role="checkbox"]');
      console.log({ checkbox2 });
      if (checkbox2) checkbox2.click();
    } catch (err) {
      // swallow errors to avoid breaking the page

      console.error('[CEB] Error toggling Gmail read/unread:', err);
    }
  };

  const attachToRow = (row: HTMLElement) => {
    try {
      if ((row as HTMLElement).dataset && (row as HTMLElement).dataset['cebDblAttached'] === '1') return;
      // mark as attached
      if (row.dataset) row.dataset['cebDblAttached'] = '1';

      const handler = (ev: MouseEvent) => {
        try {
          ev.preventDefault();
          ev.stopPropagation();
          void toggleReadForRow(row);
        } catch (e) {
          // ignore
        }
      };

      row.addEventListener('dblclick', handler, { capture: false });
    } catch (err) {
      // ignore attach errors
    }
  };

  const scanAndAttach = (root: ParentNode | Document = document) => {
    const rows = Array.from(root.querySelectorAll<HTMLElement>('.zA'));
    for (const r of rows) {
      if (r.dataset && r.dataset['cebDblAttached'] === '1') continue;
      attachToRow(r);
    }
  };

  // Initial scan
  scanAndAttach(document);

  // Observe DOM for new rows being added
  const observer = new MutationObserver(mutations => {
    for (const m of mutations) {
      for (const node of Array.from(m.addedNodes)) {
        if (!(node instanceof HTMLElement)) continue;
        if (node.matches && node.matches('.zA')) {
          attachToRow(node);
        } else {
          // may contain rows deeper
          scanAndAttach(node);
        }
      }
    }
  });

  observer.observe(document.body, { childList: true, subtree: true });

  // Optional: disconnect observer when page unloads
  window.addEventListener('beforeunload', () => {
    try {
      observer.disconnect();
    } catch (e) {
      /* ignore */
    }
  });
})();
