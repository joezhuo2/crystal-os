import { useState } from "react";

const DIALOG_EXIT_MS = 150;

export function useDialogExit(onClose: () => void): [open: boolean, close: () => void] {
  const [open, setOpen] = useState(true);
  return [
    open,
    () => {
      setOpen(false);
      window.setTimeout(onClose, DIALOG_EXIT_MS);
    },
  ];
}
