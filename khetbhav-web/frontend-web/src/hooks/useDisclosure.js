import { useCallback, useState } from 'react';

/**
 * Tiny open/close state helper for modals, drawers and dialogs.
 * @param {boolean} initial
 */
export function useDisclosure(initial = false) {
  const [isOpen, setIsOpen] = useState(initial);

  const open = useCallback(() => setIsOpen(true), []);
  const close = useCallback(() => setIsOpen(false), []);
  const toggle = useCallback(() => setIsOpen((prev) => !prev), []);

  return { isOpen, open, close, toggle, setOpen: setIsOpen };
}

export default useDisclosure;
