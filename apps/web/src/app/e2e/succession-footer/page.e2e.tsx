'use client';

import { Succession } from '@/succession/view';
import { confirmedOnSignal, SHOWCASE } from '../succession/fixture';

/**
 * A page shorter than the screen, whose footer sits at the bottom as the shell's does (shell/frame.tsx: a flex column,
 * the page `flex-1`), with the footer's last row and the room it keeps below it for the line (shell/footer.tsx). The
 * chain read confirms the vault when the test
 * dispatches CONFIRM_EVENT, after the page has settled; test/e2e/succession.spec.ts checks that nothing moves when the
 * line appears (CLS 0).
 */
export default function SuccessionFooterPreview() {
  return (
    <div className="flex h-[60dvh] flex-col">
      <div className="flex-1" />
      <div
        data-testid="short-footer"
        className="mx-auto flex w-full max-w-6xl flex-col gap-10 border-line border-t px-4 pt-12 pb-44 sm:px-6 sm:pb-32"
      >
        <div className="relative flex flex-wrap items-center gap-x-4 gap-y-2 text-caption text-ink-muted">
          <span className="font-mono">Version 0.2.0</span>
          <span>No trackers · No cookies</span>
          <Succession showcase={SHOWCASE} place="footer" check={confirmedOnSignal} />
        </div>
      </div>
    </div>
  );
}
