import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { showNativeRewarded } from "@/lib/ads";

/** One explicitly accepted reward per action; closing or cancelling never runs the action. */
export function useRewardGate() {
  const [purpose, setPurpose] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const resolve = useRef<((earned: boolean) => void) | null>(null);
  const request = (label: string): Promise<boolean> => {
    if (resolve.current) return Promise.resolve(false);
    setPurpose(label);
    return new Promise((done) => { resolve.current = done; });
  };
  const finish = (earned: boolean) => {
    resolve.current?.(earned); resolve.current = null; setPurpose(null); setBusy(false);
  };
  const watch = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const result = await showNativeRewarded();
      if (result === null) {
        toast.info("Rewarded ads are available in the installed app. Continuing without an ad here.");
        finish(true);
      } else {
        if (!result) toast.info("The ad wasn't completed. You can try again.");
        finish(result);
      }
    } catch {
      toast.error("The ad isn't available right now. Please try again."); finish(false);
    }
  };
  const dialog = purpose && typeof document !== "undefined" ? createPortal(
    <Dialog open onOpenChange={(open) => { if (!open && !busy) finish(false); }}>
      <DialogContent className="max-w-sm" onEscapeKeyDown={(e) => { if (busy) e.preventDefault(); }} onInteractOutside={(e) => { if (busy) e.preventDefault(); }}>
        <DialogTitle>Watch one ad · {purpose}</DialogTitle>
        <DialogDescription>Complete one rewarded ad to continue with this {purpose === "Post to Market" ? "product post" : "live session"}.</DialogDescription>
        <Button disabled={busy} onClick={() => void watch()}>{busy ? "Loading ad…" : "Watch ad and continue"}</Button>
        <Button variant="ghost" disabled={busy} onClick={() => finish(false)}>Not now</Button>
      </DialogContent>
    </Dialog>, document.body) : null;
  return { request, dialog };
}
